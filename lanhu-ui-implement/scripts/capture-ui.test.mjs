import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { captureUI, inspectPlan } from './capture-ui.mjs';

// Use only the calling project's existing Playwright; never install, download, or relink dependencies.
const { chromium } = createRequire(resolve('package.json'))('@playwright/test');
const executablePath = process.env.CAPTURE_TEST_CHROMIUM;
test('Static preflight shares merge rules and catches coverage adaptation errors without page access', async () => {
  const plan = {
    defaults: {
      ready: 'main',
      resourceRoot: 'body',
      boundaryProbe: true,
      measurements: { footer: 'footer' },
      screenshot: { fullPage: false },
      checks: [{ type: 'equal', selector: '.item', metric: 'height' }],
    },
    targets: [
      {
        id: 'single',
        boundaryProbe: false,
        checks: [],
        steps: [
          { id: 'start', measurements: { item: '.single' } },
          { id: 'end', measurements: { item: '.last' } },
        ],
      },
    ],
    coverage: {
      'single-start': {
        measurements: { item: '.single', footer: 'footer' },
        boundaryProbe: false,
        checks: [],
      },
      'single-end': {
        measurements: { footer: 'footer', item: '.last' },
        boundaryProbe: false,
      },
    },
  };
  const snapshot = structuredClone(plan);
  const inspected = await inspectPlan(plan);
  assert.deepEqual(plan, snapshot);
  assert.equal(inspected.visualVerdict, 'pending');
  assert.deepEqual(
    inspected.targets.map((t) => [t.id, t.reuse]),
    [
      ['single-start', false],
      ['single-end', true],
    ],
  );
  assert.deepEqual(inspected.targets[0].measurements, {
    footer: 'footer',
    item: '.single',
  });
  assert.deepEqual(inspected.targets[0].checks, []);
  assert.deepEqual(inspected.targets[0].screenshot, { fullPage: false });
  // Any page access or prepare call fails, proving invalid input is rejected before browser access.
  const page = new Proxy(
    {},
    {
      get() {
        assert.fail('Preflight must not access the page');
      },
    },
  );
  for (const [change, error] of [
    [
      (p) => {
        delete p.targets[0].boundaryProbe;
      },
      /single-start.boundaryProbe/,
    ],
    [
      (p) => {
        p.defaults.measurements.extra = '.pair';
      },
      /single-start.measurements/,
    ],
    [
      (p) => {
        delete p.coverage['single-end'];
      },
      /coverage target mismatch/,
    ],
    [
      (p) => {
        p.coverage.unused = {};
      },
      /coverage target mismatch/,
    ],
    [
      (p) => {
        p.targets[0].steps[1].viewport = { width: 1, height: 1 };
      },
      /Reused capture points/,
    ],
    [
      (p) => {
        p.targets[0].steps = [];
      },
      /steps/,
    ],
    [
      (p) => {
        p.targets[0].steps[1].id = 'start';
      },
      /unique/,
    ],
    [
      (p) => {
        p.targets[0].checks = [{ type: 'guess' }];
      },
      /Unknown check/,
    ],
    [
      (p) => {
        p.targets = {};
      },
      /targets/,
    ],
  ]) {
    const bad = structuredClone(plan);
    change(bad);
    // Real capture still requires output paths; keep other inputs valid to isolate the intended error.
    for (const target of Array.isArray(bad.targets) ? bad.targets : [])
      if (Array.isArray(target.steps)) for (const step of target.steps) step.screenshot = { path: '/unused.png' };
    await assert.rejects(
      captureUI(page, bad, () => assert.fail('prepare must not run')),
      error,
    );
  }
  const legacy = structuredClone(plan);
  delete legacy.coverage;
  assert.equal((await inspectPlan(legacy)).ok, true);
});

const picture =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/></svg>',
  );
