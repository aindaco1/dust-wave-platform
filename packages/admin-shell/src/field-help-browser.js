(function(scope) {
  "use strict";
  if (scope.DustWaveAdminShellFieldHelp) return;
  const mounted = new WeakMap();

  function describe(control, id) {
    if (!control || !id) return;
    const ids = new Set((control.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
    ids.add(id);
    control.setAttribute("aria-describedby", [...ids].join(" "));
  }

  function describeGroup(group, id, label) {
    if (!group || !id) return;
    describe(group, id);
    group.querySelectorAll('input, select, textarea, [role="textbox"]').forEach(child => describe(child, id));
    if (!label || !["DIV", "FIELDSET"].includes(group.tagName)) return;
    if (group.tagName === "DIV" && !group.hasAttribute("role")) group.setAttribute("role", "group");
    if (!group.hasAttribute("aria-label") && !group.hasAttribute("aria-labelledby")) group.setAttribute("aria-label", label);
  }

  function infoIcon(document, className) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    if (className) svg.classList.add(className);
    for (const d of ["M12 16v-4", "M12 8h.01", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"]) {
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", d);
      svg.append(path);
    }
    return svg;
  }

  function position(button, tip, rect, view, portal) {
    const width = view.document.documentElement.clientWidth || view.innerWidth;
    const height = view.innerHeight;
    const margin = portal ? 8 : 16;
    const gap = portal ? 2 : 8;
    if (!portal) {
      const narrow = width <= 900;
      Object.assign(tip.style, {
        position: "fixed", transform: "none", zIndex: "1000", overflowY: "auto",
        maxHeight: Math.max(0, height - 2 * margin) + "px",
        width: narrow ? "auto" : "max-content", maxWidth: narrow ? "none" : "352px",
        left: margin + "px", right: narrow ? margin + "px" : "auto",
        top: "auto", bottom: narrow ? margin + "px" : "auto"
      });
      if (narrow) return;
    }
    const box = tip.getBoundingClientRect();
    const classes = button.parentElement.classList;
    let left = rect.left + (rect.width - box.width) / 2;
    if (portal || classes.contains("admin-settings__help--edge-start")) left = rect.left;
    if (classes.contains("admin-settings__help--edge-end")) left = rect.right - box.width;
    const below = height - rect.bottom;
    const top = below >= box.height + gap + margin || below >= rect.top ? rect.bottom + gap : rect.top - box.height - gap;
    const clamp = (value, max) => Math.max(margin, Math.min(value, max - margin)) + "px";
    tip.style.left = clamp(left, width - box.width);
    tip.style.top = clamp(top, height - box.height);
  }

  // Delegate once so controls rendered later (including server markup) work without rebinding.
  function mount(document, {
    buttonClass = "admin-settings__help-button", tooltipClass = "admin-settings__help-tooltip",
    iconClass = "admin-settings__help-icon", portal
  } = {}) {
    if (mounted.has(document)) return mounted.get(document);
    const view = document.defaultView;
    let sequence = 0;
    let active, tip, pinned, timer;

    function create({ text, label, control, id, className = "" }) {
      const message = String(text || "").trim();
      if (!message) return null;
      if (!id) {
        do { id = "admin-setting-help-" + ++sequence; } while (document.getElementById(id));
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = buttonClass;
      button.setAttribute("aria-label", label);
      describe(button, id);
      button.append(infoIcon(document, iconClass));
      const tooltip = document.createElement("span");
      tooltip.className = tooltipClass;
      tooltip.id = id;
      tooltip.hidden = true;
      tooltip.setAttribute("role", "tooltip");
      message.split(/(?<=\/)/).forEach((part, index) => {
        if (index) tooltip.append(document.createElement("wbr"));
        tooltip.append(part);
      });
      describe(control, id);
      if (portal) {
        button.setAttribute("aria-expanded", "false");
        portal.append(tooltip);
        return button;
      }
      const wrapper = document.createElement("span");
      wrapper.className = ("admin-settings__help " + className).trim();
      wrapper.dataset.adminHelpId = id;
      wrapper.append(button, tooltip);
      return wrapper;
    }

    function close() {
      clearTimeout(timer);
      if (!active) return;
      if (portal) active.setAttribute("aria-expanded", "false");
      else active.parentElement?.classList.add("is-dismissed");
      tip.classList.remove("is-visible");
      tip.hidden = true;
      active = tip = null;
      pinned = false;
    }
    function reposition() {
      if (!active) return;
      if (!active.isConnected || !tip.isConnected) return close();
      const rect = active.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > view.innerHeight) return close();
      position(active, tip, rect, view, portal);
    }
    function open(button) {
      clearTimeout(timer);
      if (active === button) return;
      close();
      const target = document.getElementById(button.getAttribute("aria-describedby"));
      if (target?.getAttribute("role") !== "tooltip") return;
      active = button;
      tip = target;
      if (portal) active.setAttribute("aria-expanded", "true");
      else active.parentElement.classList.remove("is-dismissed");
      tip.hidden = false;
      tip.classList.add("is-visible");
      reposition();
    }
    const trigger = target => target.closest?.("." + buttonClass);
    document.addEventListener("pointerover", event => {
      if (event.pointerType === "touch") return;
      if (tip?.contains(event.target)) clearTimeout(timer);
      const button = trigger(event.target);
      if (button && (!pinned || !active.isConnected)) open(button);
    });
    document.addEventListener("pointerout", event => {
      if (!active || pinned || event.pointerType === "touch" || active === document.activeElement) return;
      if (active.contains(event.target) || tip.contains(event.target)) {
        clearTimeout(timer);
        timer = setTimeout(close, 150);
      }
    });
    document.addEventListener("focusin", event => {
      const button = trigger(event.target);
      if (button) open(button);
      else if (!tip?.contains(event.target)) close();
    });
    document.addEventListener("focusout", event => {
      if (active === event.target && !tip.contains(event.relatedTarget)) close();
    });
    document.addEventListener("click", event => {
      const button = trigger(event.target);
      if (button && active === button && pinned) close();
      else if (button) { open(button); pinned = true; }
      else if (!tip?.contains(event.target)) close();
    });
    document.addEventListener("keydown", event => {
      if (active && event.key === "Escape") {
        event.preventDefault();
        close();
      }
    });
    view.addEventListener("resize", reposition);
    document.addEventListener("scroll", reposition, { capture: true, passive: true });
    mounted.set(document, create);
    return create;
  }

  Object.defineProperty(scope, "DustWaveAdminShellFieldHelp", { value: Object.freeze({ mount, describe, describeGroup }) });
})(globalThis);
