import { getCollection, type CollectionEntry } from 'astro:content';

export const origin = 'https://getpathflow.com';
export const sections = {
  services: { path: '/services/', title: 'Services', listing: 'Web and software services', description: 'Website design, software engineering, automation and CRM integration for the systems your business relies on.' },
  solutions: { path: '/solutions/', title: 'Solutions', listing: 'Business and consultant solutions', description: 'Explore how Pathflow connects lead intake, client systems, document workflows and project handoffs.' },
  industries: { path: '/industries/', title: 'Industries', listing: 'Industry experience', description: 'Explore sectors where Pathflow has documented work and implementation experience.' },
  integrations: { path: '/integrations/', title: 'Integrations', listing: 'Supported integrations', description: 'See what Pathflow connects, what access each integration needs and how the handoff is verified.' },
  caseStudies: { path: '/work/', title: 'Work', listing: 'Selected projects', description: 'Selected Pathflow projects, with a record of how the website and connected systems were delivered.' },
  resources: { path: '/resources/', title: 'Engineering journal', listing: 'Published articles', description: 'Published Pathflow guides and field notes on automation, CRM, deployment and client delivery.' },
} as const;

export type EditorialCollection = keyof typeof sections;
export type EditorialEntry = CollectionEntry<EditorialCollection>;
export type ProductEntry = CollectionEntry<'products'>;
export const editorialCollections = Object.keys(sections) as EditorialCollection[];
export const portfolio = {
  path: '/products/', title: 'Pathflow products',
  description: 'Software for lead follow-up, client document workflows and the systems behind consulting work.',
} as const;

export const absolute = (path: string) => new URL(path, origin).href;
const snapshots = import.meta.glob<string>('./published/*.html', { eager: true, query: '?raw', import: 'default' });
export const editorialSnapshot = (entry: EditorialEntry) => entry.data.snapshot && snapshots[`./published/${entry.data.snapshot}.html`];

export function productHref(url: string) {
  const destination = new URL(url);
  if (destination.origin === origin && ['/solutions/documents/', '/platform/'].includes(destination.pathname)) {
    return destination.pathname;
  }
  return destination.href;
}

export async function getEditorial() {
  const entries = (await Promise.all(editorialCollections.map(collection => getCollection(collection)))).flat();
  const products = await getCollection('products');
  const records = [...entries, ...products];
  const index = new Map(records.map(record => [`${record.collection}:${record.id}`, record]));
  const paths = new Set<string>(['/', portfolio.path, ...Object.values(sections).map(section => section.path)]);

  for (const entry of entries) {
    const path = entry.data.canonical;
    if (path.startsWith('/acquisitions') || /^\/(?:lab|preview)(?:\/|$)/.test(path) || paths.has(path)) {
      throw new Error(`Reserved or duplicate editorial route ${path}`);
    }
    paths.add(path);
    if (entry.data.maturity === 'published' && !entry.body?.trim() && !editorialSnapshot(entry)) {
      throw new Error(`Published page ${path} requires editorial content.`);
    }
  }

  for (const record of records) {
    for (const ref of Object.values(record.data.relationships ?? {}).flat()) {
      const target = index.get(`${ref.collection}:${ref.id}`);
      if (!target || target === record) {
        throw new Error(`${record.collection}:${record.id} has an invalid relationship to ${ref.collection}:${ref.id}`);
      }
      if (record.data.maturity === 'published' && target.data.maturity !== 'published') {
        throw new Error(`Published record ${record.id} references unpublished record ${ref.id}`);
      }
    }
  }

  return {
    published: entries.filter(entry => entry.data.maturity === 'published'),
    products: products.filter(product => product.data.maturity === 'published'),
    related(record: EditorialEntry | ProductEntry) {
      return Object.values(record.data.relationships ?? {}).flat().map(ref => index.get(`${ref.collection}:${ref.id}`)!);
    },
  };
}
