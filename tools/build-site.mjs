#!/usr/bin/env node
/**
 * build-site.mjs — renders the Google Business Profile links and rating badge
 * into the static pages from assets/data/site.json.
 *
 *   node tools/build-site.mjs          regenerate and write
 *   node tools/build-site.mjs --check  exit 1 if anything would change
 *
 * Never hand-edit HTML between GBP-*:START/END markers; it is overwritten on every run.
 * With review_url empty every region renders empty, so this ships hidden.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'assets', 'data', 'site.json');
const CHECK = process.argv.includes('--check');

/* Every page with the shared footer. partner-form / driver-form have none. */
const FOOTER_PAGES = [
  'index.html', 'tariff.html', 'local-rides.html', 'outstation-cabs-chennai.html',
  'chennai-airport-taxi.html', 'corporate-car-rental-chennai.html',
  'wedding-event-car-rental-chennai.html', 'hourly-car-rental-chennai.html',
];

const problems = [];
const fail = (m) => problems.push(m);

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/* ── renderers ───────────────────────────────────────────── */

function footerLink(g) {
  if (!g.review_url) return '';
  return `        <div style="margin-top:.9rem;font-size:.82rem"><a href="${esc(g.review_url)}" target="_blank" rel="noopener" style="color:#7db8ff;font-weight:600"><i class="fab fa-google"></i> Review us on Google</a></div>`;
}

function mapsLink(g) {
  if (!g.review_url || !g.maps_url) return '';
  return `              <div style="margin-top:.25rem"><a href="${esc(g.maps_url)}" target="_blank" rel="noopener" style="font-size:.85rem;font-weight:600">See us on Google Maps <i class="fas fa-arrow-right" style="font-size:.7rem"></i></a></div>`;
}

/* Only once there is a real, non-trivial review base: show_badge AND count >= 10. */
function badge(g, indent, color) {
  if (!g.review_url || g.show_badge !== true || !(g.count >= 10)) return '';
  const href = g.maps_url || g.review_url;
  return `${indent}<a href="${esc(href)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:.4rem;margin-top:.6rem;font-size:.85rem;font-weight:600;color:${color}"><span aria-hidden="true" style="color:#F5B301">★</span> ${g.rating.toFixed(1)} · ${g.count} Google reviews</a>`;
}

/* ── marker splice (same contract as build-fares.mjs) ────── */

function splice(src, name, body, file) {
  const start = `<!-- ${name}:START -->`;
  const end = `<!-- ${name}:END -->`;
  const i = src.indexOf(start);
  const j = src.indexOf(end);
  if (i === -1 || j === -1) {
    fail(`${file}: missing marker ${i === -1 ? start : end}`);
    return src;
  }
  if (src.indexOf(start, i + 1) !== -1 || src.indexOf(end, j + 1) !== -1 || j < i) {
    fail(`${file}: duplicate or misordered ${name} markers`);
    return src;
  }
  /* Indent the END marker to match the START marker's line. */
  const lineStart = src.lastIndexOf('\n', i) + 1;
  const indent = src.slice(lineStart, i).match(/^\s*/)[0];
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const inner = (body ? `\n${body}\n${indent}` : `\n${indent}`).replace(/\r?\n/g, eol);
  return src.slice(0, i + start.length) + inner + src.slice(j);
}

/* ── main ────────────────────────────────────────────────── */

let g;
try {
  g = JSON.parse(readFileSync(DATA, 'utf8').replace(/^﻿/, '')).gbp;
} catch (e) {
  console.error(`\nbuild-site: FAILED — assets/data/site.json is not valid JSON\n  ✗ ${e.message}\n`);
  process.exit(1);
}
if (!g) {
  console.error('\nbuild-site: FAILED — site.json has no "gbp" block\n');
  process.exit(1);
}

for (const k of ['review_url', 'maps_url']) {
  if (g[k] && !/^https:\/\//.test(g[k])) fail(`gbp.${k} must be an https:// URL`);
}
if (g.show_badge === true) {
  if (typeof g.rating !== 'number' || g.rating < 1 || g.rating > 5) fail('gbp.rating must be a number from 1 to 5 when show_badge is true');
  if (!Number.isInteger(g.count)) fail('gbp.count must be a whole number when show_badge is true');
}

const pending = [];
if (!problems.length) {
  for (const file of FOOTER_PAGES) {
    const path = join(ROOT, file);
    let src;
    try {
      src = readFileSync(path, 'utf8');
    } catch {
      fail(`"${file}" does not exist`);
      continue;
    }
    let out = splice(src, 'GBP-FOOTER', footerLink(g), file);
    if (file === 'index.html') {
      out = splice(out, 'GBP-MAPS', mapsLink(g), file);
      out = splice(out, 'GBP-BADGE-HERO', badge(g, '          ', 'rgba(255,255,255,.85)'), file);
      out = splice(out, 'GBP-BADGE-CONTACT', badge(g, '      ', 'var(--navy)'), file);
    }
    if (out !== src) pending.push([file, path, out]);
  }
}

if (problems.length) {
  console.error('\nbuild-site: FAILED — no files written\n' + problems.map((p) => `  ✗ ${p}`).join('\n') + '\n');
  process.exit(1);
}

if (!g.review_url) console.warn('\nbuild-site: gbp.review_url is empty — Google links and badge stay hidden.');

if (CHECK) {
  if (pending.length) {
    console.error(`\nbuild-site --check: ${pending.length} file(s) out of date — run: node tools/build-site.mjs\n` +
      pending.map(([f]) => `  · ${f}`).join('\n') + '\n');
    process.exit(1);
  }
  console.log('\nbuild-site --check: all pages in sync with site.json\n');
} else {
  for (const [, path, out] of pending) writeFileSync(path, out);
  console.log(`\nbuild-site: ${pending.length} file(s) updated${pending.length ? '\n' + pending.map(([f]) => `  · ${f}`).join('\n') : ''}\n`);
}
