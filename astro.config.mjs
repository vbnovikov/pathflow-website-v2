import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
const localLab = {
  name: 'local-pathflow-labs',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command !== 'dev') return;
      injectRoute({ pattern: '/lab/ecosystem', entrypoint: './src/lab/ecosystem.astro' });
      injectRoute({ pattern: '/lab/product-gallery', entrypoint: './src/lab/product-gallery.astro' });
    },
  },
};
export default defineConfig({
  site: 'https://getpathflow.com',
  output: 'static',
  devToolbar: { enabled: false },
  integrations: [sitemap({
    filter: url => !/^\/(?:404|lab|preview|acquisitions)(?:[/.]|$)/.test(new URL(url).pathname),
    customSitemaps: ['https://getpathflow.com/sitemap-legacy.xml', 'https://getpathflow.com/acquisitions/sitemap.xml'],
  }), localLab],
});
