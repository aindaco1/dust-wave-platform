import './multi-item-input-browser.js';

// The consumer supplies its mailbox policy and localized copy. Keep invalid
// text editable across redraws, and never silently truncate a delivery list.
export function createEmailList(document, {id, label, hint, error, removeLabel, values,
  limit, normalize, onChange}) {
  const group = document.createElement('div');
  group.className = 'admin-email-list';
  const title = document.createElement('label');
  title.htmlFor = id;
  title.textContent = label;
  const help = document.createElement('small');
  help.id = id + '-hint';
  help.textContent = hint;
  const issue = document.createElement('small');
  issue.id = id + '-error';
  issue.setAttribute('role', 'alert');
  const items = globalThis.DustWaveAdminShellMultiItem.create(document, {
    id, label, inputMode:'email', removeLabel, limit, normalize, separator:/[,;\s]/
  });
  const input = items.querySelector('input');
  input.setAttribute('aria-describedby', help.id + ' ' + issue.id);
  input.setAttribute('autocomplete','off');
  input.setAttribute('autocapitalize','none');
  input.spellcheck = false;
  group.append(title, items, help, issue);
  function validatePending() {
    const valid = !input.value.trim();
    input.setAttribute('aria-invalid',String(!valid));
    issue.textContent = valid ? '' : error;
    input.setCustomValidity?.(issue.textContent);
    return valid;
  }
  input.value = values.join(',');
  items.commit();
  validatePending();
  items.addEventListener('input', event => {
    const pending = input.value.trim();
    if (event.target === items || !pending) validatePending();
    else input.setCustomValidity?.('');
    onChange([...items.committed(), ...(pending ? [pending] : [])]);
  });
  input.addEventListener('paste', event => {
    const text = event.clipboardData?.getData('text/plain');
    if (!text) return;
    event.preventDefault();
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    input.value = input.value.slice(0,start) + text.replace(/\s+/g,',') + input.value.slice(end);
    items.commit();
  });
  group.validate = () => {
    items.commit();
    return validatePending();
  };
  return group;
}
