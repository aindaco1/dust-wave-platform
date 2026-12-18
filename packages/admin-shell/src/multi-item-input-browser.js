(function(scope) {
  "use strict";
  if (scope.DustWaveAdminShellMultiItem) return;

  function create(document, { id, name = id, label, type = "text", inputMode, placeholder, values = [],
    removeLabel, key = value => value, input: field, limit = Infinity,
    separator = /[,\r\n]/, normalize = part => part.normalize().trim().replace(/\s+/g, " ") }) {
    const root = document.createElement("div");
    root.className = "admin-items";
    const list = document.createElement("div");
    list.className = "admin-items__list";
    const input = field || document.createElement("input");
    if (field) field.before(root);
    if (!field) {
      input.className = "admin-items__input";
      input.id = id;
      input.name = name;
      input.type = type;
      if (inputMode) input.inputMode = inputMode;
      if (placeholder) input.placeholder = placeholder;
      input.setAttribute("aria-label", label);
    }
    root.append(list, input);

    const items = new Map();
    function collect(target, text) {
      const pending = [];
      for (const part of String(text).split(separator)) {
        if (!part.trim()) continue;
        const value = normalize(part);
        if (value && target.has(key(value))) continue;
        if (!value || target.size >= limit) pending.push(part);
        else target.set(key(value), value);
      }
      return pending.join(" ");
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
      input.value = collect(items, input.value);
      render();
    }

    input.addEventListener("keydown", event => {
      if (event.isComposing) return;
      if (event.key === "Enter" || (event.key.length === 1 && separator.test(event.key))) {
        event.preventDefault();
        commit();
      } else if (event.key === "Backspace" && !input.value && items.size) {
        event.preventDefault();
        items.delete([...items.keys()].at(-1));
        render();
      }
    });
    input.addEventListener("input", event => {
      if (!event.isComposing && (separator.test(input.value) || (field && event.inputType === "insertFromPaste"))) {
        event.stopPropagation();
        commit();
      }
    });
    input.addEventListener("blur", commit);
    root.commit = commit;
    root.committed = () => [...items.values()];
    root.values = () => {
      const all = new Map(items);
      collect(all, input.value);
      return [...all.values()];
    };
    root.toggle = value => {
      input.value = collect(items, input.value);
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
