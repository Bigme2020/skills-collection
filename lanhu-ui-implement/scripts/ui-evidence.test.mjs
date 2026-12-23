import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync, rmSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const moduleUrl = new URL('./ui-evidence.mjs', import.meta.url).href;

test('Source identity: explicit scope includes ignored inputs, excludes unrelated changes, and retains Git mode', () => {
  const directory = mkdtempSync(join(tmpdir(), 'source-identity-'));
  const readIdentity = (files) => {
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `import { sourceIdentity } from ${JSON.stringify(moduleUrl)};
       console.log(JSON.stringify(sourceIdentity(${JSON.stringify(files)})));`,
      ],
      { cwd: directory, encoding: 'utf8' },
    );
    return result;
  };
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: directory, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  };
  try {
    writeFileSync(join(directory, 'page.html'), 'first');
    writeFileSync(join(directory, 'runtime.json'), '{}');
    const files = ['page.html', 'runtime.json'];
    const first = readIdentity(files);
    assert.equal(first.status, 0, first.stderr);
    assert.equal(JSON.parse(first.stdout).kind, 'files');
    writeFileSync(join(directory, 'unrelated.txt'), 'noise');
    assert.equal(readIdentity(files).stdout, first.stdout);
    // The same explicit scope works without Git, before the first commit, and in a normal Git checkout.
    git('init', '-q');
    writeFileSync(join(directory, '.gitignore'), 'runtime.json\n');
    assert.equal(readIdentity(files).stdout, first.stdout);
    writeFileSync(join(directory, 'runtime.json'), '{"changed":true}');
    const changedRuntime = readIdentity(files);
    assert.equal(changedRuntime.status, 0, changedRuntime.stderr);
    assert.notEqual(changedRuntime.stdout, first.stdout);
    git('add', 'page.html', '.gitignore');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '-qm', 'fixture');
    const full = readIdentity();
    assert.equal(full.status, 0, full.stderr);
    assert.ok(JSON.parse(full.stdout).head);
    writeFileSync(join(directory, 'unrelated.txt'), 'changed');
    const fullChanged = readIdentity();
    assert.equal(fullChanged.status, 0, fullChanged.stderr);
    assert.notEqual(fullChanged.stdout, full.stdout);
    assert.equal(readIdentity(files).stdout, changedRuntime.stdout);
    writeFileSync(join(directory, 'page.html'), 'second');
    const changedPage = readIdentity(files);
    assert.equal(changedPage.status, 0, changedPage.stderr);
    assert.notEqual(changedPage.stdout, changedRuntime.stdout);
    rmSync(join(directory, 'page.html'));
    assert.notEqual(readIdentity(files).status, 0);
    for (const invalid of [[], 'page.html', [''], ['../outside.html']])
      assert.notEqual(readIdentity(invalid).status, 0);
  } finally {
    rmSync(directory, { recursive: true });
  }
});

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGNkaGhgYGBgYgADAAuqAQTkKlkHAAAAAElFTkSuQmCC';
const otherPng = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFElEQVR4nGP8f52BgYGBCUQwMAAAFzEB2pKCXKgAAAAASUVORK5CYII=';
const screenshotSha256 = createHash('sha256').update(Buffer.from(png, 'base64')).digest('hex');

