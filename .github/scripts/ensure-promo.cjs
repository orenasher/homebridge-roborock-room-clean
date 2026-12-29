#!/usr/bin/env node
// Keeps the Apple Home Israel community promo (WhatsApp channel first, WhatsApp community, Facebook group/page,
// Telegram, Instagram, TikTok) in every published version: README(s), the settings screen and config.schema.json.
// Runs before every npm publish; if something was removed or is not the current design in promo.json, it is put back.
// The texts live in promo.json next to this file. Usage: node .github/scripts/ensure-promo.cjs [--check]
'use strict';
const fs = require('fs');
const path = require('path');

const P = JSON.parse(fs.readFileSync(path.join(__dirname, 'promo.json'), 'utf8'));
const check = process.argv.includes('--check');
const fixed = [];
const START = '<!-- community-links:start -->';
const FOOT = '<!-- community-links-footer:start -->';

// swaps the block between the start/end markers for the current text in promo.json
const sync = (t, name, text) => t.replace(new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`), () => text);

function write(file, text, what) {
  fixed.push(`${file}: ${what}`);
  if (!check) fs.writeFileSync(file, text);
}

// README.md / README.he.md: banner before the first "## " heading, community section at the end
for (const file of ['README.md', 'README.he.md']) {
  if (!fs.existsSync(file)) continue;
  let t = fs.readFileSync(file, 'utf8');
  const before = t;
  if (!t.includes(START) || !t.includes(P.channel)) {
    const m = t.match(/^## /m);
    const at = m ? m.index : 0;
    t = t.slice(0, at) + P.readmeBanner + '\n\n' + t.slice(at);
  }
  if (!t.includes(FOOT)) t = t.replace(/\s*$/, '\n\n' + P.readmeFooter + '\n');
  t = sync(t, 'community-links', P.readmeBanner);
  t = sync(t, 'community-links-footer', P.readmeFooter);
  if (t !== before) write(file, t, 'community banner updated');
}

// custom settings screen: banner right after the first </style>
const ui = 'homebridge-ui/public/index.html';
if (fs.existsSync(ui)) {
  const t = fs.readFileSync(ui, 'utf8');
  if (!t.includes(START) || !t.includes(P.channel)) {
    const i = t.indexOf('</style>');
    const at = i >= 0 ? i + '</style>'.length : 0;
    write(ui, t.slice(0, at) + '\n' + P.uiBanner + '\n<!-- whats-new:start --><!-- whats-new:end -->\n' + t.slice(at),
      'settings banner restored');
  } else {
    const synced = sync(t, 'community-links', P.uiBanner);
    if (synced !== t) write(ui, synced, 'settings banner updated');
  }
}

// standard settings screen: links at the top of headerDisplay
const sp = 'config.schema.json';
if (fs.existsSync(sp)) {
  const raw = fs.readFileSync(sp, 'utf8');
  const s = JSON.parse(raw);
  if (!s.customUi && !(s.headerDisplay || '').includes(P.channel)) {
    s.headerDisplay = P.schemaHeader + (s.headerDisplay ? '\n\n---\n\n' + s.headerDisplay : '');
    write(sp, JSON.stringify(s, null, /\n {2}"/.test(raw) ? 2 : 4) + '\n', 'settings links restored');
  }
}

if (fixed.length) console.log((check ? 'Missing community promo:\n' : 'Community promo restored:\n') + fixed.join('\n'));
else console.log('Community promo is in place.');
if (check && fixed.length) process.exit(1);
