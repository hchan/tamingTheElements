// DOM tests must never touch the network: happy-dom resolves relative fetches against localhost:3000, which is refused
// in Node and logs an unhandled-looking AggregateError (idea dom-econnrefused-reds). Tests that need fetch stub it themselves.
globalThis.fetch = (input: Parameters<typeof fetch>[0]): Promise<Response> =>
  Promise.reject(new Error(`dom test tried to fetch ${typeof input === 'string' ? input : input instanceof URL ? input.href : input.url}; stub fetch in the test`));
