(function (scope) {
  'use strict';
  if (scope.DustWaveCardStatementField) return;

  function mount(parent, control, rules, { title, t = (_, fallback) => fallback } = {}) {
    const { normalizeCardSuffix, suggestCardName } = scope.DustWaveCardStatement;
    const document = control.ownerDocument;
    const preview = document.createElement('output');
    preview.className = 'admin-settings__statement';
    preview.id = control.id + '-preview';
    preview.setAttribute('for', control.id);
    preview.setAttribute('aria-live', 'polite');
    const example = document.createElement('span');
    example.className = 'admin-settings__derived-value';
    const count = document.createElement('span');
    const error = document.createElement('span');
    preview.append(example, count, error);
    control.autocapitalize = 'characters';
    control.spellcheck = false;
    control.setAttribute('aria-describedby', [control.getAttribute('aria-describedby'), preview.id].filter(Boolean).join(' '));
    parent.append(control);

    function update() {
      const text = control.value.trim();
      const suffix = text.toUpperCase() || (title === undefined ? '' : control.placeholder);
      let message = '';
      if (text.length > rules.maxLength) message = t('statement_too_long', 'Shorten the card statement name.');
      else if (normalizeCardSuffix(text, rules.maxLength) === null) {
        message = t('statement_invalid', 'Include a letter. Use only A–Z, numbers, spaces and hyphens.');
      }
      if (!suffix) example.textContent = t('statement_default', 'Stripe account default');
      else if (rules.prefix) example.textContent = rules.prefix + '* ' + suffix;
      else example.textContent = t('statement_no_prefix', 'Stripe prefix unavailable') + ' · ' + suffix;
      count.textContent = t('statement_count', '%{used} / %{max} characters')
        .replace('%{used}', (text || suffix).length).replace('%{max}', rules.maxLength);
      error.textContent = message;
      error.hidden = !message;
      control.setCustomValidity(message);
      control.setAttribute('aria-invalid', String(Boolean(message)));
    }

    if (title !== undefined) {
      const suggestions = document.createElement('datalist');
      suggestions.id = control.id + '-suggestions';
      control.setAttribute('list', suggestions.id);
      parent.append(suggestions);
      function setTitle(value) {
        control.placeholder = suggestCardName(value, rules.fallback, rules.defaultLength);
        const suggestion = suggestCardName(value, rules.fallback, rules.maxLength);
        suggestions.replaceChildren();
        if (suggestion) {
          const option = document.createElement('option');
          option.value = suggestion;
          suggestions.append(option);
        }
      }
      setTitle(title);
      control.addEventListener('statement-title', event => { setTitle(event.detail); update(); });
    }
    parent.append(preview);
    control.addEventListener('input', update);
    control.addEventListener('change', update);
    update();
  }

  Object.defineProperty(scope, 'DustWaveCardStatementField', { value: Object.freeze({ mount }) });
})(globalThis);
