// Like `paginator.values()`, but a failed page can be requested again.
// The original is an async generator, so it's finished once a request fails:
// the next `next()` returns `{ done: true }`, as if there are no more pages.
export default function retryableValues(paginator) {
  let lastRequest;
  const source = Object.assign(Object.create(paginator), {
    http: {
      request: (request) => {
        lastRequest = request;
        return paginator.http.request(request);
      },
    },
  });
  let iterator = source.values();

  return {
    async next() {
      try {
        return await iterator.next();
      } catch (e) {
        // Start again from the failed page
        source.path = lastRequest.path;
        source.params = lastRequest.search;
        iterator = source.values();
        throw e;
      }
    },
  };
}
