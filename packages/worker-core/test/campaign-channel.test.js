import assert from 'node:assert/strict';
import test from 'node:test';
import { campaignChannel } from '@dustwave/worker-core/campaign-channel';

test('groups explicit media without exposing arbitrary tags or inferring direct traffic', () => {
  for (const [medium, channel] of [
    [' Newsletter ', 'email'], ['email', 'email'], ['SOCIAL-MEDIA', 'social'],
    ['organic', 'organic_search'], ['paid-social', 'paid'], ['cpc', 'paid'],
    ['partner', 'referral'], ['referral', 'referral'], ['local-poster', 'other'],
    ['__proto__', 'other'], [null, 'untagged'], ['none', 'untagged'], ['', 'untagged']
  ]) assert.equal(campaignChannel(medium), channel);
});
