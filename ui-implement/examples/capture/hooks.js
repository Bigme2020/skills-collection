() => {
  let label;
  return {
    async setup(page, batch) {
      await batch.route('https://capture-fixture.test/preview', (route) => route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
          <meta name="color-scheme" content="light dark">
          <main><p></p><button>Details</button><dialog>Fixture details</dialog></main>
          <script>
            fetch('/data').then(response => response.json()).then(({ label }) => {
              document.querySelector('p').textContent = label;
              document.querySelector('main').dataset.ready = '';
            });
            document.querySelector('button').onclick = () => document.querySelector('dialog').showModal();
          </script>`,
      }));
      await batch.route('https://capture-fixture.test/data', (route) => route.fulfill({ json: { label } }));
    },
    beforeNavigate(page, point) {
      label = point.label;
    },
    async prepare(page, point) {
      if (!point.reuse) return;
      await page.locator(point.resourceRoot).locator('p').waitFor();
      const actual = await page.locator('p').textContent();
      if (actual !== point.label) throw new Error(`Expected ${point.label}, received ${actual}`);
      await page.getByRole('button', { name: 'Details' }).click();
    },
  };
}