test('CLI source binding: unrelated changes remain valid; changed or missing inputs retain failure manifests', () => {
  const directory = mkdtempSync(join(tmpdir(), 'source-manifest-'));
  const bin = join(directory, 'bin');
  mkdirSync(bin);
  // This stub tests CLI process boundaries and manifests, not browser execution or visual acceptance.
  writeFileSync(
    join(bin, 'playwright-cli'),
    `#!${process.execPath}
    const fs = require('node:fs');
    if (process.env.CHANGE_INPUT === 'remove') fs.unlinkSync('page.html');
    else fs.writeFileSync(process.env.CHANGE_INPUT === 'change' ? 'page.html' : 'noise.txt', 'changed');
    const script = fs.readFileSync(process.argv.at(-1).slice('--filename='.length), 'utf8');
    const screenshot = JSON.parse(/"path":("[^"]+[.]png")/.exec(script)[1]);
    fs.writeFileSync(screenshot, Buffer.from('${png}', 'base64'));
    console.log(JSON.stringify({ok:true,records:[{id:'main',ok:true,screenshot,screenshotSha256:'${screenshotSha256}'}],visualVerdict:'pending'}));
  `,
    { mode: 0o755 },
  );
  const config = join(directory, 'plan.json');
  const hooks = join(directory, 'hooks.js');
  writeFileSync(hooks, '() => ({})\n');
  writeFileSync(
    config,
    JSON.stringify({
      sourceFiles: ['page.html'],
      contextOptions: {},
      targets: [{ id: 'main', url: 'https://example.test/', ready: 'main', resourceRoot: 'main' }],
    }),
  );
  try {
    for (const change of ['unrelated', 'change', 'remove']) {
      writeFileSync(join(directory, 'page.html'), 'first');
      const out = join(directory, change);
      const args = [new URL(moduleUrl).pathname, config, 'fixture', out];
      const options = {
        cwd: directory,
        encoding: 'utf8',
        env: { ...process.env, PATH: bin, CHANGE_INPUT: change },
      };
      const result = spawnSync(process.execPath, args, options);
      assert.equal(result.status, change === 'unrelated' ? 0 : 1, result.stderr);
      const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
      assert.equal(manifest.sourceUnchanged, change === 'unrelated');
      assert.equal(manifest.servedRevision, 'unverified');
      if (change === 'remove') assert.ok(manifest.sourceAfterError);
      if (change === 'unrelated') {
        const original = readFileSync(join(out, 'manifest.json'), 'utf8');
        const supplement = spawnSync(process.execPath, [...args, '--scene', 'main', '--hooks', hooks], options);
        assert.equal(supplement.status, 0, supplement.stderr);
        const { manifest: nextPath } = JSON.parse(supplement.stdout);
        assert.match(nextPath, /\/batch-[^/]+\/manifest\.json$/);
        assert.equal(readFileSync(join(out, 'manifest.json'), 'utf8'), original);
        const next = JSON.parse(readFileSync(nextPath, 'utf8'));
        assert.deepEqual(next.scope.selectedScenes, ['main']);
        assert.equal(next.inputs.plan.sha256, manifest.inputs.plan.sha256);
        assert.equal(next.inputs.hooks.sha256, createHash('sha256').update(readFileSync(hooks)).digest('hex'));
      }
    }
  } finally {
    rmSync(directory, { recursive: true });
  }
});

