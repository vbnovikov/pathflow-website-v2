import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative as relativePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import inventory from '../docs/production-inventory.json' with { type: 'json' };
import manifest from '../migration/manifest.json' with { type: 'json' };
import products from '../src/content/products.json' with { type: 'json' };
import { handleMigrationRequest, routeFor } from '../migration/route-policy.mjs';

const { origin } = manifest;
const dist = new URL('../dist/', import.meta.url);
const read = path => readFile(new URL(path.replace(/^\//, ''), dist), 'utf8');
const absolute = path => new URL(path, origin).href;
const urls = text => Array.from(text.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g), match => match[1]);
const getTags = (html, type) => Array.from(html.matchAll(new RegExp(`<${type}\\b([^>]*)>`, 'gi')), ([, attributes]) =>
  Object.fromEntries(Array.from(attributes.matchAll(/([\w:-]+)="([^"]*)"/g), ([, name, value]) => [name, value.replaceAll('&amp;', '&')])));

const existing = new Set(inventory.sitemaps.flagship.map(url => new URL(url).pathname));
assert.equal(existing.size, manifest.routes.length, 'Every observed flagship sitemap entry has a manifest decision');
const local = new Set(manifest.newRoutes);
const legacy = new Set(manifest.legacyDiscovery);
for (const { path, action } of manifest.routes) {
  assert(existing.delete(path), `Unknown or duplicate legacy path ${path}`);
  assert(['preserve', 'migrate', 'retain-legacy'].includes(action));
  const retained = action === 'retain-legacy';
  assert.equal(routeFor(path).owner, retained ? 'legacy' : 'flagship', path);
  (retained ? legacy : local).add(path);
}
assert.equal(existing.size, 0);
const ownedByAcquisitions = new Set(manifest.independent);
for (const path of [...ownedByAcquisitions, '/acquisitions', '/acquisitions/assets/future.js', '/acquisitions-future/']) {
  assert.equal(routeFor(path).owner, 'acquisitions', path);
}
assert.deepEqual([...ownedByAcquisitions].sort(), [...inventory.sitemaps.acquisitions.map(url => new URL(url).pathname), '/acquisitions/sitemap.xml'].sort());

for (const { from, to, status } of manifest.redirects) {
  assert([301, 308].includes(status) && (local.has(to) || legacy.has(to)), `Invalid redirect ${from}`);
  assert(!local.has(from) && !legacy.has(from) && !ownedByAcquisitions.has(from), `Redirect shadows a canonical ${from}`);
  for (const variant of [from, `${from}/`]) {
    const response = handleMigrationRequest(new Request(`${origin}${variant}?ref=validation`), {});
    assert.equal(response.status, status);
    assert.equal(response.headers.get('location'), `${origin}${to}?ref=validation`);
  }
}
for (const path of [...local, ...legacy].filter(path => path !== '/' && path.endsWith('/'))) {
  assert.deepEqual(routeFor(path.slice(0, -1)), { status: 308, to: path });
  assert.deepEqual(routeFor(path + 'index.html'), { status: 308, to: path });
}
for (const path of manifest.legacyAssets) assert.equal(routeFor(new URL(path, origin).pathname).owner, 'legacy', path);
assert.equal(routeFor('/assets/future.css').owner, 'legacy');

const files = (await readdir(dist, { recursive: true, withFileTypes: true })).filter(item => item.isFile())
  .map(file => relativePath(fileURLToPath(dist), join(file.parentPath, file.name)));
const relative = new Set(files.map(path => '/' + path.replaceAll('\\', '/').replace(/^\/+/, '')));
assert(![...relative].some(path => /^\/(?:lab|preview)(?:\/|$)/.test(path) ||
  [...manifest.reservedPrefixes, ...manifest.legacyAssetPrefixes].some(prefix => path.startsWith(prefix))),
'The production build contains a private or separately owned route');

const productionPages = new Set([...relative].filter(path => path.endsWith('/index.html')).map(path => path.slice(0, -'index.html'.length)));
assert.deepEqual(productionPages, local, 'The generated pages must match the migration manifest');
assert.equal((await read('/404.html')).includes('noindex,follow'), true);
assert.deepEqual(new Set(urls(await read('/sitemap-0.xml'))), new Set([...local].map(absolute)), 'Flagship sitemap lists exactly the indexable pages');
assert.deepEqual(new Set(urls(await read('/sitemap-legacy.xml'))), new Set([...legacy].filter(path => path.endsWith('/')).map(absolute)), 'Retained canonical URLs stay discoverable');
const sitemapChildren = new Set(['/sitemap-0.xml', '/sitemap-legacy.xml', '/acquisitions/sitemap.xml'].map(absolute));
for (const path of ['/sitemap.xml', '/sitemap-index.xml']) assert.deepEqual(new Set(urls(await read(path))), sitemapChildren);
assert.match(await read('/robots.txt'), /Sitemap: https:\/\/getpathflow\.com\/sitemap\.xml/);

const pages = new Map(await Promise.all([...local].map(async path => [path, await read(`${path}index.html`)])));
for (const fragment of manifest.homepageFragments) assert(pages.get('/').includes(`id="${fragment}"`), `Homepage drops #${fragment}`);
const titles = new Set();
const descriptions = new Set();
for (const [path, html] of pages) {
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1]?.trim();
  const meta = Object.fromEntries(getTags(html, 'meta').map(tag => [tag.name ?? tag.property, tag.content]));
  const canonicals = getTags(html, 'link').filter(link => link.rel === 'canonical').map(link => link.href);
  assert.deepEqual(canonicals, [absolute(path)], `${path} must declare one absolute canonical URL`);
  assert(title && !titles.has(title), `${path} has a missing or duplicate title`);
  assert(meta.description && !descriptions.has(meta.description), `${path} has a missing or duplicate description`);
  titles.add(title);
  descriptions.add(meta.description);
  assert.equal(meta.robots, 'index,follow', path);
  assert.equal(meta['og:url'], absolute(path), path);
  for (const name of ['og:title', 'og:description', 'og:image', 'og:image:alt', 'twitter:card']) assert(meta[name], `${path} missing ${name}`);
  const socialImage = new URL(meta['og:image']);
  assert.equal(socialImage.origin, origin, path);
  assert(relative.has(socialImage.pathname), `${path} refers to a missing social image`);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${path} needs one page heading`);
  assert(html.includes('<main id="main"'), `${path} needs a main landmark`);
  for (const img of getTags(html, 'img')) assert('alt' in img, `${path}: image is missing an alt attribute`);

  const scripts = Array.from(html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs), ([, json]) => JSON.parse(json));
  assert.equal(scripts.length, 1, `${path} needs a single structured data graph`);
  const graph = scripts[0]['@graph'];
  assert(scripts[0]['@context'] === 'https://schema.org' && graph.every(node => node['@type'] && node['@id']), path);
  assert(graph.some(node => node['@type'] === 'Organization' && node.name === 'Pathflow'), path);
  assert(graph.some(node => node['@id'] === `${absolute(path)}#webpage` && node.url === absolute(path)), path);
  if (path !== '/') {
    const trail = graph.find(node => node['@type'] === 'BreadcrumbList')?.itemListElement;
    assert(trail?.length > 1 && trail.at(-1)?.item === absolute(path), `${path} needs a valid breadcrumb trail`);
    trail.forEach(({ position, item }, index) => assert(position === index + 1 && local.has(new URL(item).pathname), `${path} has an invalid breadcrumb item`));
    assert(!/<canvas\b|data-cinema|data-gallery-stage/.test(html), `${path} loads a heavyweight homepage scene`);
    assert(Buffer.byteLength(html) < 65_536, `${path} exceeds the internal page HTML budget`);
  }

  for (const { href } of getTags(html, 'a')) {
    if (!href) continue;
    const url = new URL(href, absolute(path));
    if (url.origin !== origin) continue;
    const { pathname } = url;
    assert(local.has(pathname) || legacy.has(pathname) || ownedByAcquisitions.has(pathname) || relative.has(pathname), `${path} links to missing ${href}`);
    if (url.hash && pages.has(pathname)) {
      const id = decodeURIComponent(url.hash.slice(1));
      assert(pages.get(pathname).includes(`id="${id}"`), `${path} links to missing fragment ${href}`);
    }
  }
}

const publishedProducts = products.filter(product => product.maturity === 'published');
assert.equal(products.length, new Set(products.map(product => product.id)).size, 'Product IDs must be unique');
const catalogue = JSON.parse(await read('/products.json')).products;
assert.deepEqual(new Set(catalogue.map(product => product.id)), new Set(publishedProducts.map(product => product.id)));
assert.equal(catalogue.find(product => product.id === 'acquisitions').url, absolute('/acquisitions/'));
const llms = await read('/llms.txt');
for (const product of publishedProducts) assert(llms.includes(product.destination), `llms.txt omits ${product.id}`);
for (const product of products.filter(product => product.maturity !== 'published')) assert(!llms.includes(`[${product.name}]`), `llms.txt lists ${product.id}`);
assert((await stat(new URL('404.html', dist))).isFile());
console.log(`Validated ${pages.size} static pages, ${legacy.size} retained paths, ${manifest.redirects.length} aliases and the Acquisitions boundary.`);
