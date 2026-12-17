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
