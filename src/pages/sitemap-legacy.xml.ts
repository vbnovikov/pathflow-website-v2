import type { APIRoute } from 'astro';
import { absolute } from '../content/editorial';
import migration from '../../migration/manifest.json';

export const GET: APIRoute = () => {
  const paths = migration.routes.filter(({ action }) => action === 'retain-legacy').map(({ path }) => path);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(path => `  <url><loc>${absolute(path)}</loc></url>`).join('\n')}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
