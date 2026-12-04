import { handleMigrationRequest } from './route-policy.mjs';

const apex = 'https://getpathflow.com';

function forwardPublicFile(request, origin) {
  const path = new URL(request.url);
  const upstream = new URL(origin);
  upstream.pathname = upstream.pathname.replace(/\/$/, '') + path.pathname;
  upstream.search = path.search;
  return fetch(upstream, { method: request.method, redirect: 'manual' });
}

async function serveFlagship(request, origin) {
  const response = await forwardPublicFile(request, origin);
  if (response.status !== 404) return response;
  // Pages may select the account's default 404 on a project URL. Serve the flagship error document with the original status.
  await response.body?.cancel();
  const error = await forwardPublicFile(new Request(`${apex}/404.html`, { method: request.method }), origin);
  return new Response(error.body, {
    status: 404,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, follow' },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const preview = url.origin !== apex;
    try {
      const legacy = current => preview ? forwardPublicFile(current, apex) : fetch(current, { redirect: 'manual' });
      const acquisitions = current => env.ACQUISITIONS.fetch(current);
      const isRead = request.method === 'GET' || request.method === 'HEAD';
      const response = !isRead && !preview && !url.pathname.startsWith('/acquisitions')
        ? await legacy(request)
        : !isRead && preview
          ? new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
          : await handleMigrationRequest(request, { flagship: current => serveFlagship(current, env.FLAGSHIP_URL), legacy, acquisitions });

      if (!preview) return response;
      const result = new Response(response.body, response);
      result.headers.set('X-Robots-Tag', 'noindex, nofollow');
      result.headers.set('Cache-Control', 'private, no-store');
      return result;
    } catch (error) {
      console.error(JSON.stringify({ event: 'pathflow_upstream_failure', path: url.pathname, preview, message: String(error) }));
      return new Response('The Pathflow website is temporarily unavailable.', {
        status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
  },
};
