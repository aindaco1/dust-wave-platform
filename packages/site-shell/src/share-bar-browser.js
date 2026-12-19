(function (scope) {
  'use strict';
  if (scope.DustWaveShareBar) return;

  const defaults = {
    share: 'Share', close: 'Close', shareOn: 'Share on %{network}', shareByEmail: 'Share by email',
    copyLink: 'Copy link', copied: 'Link copied', manual: 'Copy this link',
    instanceLabel: 'Mastodon server', cancel: 'Cancel',
    imageLabel: 'Prepare an image for Instagram', story: 'Story', post: 'Post',
    save: 'Download image', send: 'Share image', unavailable: 'Could not create an image. Copy the link instead.',
    hint: 'Add the link to your Story with the link sticker.',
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

  const spanish = {
    share: 'Compartir', close: 'Cerrar', shareOn: 'Compartir en %{network}', shareByEmail: 'Compartir por correo',
    copyLink: 'Copiar enlace', copied: 'Enlace copiado', manual: 'Copia este enlace',
    instanceLabel: 'Servidor de Mastodon', cancel: 'Cancelar', invalidInstance: 'Escribe un servidor como mastodon.social.',
    imageLabel: 'Preparar imagen para Instagram', story: 'Historia', post: 'Publicación',
    save: 'Descargar imagen', send: 'Compartir imagen', unavailable: 'No se pudo crear la imagen. Copia el enlace.',
    hint: 'Añade el enlace a tu historia con el sticker de enlace.'
  };

  function make(doc) {
    return (tag, attrs = {}, text) => {
      const node = doc.createElement(tag);
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
      if (text) node.textContent = text;
      return node;
    };
  }

  const messages = (doc, labels) => ({
    ...defaults, ...(/^es\b/i.test(doc.documentElement.lang) ? spanish : {}), ...labels
  });

  // Images are requested only when the dialog opens. A missing photo or mark
  // must never block a title-only export, copying, or the other destinations.
  async function loadPicture(src) {
    if (!src) return null;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.src = src;
    let timer;
    try {
      return await Promise.race([img.decode().then(() => img, () => null),
        new Promise(resolve => { timer = setTimeout(() => resolve(null), 5000); })]);
    } finally { clearTimeout(timer); }
  }

  function titleLines(ctx, title, font) {
    // Fit real text before truncating. Never compress the letters to fit a line.
    for (let size = 106; size >= 58; size -= 8) {
      ctx.font = font(size);
      const lines = [''];
      for (const word of title.trim().split(/\s+/)) {
        const line = (lines.at(-1) + ' ' + word).trim();
        if (lines.at(-1) && ctx.measureText(line).width > 904) lines.push(word);
        else lines[lines.length - 1] = line;
      }
      if (size > 58 && (lines.length > 3 || lines.some(l => ctx.measureText(l).width > 904))) continue;
      const visible = lines.slice(0, 4);
      if (lines.length > 4) visible[3] += '…';
      // Balance the last pair of lines so a short word isn't left on its own.
      if (visible.length > 1) {
        const before = visible.length - 2;
        const words = visible[before].split(' ');
        const width = text => ctx.measureText(text).width;
        while (words.length > 1) {
          const next = words.at(-1) + ' ' + visible.at(-1);
          if (width(next) >= width(visible[before])) break;
          words.pop();
          visible[before] = words.join(' ');
          visible[before + 1] = next;
        }
      }
      return { lines: visible, step: Math.round(size * 1.1) };
    }
  }

  // Only the public hostname goes into the JPEG. Copy keeps the caller's URL.
  function drawCard(canvas, data, options, { picture, mark, original }, story) {
    const h = story ? 1920 : 1350;
    canvas.width = 1080;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const jpeg = () => new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .95));
    if (story && original && original.naturalWidth === 1080 && original.naturalHeight === h) {
      ctx.drawImage(original, 0, 0);
      return jpeg();
    }

    const host = new URL(data.url).hostname;
    const brand = options.brand || host;
    const style = scope.getComputedStyle(canvas);
    const font = size => style.fontWeight + ' ' + size + 'px ' + style.fontFamily;
    const ink = options.ink || '#fff';
    const bg = options.background || '#161616';
    const accent = options.accent || ink;
    const cover = options.layout === 'cover';
    const bleed = picture && options.layout === 'bleed';
    const center = cover || options.layout === 'center';
    const x = center ? 540 : 80;
    const top = story ? 238 : 86;
    const foot = h - (story ? 290 : 90);
    const fit = (img, cx, cy, width, height) => {
      const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
      const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
    };
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, h);
    if (bleed) {
      // Keep more of the wide still in view and fade it into the site's ink.
      const height = h * .76;
      const scale = Math.max(1080 / picture.naturalWidth, height / picture.naturalHeight);
      const w = picture.naturalWidth * scale, ph = picture.naturalHeight * scale;
      ctx.drawImage(picture, (1080 - w) / 2, (height - ph) / 2, w, ph);
      const shade = ctx.createLinearGradient(0, 0, 0, height);
      shade.addColorStop(0, bg);
      shade.addColorStop(.42, 'transparent');
      shade.addColorStop(.56, 'transparent');
      shade.addColorStop(1, bg);
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 1080, height);
      ctx.fillStyle = bg;
      ctx.fillRect(0, height, 1080, h - height);
    }
    ctx.textAlign = center ? 'center' : 'left';
    ctx.fillStyle = ink;
    const caps = text => style.textTransform === 'uppercase' ? text.toUpperCase() : text;
    if (mark && center) fit(mark, 540, top + 50, 430, 126);
    else {
      if (mark) fit(mark, 133, top + 46, 106, 106);
      ctx.font = font(54);
      ctx.fillText(caps(brand), x + (mark ? 138 : 0), top + 62, mark ? 780 : 920);
    }
    const title = (options.title || data.title).trim();
    const short = [' — ', ' · ', ' | ', ' - '].reduce((s, sep) =>
      s.endsWith(sep + brand) ? s.slice(0, -sep.length - brand.length) : s, title);
    const caption = short.startsWith(brand + ' | ') ? short.slice(brand.length + 3) : short;
    const showTitle = !picture || (short !== brand && !cover);
    const { lines, step } = titleLines(ctx, caps(caption), font);
    const bottom = foot - 122;
    const base = picture ? bottom - step * (lines.length - 1) : h / 2 - step * (lines.length - 2) / 2;
    if (showTitle) lines.forEach((line, i) => ctx.fillText(line, x, base + step * i, 920));
    if (picture && !bleed) {
      const y = top + 172;
      const end = showTitle ? base - step - 34 : foot - 90;
      fit(picture, 540, (y + end) / 2, center ? 920 : 1080, end - y);
    }
    ctx.fillStyle = accent;
    ctx.fillRect(center ? 484 : 80, foot - 66, center ? 112 : 920, 5);
    ctx.fillStyle = ink;
    ctx.font = '500 36px ' + scope.getComputedStyle(canvas.parentElement).fontFamily;
    ctx.fillText(host, x, foot, 920);
    return jpeg();
  }

  // Also usable by sites with custom server-rendered links. No image is loaded until requested.
  function imageButton(host, data, options = {}, labels) {
    const doc = host.ownerDocument;
    const element = make(doc);
    const t = messages(doc, labels);
    const button = element('button', { type: 'button', 'data-instagram': '', 'aria-haspopup': 'dialog',
      title: t.imageLabel, 'aria-label': t.imageLabel });
    const ns = 'http://www.w3.org/2000/svg';
    const svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = doc.createElementNS(ns, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2.2');
    path.setAttribute('d', 'M8 2h8q6 0 6 6v8q0 6-6 6H8q-6 0-6-6V8q0-6 6-6ZM16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M17 6.5h1.6');
    svg.append(path);
    button.append(svg);
    button.onclick = async () => {
      const dialog = element('dialog', { class: 'dw-share-picker dw-share-art', 'aria-label': t.imageLabel });
      const action = (label, attrs) => element('button', { type: 'button', ...attrs }, label);
      const header = element('div', { class: 'dw-share-heading' });
      const close = action('×', { 'aria-label': t.close });
      header.append(element('strong', {}, 'Instagram'), close);
      const canvas = element('canvas', { 'aria-label': data.title, role: 'img' });
      const formats = element('div', { class: 'dw-share-formats' });
      const format = (label, ratio) => {
        const control = action(label, { 'aria-label': label + ' ' + ratio });
        control.append(element('span', {}, ratio));
        return control;
      };
      const story = format(t.story, '9:16'), post = format(t.post, '4:5');
      formats.append(story, post);
      const save = action(t.save, { 'data-save': '' }), send = action(t.send, { 'data-send': '' });
      const copy = action(t.copyLink, { 'data-link': '' });
      const status = element('span', { role: 'status' });
      const manual = element('input', { readonly: '', hidden: '', 'aria-label': t.manual });
      const hint = element('small', {}, t.hint);
      dialog.append(header, canvas, formats, save, send, copy, manual, status, hint);
      host.append(dialog);
      close.onclick = () => dialog.close();
      dialog.onclose = () => {
        dialog.remove();
        button.focus();
      };
      copy.onclick = () => copyLink(data.url, () => {
        manual.hidden = true;
        status.textContent = t.copied;
      }, url => {
        status.textContent = t.manual;
        manual.value = url;
        manual.hidden = false;
        manual.focus();
        manual.select();
      });
      dialog.showModal();
      const src = options.src ?? doc.querySelector('meta[property="og:image"]')?.content;
      const style = scope.getComputedStyle(canvas);
      const assets = Promise.all([loadPicture(src), loadPicture(options.mark), loadPicture(options.storySrc),
        doc.fonts?.load(style.fontWeight + ' 54px ' + style.fontFamily, data.title + options.brand).catch(() => {})]);
      async function render(isStory) {
        hint.hidden = !isStory;
        send.hidden = true;
        save.disabled = story.disabled = post.disabled = true;
        story.setAttribute('aria-pressed', String(isStory));
        post.setAttribute('aria-pressed', String(!isStory));
        try {
          const [picture, mark, original] = await assets;
          if (!dialog.open) return;
          const blob = await drawCard(canvas, data, options, { picture, mark, original }, isStory);
          if (!blob) throw new Error('Image unavailable');
          const name = isStory ? 'story.jpg' : 'post.jpg';
          save.onclick = () => {
            const href = URL.createObjectURL(blob);
            element('a', { href, download: name }).click();
            setTimeout(() => URL.revokeObjectURL(href), 60000);
          };
          save.disabled = story.disabled = post.disabled = false;
          if (scope.navigator.share && scope.navigator.canShare && scope.File) {
            const files = [new File([blob], name, { type: blob.type })];
            send.hidden = !scope.navigator.canShare({ files });
            send.onclick = async () => {
              try { await scope.navigator.share({ files }); }
              catch (error) { if (error.name !== 'AbortError') send.hidden = true; }
            };
          }
        } catch {
          if (save.disabled) status.textContent = t.unavailable;
        }
      }
      story.onclick = () => render(true);
      post.onclick = () => render(false);
      await render(true);
    };
    return button;
  }

  // Mount into a dedicated host. Reopening a sheet may supply a new public URL.
  function mount(host, data, { icons, labels, inline = false, compact = false, destinations, image, rememberServer, onShared } = {}) {
    const doc = host.ownerDocument;
    const t = messages(doc, labels);
    const element = make(doc);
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
      mount(body, data, { icons, labels, destinations, image, inline: true, rememberServer, onShared });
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
      const order = destinations || ['mastodon', 'bluesky', 'x', 'threads', 'instagram', 'linkedin', 'facebook', 'reddit', 'email'];
      for (const key of new Set(order)) {
        if (key === 'mastodon') bar.append(mastodon);
        if (key === 'instagram' && image) bar.append(imageButton(host, data, image, labels));
        const name = networks.find(network => network.toLowerCase() === key);
        if (!name) continue;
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

  Object.defineProperty(scope, 'DustWaveShareBar', { value: Object.freeze({ mount, enhanceLinks, share, copyLink, imageButton }) });
  // Opt in on public, single-item pages with a server-selected canonical URL.
  for (const host of scope.document?.querySelectorAll('[data-dw-share]') || []) {
    const doc = host.ownerDocument;
    const url = doc.querySelector('link[rel="canonical"]')?.href;
    const title = doc.querySelector('meta[property="og:title"]')?.content || doc.title;
    if (!url || !title || !scope.DustWaveShareLinks) continue;
    const { dwShare: icons, brand, background, ink, src, accent, layout, mark, destinations } = host.dataset;
    mount(host, { title, url }, { icons, compact: true, image: { brand, background, ink, src, accent, layout, mark },
      destinations: destinations?.split(/\s+/) });
  }
})(globalThis);
