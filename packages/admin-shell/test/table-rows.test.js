import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import "../src/table-rows-browser.js";

const { normalizeSize, createHeader, updateCount, hasMore } = globalThis.DustWaveAdminShellTableRows;

test("row controls validate the saved size and emit one change per new selection", () => {
  const { document } = parseHTML("<html></html>");
  const changes = [];
  const header = createHeader(document, {
    key: "orders", value: 50, rowsLabel: "Filas", allLabel: "Todas", onChange: size => changes.push(size)
  });
  const group = header.querySelector('[role="group"]');
  assert.equal(group.querySelector("span").id, group.getAttribute("aria-labelledby"));
  assert.equal(group.querySelector("span").textContent, "Filas");
  const buttons = [...group.querySelectorAll("button")];
  assert.deepEqual(buttons.map(button => button.textContent), ["25", "50", "100", "Todas"]);
  assert.equal(group.querySelector('[aria-pressed="true"]'), buttons[1]);
  buttons[1].click();
  buttons[3].click();
  assert.deepEqual(changes, ["all"]);
  assert.deepEqual([...group.querySelectorAll('[aria-pressed="true"]')], [buttons[3]]);
  for (const value of [null, undefined, "", "alll", 0, 30]) assert.equal(normalizeSize(value), "25");
});

test("count announces a partial range, an exhausted or empty total, and a pending load", () => {
  const { document } = parseHTML("<span></span>");
  const count = document.querySelector("span");
  const formatTotal = total => total + " pedidos";
  const formatRange = (shown, total) => "1–" + shown + " de " + total;
  for (const [shown, total, expected, more] of [[25, 40, "1–25 de 40 pedidos", true], [40, 40, "40 pedidos", false], [0, 0, "0 pedidos", false]]) {
    updateCount(count, { shown, total, formatTotal, formatRange });
    assert.equal(count.textContent, expected);
    assert.equal(hasMore(shown, total), more);
  }
  updateCount(count, { shown: null });
  assert.equal(count.getAttribute("aria-busy"), "true");
  assert.equal(count.textContent, "0 pedidos");
});
