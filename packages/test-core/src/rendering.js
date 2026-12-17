export async function waitForStableRendering(page, fontTimeoutMs = 2000) {
  await page.evaluate(async timeoutMs => {
    const fontsReady = document.fonts?.ready
      ? Promise.resolve(document.fonts.ready).catch(() => undefined)
      : Promise.resolve();
    await Promise.race([fontsReady, new Promise(resolve => window.setTimeout(resolve, timeoutMs))]);
    await new Promise(resolve => window.requestAnimationFrame(resolve));
    await new Promise(resolve => window.requestAnimationFrame(resolve));
  }, fontTimeoutMs);
}

// Serve a same-origin stylesheet so strict CSP fixtures exercise text scaling.
export async function applyTextScale(page, percent = 200, { pathPrefix = "/__text-scale-" } = {}) {
  if (!Number.isFinite(percent) || percent <= 0 || percent > 1000) throw new RangeError("Invalid text scale");
  if (!/^\/[A-Za-z0-9_/-]+$/.test(pathPrefix)) throw new TypeError("A same-origin path prefix is required");
  const stylesheetPath = `${pathPrefix}${percent}.css`;
  await page.route(`**${stylesheetPath}`, route => route.fulfill({
    contentType: "text/css", body: `:root { font-size: ${percent}% !important; }`
  }));
  await page.addStyleTag({ url: stylesheetPath });
  await waitForStableRendering(page);
}

// Serve the caller's pinned axe script through the page origin, including strict CSP pages.
export async function axeViolations(page, { scriptPath, selector = '', tags } = {}) {
  if (!await page.evaluate(() => Boolean(window.axe))) {
    if (!scriptPath) throw new TypeError('An axe script path is required');
    await page.route('**/__axe-core.js', route => route.fulfill({
      path: scriptPath, contentType: 'application/javascript'
    }), { times: 1 });
    await page.addScriptTag({ url: '/__axe-core.js' });
  }
  await waitForStableRendering(page);
  return page.evaluate(async ({ selector, tags }) => {
    const root = selector ? document.querySelector(selector) : document;
    if (!root) throw new Error('Missing axe context ' + selector);
    const options = { resultTypes: ['violations'] };
    if (tags) options.runOnly = { type: 'tag', values: tags };
    const { violations } = await window.axe.run(root, options);
    return violations.map(({ id, nodes }) => ({
      id, failures: nodes.map(({ target, failureSummary }) => ({ target, failureSummary }))
    }));
  }, { selector, tags });
}

// Pass this self-contained function to Playwright's addInitScript. No device UI or clipboard writes.
export function installShareProbe({ native = true, clipboard = true, cancelNext = false } = {}) {
  const probe = window.shareProbe = { calls: [], cancelNext };
  Object.defineProperty(navigator, 'share', { configurable: true, value: native ? async data => {
    probe.calls.push(data);
    if (probe.cancelNext) {
      probe.cancelNext = false;
      throw new DOMException('Canceled', 'AbortError');
    }
  } : undefined });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard ? {
    writeText: async text => { probe.calls.push(text); }
  } : undefined });
}
