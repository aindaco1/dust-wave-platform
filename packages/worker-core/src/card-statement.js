import './card-statement-browser.js';
import { fetchProviderResponse } from './provider-response.js';
import { DEFAULT_STRIPE_API_VERSION } from './stripe.js';

export const { normalizeCardSuffix, suggestCardName, cardStatementSettings, guaranteedLength } =
  globalThis.DustWaveCardStatement;

// Opt in at the point of charge. Leave setup-only requests and other projects alone.
export function cardStatementFields(value) {
  const suffix = normalizeCardSuffix(value);
  return suffix ? { statement_descriptor_suffix: suffix } : {};
}

// Only for an authorized editor. Never cache by product, log account data or
// put a provider lookup on the checkout path.
export async function readCardPrefix(secret, {
  stripeVersion = DEFAULT_STRIPE_API_VERSION, fetchImplementation = globalThis.fetch
} = {}) {
  if (!secret) return '';
  try {
    return await fetchProviderResponse('https://api.stripe.com/v1/account', {
      method: 'GET',
      headers: { Authorization: `Bearer ${secret}`, 'Stripe-Version': stripeVersion }
    }, 1500, fetchImplementation, async response => {
      if (!response.ok) return '';
      const { settings } = await response.json();
      const prefix = settings?.card_payments?.statement_descriptor_prefix || settings?.payments?.statement_descriptor;
      return typeof prefix === 'string' && prefix.trim().length >= 2 ? prefix.trim().slice(0, 10) : '';
    });
  } catch {
    return '';
  }
}
