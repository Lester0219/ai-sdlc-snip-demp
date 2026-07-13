#!/usr/bin/env node
/**
 * scripts/build-bundle.mjs
 *
 * Assembles the bundle/ submodule from the backend, frontend, and cli branches.
 * Safe no-op when nothing has changed.
 *
 * Usage:
 *   node scripts/build-bundle.mjs           # assemble only (no remote push)
 *   node scripts/build-bundle.mjs --push    # assemble + push bundle + push main
 */

import { execSync }                                   from 'node:child_process';
import { cpSync, copyFileSync, writeFileSync,
         existsSync, mkdirSync, rmSync }              from 'node:fs';
import { resolve, dirname }                           from 'node:path';
import { fileURLToPath }                              from 'node:url';

const ROOT     = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND  = resolve(ROOT, 'backend');
const FRONTEND = resolve(ROOT, 'frontend');
const CLI      = resolve(ROOT, 'cli');
const BUNDLE   = resolve(ROOT, 'bundle');
const PUSH     = process.argv.includes('--push');

// ── helpers ──────────────────────────────────────────────────────────────────

function run(cmd, cwd = ROOT) {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd });
}

/**
 * Returns true when `git add` has staged at least one file.
 * git diff --cached --quiet exits 0 (clean) or 1 (dirty).
 */
function hasStagedChanges(cwd) {
  try   { execSync('git diff --cached --quiet', { cwd }); return false; }
  catch { return true; }
}

// ── 1. Pull submodules to their remote branch tips ───────────────────────────

console.log('\n══ 1 · Updating submodules ══════════════════════════════════════');
run('git submodule update --init --remote backend frontend cli');

// ── 2. Build the Angular frontend ────────────────────────────────────────────

console.log('\n══ 2 · Building frontend ════════════════════════════════════════');
run('npm install', FRONTEND);
run('npx ng build', FRONTEND);

const BROWSER_DIST = resolve(FRONTEND, 'dist', 'snip-frontend', 'browser');
const INDEX_HTML   = resolve(BROWSER_DIST, 'index.html');
if (!existsSync(INDEX_HTML)) {
  process.stderr.write(`\n✗  ERROR: ${INDEX_HTML} missing after ng build — aborting.\n`);
  process.exit(1);
}

// ── 3. Assemble bundle/ ───────────────────────────────────────────────────────

console.log('\n══ 3 · Assembling bundle/ ═══════════════════════════════════════');

// server.js — serves API + static files when PUBLIC_DIR is set
copyFileSync(resolve(BACKEND, 'server.js'), resolve(BUNDLE, 'server.js'));
console.log('  ✓  backend/server.js    → bundle/server.js');

// cli.js — CommonJS; must run under plain node (no "type":"module" in pkg.json)
copyFileSync(resolve(CLI, 'cli.js'), resolve(BUNDLE, 'cli.js'));
console.log('  ✓  cli/cli.js           → bundle/cli.js');

// public/ — Angular SPA build output
const bundlePublic = resolve(BUNDLE, 'public');
if (existsSync(bundlePublic)) rmSync(bundlePublic, { recursive: true, force: true });
cpSync(BROWSER_DIST, bundlePublic, { recursive: true });
console.log('  ✓  frontend build       → bundle/public/');

// .env — Bun auto-loads this; switches server into also-serve-static mode
writeFileSync(resolve(BUNDLE, '.env'), 'PUBLIC_DIR=./public\n');
console.log('  ✓  wrote .env');

// package.json — NO "type" field so cli.js runs under plain node
writeFileSync(resolve(BUNDLE, 'package.json'), JSON.stringify({
  name: 'snip-bundle',
  version: '1.0.0',
  description: 'Snip — bundled server + UI + CLI (generated — do not hand-edit)',
  scripts: { start: 'bun server.js' },
  license: 'MIT',
}, null, 2) + '\n');
console.log('  ✓  wrote package.json');

// Dockerfile
writeFileSync(resolve(BUNDLE, 'Dockerfile'), [
  'FROM oven/bun:1-alpine',
  'WORKDIR /app',
  'COPY . .',
  'ENV PORT=3000',
  'EXPOSE 3000',
  'CMD bun server.js',
  '',
].join('\n'));
console.log('  ✓  wrote Dockerfile');

// .dockerignore
writeFileSync(resolve(BUNDLE, '.dockerignore'), [
  'node_modules',
  '.git',
  '*.md',
  '',
].join('\n'));
console.log('  ✓  wrote .dockerignore');

// railway.json — Railway DOCKERFILE builder
writeFileSync(resolve(BUNDLE, 'railway.json'), JSON.stringify({
  $schema: 'https://railway.app/railway.schema.json',
  build: { builder: 'DOCKERFILE', dockerfilePath: './Dockerfile' },
}, null, 2) + '\n');
console.log('  ✓  wrote railway.json');

// ── 4. Commit inside bundle/ ──────────────────────────────────────────────────

console.log('\n══ 4 · Committing in bundle/ ════════════════════════════════════');
run('git add -A', BUNDLE);

if (hasStagedChanges(BUNDLE)) {
  const stamp = new Date().toISOString().slice(0, 10);
  run(`git commit -m "chore: bundle ${stamp}"`, BUNDLE);
  console.log('  ✓  committed bundle changes');
} else {
  console.log('  ·  bundle/: nothing to commit — already up to date.');
}

// push if --push AND local bundle is ahead of origin
if (PUSH) {
  // submodule checkouts are detached; push explicitly to the bundle branch
  run('git push origin HEAD:bundle', BUNDLE);
  console.log('  ↑  pushed bundle branch');
}

// ── 5. Bump superproject submodule pointers ───────────────────────────────────

console.log('\n══ 5 · Updating superproject pointers ═══════════════════════════');
run('git add backend frontend cli bundle');

if (hasStagedChanges(ROOT)) {
  run('git commit -m "chore: bump submodule pointers"');
  console.log('  ✓  committed pointer bump');
} else {
  console.log('  ·  superproject: nothing to commit — pointers unchanged.');
}

if (PUSH) {
  run('git push origin main');
  console.log('  ↑  pushed main');
}

console.log('\n✓  build-bundle complete.\n');
