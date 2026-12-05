const origin = 'https://getpathflow.com';

export const bookingUrl =
  'https://calendar.google.com/calendar/appointments/schedules/AcZssZ1ejTXovOc_jVNvzOBE3_I4SBrYLvGJ_SGHX65CWHUhVPBbd_p9EIkIRs-5G3LqODcJP_zHrt1D';

export const navigation = [
  { label: 'Solutions', anchor: '#solutions', path: '/solutions/' },
  { label: 'Work', anchor: '/work/', path: '/work/' },
  { label: 'Products', anchor: '#products', path: '/products/' },
  { label: 'Resources', anchor: '#resources', path: '/resources/' },
  { label: 'Company', anchor: '#company', path: '/#company' },
] as const;

export const capabilities = [
  {
    name: 'Website design & development',
    description: 'Design and build a site that makes your business easy to understand and act on. Connect it to the tools that handle inquiries, content and reporting.',
  },
  {
    name: 'Custom software engineering',
    description: 'Build customer portals, internal tools and APIs around the way your team and customers actually work.',
  },
  {
    name: 'Business process automation',
    description: 'Replace manual handoffs with workflows that route requests, assign tasks and make failures visible.',
  },
  {
    name: 'CRM implementation & integration',
    description: 'Set up pipelines, connect your lead sources and give your team the context to follow up.',
  },
  {
    name: 'Data engineering & migration',
    description: 'Map, clean and move business data across systems. Validate the records and relationships your team relies on before switching over.',
  },
] as const;

export const caseStudy = {
  name: 'Farm Financing Ontario',
  url: '/work/farm-financing-ontario/',
  website: 'https://farmfinancingontario.ca/',
  image: '/images/farm-financing-ontario.webp',
  description: 'Pathflow built a public website for farm and rural financing, with a secure intake workflow that sends financing inquiries directly to the CRM.',
  leadPath: [
    { name: 'Website', detail: 'The visitor completes a financing review form.' },
    { name: 'Validation', detail: 'A Cloudflare Worker checks the fields and verifies the Turnstile token.' },
    { name: 'CRM delivery', detail: 'Accepted inquiries reach Cashly CRM through a private webhook.' },
  ],
} as const;

export const articles = [
  {
    title: 'How to Connect Website Lead Forms Directly to a CRM',
    description: 'A pattern for validating submissions, protecting credentials and keeping lead delivery observable.',
    url: `${origin}/resources/connect-website-lead-forms-to-crm/`,
  },
  {
    title: 'Retries Can Make Failures Worse',
    description: 'What GitHub’s August outage teaches about designing retry budgets and queues.',
    url: `${origin}/resources/github-outage-retry-storm-workflow-design/`,
  },
  {
    title: 'What to Document Before an Automation Consultant Leaves',
    description: 'How to give the next maintainer enough context to run and troubleshoot a workflow.',
    url: `${origin}/resources/automation-consultant-handoff-documentation/`,
  },
] as const;

export const portfolioUrl = '/products/';
export const resourceUrl = '/resources/';
