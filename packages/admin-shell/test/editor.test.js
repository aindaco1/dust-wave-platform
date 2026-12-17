import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";

import { mountRichTextEditor } from "../src/editor.js";

test("the rich-editor link toolbar rejects unsafe URL schemes", () => {
  const { document } = parseHTML('<div id="root"></div>');
  const commands = [];
  document.execCommand = (...args) => commands.push(args);
  const previousPrompt = globalThis.prompt;
  try {
    globalThis.prompt = () => "javascript:alert(1)";
    const root = document.getElementById("root");
    mountRichTextEditor(root);
    root.querySelector('[data-editor-action="createLink"]').click();
    assert.deepEqual(commands, []);

    globalThis.prompt = () => "/podcasts/opera-en-la-selva/";
    root.querySelector('[data-editor-action="createLink"]').click();
    assert.deepEqual(commands, [[
      "createLink",
      false,
      "/podcasts/opera-en-la-selva/"
    ]]);
  } finally {
    globalThis.prompt = previousPrompt;
  }
});

test("the rich editor accepts consumer-owned interface translations", () => {
  const { document } = parseHTML('<div id="root"></div>');
  const root = document.getElementById("root");
  mountRichTextEditor(root, {
    label: "Contenido",
    labels: {
      formatting: "Formato de %{label}",
      bold: "Negrita",
      italic: "Cursiva",
      heading: "Encabezado",
      list: "Lista",
      link: "Enlace"
    }
  });

  assert.equal(
    root.querySelector('[role="toolbar"]').getAttribute("aria-label"),
    "Formato de Contenido"
  );
  assert.deepEqual(
    [...root.querySelectorAll("[data-editor-action]")].map(
      (button) => button.textContent
    ),
    ["Negrita", "Cursiva", "Encabezado", "Lista", "Enlace"]
  );
});

test("setHtml restores stored content through the shared sanitizer", () => {
  const { document } = parseHTML('<div id="root"></div>');
  const root = document.getElementById("root");
  const changes = [];
  const richEditor = mountRichTextEditor(root, {
    onChange: (change) => changes.push(change)
  });

  richEditor.setHtml(
    '<h1 onclick="bad()">Notes</h1><script>bad()</script>'
    + '<p><strong>Safe</strong> <a href="javascript:bad()">link</a></p>'
  );

  assert.equal(
    richEditor.getHtml(),
    "<h2>Notes</h2><p><strong>Safe</strong> link</p>"
  );
  assert.equal(changes.at(-1).markdown, "## Notes\n\n**Safe** link");
});

for (const mode of ['rich', 'timed_text']) {
  test(mode + ' toolbar has one tab stop, wraps and preserves pointer selection', () => {
    const { document, Event } = parseHTML('<div id="root"></div>');
    const root = document.getElementById('root');
    mountRichTextEditor(root, { mode });
    const buttons = [...root.querySelectorAll('button')];
    const indices = () => buttons.map(button => button.getAttribute('tabindex'));
    const move = (button, key) => {
      const event = new Event('keydown', { bubbles: true, cancelable: true });
      event.key = key;
      button.dispatchEvent(event);
      assert.equal(event.defaultPrevented, true);
    };
    assert.deepEqual(indices(), buttons.map((_, i) => i ? '-1' : '0'));
    move(buttons[0], 'ArrowLeft');
    assert.equal(indices().at(-1), '0');
    move(buttons.at(-1), 'ArrowRight');
    assert.equal(indices()[0], '0');
    move(buttons[0], 'End');
    move(buttons.at(-1), 'Home');
    assert.equal(indices().filter(index => index === '0').length, 1);
    const press = new Event('mousedown', { bubbles: true, cancelable: true });
    buttons[0].dispatchEvent(press);
    assert.equal(press.defaultPrevented, true);
  });
}
