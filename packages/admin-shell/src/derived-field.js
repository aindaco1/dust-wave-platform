// Render the consumer's preview as text. Only the consumer assigns a permanent ID.
export function bindDerivedField(input, output, { derive, original = '' }) {
  function refresh() {
    output.textContent = original || derive(input.value);
  }
  refresh();
  if (!original) input.addEventListener('input', refresh);
  return () => input.removeEventListener('input', refresh);
}
