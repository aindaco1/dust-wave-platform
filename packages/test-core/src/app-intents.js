import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';

const tool = 'com.apple.link.systemProtocol.ToolIntent';
const metadataFields = ['systemProtocolMetadata', 'systemProtocolMetadataV2'];
const dictionary = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const name = value => typeof value === 'string' && value.trim().length > 0;

// Xcode 27.3 writes protocol metadata as alternating identifiers and payloads.
// Reject format changes instead of guessing which fields the compiler dropped.
function validate(data) {
  assert.ok(data?.version === 1 && dictionary(data.actions) && dictionary(data.entities)
    && Array.isArray(data.enums) && Array.isArray(data.autoShortcuts), 'Unsupported App Intents metadata');
  for (const [id, action] of Object.entries(data.actions)) {
    assert.ok(name(id) && id === action?.identifier && Array.isArray(action.parameters)
      && dictionary(action.availabilityAnnotations) && typeof action.openAppWhenRun === 'boolean'
      && Number.isInteger(action.authenticationPolicy) && Number.isInteger(action.supportedModes)
      && Array.isArray(action.systemProtocols) && action.systemProtocols.every(name), 'Malformed action');
    for (const field of metadataFields) {
      const pairs = action[field];
      assert.ok(Array.isArray(pairs) && pairs.length % 2 === 0
        && pairs.every((value, i) => i % 2 ? dictionary(value) : name(value)), 'Malformed protocol metadata');
    }
  }
  for (const shortcut of data.autoShortcuts) {
    assert.ok(name(shortcut?.actionIdentifier) && Object.hasOwn(data.actions, shortcut.actionIdentifier)
      && Array.isArray(shortcut.phraseTemplates) && shortcut.phraseTemplates.length > 0
      && shortcut.phraseTemplates.every(phrase => name(phrase?.key)), 'Malformed app shortcut');
  }
}

function checkIDs(toolIDs) {
  assert.ok(Array.isArray(toolIDs) && toolIDs.length && toolIDs.every(name)
    && new Set(toolIDs).size === toolIDs.length, 'Provide a nonempty list of unique tool identifiers');
}

/** Compare parsed, same-toolchain extracts. Allow only explicit promotions and gated additions. */
export function assertAppIntentPreview({ standard, preview, toolIDs, additionalToolIDs = [] }) {
  validate(standard);
  validate(preview);
  checkIDs(toolIDs);
  for (const id of toolIDs) {
    assert.ok(Object.hasOwn(standard.actions, id), 'Unknown tool identifier');
  }
  for (const shortcut of standard.autoShortcuts) {
    assert.ok(toolIDs.includes(shortcut.actionIdentifier), 'A shortcut is missing Siri tool coverage');
  }

  const expected = structuredClone(standard);
  for (const [id, action] of Object.entries(expected.actions)) {
    assert.ok(!action.systemProtocols.includes(tool) && metadataFields.every(key => !action[key].includes(tool)),
      'Standard build already contains a Siri tool');
    if (toolIDs.includes(id)) {
      action.systemProtocols.push(tool);
      for (const key of metadataFields) action[key].push(tool, { empty: {} });
    }
    assert.ok(isDeepStrictEqual(action, preview.actions[id]), `App Intent changed or tool marker mismatch: ${id}`);
  }
  assert.ok(Array.isArray(additionalToolIDs));
  if (additionalToolIDs.length) {
    checkIDs(additionalToolIDs);
    const additions = {};
    for (const id of additionalToolIDs) {
      assert.ok(!Object.hasOwn(standard.actions, id) && Object.hasOwn(preview.actions, id),
        'Additional tools must be new actions');
      Object.defineProperty(additions, id, { value: preview.actions[id], enumerable: true });
    }
    assertNewAppIntentTools({ preview: { ...preview, actions: additions, autoShortcuts: [] },
      toolIDs: additionalToolIDs });
    expected.actions = { ...expected.actions, ...additions };
  }
  assert.ok(isDeepStrictEqual(expected, preview), 'App Intents inventory, shortcuts or shared metadata changed');
}

/** Strict first-adoption check for an app that previously declared no App Intents. */
export function assertNewAppIntentTools({ preview, toolIDs }) {
  validate(preview);
  checkIDs(toolIDs);
  assert.ok(preview.autoShortcuts.length === 0 && Object.keys(preview.actions).length === toolIDs.length,
    'Unexpected App Intents or shortcuts in a tools-only preview');
  for (const id of toolIDs) {
    assert.ok(Object.hasOwn(preview.actions, id), 'Unknown tool identifier');
    const action = preview.actions[id];
    assert.ok(action.availabilityAnnotations.LNPlatformNameMACOS?.introducedVersion === '27.3',
      `Expected macOS 27.3 introduction: ${id}`);
    assert.ok(action.isDiscoverable === true && isDeepStrictEqual(action.systemProtocols, [tool])
      && metadataFields.every(key => isDeepStrictEqual(action[key], [tool, { empty: {} }])),
      `Expected a discoverable Siri tool: ${id}`);
  }
}
