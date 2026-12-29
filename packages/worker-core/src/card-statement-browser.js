// Pure rules for both the classic browser editor and the Worker. No account access.
(function (scope) {
  'use strict';
  if (scope.DustWaveCardStatement) return;
  const maxSuffix = prefixLength => 22 - prefixLength - 2; // Stripe inserts "* ".
  const guaranteedLength = maxSuffix(10);
  const suffixPattern = /^[A-Za-z0-9 -]*[A-Za-z][A-Za-z0-9 -]*$/;

  function normalizeCardSuffix(value, limit = maxSuffix(2)) {
    if (typeof value !== 'string') return null;
    const text = value.trim();
    if (!text) return '';
    return text.length <= limit && suffixPattern.test(text) ? text.toUpperCase() : null;
  }

  function suggestCardName(title, fallback = '', limit = guaranteedLength) {
    const name = String(title || '').normalize('NFKD').toUpperCase()
      .replace(/[^A-Z0-9]/g, '').slice(0, limit);
    if (!/[A-Z]/.test(name)) return fallback;
    const brand = fallback.replace(/^THE /, '').replace(/[^A-Z0-9]/g, '');
    if (!brand || name.endsWith(brand) || name.length + brand.length > limit) return name;
    return name + (name.length + brand.length < limit ? '-' : '') + brand;
  }

  function cardStatementSettings(prefix = '', brand = '') {
    return {
      prefix,
      maxLength: prefix ? maxSuffix(prefix.length) : guaranteedLength,
      defaultLength: guaranteedLength,
      pattern: suffixPattern.source,
      fallback: normalizeCardSuffix(brand.slice(0, guaranteedLength)) || ''
    };
  }

  Object.defineProperty(scope, 'DustWaveCardStatement', { value: Object.freeze({
    normalizeCardSuffix, suggestCardName, cardStatementSettings, guaranteedLength
  }) });
})(globalThis);
