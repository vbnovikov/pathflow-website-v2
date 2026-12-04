import { products } from '../scene/config';
import acquisitionsCover from './art/acquisitions.webp?url';
import dataloaderCover from './art/dataloader.webp?url';
import documentsCover from './art/documents.webp?url';
import conversationsCover from './art/conversations.webp?url';
import campaignsCover from './art/campaigns.webp?url';
import formsCover from './art/forms.webp?url';

export type Exhibit = {
  id: string;
  name: string;
  purpose: string;
  description: string;
  cover: string;
  ink: string;
  href?: string;
};

const treatments = {
  acquisitions: {
    cover: acquisitionsCover, ink: '#b8d7cf',
    description: 'Bring lead acquisition and follow-up into a single workflow, from the first inquiry to the next conversation.',
  },
  dataloader: {
    cover: dataloaderCover, ink: '#bed3ed',
    description: 'Move CRM data between systems and give the records your team relies on a clear path into their new home.',
  },
  documents: {
    cover: documentsCover, ink: '#e3d3bb',
    description: 'Collect, organize and route client documents as part of the work your team already does.',
  },
  conversations: {
    cover: conversationsCover, ink: '#e4bea9',
    description: 'Keep messages and customer context together so the next conversation can pick up where the last one ended.',
  },
  campaigns: {
    cover: campaignsCover, ink: '#d5c5e7',
    description: 'Plan campaigns and review their performance alongside the work they set in motion.',
  },
  forms: {
    cover: formsCover, ink: '#d0dac1',
    description: 'Collect structured information and route each request to the right place.',
  },
} satisfies Record<typeof products[number]['id'], Pick<Exhibit, 'cover' | 'ink' | 'description'>>;

export const exhibits: Exhibit[] = products.map(product => ({
  ...product,
  ...treatments[product.id],
  href: product.id === 'documents' ? 'https://getpathflow.com/solutions/documents/' : undefined,
}));
