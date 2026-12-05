import type { ImageMetadata } from 'astro';
import debtShield from '../assets/clients/debt-shield-canada.webp';
import glenforest from '../assets/clients/glenforest-capital.webp';
import homeFinancing from '../assets/clients/home-financing-solution.webp';
import farmFinancing from '../assets/clients/farm-financing-ontario.webp';
import canadaFreedom from '../assets/clients/canada-freedom-financial-centre.webp';
import peakScale from '../assets/clients/peak-scale-marketing.webp';
import tlc from '../assets/clients/tlc-credit-and-debt-help.webp';
import tavio from '../assets/clients/tavio-kitchen.webp';
import cashly from '../assets/clients/cashly.webp';
import { caseStudy } from './homepage';

type ClientEntry = {
  name: string;
  relationship: 'client' | 'project' | 'past-project' | 'integration-partner' | 'past-integration';
  opticalWidth: number;
  caseStudyUrl?: string;
  websiteUrl?: string;
};

export type ApprovedClient = ClientEntry & { approved: true; logo: ImageMetadata };
type PendingClient = ClientEntry & { approved: false; logo: string };

const clientManifest: readonly (ApprovedClient | PendingClient)[] = [
  { name: 'Debt Shield Canada', logo: debtShield, relationship: 'project', approved: true, opticalWidth: 72 },
  { name: 'Glenforest Capital', logo: glenforest, relationship: 'project', approved: true, opticalWidth: 238 },
  { name: 'Home Financing Solution', logo: homeFinancing, relationship: 'project', approved: true, opticalWidth: 146 },
  {
    name: caseStudy.name, logo: farmFinancing, relationship: 'past-project', approved: true,
    opticalWidth: 115, caseStudyUrl: caseStudy.url, websiteUrl: caseStudy.website,
  },
  { name: 'Canada Freedom Financial Centre', logo: canadaFreedom, relationship: 'project', approved: true, opticalWidth: 176 },
  { name: 'Peak Scale Marketing', logo: peakScale, relationship: 'project', approved: true, opticalWidth: 197 },
  { name: 'TLC Credit & Debt Help', logo: tlc, relationship: 'project', approved: true, opticalWidth: 196 },
  { name: 'Tavio Kitchen', logo: tavio, relationship: 'project', approved: true, opticalWidth: 120 },
  {
    name: 'Cashly', logo: cashly, relationship: 'past-integration', approved: true, opticalWidth: 142,
  },
];

export const approvedClients = clientManifest.filter((entry): entry is ApprovedClient => entry.approved);
