(function (scope) {
  'use strict';
  if (scope.DustWaveShareBar) return;

  const defaults = {
    share: 'Share', close: 'Close', shareOn: 'Share on %{network}', shareByEmail: 'Share by email',
    copyLink: 'Copy link', copied: 'Link copied', manual: 'Copy this link',
    instanceLabel: 'Mastodon server', cancel: 'Cancel',
    invalidInstance: 'Enter a server name such as mastodon.social.'
  };
  const networks = ['Bluesky', 'X', 'Threads', 'LinkedIn', 'Facebook', 'Reddit', 'Email'];

  // Keep a server-rendered subset and its existing icons, text and tab order.
  function enhanceLinks(bar, data, attribute = 'data-network') {
    const links = scope.DustWaveShareLinks?.createShareLinks(data);
    if (!links) return;
    for (const anchor of bar.querySelectorAll('a[' + attribute + ']')) {
      const href = links[anchor.getAttribute(attribute)];
      if (typeof href === 'string') anchor.setAttribute('href', href);
    }
    return links;
  }

  async function share(data, onCopy, onShared) {
    if (scope.navigator.share) {
      try {
        await scope.navigator.share(data);
        onShared?.();
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    await onCopy();
  }

  async function copyLink(url, copied, manual) {
    try {
      await scope.navigator.clipboard.writeText(url);
    } catch {
      return manual(url);
    }
    return copied();
  }

  // Mount into a dedicated host. Reopening a sheet may supply a new public URL.
  function mount(host, data, { icons, labels, inline = false, compact = false, destinations, rememberServer, onShared } = {}) {
    const t = { ...defaults, ...labels };
    const doc = host.ownerDocument;
    const element = (tag, attrs = {}, text) => {
      const node = doc.createElement(tag);
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
      if (text) node.textContent = text;
      return node;
    };
    function icon(name) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = doc.createElementNS(ns, 'svg');
      const use = doc.createElementNS(ns, 'use');
      use.setAttribute('href', icons + '#' + name);
      svg.setAttribute('aria-hidden', 'true');
      svg.append(use);
      return svg;
    }
    function control(tag, label, symbol, attrs) {
      const node = element(tag, { 'aria-label': label, title: label, ...attrs });
      if (tag === 'button') node.type = 'button';
      node.append(icon(symbol));
      return node;
    }
    if (compact) {
      const open = control('button', t.share, 'share', { 'data-share-open': '', 'aria-haspopup': 'dialog' });
      open.append(element('span', {}, t.share));
      const sheet = element('dialog', { class: 'dw-share-picker dw-share-sheet', 'aria-label': t.share });
      const close = element('button', { type: 'button', 'aria-label': t.close }, '×');
      const body = element('div');
      const header = element('div', { class: 'dw-share-heading' });
      header.append(element('strong', {}, t.share), close);
      sheet.append(header, body);
      open.onclick = () => sheet.showModal();
      close.onclick = () => sheet.close();
      sheet.addEventListener('close', () => open.focus());
      host.replaceChildren(open, sheet);
      host.hidden = false;
      mount(body, data, { icons, labels, destinations, inline: true, rememberServer, onShared });
      return;
    }

    const allowed = key => !destinations || destinations.includes(key);
    const bar = element('div', { class: 'dw-share-bar' });
    if (destinations) bar.classList.add('dw-share-subset');
    if (inline) bar.classList.add('dw-share-inline');
    const primary = control('button', t.share, 'share', { 'data-native': '' });
    const caption = element('span', {}, t.share);
    primary.append(caption);
    // A sheet already has a separate Share trigger and a dedicated copy action.
    primary.hidden = inline && !scope.navigator?.share;
    bar.append(primary);
    const on = name => t.shareOn.replace('%{network}', name);
    const mastodon = control('button', on('Mastodon'), 'mastodon', { 'data-mastodon': '' });
    if (scope.DustWaveShareLinks) {
      if (allowed('mastodon')) bar.append(mastodon);
      for (const name of networks) {
        const key = name.toLowerCase();
        if (!allowed(key)) continue;
        const mail = key === 'email';
        const anchor = host.querySelector('a[data-network="' + key + '"]') ||
          control('a', mail ? t.shareByEmail : on(name), mail ? 'envelope' : key, { 'data-network': key });
        if (!mail) {
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
        }
        bar.append(anchor);
      }
    }
    const links = enhanceLinks(bar, data);
    const copy = control('button', t.copyLink, 'link', { 'data-copy': '' });
    const status = element('span', { role: 'status' });
    const manual = element('input', { readonly: '', 'aria-label': t.manual, hidden: '' });
    bar.append(copy);
    host.classList.add('dw-share');
    host.replaceChildren(bar, status, manual);
    host.hidden = false;

    let timer;
    function manualCopy(url) {
      if (!inline) return scope.prompt(t.manual, url);
      status.textContent = t.manual;
      manual.value = url;
      manual.hidden = false;
      manual.focus();
      manual.select();
    }
    function copied(event) {
      manual.hidden = true;
      status.textContent = t.copied;
      if (!event) caption.textContent = t.copied;
      copy.replaceChildren(icon('check'));
      clearTimeout(timer);
      timer = setTimeout(() => {
        copy.replaceChildren(icon('link'));
        caption.textContent = t.share;
        status.textContent = '';
      }, 2400);
    }
    const copyPage = event => copyLink(data.url, () => copied(event), manualCopy);
    copy.onclick = copyPage;
    primary.onclick = () => share(data, copyPage, onShared);
    const sheet = host.closest('.dw-share-sheet');
    if (sheet) sheet.addEventListener('close', () => {
      manual.hidden = true;
      status.textContent = '';
    });
    if (!links || !allowed('mastodon')) return;

    const form = element('form');
    const label = element('label', {}, t.instanceLabel);
    const input = element('input', {
      type: 'text', inputmode: 'url', autocapitalize: 'none', autocomplete: 'off',
      spellcheck: 'false', placeholder: 'mastodon.social'
    });
    label.append(input);
    const submit = element('button', { type: 'submit' }, t.share);
    form.append(label, submit);
    const picker = inline ? form : element('dialog', { class: 'dw-share-picker', 'aria-label': on('Mastodon') });
    function close() {
      if (inline) {
        form.hidden = true;
        mastodon.setAttribute('aria-expanded', 'false');
        mastodon.focus();
      } else picker.close();
    }
    if (inline) {
      form.hidden = true;
      mastodon.setAttribute('aria-expanded', 'false');
    } else {
      const cancel = element('button', { type: 'button' }, t.cancel);
      cancel.onclick = close;
      form.insertBefore(cancel, submit);
      if (t.instanceHelp) label.append(element('small', {}, t.instanceHelp));
      picker.append(element('h2', {}, on('Mastodon')), form);
      mastodon.setAttribute('aria-haspopup', 'dialog');
    }
    host.append(picker);
    if (sheet) sheet.addEventListener('close', () => {
      form.hidden = true;
      mastodon.setAttribute('aria-expanded', 'false');
    });
    mastodon.onclick = () => {
      if (inline && !form.hidden) return close();
      if (rememberServer) {
        try { input.value = scope.localStorage.getItem(rememberServer) || ''; } catch { /* optional */ }
      }
      input.setCustomValidity('');
      if (inline) {
        form.hidden = false;
        mastodon.setAttribute('aria-expanded', 'true');
      } else picker.showModal();
      input.focus();
    };
    input.oninput = () => input.setCustomValidity('');
    form.onsubmit = event => {
      event.preventDefault();
      const href = links.mastodon(input.value);
      if (!href) {
        input.setCustomValidity(t.invalidInstance);
        input.reportValidity();
        return;
      }
      if (rememberServer) {
        try { scope.localStorage.setItem(rememberServer, new URL(href).host); } catch { /* optional */ }
      }
      scope.open(href, '_blank', 'noopener,noreferrer');
      close();
    };
  }

  Object.defineProperty(scope, 'DustWaveShareBar', { value: Object.freeze({ mount, enhanceLinks, share, copyLink }) });
})(globalThis);
