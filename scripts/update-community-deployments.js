import { execFileSync, execSync } from 'child_process';
import fs from 'fs';

const README_URL = new URL('../README.md', import.meta.url);
const OUTPUT_URL = new URL('../COMMUNITY_DEPLOYMENTS.md', import.meta.url);

const HEADING = '## Community deployments';
const NOTE_PREFIX = '> Note:';
const TABLE_START = '<!-- deployments-table:start -->';
const TABLE_END = '<!-- deployments-table:end -->';

// Git hashes are hex (often shortened); no-git builds get a random uid.
const COMMIT_RE = /^[0-9a-f]{7,64}$/i;

const REFERENCE_VERSION_URL = 'https://phanpy.social/version.json';
const FETCH_TIMEOUT_MS = 15_000;
const USER_AGENT =
  'phanpy-community-deployments-check (+https://github.com/cheeaun/phanpy)';

// Matches the `- [name](url)` part of a README list item.
const ENTRY_RE = /^- \[([^\]]+)\]\((https?:\/\/[^)]+)\)/;

const commitCache = new Map();

function shortHash(hash) {
  return hash ? hash.slice(0, 8) : null;
}

// Same commit may be abbreviated to different lengths, so compare prefixes.
function sameCommit(a, b) {
  if (!a || !b) return false;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 7 && long.startsWith(short);
}

