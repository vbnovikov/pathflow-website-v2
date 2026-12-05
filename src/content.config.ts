import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const relationships = z.object({
  services: z.array(reference('services')),
  products: z.array(reference('products')),
  solutions: z.array(reference('solutions')),
  industries: z.array(reference('industries')),
  integrations: z.array(reference('integrations')),
  caseStudies: z.array(reference('caseStudies')),
  resources: z.array(reference('resources')),
}).partial().default({});

const editorial = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  canonical: z.string().regex(/^\/(?:[a-z0-9-]+\/)+$/),
  maturity: z.enum(['published', 'draft', 'experimental']),
  snapshot: z.string().regex(/^[a-z0-9-]+$/).optional(),
  archive: z.boolean().default(false),
  date: z.iso.date().optional(),
  image: z.object({
    src: z.string().startsWith('/images/'), alt: z.string().min(1),
    width: z.number().int().positive(), height: z.number().int().positive(),
  }).optional(),
  links: z.array(z.object({ label: z.string().min(1), url: z.url({ protocol: /^https$/ }) })).default([]),
  relationships,
});

const collection = (name: string) => defineCollection({
  loader: glob({ base: `./src/content/entries/${name}`, pattern: '*.md' }),
  schema: editorial,
});

const products = defineCollection({
  loader: file('src/content/products.json'),
  schema: z.object({
    name: z.string().min(1),
    purpose: z.string().min(1),
    description: z.string().min(1),
    maturity: z.enum(['published', 'draft', 'experimental']),
    availability: z.enum(['public', 'account-required', 'unverified']),
    destination: z.url({ protocol: /^https$/ }).optional(),
    directLink: z.boolean().optional(),
    source: z.url({ protocol: /^https$/ }).optional(),
    application: z.url({ protocol: /^https$/ }).optional(),
    pricing: z.url({ protocol: /^https$/ }).optional(),
    relationships,
    gallery: z.boolean(),
  }).refine(product => product.maturity !== 'published' ||
    (product.availability !== 'unverified' && product.destination && product.source),
  'Published products require a verified public destination and evidence.')
    .refine(product => !product.directLink || (product.maturity === 'published' && product.destination),
      'Direct product links require a published destination.'),
});

export const collections = {
  services: collection('services'),
  products,
  solutions: collection('solutions'),
  industries: collection('industries'),
  integrations: collection('integrations'),
  caseStudies: collection('case-studies'),
  resources: collection('resources'),
};
