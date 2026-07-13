#!/usr/bin/env node
'use strict';

const BASE = (process.env.SNIP_API || 'http://localhost:3000').replace(/\/$/, '');
const [, , cmd, arg] = process.argv;

// ── helpers ──────────────────────────────────────────────────────────────────

function die(msg) {
  process.stderr.write(msg + '\n');
  process.exit(1);
}

function usage() {
  process.stdout.write(
    'Usage:\n' +
    '  snip add <url>    Shorten a URL and print the short link\n' +
    '  snip ls           List all links (code / hits / url)\n' +
    '  snip open <code>  Open a short code in the default browser\n' +
    '  snip help         Show this message\n'
  );
}

// ── snip add ─────────────────────────────────────────────────────────────────

async function cmdAdd(url) {
  if (!url) die('Usage: snip add <url>');
  let res;
  try {
    res = await fetch(`${BASE}/api/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
  } catch (e) {
    die(`Backend unreachable: ${e.message}`);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    die(`Error ${res.status}: ${body.error || res.statusText}`);
  }
  const link = await res.json();
  process.stdout.write(link.shortUrl + '\n');
}

// ── snip ls ──────────────────────────────────────────────────────────────────

async function cmdLs() {
  let res;
  try {
    res = await fetch(`${BASE}/api/links`);
  } catch (e) {
    die(`Backend unreachable: ${e.message}`);
  }
  if (!res.ok) die(`Error ${res.status}: ${res.statusText}`);
  const links = await res.json();
  if (!links.length) {
    process.stdout.write('No links yet.\n');
    return;
  }
  const cW = Math.max(4, ...links.map(l => l.code.length));
  const hW = Math.max(4, ...links.map(l => String(l.hits).length));
  const uW = Math.max(3, ...links.map(l => l.url.length));
  const row = (c, h, u) => `${c.padEnd(cW)}  ${String(h).padStart(hW)}  ${u}\n`;
  process.stdout.write(row('CODE', 'HITS', 'URL'));
  process.stdout.write(`${'-'.repeat(cW + 2 + hW + 2 + uW)}\n`);
  for (const l of links) process.stdout.write(row(l.code, l.hits, l.url));
}

// ── snip open ────────────────────────────────────────────────────────────────
// Uses http/https directly: fetch + redirect:'manual' returns an opaque redirect
// (status 0, empty headers) in Node 18+, so Location is not readable via Fetch.

function fetchManual(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https://') ? require('https') : require('http');
    const req = mod.get(url, (res) => { res.resume(); resolve(res); });
    req.on('error', reject);
    req.setTimeout(10000, () => req.destroy(new Error('Request timed out')));
  });
}

async function cmdOpen(code) {
  if (!code) die('Usage: snip open <code>');
  let res;
  try {
    res = await fetchManual(`${BASE}/${encodeURIComponent(code)}`);
  } catch (e) {
    die(`Backend unreachable: ${e.message}`);
  }
  if (res.statusCode === 404) die(`Unknown code: ${code}`);
  if (![301, 302, 303, 307, 308].includes(res.statusCode)) {
    die(`Unexpected status ${res.statusCode} for code: ${code}`);
  }
  const location = res.headers.location;
  if (!location) die(`No Location header for code: ${code}`);

  const { spawn } = require('child_process');
  const child =
    process.platform === 'win32'
      ? spawn('cmd', ['/c', 'start', '', location], { detached: true, stdio: 'ignore' })
      : process.platform === 'darwin'
      ? spawn('open', [location], { detached: true, stdio: 'ignore' })
      : spawn('xdg-open', [location], { detached: true, stdio: 'ignore' });
  child.unref();
  process.stdout.write(location + '\n');
}

// ── dispatch ─────────────────────────────────────────────────────────────────

async function main() {
  switch (cmd) {
    case 'add':  return cmdAdd(arg);
    case 'ls':   return cmdLs();
    case 'open': return cmdOpen(arg);
    case 'help':
    case undefined: return usage();
    default:
      process.stderr.write(`Unknown command: ${cmd}\n\n`);
      usage();
      process.exit(1);
  }
}

main().catch(e => die(e.message));
