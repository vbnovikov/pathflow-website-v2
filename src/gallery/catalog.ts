import products from '../content/products.json';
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
  directHref?: string;
};

const treatments = {
  acquisitions: { cover: acquisitionsCover, ink: '#b8d7cf' },
  dataloader: { cover: dataloaderCover, ink: '#bed3ed' },
  documents: { cover: documentsCover, ink: '#e3d3bb' },
  conversations: { cover: conversationsCover, ink: '#e4bea9' },
  campaigns: { cover: campaignsCover, ink: '#d5c5e7' },
  forms: { cover: formsCover, ink: '#d0dac1' },
} satisfies Record<string, Pick<Exhibit, 'cover' | 'ink'>>;

export const exhibits: Exhibit[] = products.filter(product => product.gallery).map(product => {
  const artwork = treatments[product.id as keyof typeof treatments];
  if (!artwork) throw new Error(`Missing gallery artwork for ${product.id}`);
  const { id, name, purpose, description, destination, directLink } = product;
  return { id, name, purpose, description, ...artwork, href: destination, directHref: directLink ? destination : undefined };
});
