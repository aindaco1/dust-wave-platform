// Render trusted consumer templates in an isolated browser, without a web server.
// Each asset is explicitly mapped to a local file by the caller.
export async function renderPosters({ launch, html, assets, jobs, compose, layout, write, quality }) {
  const origin = 'https://poster.test';
  const browser = await launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1, serviceWorkers: 'block' });
    const denied = [];
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) {
        const key = url.pathname.slice(1);
        if (!key) return route.fulfill({ contentType: 'text/html', body: html });
        if (assets.has(key)) return route.fulfill({ path: assets.get(key) });
      }
      denied.push(url.pathname);
      return route.abort();
    });
    await page.goto(origin + '/');
    for (const job of jobs) {
      const { width, height } = job;
      await page.setViewportSize({ width, height });
      await page.evaluate(compose, job.data);
      await page.evaluate(async () => {
        await Promise.all(Array.from(document.images, image => image.decode()));
        await document.fonts.ready;
        if ([...document.fonts].some(font => font.status === 'error')) throw Error('Missing poster font');
      });
      if (layout) await page.evaluate(layout);
      const bytes = await page.screenshot({ type: 'jpeg', quality });
      if (denied.length) throw Error('Unapproved poster resource: ' + denied[0]);
      await write(job, bytes);
    }
  } finally {
    await browser.close();
  }
}
