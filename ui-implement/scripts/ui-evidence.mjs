#!/usr/bin/env node
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  lstatSync,
  readlinkSync,
  renameSync,
  existsSync,
} from 'node:fs';
import { resolve, join, relative, isAbsolute, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { captureUI, inspectPlan } from './capture-ui.mjs';
import { summarize } from './evidence-summary.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
function pngIdentity(path) {
  const bytes = readFileSync(path);
  const invalid = () => new Error('Screenshot is not a complete PNG');
  if (
    bytes.length < 33 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
    bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii', 12, 16) !== 'IHDR'
  ) throw invalid();
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  let hasImageData = false;
  for (let offset = 33; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    offset += 12 + length;
    if (offset > bytes.length) break;
    if (type === 'IDAT' && length > 0) hasImageData = true;
    if (type === 'IEND' && length === 0 && offset === bytes.length && hasImageData && width && height)
      return { sha256: hash(bytes), width, height };
  }
  throw invalid();
}
const git = (args) => {
  const result = spawnSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(result.stderr || result.error?.message || 'Cannot read Git identity');
  return result.stdout;
};
export function sourceIdentity(sourceFiles) {
  // Explicit inputs come from verified page dependencies; identify content, including untracked and ignored files.
  // Git is not required, and unrelated changes must not invalidate this scoped identity.
  if (sourceFiles !== undefined) {
    if (
      !Array.isArray(sourceFiles) ||
      sourceFiles.length === 0 ||
      sourceFiles.some((file) => typeof file !== 'string' || !file.trim())
    )
      throw new Error('sourceFiles must be a nonempty array of file paths');
    const root = process.cwd();
    const files = [...new Set(sourceFiles.map((file) => relative(root, resolve(file))))].sort();
    for (const file of files)
      if (!file || file === '..' || file.startsWith(`..${sep}`) || isAbsolute(file))
        throw new Error('sourceFiles must remain within the current working directory');
    return {
      kind: 'files',
      root,
      files: files.map((file) => [file, hash(readFileSync(resolve(file)))]),
    };
  }
  const head = git(['rev-parse', 'HEAD']).trim();
  const status = git(['status', '--porcelain=v1', '--untracked-files=all']);
  const diffHash = hash(git(['diff', 'HEAD', '--binary']));
  const root = git(['rev-parse', '--show-toplevel']).trim();
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z'])
    .split('\0')
    .filter(Boolean)
    .map((path) => {
      const file = join(root, path);
      return [path, hash(lstatSync(file).isSymbolicLink() ? readlinkSync(file) : readFileSync(file))];
    });
  return {
    head,
    status,
    diffHash,
    untrackedHash: hash(JSON.stringify(untracked)),
  };
}
const readPlan = (file) => {
  try {
    const bytes = readFileSync(file);
    return { plan: JSON.parse(bytes.toString('utf8')), sha256: hash(bytes) };
  } catch (error) {
    throw new Error(`Cannot read capture plan ${file}: ${error.message}`);
  }
};
export async function main(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      inspect: { type: 'boolean' },
      help: { type: 'boolean' },
      scene: { type: 'string', multiple: true },
      hooks: { type: 'string' },
    },
  });
  if (values.help || positionals.length !== (values.inspect ? 1 : 3)) {
    console.log(
      'Usage: node ui-evidence.mjs <plan.json> <existing-browser-session> <output-dir> [--scene <id>]... [--hooks <hooks.js>]\nStatic preflight: node ui-evidence.mjs --inspect <plan.json> [--scene <id>]...\nRun from the tested repository; use a separate external or ignored output directory per batch.',
    );
    return values.help ? 0 : 2;
  }
  const [config, session, directory] = positionals;
  const planPath = resolve(config);
  const { plan, sha256 } = readPlan(planPath);
  // Validate the whole plan and selection before creating output, reading Git, or connecting to the session.
  const inspected = await inspectPlan(plan, values.scene);
  if (!values.inspect && values.hooks !== undefined && !inspected.scope.isolated)
    throw new Error('CLI hooks require plan.contextOptions');
  if (values.inspect) {
    console.log(JSON.stringify(inspected, null, 2));
    return 0;
  }
  const { scope } = inspected;
  const hooksPath = values.hooks === undefined ? null : resolve(values.hooks);
  const hooksBytes = hooksPath ? readFileSync(hooksPath) : null;
  const inputs = {
    plan: { path: planPath, sha256 },
    hooks: hooksBytes ? { path: hooksPath, sha256: hash(hooksBytes) } : null,
  };
  const source = sourceIdentity(plan.sourceFiles);
  let out = resolve(directory);
  mkdirSync(out, { recursive: true });
  if (existsSync(join(out, 'manifest.json')) || scope.selectedPoints.some((id) => existsSync(join(out, `${id}.png`))))
    out = mkdtempSync(join(out, 'batch-'));
  // Reserve the output path even if two capture commands start at the same time.
  try {
    writeFileSync(join(out, 'capture.stdout.log'), '', { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    out = mkdtempSync(join(out, 'batch-'));
    writeFileSync(join(out, 'capture.stdout.log'), '');
  }
  const stdoutPath = join(out, 'capture.stdout.log');
  const manifestPath = join(out, 'manifest.json');
  for (const target of plan.targets) {
    if (target.steps) {
      for (const step of target.steps) {
        step.screenshot = {
          ...step.screenshot,
          path: join(out, `${target.id}-${step.id}.png`),
        };
      }
    } else
      target.screenshot = {
        ...target.screenshot,
        path: join(out, `${target.id}.png`),
      };
  }
  const temporary = mkdtempSync(join(tmpdir(), 'ui-evidence-'));
  let result;
  try {
    const script = join(temporary, 'capture.js');
    // run-code evaluates a function expression. Pass the exact, explicitly selected hook source as a factory.
    const factory = hooksBytes ? `, createHooks: (\n${hooksBytes.toString('utf8')}\n)` : '';
    writeFileSync(
      script,
      `async page => (${captureUI.toString()})(page, ${JSON.stringify(plan)}, { bindScreenshots: true, scenes: ${JSON.stringify(values.scene)}${factory} })`,
    );
    const child = spawnSync('playwright-cli', [`-s=${session}`, '--raw', 'run-code', `--filename=${script}`], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    });
    writeFileSync(stdoutPath, child.stdout || '');
    writeFileSync(join(out, 'capture.stderr.log'), child.stderr || '');
    if (child.error || child.status !== 0)
      throw new Error(child.error?.message || `playwright-cli exit=${child.status}`);
    result = JSON.parse(child.stdout);
    if (typeof result.ok !== 'boolean' || !Array.isArray(result.records))
      throw new Error('Invalid capture result format; inspect raw stdout');
    if (
      result.ok &&
      (result.records.length !== scope.selectedPoints.length ||
        scope.selectedPoints.some((id, index) => result.records[index]?.id !== id || !result.records[index]?.ok))
    )
      throw new Error('Successful result is missing selected capture points; inspect raw stdout');
  } catch (error) {
    result = {
      ok: false,
      records: [],
      batchFailures: [{ phase: 'runner', error: error.message }],
      visualVerdict: 'pending',
    };
  } finally {
    rmSync(temporary, { recursive: true });
  }
  let after = null;
  let sourceAfterError;
  try {
    after = sourceIdentity(plan.sourceFiles);
  } catch (error) {
    // Deleted or unreadable inputs invalidate source identity too; retain screenshots and the failure manifest.
    sourceAfterError = error.message;
  }
  const sourceUnchanged = after !== null && JSON.stringify(source) === JSON.stringify(after);
  result.ok &&= sourceUnchanged;
  const manifest = {
    schemaVersion: 1,
    source,
    sourceAfter: after,
    sourceUnchanged,
    // Checkout identity is not service provenance: callers must verify the preview process and build inputs.
    servedRevision: 'unverified',
    plan,
    ...result,
    inputs,
    scope,
  };
  if (sourceAfterError) manifest.sourceAfterError = sourceAfterError;
  for (const record of manifest.records) {
    if (!record.ok && !record.screenshot) continue;
    try {
      if (!scope.selectedPoints.includes(record.id) || record.screenshot !== join(out, `${record.id}.png`))
        throw new Error('Capture did not return the expected screenshot path');
      const image = pngIdentity(record.screenshot);
      if (image.sha256 !== record.screenshotSha256)
        throw new Error('Missing or mismatched Playwright screenshot digest');
      record.image = image;
    } catch (error) {
      manifest.ok = false;
      record.ok = false;
      record.artifactError = error.message;
      record.phase ??= 'artifact';
      record.error ??= record.artifactError;
      record.screenshot = null;
    }
  }
  writeFileSync(`${manifestPath}.tmp`, JSON.stringify(manifest, null, 2) + '\n');
  // Replace atomically after a complete write so a partial manifest cannot appear sealed.
  renameSync(`${manifestPath}.tmp`, manifestPath);
  console.log(
    JSON.stringify({
      ...summarize(manifest),
      sourceUnchanged,
      manifest: manifestPath,
      visualVerdict: 'pending',
    }),
  );
  return manifest.ok ? 0 : 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
