import assert from 'node:assert/strict';
import test from 'node:test';
import { assertAppIntentPreview, assertNewAppIntentTools } from '@dustwave/test-core/app-intents';

const tool = 'com.apple.link.systemProtocol.ToolIntent';
function pair() {
  const action = identifier => ({
    identifier, parameters: [], availabilityAnnotations: {}, openAppWhenRun: true,
    authenticationPolicy: 0, supportedModes: 1, systemProtocols: [],
    systemProtocolMetadata: [], systemProtocolMetadataV2: [],
  });
  const standard = {
    version: 1, actions: { Show: action('Show'), Count: action('Count') },
    autoShortcuts: [{ actionIdentifier: 'Show', phraseTemplates: [{ key: 'Show' }] }],
    entities: {}, enums: [],
  };
  const preview = structuredClone(standard);
  Object.assign(preview.actions.Show, {
    systemProtocols: [tool],
    systemProtocolMetadata: [tool, { empty: {} }],
    systemProtocolMetadataV2: [tool, { empty: {} }],
  });
  return { standard, preview, toolIDs: ['Show'] };
}

test('accepts only the approved tool annotations without mutating either inventory', () => {
  const input = pair();
  assertAppIntentPreview(input);
  assert.deepEqual(input, pair());
});

test('requires explicit unique tools covering every shortcut and no standard tools', () => {
  const input = pair();
  for (const toolIDs of [[], ['Count'], ['Show', 'Show'], ['Show', 'Unknown'], ['Show', 'Count']]) {
    assert.throws(() => assertAppIntentPreview({ ...input, toolIDs }));
  }
  assert.throws(() => assertAppIntentPreview({ ...input, standard: input.preview }));
  input.standard.autoShortcuts.push({ actionIdentifier: 'Count', phraseTemplates: [{ key: 'Count' }] });
  input.preview.autoShortcuts = structuredClone(input.standard.autoShortcuts);
  assert.throws(() => assertAppIntentPreview(input), /shortcut/i);
});

test('fails closed for unknown format, ambiguous action identity and malformed protocol data', () => {
  for (const corrupt of [
    d => { d.version = 2; }, d => { delete d.entities; }, d => { delete d.actions.Count.parameters; },
    d => { d.actions.Show.identifier = 'Other'; }, d => { d.actions = {}; },
    d => { d.actions.Show.systemProtocolMetadata = ['malformed']; },
    d => { d.autoShortcuts[0].phraseTemplates = []; },
  ]) {
    const input = pair();
    corrupt(input.standard);
    corrupt(input.preview);
    assert.throws(() => assertAppIntentPreview(input));
  }
});

test('detects drift beyond the tool markers, including a missing marker in one representation', () => {
  for (const change of [
    d => { delete d.actions.Count; }, d => { d.actions.Show.openAppWhenRun = false; },
    d => { d.actions.Count.supportedModes = 2; }, d => { d.actions.Show.authenticationPolicy = 2; },
    d => { d.actions.Show.availabilityAnnotations.macOS = '27.3'; },
    d => { d.actions.Show.parameters.push({ name: 'field' }); },
    d => { d.actions.Show.systemProtocolMetadataV2 = []; },
    d => { d.actions.Show.systemProtocols.push(tool); },
    d => { d.autoShortcuts[0].phraseTemplates[0].key = 'Changed'; },
    d => { d.entities.Other = {}; }, d => { d.enums.push({ identifier: 'Mode' }); },
  ]) {
    const input = pair();
    change(input.preview);
    assert.throws(() => assertAppIntentPreview(input));
  }
});

test('first tools require a 27.3 introduction and explicit coverage of the entire new inventory', () => {
  const { preview, toolIDs } = pair();
  delete preview.actions.Count;
  preview.autoShortcuts = [];
  preview.actions.Show.isDiscoverable = true;
  const mac = { introducedVersion: '27.3' };
  preview.actions.Show.availabilityAnnotations.LNPlatformNameMACOS = mac;
  const verify = () => assertNewAppIntentTools({ preview, toolIDs });
  verify();
  for (const introducedVersion of ['27.2', '13.0', '*', undefined]) {
    mac.introducedVersion = introducedVersion;
    assert.throws(verify);
  }
  mac.introducedVersion = '27.3';
  for (const toolIDs of [[], ['Missing'], ['Show', 'Show'], ['Show', 'Unknown']]) {
    assert.throws(() => assertNewAppIntentTools({ preview, toolIDs }));
  }
  preview.actions.Show.systemProtocols = [];
  assert.throws(verify);
});

test('mixed previews require explicit, new, gated tools alongside exact shortcut parity', () => {
  const input = { ...pair(), additionalToolIDs: ['Marker'] };
  const marker = input.preview.actions.Marker = {
    ...structuredClone(input.preview.actions.Show), identifier: 'Marker', isDiscoverable: true,
    availabilityAnnotations: { LNPlatformNameMACOS: { introducedVersion: '27.3' } },
  };
  assertAppIntentPreview(input);
  for (const additionalToolIDs of [[], ['Show'], ['Marker', 'Marker'], ['Unknown']]) {
    assert.throws(() => assertAppIntentPreview({ ...input, additionalToolIDs }));
  }
  marker.availabilityAnnotations.LNPlatformNameMACOS.introducedVersion = '26.0';
  assert.throws(() => assertAppIntentPreview(input));
  marker.availabilityAnnotations.LNPlatformNameMACOS.introducedVersion = '27.3';
  input.preview.autoShortcuts[0].actionIdentifier = 'Marker';
  assert.throws(() => assertAppIntentPreview(input));
});
