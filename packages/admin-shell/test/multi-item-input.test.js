import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import "../src/multi-item-input-browser.js";

function setup(options = {}) {
  const { document, Event } = parseHTML("<html><body></body></html>");
  const root = globalThis.DustWaveAdminShellMultiItem.create(document, {
    id: "items", label: "Items", removeLabel: item => "Remove " + item, ...options
  });
  document.body.append(root);
  const input = root.querySelector("input");
  const send = (type, props) => {
    const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), props);
    input.dispatchEvent(event);
    return event;
  };
  return { root, input, send };
}

test("email lists support typed, pasted, pending and removable items", () => {
  const { root, input, send } = setup({ type: "email", values: ["a@example.org"] });
  assert.equal(input.type, "email");
  assert.equal(input.getAttribute("aria-label"), "Items");
  input.value = "b@example.org, c@example.org, ";
  send("input");
  assert.equal(input.value, "");
  input.value = " d@example.org ";
  assert.deepEqual(root.values(), ["a@example.org", "b@example.org", "c@example.org", "d@example.org"]);
  const remove = root.querySelector('[aria-label="Remove b@example.org"]');
  send("blur");
  assert.equal(root.querySelectorAll("button").length, 4);
  remove.click();
  assert.deepEqual(root.values(), ["a@example.org", "c@example.org", "d@example.org"]);
  root.clear();
  assert.deepEqual(root.values(), []);
});

test("normalization, typing, focus loss and suggestions use one set of values", () => {
  const { root, input, send } = setup({ key: value => value.toLowerCase() });
  let changes = 0;
  root.addEventListener("input", () => changes++);
  input.value = " Team  A ";
  assert.ok(send("keydown", { key: "Enter" }).defaultPrevented);
  input.value = "team a, 1991, 18+";
  send("input");
  input.value = "Space";
  send("keydown", { key: "," });
  assert.deepEqual(root.values(), ["Team A", "1991", "18+", "Space"]);
  send("keydown", { key: "Backspace" });
  input.value = "Draft";
  send("keydown", { key: "Enter", isComposing: true });
  assert.equal(input.value, "Draft");
  root.toggle("TEAM A");
  root.toggle("Flight");
  assert.deepEqual(root.values(), ["1991", "18+", "Draft", "Flight"]);
  assert.ok(changes >= 5);
  root.toggle("<img>");
  assert.equal(root.querySelector("img"), null);
});

test("an existing field retains rejected values, paste handling and the consumer's limit", () => {
  const { document, Event } = parseHTML("<form><textarea name=guests id=guests></textarea></form>");
  const input = document.querySelector("textarea");
  const root = globalThis.DustWaveAdminShellMultiItem.create(document, {
    input, separator: /[,\s]+/, limit: 2,
    normalize: s => s.includes("@") ? s.toLowerCase() : "",
    removeLabel: s => "Remove " + s
  });
  assert.equal(root.querySelector("textarea"), input);
  input.value = "A@b a@b,invalid\nc@d e@f";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  assert.deepEqual(root.values(), ["a@b", "c@d"]);
  assert.equal(input.value, "invalid e@f");
  root.querySelector("button").click();
  input.value = "E@f";
  assert.deepEqual(root.committed(), ["c@d"]);
  assert.deepEqual(root.values(), ["c@d", "e@f"]);
  root.commit();
  assert.equal(input.value, "");
  assert.deepEqual(root.committed(), ["c@d", "e@f"]);
  root.clear();
  input.value = "A@b";
  input.dispatchEvent(Object.assign(new Event("input"), {inputType: "insertFromPaste"}));
  assert.deepEqual(root.committed(), ["a@b"]);
});
