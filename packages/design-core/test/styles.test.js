import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

const PACKAGE_URL = new URL("../package.json", import.meta.url);

const EXPECTED_EXPORTS = {
  "./styles/select-caret": "./styles/_select-caret.scss",
  "./styles/admin-editor": "./styles/_admin-editor.scss",
  "./styles/base": "./styles/_base.scss",
  "./styles/buttons": "./styles/_buttons.scss",
  "./styles/content-blocks": "./styles/_content-blocks.scss",
  "./styles/forms": "./styles/_forms.scss",
  "./styles/layout": "./styles/_layout.scss",
  "./styles/mixins": "./styles/_mixins.scss",
  "./styles/modal": "./styles/_modal.scss",
  "./styles/utilities": "./styles/_utilities.scss",
};

// Reviewed Pool/Store sources. The forms migration adds the mobile text-size
// floor; Store's compiled-CSS browser suite exercises its cascade and touch widths.
const CHARACTERIZED_SOURCE_HASHES = {
  "./styles/_base.scss": "32b964196dbd7ece574282363283598fe8b1be9be8da71b043d797155681baf2",
  "./styles/_buttons.scss": "c55ababeb7b59fe7681cc6253f065486a9af38ffde5df83f9513f4c6dc331376",
  "./styles/_content-blocks.scss": "3471e790fbbb8a876eafcd19fa30e58ba84cf8b3117ce292e18add26b92a65ae",
  "./styles/_forms.scss": "52df440b11e11f9607ab28f7e169025f9e83ec591ec2eae98ca444fc6ec7bac1",
  "./styles/_modal.scss": "acafba288f19bd077d01e89e48c8493f79d51887578c84cc3641f5a670abe348",
  "./styles/_utilities.scss": "304007281576dadc701b3ac2dec095111cc3435e44f074104f2144a97119ef02",
};

test("exports only the characterized Sass component surface", async () => {
  const packageJson = JSON.parse(await readFile(PACKAGE_URL, "utf8"));

  assert.deepEqual(packageJson.exports, EXPECTED_EXPORTS);
  assert.deepEqual(packageJson.files, ["styles"]);
});

test("shared sources match reviewed consumer characterizations", async () => {
  for (const [relativePath, expectedHash] of Object.entries(CHARACTERIZED_SOURCE_HASHES)) {
    const source = await readFile(new URL(relativePath, PACKAGE_URL));
    const actualHash = createHash("sha256").update(source).digest("hex");
    assert.equal(actualHash, expectedHash, relativePath);
  }
});

test("shared styles contain no Jekyll or Liquid runtime contract", async () => {
  for (const relativePath of Object.values(EXPECTED_EXPORTS)) {
    const source = await readFile(new URL(relativePath, PACKAGE_URL), "utf8");
    assert.doesNotMatch(source, /\{[%{]|[%}]\}|\b(?:Jekyll|site\.|page\.)/u, relativePath);
  }
});

test("near-identical layout sources expose neutral, bounded Sass policy", async () => {
  const mixins = await readFile(new URL("./styles/_mixins.scss", PACKAGE_URL), "utf8");
  const layout = await readFile(new URL("./styles/_layout.scss", PACKAGE_URL), "utf8");

  assert.match(mixins, /\$dustwave-fit-layout-gutter-mode: padding !default;/u);
  assert.match(mixins, /\$dustwave-fit-layout-wide-inline-gutter: clamp\(32px, 8vw, 128px\) !default;/u);
  assert.match(mixins, /@if \$dustwave-fit-layout-gutter-mode == width/u);
  assert.match(layout, /\$dustwave-brand-title-letter-spacing: 0 !default;/u);
  assert.match(layout, /\$dustwave-brand-title-animation-name: dustwave-brand-shimmer !default;/u);
  assert.match(layout, /@keyframes #\{\$dustwave-brand-title-animation-name\}/u);
  assert.doesNotMatch(`${mixins}\n${layout}`, /\b(?:pool|store)(?:cart|-brand)\b/iu);
});

test("select caret is opt-in and retains the native control in forced colors", async () => {
  const source = await readFile(new URL("./styles/_select-caret.scss", PACKAGE_URL), "utf8");
  assert.match(source, /@mixin select-caret\(\$inset: 0\.875rem\)/);
  assert.ok(source.includes("&:not([multiple]):not([size])"));
  assert.ok(source.includes('&:not([multiple])[size="1"]'));
  assert.match(source, /:dir\(rtl\)/);
  assert.match(source, /padding-inline-end: calc\(#\{\$inset\} \+ /);
  assert.match(source, /currentColor/);
  assert.match(source, /forced-colors: active[\s\S]+appearance: auto;[\s\S]+background-image: none;/);
});
