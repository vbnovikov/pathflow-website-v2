import type { APIRoute } from 'astro';
import { absolute, getEditorial } from '../content/editorial';

export const GET: APIRoute = async () => {
  const { products } = await getEditorial();
  const listing = products.flatMap(({ data }) => data.destination ? [
    `- [${data.name}](${data.destination}): ${data.description}${data.availability === 'account-required' ? ' A Pathflow account is required.' : ''}`,
  ] : []);
  return new Response([
    '# Pathflow', '',
    '> Pathflow designs websites and builds connected software, business automations, CRM integrations and data migrations.', '',
    '## Company and services', '',
    `- [Pathflow homepage](${absolute('/')})`,
    `- [Services](${absolute('/services/')}): Website design, custom applications, business automation, CRM and lead intake.`,
    `- [Integrations](${absolute('/integrations/')}): Supported setup, account access and verification.`,
    `- [Farm Financing Ontario case study](${absolute('/work/farm-financing-ontario/')}): Website, verified intake, CRM delivery and release process.`,
    `- [Engineering journal](${absolute('/resources/')}): Published guides and field notes.`,
    '- [Contact Pathflow](mailto:vladimir@getpathflow.com)', '',
    '## Products', '',
    ...listing,
    `- [Product catalogue as JSON](${absolute('/products.json')})`,
    '', '## Optional', '',
    `- [Pathflow MCP](${absolute('/platform/mcp/')}): Existing product information.`, '',
  ].join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
