const BACKGROUND_PAGES_SELECTOR =
  ':is(#home-page, #welcome, #columns, #loader-root)';
// Mirrors the app.css rule hiding these pages behind a sibling .deck-container.

export default function initInertBackground() {
  const $app = document.getElementById('app');
  if (!$app) return;

  const inertBackgrounds = new Set();

  const update = () => {
    for (const $background of inertBackgrounds) {
      if (!$background.isConnected) {
        inertBackgrounds.delete($background);
      }
    }

    $app
      .querySelectorAll(`:scope > ${BACKGROUND_PAGES_SELECTOR}`)
      .forEach(($background) => {
        const coveredByDeck = $background.matches(':has(~ .deck-container)');
        if (coveredByDeck) {
          if (!$background.hasAttribute('inert')) {
            $background.setAttribute('inert', '');
          }
          inertBackgrounds.add($background);
        } else if (inertBackgrounds.has($background)) {
          inertBackgrounds.delete($background);
          $background.removeAttribute('inert');
        }
      });
  };

  const appObserver = new MutationObserver(update);
  appObserver.observe($app, { childList: true });
  update();

  return () => {
    appObserver.disconnect();
    for (const $background of inertBackgrounds) {
      $background.removeAttribute('inert');
    }
    inertBackgrounds.clear();
  };
}
