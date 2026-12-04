import type { APIRoute } from 'astro';
import { getEditorial } from '../content/editorial';

export const GET: APIRoute = async () => {
  const { products } = await getEditorial();
  return Response.json({ products: products.map(({ id, data }) => ({
    id, name: data.name, description: data.description, purpose: data.purpose, availability: data.availability,
    url: data.destination, application: data.application, pricing: data.pricing, source: data.source,
  })) });
};
