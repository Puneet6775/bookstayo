import test from 'node:test';
import assert from 'node:assert/strict';

process.env.BOOKSTAYO_API_KEY ||= 'test-key';
const { fetchHotels, clearBookstayoCache } = await import('./bookstayoClient.js');

test('fetchHotels loads every page of website properties', async (t) => {
  clearBookstayoCache();
  const pages = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const page = Number(url.searchParams.get('page'));
    pages.push(page);
    return new Response(JSON.stringify({
      hotels: Array.from({ length: 20 }, (_, i) => ({ hotel_id: (page - 1) * 20 + i + 1 })),
      pagination: { current_page: page, last_page: 3, total: 60 }
    }));
  });

  const hotels = await fetchHotels();
  assert.deepEqual(pages, [1, 2, 3]);
  assert.deepEqual(hotels.map((hotel) => hotel.hotel_id), Array.from({ length: 60 }, (_, i) => i + 1));
});

test('fetchHotels supports an unpaginated hotel response', async (t) => {
  clearBookstayoCache();
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ hotels: [{ hotel_id: 7 }] })));
  assert.deepEqual(await fetchHotels(), [{ hotel_id: 7 }]);
});

test('fetchHotels rejects a failed later page instead of returning an incomplete list', async (t) => {
  clearBookstayoCache();
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.searchParams.get('page') === '1') {
      return new Response(JSON.stringify({ hotels: [{ hotel_id: 1 }], pagination: { last_page: 2 } }));
    }
    return new Response(JSON.stringify({ message: 'Upstream unavailable' }), { status: 503 });
  });
  await assert.rejects(fetchHotels(), /Upstream unavailable/);
});