test('Only intact files matching the original screenshot digest count as completed', () => {
  const directory = mkdtempSync(join(tmpdir(), 'artifact-manifest-'));
  const bin = join(directory, 'bin');
  mkdirSync(bin);
  writeFileSync(join(directory, 'page.html'), 'fixture');
  const ids = ['missing', 'truncated', 'valid', 'replaced', 'unbound', 'corrupt'];
  const config = join(directory, 'plan.json');
  writeFileSync(config, JSON.stringify({
    sourceFiles: ['page.html'],
    defaults: { ready: 'main', resourceRoot: 'main' },
    targets: ids.map((id) => ({ id })),
  }));
  writeFileSync(join(bin, 'playwright-cli'), `#!${process.execPath}
    const fs = require('node:fs');
    const script = fs.readFileSync(process.argv.at(-1).slice('--filename='.length), 'utf8');
    const images = [...script.matchAll(/"path":("[^"]+[.]png")/g)].map(([, path]) => JSON.parse(path));
    const png = Buffer.from('${png}', 'base64');
    fs.writeFileSync(images[1], png.subarray(0, -1));
    fs.writeFileSync(images[2], png);
    fs.writeFileSync(images[3], Buffer.from('${otherPng}', 'base64'));
    fs.writeFileSync(images[4], png);
    png[44] ^= 1;
    fs.writeFileSync(images[5], png);
    console.log(JSON.stringify({ok:true,records:${JSON.stringify(ids)}.map((id, i) => ({
      id,ok:true,screenshot:images[i],screenshotSha256:id === 'unbound' ? undefined : '${screenshotSha256}'
    }))}));
  `, { mode: 0o755 });
  try {
    const out = join(directory, 'out');
    const result = spawnSync(process.execPath, [new URL(moduleUrl).pathname, config, 'fixture', out], {
      cwd: directory,
      encoding: 'utf8',
      env: { ...process.env, PATH: bin },
    });
    assert.equal(result.status, 1, result.stderr);
    const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
    assert.equal(manifest.ok, false);
    assert.deepEqual(manifest.records.map(({ id, phase, ok }) => [id, phase ?? null, ok]), [
      ['missing', 'artifact', false], ['truncated', 'artifact', false], ['valid', null, true],
      ['replaced', 'artifact', false], ['unbound', 'artifact', false], ['corrupt', 'artifact', false],
    ]);
    assert.deepEqual(JSON.parse(result.stdout).scope.completedPoints, ['valid']);
    assert.equal(manifest.records[2].image.width, 2);
    assert.ok(existsSync(join(out, 'capture.stdout.log')));
  } finally {
    rmSync(directory, { recursive: true });
  }
});

test('CLI preflight needs no Git or session; ordinary capture checks coverage before browser access', () => {
  const directory = mkdtempSync(join(tmpdir(), 'plan-preflight-'));
  const config = join(directory, 'plan.json');
  const cli = new URL('./ui-evidence.mjs', import.meta.url).pathname;
  const run = (...args) =>
    spawnSync(process.execPath, [cli, ...args], {
      cwd: directory,
      encoding: 'utf8',
      env: { ...process.env, PATH: '' },
    });
  try {
    const plan = {
      defaults: {
        ready: 'main',
        resourceRoot: 'body',
        measurements: { footer: 'footer' },
      },
      contextOptions: {},
      targets: [{ id: 'single', url: 'https://example.test/', boundaryProbe: false }],
      coverage: {
        single: { boundaryProbe: false, measurements: { footer: 'footer' } },
      },
    };
    writeFileSync(config, JSON.stringify(plan));
    const good = run('--inspect', config);
    assert.equal(good.status, 0, good.stderr);
    const selected = run('--inspect', config, '--scene', 'single', '--hooks', 'missing.js');
    assert.equal(selected.status, 0, selected.stderr);
    assert.deepEqual(JSON.parse(selected.stdout).scope.selectedScenes, ['single']);
    for (const scene of ['unknown', '', 'single-start']) {
      const bad = run(config, 'nonexistent', join(directory, 'out'), '--scene', scene);
      assert.equal(bad.status, 1);
      assert.match(bad.stderr, /Unknown scene/);
    }
    const duplicate = run('--inspect', config, '--scene', 'single', '--scene', 'single');
    assert.equal(duplicate.status, 1);
    assert.match(duplicate.stderr, /duplicate IDs/);
    plan.targets[0].boundaryProbe = true;
    writeFileSync(config, JSON.stringify(plan));
    for (const args of [
      ['--inspect', config],
      [config, 'nonexistent', join(directory, 'out')],
    ]) {
      const bad = run(...args);
      assert.equal(bad.status, 1);
      assert.match(bad.stderr, /single.boundaryProbe/);
    }
    assert.equal(existsSync(join(directory, 'out')), false);
    writeFileSync(config, '{invalid');
    const malformed = run('--inspect', config);
    assert.equal(malformed.status, 1);
    assert.match(malformed.stderr, /Cannot read capture plan/);
  } finally {
    rmSync(directory, { recursive: true });
  }
});