// Committer date (like the app footer), or null if the commit isn't here.
function getCommitTime(hash) {
  if (!hash || !COMMIT_RE.test(hash)) return null;
  if (commitCache.has(hash)) return commitCache.get(hash);
  let time = null;
  try {
    time = execFileSync('git', ['show', '-s', '--format=%cI', hash], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {}
  commitCache.set(hash, time);
  return time;
}

function formatDate(iso) {
  if (!iso) return null;
  // Treat offset-less timestamps as UTC so dates don't shift with local time.
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime())
    ? null
    : date.toISOString().slice(0, 10).replace(/-/g, '.');
}

async function fetchVersion(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { accept: 'application/json', 'user-agent': USER_AGENT },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (!json || typeof json !== 'object') throw new Error('invalid JSON');
  return json;
}

async function getReferenceVersion() {
  try {
    const version = await fetchVersion(REFERENCE_VERSION_URL);
    if (!version.commitHash) throw new Error('missing commitHash');
    return version;
  } catch (error) {
    console.warn(
      `Could not fetch reference version (${error.message}); falling back to git HEAD`,
    );
    return {
      commitHash: execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim(),
      buildTime: execSync('git show -s --format=%cI HEAD', {
        encoding: 'utf8',
      }).trim(),
    };
  }
}

function parseDeployments(readme) {
  const lines = readme.split('\n');
  const start = lines.findIndex((line) => line.trim() === HEADING);
  if (start === -1) return null;

  let end = lines.findIndex(
    (line, i) => i > start && line.startsWith(NOTE_PREFIX),
  );
  if (end === -1) {
    end = lines.findIndex((line, i) => i > start && /^##\s/.test(line));
  }
  if (end === -1) end = lines.length;

  const deployments = [];
  for (let i = start; i < end; i++) {
    const match = lines[i].match(ENTRY_RE);
    if (!match) continue;
    const [, name, url] = match;
    deployments.push({ name, url });
  }
  return deployments;
}

function getStatus(entry, reference, referenceTime) {
  if (entry.error || !entry.version) {
    return { versionLabel: '—', status: '🔌 unreachable', time: null };
  }

  const { commitHash, buildTime } = entry.version;
  const commitTime = getCommitTime(commitHash);
  const date = formatDate(commitTime || buildTime);
  const hash = shortHash(commitHash);
  const time = new Date(commitTime || buildTime).getTime() || null;
  const versionLabel =
    [date && `\`${date}\``, hash && `\`${hash}\``].filter(Boolean).join(' ') ||
    '—';

  if (!commitHash && !buildTime) {
    return { versionLabel, status: '❓ unknown', time };
  }
  if (sameCommit(commitHash, reference.commitHash)) {
    return { versionLabel, status: '✅ current', time };
  }

  if (!COMMIT_RE.test(commitHash || '')) {
    return { versionLabel, status: '📦 no git', time };
  }

  if (!commitTime) return { versionLabel, status: '🍴 fork', time };

  if (
    Number.isFinite(time) &&
    Number.isFinite(referenceTime) &&
    time < referenceTime
  ) {
    return { versionLabel, status: '🕰️ outdated', time };
  }

  return { versionLabel, status: '🧪 dev', time };
}

// Sort order for the table: healthiest first, unreachable last.
const STATUS_ORDER = [
  '✅ current',
  '🕰️ outdated',
  '🧪 dev',
  '🍴 fork',
  '📦 no git',
  '❓ unknown',
  '🔌 unreachable',
];

function renderTable(rows) {
  return [
    '| Deployment | Version | Status |',
    '| --- | --- | --- |',
    ...rows.map(
      ({ name, url, versionLabel, status }) =>
        `| [${name}](${url}) | ${versionLabel} | ${status} |`,
    ),
  ].join('\n');
}

// Replace only the table between the markers, leaving the rest hand-editable.
function replaceTable(markdown, table) {
  const start = markdown.indexOf(TABLE_START);
  const end = markdown.indexOf(TABLE_END);
  if (start === -1 || end === -1 || end < start) return null;
  return `${markdown.slice(0, start + TABLE_START.length)}\n${table}\n${markdown.slice(end)}`;
}

async function main() {
  const deployments = parseDeployments(fs.readFileSync(README_URL, 'utf8'));
  if (!deployments) {
    console.error(`Could not find "${HEADING}" section in README.md`);
    process.exit(1);
  }
  if (deployments.length === 0) {
    console.error('No deployment entries found');
    process.exit(1);
  }

  const reference = await getReferenceVersion();
  // Compare commit dates (like the app's version stamp), not build times.
  const referenceTime = new Date(
    getCommitTime(reference.commitHash) || reference.buildTime,
  ).getTime();

  await Promise.all(
    deployments.map(async (entry) => {
      const baseUrl = entry.url.replace(/\/+$/, '');
      try {
        entry.version = await fetchVersion(`${baseUrl}/version.json`);
      } catch (error) {
        entry.error = error.message;
      }
    }),
  );

  // Don't overwrite the file if every request failed, e.g. no network.
  if (deployments.every((entry) => entry.error)) {
    console.error('All deployments unreachable; not updating');
    process.exit(1);
  }

  const counts = new Map();

  const rows = deployments.map((entry) => {
    const { versionLabel, status, time } = getStatus(
      entry,
      reference,
      referenceTime,
    );
    counts.set(status, (counts.get(status) ?? 0) + 1);
    return { ...entry, versionLabel, status, time };
  });

  const statusRank = (status) => {
    const index = STATUS_ORDER.indexOf(status);
    return index === -1 ? STATUS_ORDER.length : index;
  };
  rows.sort(
    (a, b) =>
      statusRank(a.status) - statusRank(b.status) ||
      (b.time ?? 0) - (a.time ?? 0),
  );

  if (!fs.existsSync(OUTPUT_URL)) {
    console.error('COMMUNITY_DEPLOYMENTS.md not found');
    process.exit(1);
  }
  const previous = fs.readFileSync(OUTPUT_URL, 'utf8');
  const markdown = replaceTable(previous, renderTable(rows));
  if (markdown === null) {
    console.error('Could not find table markers in COMMUNITY_DEPLOYMENTS.md');
    process.exit(1);
  }

  if (markdown === previous) {
    console.log('COMMUNITY_DEPLOYMENTS.md already up to date');
  } else {
    fs.writeFileSync(OUTPUT_URL, markdown, 'utf8');
    console.log('Updated COMMUNITY_DEPLOYMENTS.md');
  }

  console.log(
    `${deployments.length} deployment(s): ` +
      STATUS_ORDER.map((status) => `${counts.get(status) ?? 0} ${status}`).join(
        ', ',
      ),
  );
}

main().catch(console.error);