const fixture = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>
body{margin:0}.row{display:flex;width:160px;overflow:auto;scroll-behavior:auto}.tile{flex:0 0 80px;height:80px;background-image:url('${picture}')}.pair{flex-basis:160px}.broken .pair{height:86px}.short{height:20px;overflow:auto}.short>div{height:80px} img{width:8px;height:8px}
</style><main><div class="row"><div class="tile"></div><div class="tile pair"></div><div class="tile"></div></div><div class="short"><div>end</div></div><img src="${picture}"></main><script>
if(location.pathname==='/broken')document.body.className='broken';
if(location.pathname==='/missing')document.querySelector('img').src='/404.png';
</script>`;

test('Generic capture: layouts, resources, scrolling, and failure evidence', async (t) => {
  const server = createServer((req, res) => {
    if (req.url === '/404.png') {
      res.writeHead(404);
      res.end();
    } else {
      if (req.url === '/gone') res.statusCode = 404;
      res.setHeader('content-type', 'text/html');
      res.end(fixture);
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`; // Independent synthetic fixture; never accesses project pages.
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : { channel: 'chrome' }) });
  const context = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    viewport: { width: 360, height: 640 },
  });
  const page = await context.newPage();
  const directory = mkdtempSync(join(tmpdir(), 'capture-ui-test-'));
  const target = (id, extra = {}) => ({
    id,
    url,
    ready: 'main',
    resourceRoot: 'main',
    screenshot: { path: join(directory, `${id}.png`) },
    measurements: { tiles: '.tile' },
    ...extra,
  });
  try {
    await t.test('Each step checks the declared desktop context even without scene overrides', async () => {
      const targets = ['resize', 'theme'].map((id) => target(id, {
        steps: ['first', 'changed'].map((step) => ({ id: step, screenshot: { path: join(directory, `${id}-${step}.png`) } })),
      }));
      targets.push(target('independent'));
      const result = await captureUI(page, {
        contextOptions: { viewport: { width: 1133, height: 677 }, colorScheme: 'light' }, targets,
      }, async (current, point) => {
        if (point.id === 'resize-changed') await current.setViewportSize({ width: 521, height: 614 });
        if (point.id === 'theme-changed') await current.emulateMedia({ colorScheme: 'dark' });
      });
      assert.deepEqual(result.records.map((r) => r.ok), [true, false, true, false, true]);
      assert.match(result.records[1].error, /Viewport/);
      assert.match(result.records[3].error, /Color scheme/);
      for (const index of [1, 3]) assert.equal(result.records[index].screenshot, null);
    });
    await t.test('Scheme is checked per scene and reset even after a failed point', async () => {
      const dark = () => page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches);
      const initial = await dark();
      const targets = ['light', 'dark'].map((colorScheme) => target(colorScheme, { colorScheme }));
      const result = await captureUI(page, { targets });
      assert.equal(result.ok, true);
      assert.deepEqual(result.records.map((r) => r.actual.colorScheme), ['light', 'dark']);
      assert.equal(await dark(), initial);
      const failed = await captureUI(page, { targets: [targets[0]] }, () => page.emulateMedia({ colorScheme: 'dark' }));
      assert.match(failed.records[0].error, /Color scheme/);
      assert.equal(failed.records[0].screenshot, null);
      assert.equal(await dark(), initial);
      await assert.rejects(inspectPlan({ targets: [target('bad', { colorScheme: 'blue' })] }), /colorScheme/);
    });
    await t.test(
      'Mobile context, resources, mixed equal heights, and top alignment pass; animation injection is removed',
      async () => {
        const result = await captureUI(page, {
          expected: { touch: true, dpr: 2, zoom: 1 },
          targets: [
            target('mixed', {
              checks: [
                { type: 'equal', selector: '.tile', metric: 'height' },
                { type: 'equal', selector: '.tile', metric: 'y' },
                {
                  type: 'size',
                  selector: '.tile',
                  metric: 'height',
                  value: 80,
                },
                { type: 'inside', selector: '.row', container: 'main' },
              ],
            }),
          ],
        });
        assert.equal(result.ok, true);
        assert.equal(result.visualVerdict, 'pending');
        assert.equal(result.records[0].resources.total, 1);
        assert.equal(await page.locator('style').count(), 1);
        assert.ok(existsSync(result.records[0].screenshot));
      },
    );
    await t.test(
      'Shared defaults and consecutive captures navigate once and recheck resources at each point',
      async () => {
        let navigations = 0;
        const goto = page.goto.bind(page);
        page.goto = (...args) => {
          navigations++;
          return goto(...args);
        };
        try {
          const result = await captureUI(page, {
            defaults: {
              ready: 'main',
              resourceRoot: 'main',
              measurements: { tiles: '.tile' },
              checks: [{ type: 'equal', selector: '.tile', metric: 'height' }],
            },
            targets: [
              {
                id: 'scene',
                url,
                steps: [
                  {
                    id: 'first',
                    screenshot: { path: join(directory, 'first.png') },
                  },
                  {
                    id: 'end',
                    scroll: { selector: '.row', axis: 'x', to: 'end' },
                    screenshot: { path: join(directory, 'end.png') },
                  },
                ],
              },
            ],
          });
          assert.equal(navigations, 1);
          assert.equal(result.ok, true);
          assert.equal(result.records.length, 2);
          assert.ok(result.records.every((record) => record.resources.total === 1 && record.timingsMs.screenshot >= 0));
          const failure = await captureUI(page, {
            defaults: { ready: 'main', resourceRoot: 'main' },
            targets: [
              {
                id: 'failed-scene',
                url,
                steps: [
                  {
                    id: 'first',
                    checks: [
                      {
                        type: 'size',
                        selector: '.tile',
                        metric: 'height',
                        value: 999,
                      },
                    ],
                    screenshot: { path: join(directory, 'bad.png') },
                  },
                  {
                    id: 'second',
                    screenshot: { path: join(directory, 'blocked.png') },
                  },
                ],
              },
            ],
          });
          assert.equal(failure.records[1].ok, false);
          assert.equal(failure.records[1].screenshot, null);
        } finally {
          page.goto = goto;
        }
      },
    );
    await t.test('Replay preflight rejects missing URLs and resize rejects a native viewport', async () => {
      const explicit = target('first');
      const implicit = target('second', { url: undefined });
      await assert.rejects(inspectPlan({ contextOptions: {}, targets: [explicit, implicit] }, ['second']), /second.*explicit.*url/i);
      await assert.rejects(inspectPlan({ contextOptions: {}, targets: [target('relative', { url: '/fixture' })] }), /contextOptions.baseURL/);
      assert.equal((await inspectPlan({ contextOptions: { baseURL: url }, targets: [target('relative', { url: '/fixture' })] })).ok, true);
      const resized = target('fixed', { viewport: { width: 320, height: 568 } });
      await assert.rejects(inspectPlan({ contextOptions: { viewport: null }, targets: [resized, explicit] }), /fixed.*viewport/i);
      await assert.rejects(inspectPlan({ targets: [explicit] }, ['first']), /contextOptions/);
      const native = await browser.newPage({ viewport: null });
      try {
        const result = await captureUI(native, { targets: [resized, explicit] });
        assert.equal(result.ok, false);
        assert.deepEqual(result.records, []);
        assert.match(result.batchFailures[0].error, /fixed.*viewport/i);
        assert.equal(native.viewportSize(), null);
      } finally {
        await native.close();
      }
    });
    await t.test('An HTTP error document cannot satisfy readiness or block independent scenes', async () => {
      const result = await captureUI(page, { targets: [
        target('http-error', {
          url: `${url}/gone`,
          steps: [
            { id: 'initial', screenshot: { path: join(directory, 'http-initial.png') } },
            { id: 'reuse', screenshot: { path: join(directory, 'http-reuse.png') } },
          ],
        }),
        target('healthy'),
      ] });
      assert.equal(result.ok, false);
      assert.deepEqual(result.records.map(({ phase, ok }) => [phase, ok]), [
        ['navigation', false], ['dependency', false], [undefined, true],
      ]);
      assert.deepEqual(result.records[0].navigation, { status: 404, url: `${url}/gone` });
      assert.equal(result.records[0].screenshot, null);
    });
    await t.test('Replay starts from the same declared browser settings and discards site storage', async () => {
      const replay = {
        contextOptions: { viewport: { width: 390, height: 660 }, colorScheme: 'light' },
        targets: [
          target('trial', { viewport: { width: 320, height: 568 }, colorScheme: 'dark' }),
          target('supplement'),
        ],
      };
      const trial = await captureUI(page, replay, {
        scenes: ['trial'],
        prepare: (current) => current.evaluate(() => {
          localStorage.setItem('fixtureMode', 'trial');
          sessionStorage.setItem('fixtureMode', 'trial');
          document.cookie = 'fixtureMode=trial';
        }),
      });
      assert.equal(trial.ok, true);
      const createHooks = () => {
        let visited = false;
        return {
          async prepare(current, point) {
            assert.equal(visited, false, 'hook factory state leaked between scenes');
            visited = true;
            if (point.id === 'trial') {
              await current.evaluate(() => {
                localStorage.setItem('fixtureMode', 'trial');
                sessionStorage.setItem('fixtureMode', 'trial');
                document.cookie = 'fixtureMode=trial';
              });
            } else {
              const storage = await current.evaluate(() => [localStorage.getItem('fixtureMode'), sessionStorage.getItem('fixtureMode'), document.cookie]);
              assert.deepEqual(storage, [null, null, '']);
            }
          },
        };
      };
      const supplement = await captureUI(page, replay, { scenes: ['supplement'], createHooks });
      assert.equal(supplement.ok, true, supplement.records[0]?.error);
      const supplementImage = readFileSync(supplement.records[0].screenshot);
      const full = await captureUI(page, replay, { createHooks });
      assert.equal(full.ok, true);
      assert.deepEqual(readFileSync(full.records[1].screenshot), supplementImage);
      assert.deepEqual(supplement.records[0].actual, full.records[1].actual);
      assert.deepEqual(supplement.records[0].actual.viewport, { width: 390, height: 660 });
    });
    await t.test('Scene selection preserves step state and cleans up mocks after both success and setup failure', async () => {
      const plan = {
        contextOptions: { isMobile: true, hasTouch: true, viewport: { width: 360, height: 640 } },
        targets: [
          target('modal', {
            viewport: { width: 320, height: 568 },
            steps: [
              { id: 'load', screenshot: { path: join(directory, 'load.png') } },
              { id: 'open', ready: 'dialog[open]', screenshot: { path: join(directory, 'open.png') } },
            ],
          }),
          target('after'),
        ],
      };
      const calls = [];
      const routeUrl = `${url}/`;
      let data;
      const setup = async (current, batch) => {
        calls.push('setup');
        await batch.route(routeUrl, (route) => route.fulfill({
          contentType: 'text/html',
          body: `<main><p>${data}</p><button onclick="document.querySelector('dialog').showModal()">Open</button><dialog>Details</dialog></main>`,
        }));
        batch.onCleanup(() => calls.push('cleanup'));
      };
      const options = {
        scenes: ['modal'],
        setup,
        beforeNavigate(current, point) {
          calls.push(point.sceneId);
          data = 'first navigation';
        },
        async prepare(current, point) {
          calls.push(point.id);
          assert.equal(await current.locator('p').textContent(), 'first navigation');
          if (point.reuse) await current.getByRole('button', { name: 'Open' }).click();
        },
      };
      const originalViewport = page.viewportSize();
      const result = await captureUI(page, plan, options);
      assert.equal(result.ok, true);
      assert.deepEqual(result.scope.plannedScenes, ['modal', 'after']);
      assert.deepEqual(result.scope.selectedPoints, ['modal-load', 'modal-open']);
      assert.equal(result.scope.allScenesSelected, false);
      assert.deepEqual(calls, ['setup', 'modal', 'modal-load', 'modal-open', 'cleanup']);
      assert.ok(result.records.every(({ actual }) => actual.viewport.height === 568));
      assert.deepEqual(page.viewportSize(), originalViewport);
      assert.equal(await page.locator('dialog[open]').count(), 0);
      const setupFailure = await captureUI(page, plan, {
        ...options,
        async setup(current, batch) {
          await setup(current, batch);
          throw new Error('fixture setup failed');
        },
      });
      assert.deepEqual(setupFailure.batchFailures, [{ sceneId: 'modal', phase: 'setup', error: 'fixture setup failed' }]);
      assert.deepEqual(setupFailure.records, []);
      await page.reload();
      assert.equal(await page.locator('dialog').count(), 0);
      const failed = await captureUI(page, plan, {
        scenes: ['after', 'modal'],
        beforeNavigate(current, point) {
          if (point.sceneId === 'modal') throw new Error('fixture data failed');
        },
      });
      assert.deepEqual(failed.scope.selectedScenes, ['modal', 'after']);
      assert.deepEqual(failed.records.map(({ id, phase, ok }) => [id, phase, ok]), [
        ['modal-load', 'beforeNavigate', false],
        ['modal-open', 'dependency', false],
        ['after', undefined, true],
      ]);
    });
    await t.test('Multiple resource roots and explicit element cropping reuse one capture function', async () => {
      const result = await captureUI(page, {
        targets: [
          target('crop', {
            resourceRoot: '.row, .short',
            screenshot: {
              path: join(directory, 'crop.png'),
              selector: '.row',
            },
          }),
        ],
      });
      assert.equal(result.ok, true);
      assert.equal(result.records[0].resources.total, 1);
      assert.ok(existsSync(result.records[0].screenshot));
    });
    await t.test(
      'Unequal 80/86 mixed heights fail with diagnostic images while independent scenes continue',
      async () => {
        const result = await captureUI(page, {
          targets: [
            target('broken', {
              url: `${url}/broken`,
              checks: [{ type: 'equal', selector: '.tile', metric: 'height' }],
            }),
            target('after'),
          ],
        });
        assert.equal(result.ok, false);
        assert.equal(result.records[0].checks[0].ok, false);
        assert.ok(existsSync(result.records[0].screenshot));
        assert.equal(result.records[1].ok, true);
      },
    );
    await t.test(
      'Horizontal last item is reachable; record programmatic scrolling, not gesture certification',
      async () => {
        const result = await captureUI(page, {
          targets: [
            target('scroll', {
              scroll: {
                selector: '.row',
                axis: 'x',
                to: 'end',
                requireOverflow: true,
              },
              checks: [
                {
                  type: 'inside',
                  selector: '.tile:last-child',
                  container: '.row',
                },
              ],
            }),
          ],
        });
        assert.equal(result.ok, true);
        assert.equal(result.records[0].scroll.method, 'programmatic');
        assert.equal(result.records[0].scroll.status, 'applicable');
      },
    );
    await t.test('No overflow is not applicable and fails only when overflow is required', async () => {
      const scroll = { selector: 'main', axis: 'y', to: 'end' };
      const result = await captureUI(page, {
        targets: [
          target('no-scroll', { scroll }),
          target('required-scroll', {
            scroll: { ...scroll, requireOverflow: true },
          }),
        ],
      });
      assert.equal(result.records[0].ok, true);
      assert.equal(result.records[0].scroll.status, 'not_applicable');
      assert.equal(result.records[1].ok, false);
    });
    await t.test('Vertical last-item reachability and containment checks', async () => {
      const result = await captureUI(page, {
        targets: [
          target('vertical', {
            scroll: {
              selector: '.short',
              axis: 'y',
              to: 'end',
              requireOverflow: true,
            },
          }),
        ],
      });
      assert.equal(result.ok, true);
      assert.equal(await page.locator('.short').evaluate((el) => el.scrollTop), 60);
    });
    await t.test('Optional prepare sets business state while RTL scrolling records the actual endpoint', async () => {
      const result = await captureUI(
        page,
        {
          targets: [
            target('rtl', {
              scroll: {
                selector: '.row',
                axis: 'x',
                to: 'end',
                requireOverflow: true,
              },
            }),
          ],
        },
        async (current) => {
          await current.locator('.row').evaluate((el) => {
            el.style.direction = 'rtl';
          });
        },
      );
      assert.equal(result.ok, true);
      assert.ok(result.records[0].scroll.actual < 0);
      assert.equal(result.records[0].scroll.actual, result.records[0].scroll.requested);
    });
    await t.test('Image failure produces no comparable screenshot', async () => {
      const result = await captureUI(page, {
        targets: [target('missing', { url: `${url}/missing` })],
      });
      assert.equal(result.ok, false);
      assert.equal(result.records[0].resources.failed.length, 1);
      assert.equal(result.records[0].phase, 'resources');
      assert.equal(result.records[0].screenshot, null);
    });
    await t.test('Readiness timeout, zero matches, and incorrect DPR cannot pass', async () => {
      const result = await captureUI(page, {
        timeoutMs: 100,
        targets: [
          target('timeout', { ready: '.absent' }),
          target('zero', {
            checks: [
              {
                type: 'size',
                selector: '.absent',
                metric: 'width',
                value: 0,
              },
            ],
          }),
        ],
      });
      assert.equal(result.records[0].ok, false);
      assert.equal(result.records[1].checks[0].ok, false);
      const wrongDpr = await captureUI(page, {
        expected: { dpr: 1 },
        targets: [target('dpr')],
      });
      assert.equal(wrongDpr.ok, false);
      await assert.rejects(
        captureUI(page, {
          targets: [target('unknown', { checks: [{ type: 'guess' }] })],
        }),
        /Unknown check/,
      );
    });
    await t.test('Desktop and mobile contexts remain distinct; viewport size does not prove mobile mode', async () => {
      const desktop = await browser.newContext({
        viewport: { width: 360, height: 640 },
      });
      try {
        const result = await captureUI(await desktop.newPage(), {
          expected: { touch: true },
          targets: [target('desktop')],
        });
        assert.equal(result.ok, false);
        assert.match(result.records[0].error, /Touch/);
      } finally {
        await desktop.close();
      }
    });
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
    rmSync(directory, { recursive: true });
  }
});
