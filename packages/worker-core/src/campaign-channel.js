// Use the explicitly tagged medium on a transaction. Referrers and visitor IDs are unnecessary.
export function campaignChannel(medium) {
  switch (String(medium ?? '').trim().toLowerCase().replaceAll('-', '_')) {
    case 'email':
    case 'newsletter':
      return 'email';
    case 'social':
    case 'organic_social':
    case 'social_media':
      return 'social';
    case 'cpc':
    case 'ppc':
    case 'paid':
    case 'paidsearch':
    case 'paid_search':
    case 'paid_social':
    case 'social_ads':
    case 'display':
    case 'banner':
    case 'programmatic':
      return 'paid';
    case 'organic':
    case 'organic_search':
      return 'organic_search';
    case 'affiliate':
    case 'partner':
    case 'referral':
      return 'referral';
    case '':
    case 'none':
    case '(none)':
      return 'untagged';
    default:
      return 'other';
  }
}
