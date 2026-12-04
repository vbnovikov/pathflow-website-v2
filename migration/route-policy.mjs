import manifest from './manifest.json' with { type: 'json' };

const existing = new Map(manifest.routes.map(({ path, action }) => [path, action]));
const newRoutes = new Set(manifest.newRoutes);
const aliases = new Map(manifest.redirects.map(rule => [rule.from, rule]));
const retained = new Set([...manifest.legacyDiscovery, ...manifest.legacyAssets.map(path => path.split('?')[0])]);

export function routeFor(pathname) {
  if (manifest.reservedPrefixes.some(prefix => pathname.startsWith(prefix))) return { owner: 'acquisitions' };

  const rule = aliases.get(pathname === '/' ? '/' : pathname.replace(/\/$/, ''));
  if (rule) return { status: rule.status, to: rule.to };

  const clean = pathname.replace(/\/index\.html$/, '/');
  const directory = clean.endsWith('/') ? clean : `${clean}/`;
  const action = existing.get(directory);
  if (action || newRoutes.has(directory)) {
    if (pathname !== directory) return { status: 308, to: directory };
    return { owner: action === 'retain-legacy' ? 'legacy' : 'flagship' };
  }
  return { owner: retained.has(pathname) || manifest.legacyAssetPrefixes.some(prefix => pathname.startsWith(prefix)) ? 'legacy' : 'flagship' };
}

// Hosting supplies the origins. Each callback must return the upstream response, including its status.
export function handleMigrationRequest(request, origins) {
  const url = new URL(request.url);
  const route = routeFor(url.pathname);
  if ('to' in route) return Response.redirect(new URL(route.to + url.search, url), route.status);
  return origins[route.owner](request);
}
