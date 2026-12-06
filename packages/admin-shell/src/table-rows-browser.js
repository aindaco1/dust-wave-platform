(function(scope) {
  "use strict";

  if (scope.DustWaveAdminShellTableRows) return;
  const sizes = ["25", "50", "100", "all"];

  function normalizeSize(value) {
    return sizes.includes(String(value)) ? String(value) : sizes[0];
  }

  function createHeader(document, { key, value, rowsLabel, allLabel, onChange }) {
    const header = document.createElement("div");
    header.className = "admin-table-header";
    const count = document.createElement("span");
    count.dataset.tableCount = key;
    count.className = "admin-app__muted";
    count.setAttribute("role", "status");
    const group = document.createElement("div");
    group.className = "admin-table-rows";
    group.dataset.tableRows = key;
    group.setAttribute("role", "group");
    const label = document.createElement("span");
    label.id = "admin-row-label-" + key;
    label.textContent = rowsLabel;
    group.setAttribute("aria-labelledby", label.id);
    group.append(label);

    let selected = normalizeSize(value);
    for (const size of sizes) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn--secondary btn--small";
      button.textContent = size === "all" ? allLabel : size;
      button.setAttribute("aria-pressed", String(size === selected));
      button.addEventListener("click", () => {
        if (selected === size) return;
        selected = size;
        group.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
        button.setAttribute("aria-pressed", "true");
        onChange(size);
      });
      group.append(button);
    }
    header.append(count, group);
    return header;
  }

  function hasMore(shown, total) {
    return shown < total;
  }

  function updateCount(node, { shown, total = shown, formatTotal, formatRange }) {
    if (!node) return;
    node.setAttribute("aria-busy", String(shown == null));
    if (shown == null) return;
    const label = formatTotal(total);
    const text = shown > 0 && hasMore(shown, total) ? formatRange(shown, label) : label;
    if (node.textContent !== text) node.textContent = text;
  }

  Object.defineProperty(scope, "DustWaveAdminShellTableRows", {
    value: Object.freeze({ normalizeSize, createHeader, hasMore, updateCount })
  });
})(globalThis);
