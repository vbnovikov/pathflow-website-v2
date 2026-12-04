import type { APIRoute } from 'astro';
import { absolute } from '../content/editorial';

export const GET: APIRoute = () => {
  const children = ['/sitemap-0.xml', '/sitemap-legacy.xml', '/acquisitions/sitemap.xml'];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${children.map(path => `  <sitemap><loc>${absolute(path)}</loc></sitemap>`).join('\n')}\n</sitemapindex>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
