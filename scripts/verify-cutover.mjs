import assert from 'node:assert/strict';
import inventory from '../docs/production-inventory.json' with { type: 'json' };
import manifest from '../migration/manifest.json' with { type: 'json' };

const host = process.argv[2];
assert(host, 'Pass the URL of an apex or preview that serves the flagship and Acquisitions.');
const base = new URL(host);
const request = (path, options) => fetch(new URL(path, base), { redirect: 'manual', signal: AbortSignal.timeout(18_000), ...options });
const canonical = (page) => page.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
const locs = xml => Array.from(xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g), match => match[1]);
const checks = [];

for (const path of [...manifest.routes.map(record => record.path), ...manifest.newRoutes, ...manifest.independent.filter(path => !path.endsWith('.xml'))]) {
  checks.push([path, async () => {
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /text\/html/);
    const page = await response.text();
    assert.equal(canonical(page), new URL(path, manifest.origin).href);
    assert(!/<meta\s+name="robots"\s+content="noindex/i.test(page));
  }]);
}

const redirects = [...manifest.redirects, ...manifest.redirects.map(rule => ({ ...rule, from: rule.from + '/' })),
  { from: '/acquisitions', to: '/acquisitions/', status: 308 },
  ...manifest.independent.filter(path => !path.endsWith('/') && !path.endsWith('.xml')).map(path => ({ from: path + '/', to: path, status: 308 })),
];
for (const { from, to, status } of redirects) {
  checks.push([from, async () => {
    const response = await request(`${from}?ref=preservation-check`);
    assert.equal(response.status, status);
    const destination = new URL(response.headers.get('location') ?? '', base);
    assert.equal(destination.pathname, to);
    assert.equal(destination.search, '?ref=preservation-check');
  }]);
}

for (const { path } of inventory.assets) {
  checks.push([path, async () => {
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.doesNotMatch(response.headers.get('content-type') ?? '', /text\/html/);
    await response.body?.cancel();
  }]);
}

for (const path of ['/pathflow-migration-missing-page/', '/lab/ecosystem/', '/lab/product-gallery/', '/preview/pathflow/']) {
  checks.push([path, async () => {
    const response = await request(path);
    assert.equal(response.status, 404);
    assert.match(await response.text(), /noindex/);
  }]);
}
for (const path of ['/acquisitions/pathflow-migration-missing-page/', '/acquisitions-future/']) {
  checks.push([path, async () => {
    const response = await request(path);
    assert.equal(response.status, 404);
    assert.match(response.headers.get('content-type') ?? '', /text\/plain/);
  }]);
}

checks.push(['/feed.xml', async () => {
  const response = await request('/feed.xml');
  assert.equal(response.status, 200);
  const feed = await response.text();
  for (const url of inventory.rss) assert(feed.includes(url), `RSS drops ${url}`);
}]);
checks.push(['/sitemap.xml', async () => {
  const response = await request('/sitemap.xml');
  assert.equal(response.status, 200);
  const children = locs(await response.text());
  assert.deepEqual(new Set(children.map(url => new URL(url).pathname)), new Set(['/sitemap-0.xml', '/acquisitions/sitemap.xml']));
  const visible = new Set();
  for (const url of children) {
    const sitemap = await request(new URL(url).pathname);
    assert.equal(sitemap.status, 200);
    for (const entry of locs(await sitemap.text())) {
      assert(!visible.has(entry), `Duplicate sitemap entry ${entry}`);
      visible.add(entry);
    }
  }
  for (const path of [...manifest.routes.map(record => record.path), ...manifest.newRoutes]) {
    assert(visible.has(new URL(path, manifest.origin).href), `Root sitemap index misses ${path}`);
  }
  for (const url of inventory.sitemaps.acquisitions) assert(visible.has(url), `Acquisitions sitemap drops ${url}`);
}]);
checks.push(['/robots.txt', async () => {
  const response = await request('/robots.txt');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /^Sitemap:\s*https:\/\/getpathflow\.com\/sitemap\.xml\s*$/m);
}]);

if (base.origin === manifest.origin) {
  for (const alias of ['http://getpathflow.com/', 'https://www.getpathflow.com/']) {
    checks.push([alias, async () => {
      const response = await request(alias);
      assert.equal(response.status, 301);
      assert.equal(response.headers.get('location'), `${manifest.origin}/`);
    }]);
  }
}

const failures = [];
const count = checks.length;
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let test = checks.shift(); test; test = checks.shift()) {
    const [path, check] = test;
    try { await check(); } catch (error) { failures.push(`${path} ${error.message}`); }
  }
}));
assert.equal(failures.length, 0, failures.join('\n'));
console.log(`Verified ${count} HTTP route, canonical, redirect, asset and discovery checks against ${base.origin}.`);
