export function auditPageMetadata(document: Document, route: string, social?: {
  image?: { width: number; height: number; type: string };
  omitOffers?: boolean;
}): string[];
