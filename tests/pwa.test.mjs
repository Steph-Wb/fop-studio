import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
test('PWA build keeps standalone download independent', async () => {
  const read = (p) => readFile(new URL('../' + p, import.meta.url), 'utf8');
  const app = await read('site/app.html'),
    offline = await read('dist/FOP-Studio.html');
  assert.ok(app.includes('rel="manifest"'));
  assert.ok(!offline.includes('rel="manifest"'));
  assert.ok(offline.includes("connect-src 'none'"));
  const manifest = JSON.parse(await read('site/manifest.webmanifest'));
  assert.equal(manifest.start_url, './app.html');
  assert.equal(manifest.display, 'standalone');
  for (const size of [192, 512]) {
    const png = await readFile(new URL('../site/icon-' + size + '.png', import.meta.url));
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});
test('Service worker caches only allowlisted assets and activates updates on request', async () => {
  const events = {};
  let saved = [],
    skips = 0,
    claimed = 0;
  const cache = {
    addAll: async (urls) => {
      saved = urls;
    },
    match: async () => 'offline-app',
  };
  const self = {
    registration: { scope: 'https://example.test/fop-studio/' },
    addEventListener: (type, fn) => {
      events[type] = fn;
    },
    clients: {
      claim: async () => {
        claimed++;
      },
    },
    skipWaiting: async () => {
      skips++;
    },
  };
  vm.runInNewContext(await readFile(new URL('../pwa/sw.js', import.meta.url), 'utf8'), {
    self,
    URL,
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: () => {
      throw Error('network unavailable');
    },
  });
  let task;
  events.install({
    waitUntil: (p) => {
      task = p;
    },
  });
  await task;
  assert.equal(saved.length, 4);
  assert.equal(skips, 0);
  for (const url of ['https://example.test/fop-studio/customer.fopproj', 'https://other.test/app.html'])
    events.fetch({
      request: { method: 'GET', url },
      respondWith: () => assert.fail('must not intercept customer or external files'),
    });
  events.fetch({
    request: { method: 'GET', url: saved[0] },
    respondWith: (p) => {
      task = p;
    },
  });
  assert.equal(await task, 'offline-app');
  events.message({
    data: { type: 'ACTIVATE_UPDATE' },
    waitUntil: (p) => {
      task = p;
    },
  });
  await task;
  assert.equal(skips, 1);
  events.activate({
    waitUntil: (p) => {
      task = p;
    },
  });
  await task;
  assert.equal(claimed, 1);
});
