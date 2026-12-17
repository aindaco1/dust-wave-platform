(function(scope) {
  "use strict";
  if (scope.DustWaveAdminShellMultiItem) return;

  function create(document, { id, name = id, label, type = "text", inputMode, placeholder, values = [],
    removeLabel, key = value => value }) {
    const root = document.createElement("div");
    root.className = "admin-items";
    const list = document.createElement("div");
    list.className = "admin-items__list";
    const input = document.createElement("input");
    input.className = "admin-items__input";
    input.id = id;
    input.name = name;
    input.type = type;
    if (inputMode) input.inputMode = inputMode;
    if (placeholder) input.placeholder = placeholder;
    input.setAttribute("aria-label", label);
    root.append(list, input);

    const items = new Map();
    function collect(target, text) {
      for (const part of String(text).split(/[,\r\n]/)) {
        const value = part.normalize().trim().replace(/\s+/g, " ");
        if (value && !target.has(key(value))) target.set(key(value), value);
      }
    }

    // Keep existing buttons mounted when blur commits text just before a click.
    const nodes = new Map();
    function render(notify = true) {
      for (const [id, node] of nodes) {
        if (!items.has(id)) {
          node.remove();
          nodes.delete(id);
        }
      }
      for (const [id, value] of items) {
        if (nodes.has(id)) continue;
        const item = document.createElement("span");
        item.className = "admin-items__item";
        const text = document.createElement("span");
        text.textContent = value;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "x";
        remove.setAttribute("aria-label", removeLabel(value));
        remove.addEventListener("click", () => {
          items.delete(id);
          render();
          input.focus();
        });
        item.append(text, remove);
        nodes.set(id, item);
        list.append(item);
      }
      if (notify) root.dispatchEvent(new document.defaultView.Event("input", { bubbles: true }));
    }

    function commit() {
      if (!input.value) return;
      collect(items, input.value);
      input.value = "";
      render();
    }

    input.addEventListener("keydown", event => {
      if (event.isComposing) return;
      if (event.key === "," || event.key === "Enter") {
        event.preventDefault();
        commit();
      } else if (event.key === "Backspace" && !input.value && items.size) {
        items.delete([...items.keys()].at(-1));
        render();
      }
    });
    input.addEventListener("input", event => {
      if (!event.isComposing && input.value.includes(",")) {
        event.stopPropagation();
        commit();
      }
    });
    input.addEventListener("blur", commit);
    root.values = () => {
      const all = new Map(items);
      collect(all, input.value);
      return [...all.values()];
    };
    root.toggle = value => {
      collect(items, input.value);
      input.value = "";
      if (!items.delete(key(value))) collect(items, value);
      render();
    };
    root.clear = () => {
      items.clear();
      input.value = "";
      render();
    };
    for (const value of values) collect(items, value);
    render(false);
    return root;
  }

  Object.defineProperty(scope, "DustWaveAdminShellMultiItem", { value: Object.freeze({ create }) });
})(globalThis);
