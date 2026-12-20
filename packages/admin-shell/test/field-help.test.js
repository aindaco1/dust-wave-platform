import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import "../src/field-help-browser.js";

const { mount, describe, describeGroup } = globalThis.DustWaveAdminShellFieldHelp;

function fixture() {
  const { document, Event } = parseHTML('<html><body><div><input aria-describedby="error"><select></select></div></body></html>');
  const fire = (node, type, props) => node.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), props));
  return { document, fire };
}

test("dynamic controls keep names, safe descriptions and unique IDs even before insertion", () => {
  const { document } = fixture();
  const create = mount(document);
  assert.equal(create({ text: " " }), null);
  const control = document.querySelector("input");
  const options = { label: "Acerca de Precio", text: "<b>Ruta</b>/uno", control };
  const help = create(options);
  const button = help.querySelector("button");
  const tip = help.querySelector('[role="tooltip"]');
  assert.equal(button.type, "button");
  assert.equal(button.getAttribute("aria-label"), options.label);
  assert.equal(button.getAttribute("aria-describedby"), tip.id);
  assert.equal(tip.textContent, options.text);
  assert.equal(tip.querySelector("b"), null);
  assert.ok(tip.querySelector("wbr"));
  assert.notEqual(create({ ...options, control: null }).dataset.adminHelpId, tip.id);
  describe(control, tip.id);
  describeGroup(control.parentElement, tip.id, "Precio");
  assert.equal(control.getAttribute("aria-describedby"), "error " + tip.id);
  assert.equal(document.querySelector("select").getAttribute("aria-describedby"), tip.id);
  assert.equal(control.parentElement.getAttribute("role"), "group");
  assert.equal(control.parentElement.getAttribute("aria-label"), "Precio");
});

test("a single controller covers static and dynamic buttons, Escape and switching targets", () => {
  const { document, fire } = fixture();
  const create = mount(document);
  assert.equal(create, mount(document));
  document.body.innerHTML = '<span class="admin-settings__help"><button class="admin-settings__help-button" aria-describedby="static"></button><span id="static" role="tooltip"></span></span>';
  const first = document.querySelector("button");
  const tip = document.getElementById("static");
  const other = create({ label: "About Tags", text: "Add a tag" });
  document.body.append(other);
  const second = other.querySelector("button");
  fire(first, "focusin");
  assert.ok(tip.classList.contains("is-visible"));
  fire(second, "pointerover", { pointerType: "mouse" });
  assert.ok(tip.hidden);
  const next = document.getElementById(second.getAttribute("aria-describedby"));
  assert.ok(next.classList.contains("is-visible"));
  fire(document, "keydown", { key: "Escape" });
  assert.ok(next.hidden);
  fire(first, "focusin");
  assert.equal(tip.hidden, false);
  fire(first, "focusout");
  assert.ok(tip.hidden);
});

test("detached tooltip layout retains an explicit ID, tap toggling and outside dismissal", () => {
  const { document, fire } = fixture();
  const create = mount(document, { buttonClass: "info-button", tooltipClass: "info-tooltip", portal: document.body });
  const button = create({ label: "Help for subtitles", text: "Plain text", id: "srt" });
  document.body.append(button);
  const tip = document.querySelector(".info-tooltip");
  assert.equal(tip.id, "srt");
  assert.equal(button.getAttribute("aria-expanded"), "false");
  fire(button, "pointerover", { pointerType: "touch" });
  assert.ok(tip.hidden);
  fire(button.querySelector("svg"), "click");
  assert.equal(button.getAttribute("aria-expanded"), "true");
  fire(button, "click");
  assert.ok(tip.hidden);
  fire(button, "click");
  fire(document.body, "click");
  assert.ok(tip.hidden);
});

test("a shared description leaves names and unrelated hints intact", () => {
  const { document } = fixture();
  const group = document.querySelector("div");
  group.setAttribute("aria-labelledby", "title");
  describeGroup(group, "hint", "Fallback");
  describeGroup(group, "hint", "Fallback");
  assert.equal(group.getAttribute("aria-describedby"), "hint");
  assert.equal(group.getAttribute("aria-label"), null);
  assert.equal(group.querySelector("input").getAttribute("aria-describedby"), "error hint");
  assert.equal(group.querySelector("select").getAttribute("aria-describedby"), "hint");
});
