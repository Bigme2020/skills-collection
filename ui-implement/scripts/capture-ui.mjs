// No project dependencies; share this function between Playwright tests and playwright-cli run-code.
// Keep it self-contained: the CLI serializes the function instead of importing it in the browser runtime.
export async function captureUI(page, plan, options, inspectOnly = false) {
  if (typeof options === 'function') options = { prepare: options };
  const { scenes, createHooks, bindScreenshots } = options ?? {};
  const records = [];
  const requireValue = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  requireValue(Array.isArray(plan.targets) && plan.targets.length > 0, 'targets must be a nonempty array');
  const defaults = plan.defaults || {};
  const merge = (base, override) => ({
    ...base,
    ...override,
    measurements: { ...base.measurements, ...override.measurements },
    screenshot: { ...base.screenshot, ...override.screenshot },
  });
  // steps describe capture points within one scene; prepare still handles business actions.
  const sceneIds = new Set();
  const validId = (id) => typeof id === 'string' && /^[\w-]+$/.test(id);
  const targets = plan.targets.flatMap((target) => {
    requireValue(validId(target?.id) && !sceneIds.has(target.id), 'Scene id must be unique and contain only letters, digits, _, and -');
    sceneIds.add(target.id);
    const scene = merge(defaults, target);
    if (!target.steps) return [{ ...scene, sceneId: target.id, reuse: false }];
    if (!Array.isArray(target.steps) || !target.steps.length) throw new Error('steps must be a nonempty array');
    return target.steps.map((step, index) => {
      if (index > 0 && (step.url !== undefined || step.viewport !== undefined))
        throw new Error('Reused capture points cannot change url/viewport; create another scene');
      if (step.colorScheme !== undefined && step.colorScheme !== scene.colorScheme)
        throw new Error('Set colorScheme on the scene, not an individual step');
      requireValue(validId(step.id), 'Each capture point must specify a valid step id');
      const point = merge(scene, step);
      if (index > 0 && target.steps[0].viewport !== undefined) point.viewport = target.steps[0].viewport;
      return {
        ...point,
        id: `${target.id}-${step.id}`,
        sceneId: target.id,
        reuse: index > 0,
      };
    });
  });
  const ids = new Set();
  for (const target of targets) {
    requireValue(
      validId(target.id) && !ids.has(target.id),
      'target.id must be unique and contain only letters, digits, _, and -',
    );
    ids.add(target.id);
    requireValue([undefined, 'light', 'dark'].includes(target.colorScheme), 'colorScheme must be light or dark');
    requireValue(
      typeof target.ready === 'string' && typeof target.resourceRoot === 'string',
      `${target.id}: must specify ready and resourceRoot`,
    );
    requireValue(
      inspectOnly || typeof target.screenshot.path === 'string',
      `${target.id}: must specify screenshot.path`,
    );
    for (const rule of target.checks || []) {
      requireValue(['equal', 'size', 'inside'].includes(rule.type), `Unknown check type ${rule.type}`);
      requireValue(
        rule.tolerance === undefined || (Number.isFinite(rule.tolerance) && rule.tolerance >= 0),
        'tolerance must be a finite nonnegative number',
      );
      requireValue(
        rule.type === 'inside'
          ? typeof rule.container === 'string'
          : ['x', 'y', 'right', 'bottom', 'width', 'height'].includes(rule.metric),
        'Check requires a valid metric/container',
      );
      requireValue(rule.type !== 'size' || Number.isFinite(rule.value), 'size.value must be finite');
      requireValue(typeof rule.selector === 'string', 'Check must specify selector');
    }
    if (target.scroll) {
      requireValue(
        ['x', 'y'].includes(target.scroll.axis) && ['start', 'end'].includes(target.scroll.to),
        'scroll must specify axis=x/y and to=start/end',
      );
      requireValue(typeof target.scroll.selector === 'string', 'scroll must specify a container selector');
    }
  }
  // Expectations come from the task contract, not the plan being tested. Check declared fields without inferring business rules.
  if (plan.coverage !== undefined) {
    const coverage = plan.coverage;
    requireValue(
      coverage && typeof coverage === 'object' && !Array.isArray(coverage),
      'coverage must be an object indexed by final capture-point ID',
    );
    const missing = [...ids].filter((id) => !Object.hasOwn(coverage, id));
    const extra = Object.keys(coverage).filter((id) => !ids.has(id));
    requireValue(
      !missing.length && !extra.length,
      `coverage target mismatch: missing=${missing.join(',')}; extra=${extra.join(',')}`,
    );
    // Ignore object key order but preserve array order, applying the same comparison recursively.
    const equal = (a, b) => {
      if (a === b) return true;
      if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
      const keys = Object.keys(a);
      return (
        Array.isArray(a) === Array.isArray(b) &&
        keys.length === Object.keys(b).length &&
        keys.every((key) => Object.hasOwn(b, key) && equal(a[key], b[key]))
      );
    };
    for (const target of targets) {
      const expected = coverage[target.id];
      requireValue(
        expected && typeof expected === 'object' && !Array.isArray(expected),
        `${target.id}: coverage must declare a field object`,
      );
      for (const [key, value] of Object.entries(expected))
        requireValue(
          Object.hasOwn(target, key) && equal(target[key], value),
          `${target.id}.${key}: coverage mismatch; expected=${JSON.stringify(value)}; actual=${JSON.stringify(target[key])}`,
        );
    }
  }
  if (scenes !== undefined) {
    requireValue(Array.isArray(scenes) && scenes.length > 0, 'Select at least one scene');
    requireValue(new Set(scenes).size === scenes.length, 'Scene selection contains duplicate IDs');
    for (const id of scenes) requireValue(sceneIds.has(id), `Unknown scene: ${id || '(empty)'}`);
  }
  const isolated = plan.contextOptions !== undefined;
  if (isolated) {
    requireValue(
      plan.contextOptions && typeof plan.contextOptions === 'object' && !Array.isArray(plan.contextOptions),
      'contextOptions must be a Playwright browser context options object',
    );
    requireValue(
      plan.contextOptions.viewport !== null || targets.every((point) => point.viewport === undefined),
      'Set a fixed baseline viewport in contextOptions before applying scene viewport overrides',
    );
    for (const point of targets) {
      if (point.reuse) continue;
      const message = `${point.sceneId}: replay requires an explicit URL (or a relative URL with contextOptions.baseURL)`;
      requireValue(typeof point.url === 'string' && point.url.trim() !== '', message);
      try {
        new URL(point.url, plan.contextOptions.baseURL);
      } catch {
        throw new Error(message);
      }
    }
  }
  if (scenes !== undefined || createHooks) requireValue(isolated, 'Scene selection and CLI hooks require plan.contextOptions');
  const requested = new Set(scenes ?? sceneIds);
  const selected = targets.filter(({ sceneId }) => requested.has(sceneId));
  const scope = {
    plannedScenes: [...sceneIds],
    selectedScenes: [...sceneIds].filter((id) => requested.has(id)),
    plannedPoints: [...ids],
    selectedPoints: selected.map(({ id }) => id),
    allScenesSelected: requested.size === sceneIds.size,
    isolated,
  };
  // inspectPlan shares this exact expansion/validation path; no browser state has been read or changed yet.
  if (inspectOnly)
    return {
      ok: true,
      targets: targets.map(({ steps, ...target }) => target),
      scope,
      visualVerdict: 'pending',
    };
  // Snapshot the contract before hooks can change a point or its viewport object.
  const contracts = new Map(selected.map((point) => {
    const viewport = point.viewport ?? plan.contextOptions?.viewport;
    const scheme = point.colorScheme ?? plan.contextOptions?.colorScheme;
    return [point, {
      viewport: viewport && { ...viewport },
      scheme: scheme === 'light' || scheme === 'dark' ? scheme : undefined,
    }];
  }));
  const batchFailures = [];
  async function runScene(points, sceneId) {
    let capturePage = page;
    const cleanup = [];
    const onCleanup = (fn) => cleanup.push(fn);
    const fail = (phase, error) => {
      batchFailures.push({ ...(sceneId && { sceneId }), phase, error: error?.message ?? String(error) });
    };
    const batch = {
      onCleanup,
      async route(url, handler) {
        const pending = new Set();
        const run = (route) => {
          const work = Promise.resolve().then(() => handler(route)).catch(async (error) => {
            fail('route', error);
            // Resolve failed intercepts so browser requests do not hang.
            await route.abort().catch(() => {});
          });
          pending.add(work);
          return work.finally(() => pending.delete(work));
        };
        await capturePage.route(url, run);
        onCleanup(async () => {
          await capturePage.unroute(url, run);
          await Promise.all(pending);
        });
      },
    };
    const currentScheme = () => capturePage.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    let originalScheme, originalViewport, browserVersion, hooks;
    let phase = 'setup';
    try {
      const browser = page.context().browser();
      if (isolated) {
        requireValue(browser, 'Capture isolation requires a session with an accessible browser');
        const context = await browser.newContext(plan.contextOptions);
        onCleanup(() => context.close());
        capturePage = await context.newPage();
      }
      if (points.some((target) => target.viewport !== undefined)) {
        originalViewport = capturePage.viewportSize();
        requireValue(originalViewport, 'Set a fixed baseline viewport before applying scene viewport overrides');
      }
      if (points.some((target) => target.colorScheme !== undefined)) originalScheme = await currentScheme();
      if (!isolated && originalViewport) onCleanup(async () => {
        const actual = capturePage.viewportSize();
        if (actual?.width !== originalViewport.width || actual?.height !== originalViewport.height)
          await capturePage.setViewportSize(originalViewport);
      });
      if (!isolated && originalScheme) onCleanup(async () => {
        await capturePage.emulateMedia({ colorScheme: originalScheme });
        requireValue((await currentScheme()) === originalScheme, 'Could not restore original color scheme');
      });
      browserVersion = browser?.version() ?? null;
      hooks = createHooks ? await createHooks() : options ?? {};
      for (const key of ['setup', 'beforeNavigate', 'prepare'])
        requireValue(hooks && (hooks[key] === undefined || typeof hooks[key] === 'function'), `Invalid capture hook: ${key}`);
      await hooks.setup?.(capturePage, batch);
      phase = 'capture';
      await capturePoints(capturePage, points, { hooks, batch, originalScheme, originalViewport, browserVersion });
    } catch (error) {
      fail(phase, error);
    } finally {
      for (const fn of cleanup.reverse()) {
        try {
          await fn();
        } catch (error) {
          fail('cleanup', error);
        }
      }
    }
  }

  async function capturePoints(page, points, { hooks, batch, originalScheme, originalViewport, browserVersion }) {
    let previousSucceeded = false;
    for (const target of points) {
      const record = { id: target.id, sceneId: target.sceneId, ok: false, checks: [], screenshot: null };
      records.push(record);
      let animationStyle;
      let phaseStarted = Date.now();
      record.timingsMs = {};
      let phase = target.reuse ? 'dependency' : 'environment';
      const advance = (next) => {
        const now = Date.now();
        record.timingsMs[phase] = now - phaseStarted;
        phaseStarted = now;
        phase = next;
      };
      try {
        const timeout = plan.timeoutMs ?? 10000;
        if (target.reuse) {
          requireValue(previousSucceeded, 'Previous capture point failed; do not reuse unverified page state');
        } else {
          if (originalScheme) await page.emulateMedia({ colorScheme: target.colorScheme ?? originalScheme });
          const viewport = target.viewport ?? originalViewport;
          if (viewport && JSON.stringify(page.viewportSize()) !== JSON.stringify(viewport))
            await page.setViewportSize(viewport);
          advance('beforeNavigate');
          await hooks.beforeNavigate?.(page, target, batch);
          advance('navigation');
          const navigation = { waitUntil: 'domcontentloaded', timeout };
          const response = target.url ? await page.goto(target.url, navigation) : await page.reload(navigation);
          if (response) {
            record.navigation = { status: response.status(), url: response.url() };
            requireValue(record.navigation.status < 400, `Navigation returned HTTP ${record.navigation.status}: ${record.navigation.url}`);
          }
        }
        advance('prepare');
        await hooks.prepare?.(page, target, batch);
        advance('ready');
        await page.locator(target.ready).waitFor({ state: 'visible', timeout });
        await page.locator(target.resourceRoot).first().waitFor({ state: 'visible', timeout });
        advance('scroll');
        animationStyle = await page.addStyleTag({
          content:
            '*,*::before,*::after{animation-play-state:paused!important;transition:none!important;caret-color:transparent!important}',
        });
        if (target.scroll) {
          const scroll = target.scroll;
          requireValue((await page.locator(scroll.selector).count()) === 1, 'Scroll container must be unique');
          record.scroll = await page.locator(scroll.selector).evaluate((el, setting) => {
            const horizontal = setting.axis === 'x';
            const max = Math.max(0, horizontal ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight);
            const end = horizontal && getComputedStyle(el).direction === 'rtl' ? -max : max;
            const requested = setting.to === 'end' ? end : 0;
            const behavior = el.style.scrollBehavior;
            el.style.scrollBehavior = 'auto';
            if (horizontal) el.scrollLeft = requested;
            else el.scrollTop = requested;
            el.style.scrollBehavior = behavior;
            return {
              max,
              requested,
              status: max > 0 ? 'applicable' : 'not_applicable',
              method: 'programmatic',
            };
          }, scroll);
          requireValue(!scroll.requireOverflow || record.scroll.max > 0, 'Contract requires overflow, but none exists');
        }
        advance('resources');
        // Wait for observers only after scrolling or business preparation, not ordinary navigation.
        if (target.scroll || hooks.prepare)
          // Let scroll-triggered viewport observers update resources; ready/prepare still explicitly await async business loading.
          await page.evaluate(
            () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
          );
        record.resources = await page.evaluate(
          async ({ selector, timeout }) => {
            const roots = [...document.querySelectorAll(selector)];
            if (!roots.length) throw new Error('resourceRoot matched no elements');
            const nodes = new Set(roots.flatMap((root) => [root, ...root.querySelectorAll('*')]));
            const urls = new Set();
            for (const el of nodes) {
              if (el instanceof HTMLImageElement) {
                const src = el.currentSrc || el.src;
                // Read current resources at the scene's scroll position without changing page lazy-loading behavior.
                if (src) urls.add(src);
              }
              for (const pseudo of [null, '::before', '::after']) {
                const background = getComputedStyle(el, pseudo).backgroundImage;
                for (const match of background.matchAll(/url\(\s*["']?([^"')]+?)["']?\s*\)/g)) urls.add(match[1]);
              }
            }
            let timer;
            try {
              return await Promise.race([
                (async () => {
                  await document.fonts.ready;
                  const results = await Promise.all(
                    [...urls].map(
                      (src) =>
                        new Promise((resolve) => {
                          const image = new Image();
                          image.onload = async () => {
                            try {
                              await image.decode();
                              resolve({ src, ok: true });
                            } catch {
                              resolve({ src, ok: false });
                            }
                          };
                          image.onerror = () => resolve({ src, ok: false });
                          image.src = src;
                        }),
                    ),
                  );
                  return {
                    total: urls.size,
                    failed: results.filter((item) => !item.ok).map((item) => item.src),
                    fonts: document.fonts.status,
                  };
                })(),
                new Promise((_, reject) => {
                  timer = setTimeout(() => reject(new Error('Font or image readiness timed out')), timeout);
                }),
              ]);
            } finally {
              clearTimeout(timer);
            }
          },
          { selector: target.resourceRoot, timeout },
        );
        requireValue(record.resources.failed.length === 0, 'Resource loading or decoding failed');
        advance('geometry');
        if (target.scroll) {
          record.scroll.actual = await page
            .locator(target.scroll.selector)
            .evaluate((el, axis) => (axis === 'x' ? el.scrollLeft : el.scrollTop), target.scroll.axis);
          requireValue(
            Math.abs(record.scroll.actual - record.scroll.requested) <= 1,
            'Requested scroll position was not reached; inspect scroll-snap, virtual lists, or other page behavior',
          );
        }
        const snapshot = await page.evaluate(
          async ({ measurements, checks }) => {
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const rect = (el) => {
              const r = el.getBoundingClientRect();
              return {
                x: r.x,
                y: r.y,
                right: r.right,
                bottom: r.bottom,
                width: r.width,
                height: r.height,
              };
            };
            const selectors = new Set([
              ...Object.values(measurements),
              ...checks.flatMap((rule) => [rule.selector, ...(rule.container ? [rule.container] : [])]),
            ]);
            const geometry = Object.fromEntries(
              [...selectors].map((selector) => [selector, [...document.querySelectorAll(selector)].map(rect)]),
            );
            return {
              geometry,
              page: {
                url: location.href,
                width: innerWidth,
                height: innerHeight,
                documentWidth: document.documentElement.scrollWidth,
                scrollX,
                scrollY,
              },
              actual: {
                colorScheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
                dpr: devicePixelRatio,
                zoom: window.visualViewport?.scale ?? 1,
                touchPoints: navigator.maxTouchPoints,
                userAgent: navigator.userAgent,
              },
            };
          },
          {
            measurements: target.measurements || {},
            checks: target.checks || [],
          },
        );
        record.geometry = snapshot.geometry;
        record.page = snapshot.page;
        record.actual = {
          ...snapshot.actual,
          viewport: page.viewportSize(),
          browser: browserVersion,
        };
        const contract = contracts.get(target);
        const viewport = contract.viewport ?? originalViewport;
        if (viewport)
          requireValue(
            record.actual.viewport?.width === viewport.width && record.actual.viewport?.height === viewport.height,
            'Viewport does not match the capture contract',
          );
        if (contract.scheme)
          requireValue(record.actual.colorScheme === contract.scheme, 'Color scheme does not match the capture contract');
        for (const key of ['dpr', 'zoom']) {
          if (plan.expected?.[key] !== undefined)
            requireValue(
              Math.abs(record.actual[key] - plan.expected[key]) < 0.001,
              `${key} does not match the capture contract`,
            );
        }
        if (plan.expected?.touch !== undefined)
          requireValue(
            record.actual.touchPoints > 0 === plan.expected.touch,
            'Touch capability does not match the capture contract',
          );
        for (const rule of target.checks || []) {
          const boxes = record.geometry[rule.selector];
          const tolerance = rule.tolerance ?? 0.5;
          let ok = boxes.length >= (rule.type === 'equal' ? 2 : 1);
          if (rule.type === 'equal')
            ok &&= boxes.every((box) => Math.abs(box[rule.metric] - boxes[0][rule.metric]) <= tolerance);
          if (rule.type === 'size') ok &&= boxes.every((box) => Math.abs(box[rule.metric] - rule.value) <= tolerance);
          if (rule.type === 'inside') {
            const containers = record.geometry[rule.container];
            ok &&=
              containers.length === 1 &&
              boxes.every(
                (box) =>
                  box.x >= containers[0].x - tolerance &&
                  box.y >= containers[0].y - tolerance &&
                  box.right <= containers[0].right + tolerance &&
                  box.bottom <= containers[0].bottom + tolerance,
              );
          }
          record.checks.push({ ...rule, ok, matched: boxes.length });
        }
        advance('screenshot');
        // Capture diagnostic images after assertion failure; unready resources/devices produce no comparable image.
        const screenshot = {
          path: target.screenshot.path,
          scale: 'css',
          animations: 'allow',
        };
        let bytes;
        if (target.screenshot.selector) {
          const box = await page.locator(target.screenshot.selector).boundingBox();
          requireValue(
            box &&
              box.x >= 0 &&
              box.y >= 0 &&
              box.x + box.width <= record.page.width &&
              box.y + box.height <= record.page.height,
            'Scroll the full element into view before capture to prevent automatic scrolling from invalidating geometry',
          );
          bytes = await page.locator(target.screenshot.selector).screenshot(screenshot);
        } else
          bytes = await page.screenshot({
            ...screenshot,
            fullPage: target.screenshot.fullPage ?? false,
          });
        if (bindScreenshots) {
          const digest = await crypto.subtle.digest('SHA-256', bytes);
          record.screenshotSha256 = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
        }
        record.screenshot = screenshot.path;
        record.ok = record.checks.every((check) => check.ok);
        if (!record.ok) {
          record.phase = 'geometry';
          record.error = 'Layout contract assertion failed';
        }
      } catch (error) {
        record.phase = phase;
        record.error = error?.message ?? String(error);
      } finally {
        advance('cleanup');
        if (animationStyle) {
          try {
            await animationStyle.evaluate((el) => el.remove());
          } catch (error) {
            record.ok = false;
            record.cleanupError = error.message;
            record.phase ??= 'cleanup';
            record.error ??= record.cleanupError;
          }
        }
        advance('done');
        previousSucceeded = record.ok;
      }
    }
  }
  if (isolated) {
    for (const sceneId of scope.selectedScenes) await runScene(selected.filter((point) => point.sceneId === sceneId), sceneId);
  } else {
    await runScene(selected);
  }
  return {
    ok: batchFailures.length === 0 && records.every((record) => record.ok),
    records,
    batchFailures,
    scope,
    visualVerdict: 'pending',
  };
}

// Capture callers supply screenshot.path; static inspection neither requires that path nor connects to a browser.
export async function inspectPlan(plan, scenes) {
  return captureUI(null, plan, { scenes }, true);
}
