// @ts-check
import {
  createStatus,
  expect,
  openStatus,
  setupApp,
  test,
} from './fixtures.js';

const COLLECTION_URL = 'https://example.com/collections/1';
const COLLECTION_URL_WITH_QUERY = `${COLLECTION_URL}?sort=alphabetical`;

const COLLECTION = {
  id: '2',
  url: COLLECTION_URL,
  name: 'Example Collection',
  description: 'Lorem ipsum',
  account_id: '3',
  items: [],
};

test('shows the collection card when the post card URL differs by query', async ({
  page,
}) => {
  const status = createStatus({
    id: '200',
    content: `<p><a href="${COLLECTION_URL_WITH_QUERY}">${COLLECTION_URL_WITH_QUERY}</a></p>`,
  });
  status.card = {
    url: COLLECTION_URL_WITH_QUERY,
    title: 'Example Collection',
    description: 'Lorem ipsum',
    type: 'link',
    provider_name: 'example.com',
    provider_url: 'https://example.com',
  };
  status.tagged_collections = [COLLECTION];

  await setupApp(page, {
    'v1/statuses/200': status,
    'v1/statuses/200/context': { ancestors: [], descendants: [] },
  });
  await openStatus(page, '200');

  await expect(page.locator('.collection-card')).toHaveCount(1);
  await expect(page.locator('.card.link')).toHaveCount(0);
});
