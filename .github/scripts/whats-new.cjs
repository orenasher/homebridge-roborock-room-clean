#!/usr/bin/env node
// Puts "What's new" (latest version from CHANGELOG.md, English + Hebrew) into the settings screen:
//  - custom settings screen: between <!-- whats-new:start --> and <!-- whats-new:end --> in homebridge-ui/public/index.html
//  - standard settings screen: config.schema.json "footerDisplay"
// Also writes release-notes.md: this version's notes + the WhatsApp community links (used for the GitHub release,
// which Homebridge UI shows as the release notes when updating).
// Usage: node .github/scripts/whats-new.js [--notes-only]
'use strict';
const fs = require('fs');

const COMM = 'https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5';
const CHAN = 'https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const version = pkg.version;
const changelog = fs.existsSync('CHANGELOG.md') ? fs.readFileSync('CHANGELOG.md', 'utf8') : '';

// --- the section of one version ---
const sections = changelog.split(/^## /m).slice(1).map((part) => {
  const [head, ...rest] = part.split('\n');
  return { head: head.trim(), version: head.trim().split(/[\s(—-]+/)[0], body: rest.join('\n').trim() };
});
const current = sections.find((s) => s.version === version) || sections[0];

// bullets split by language (Hebrew letters vs Latin letters)
function bullets(body) {
  const en = [], he = [];
  for (const line of body.split('\n')) {
    const m = line.match(/^\s*[-*] (.*)/);
    if (!m) continue;
    const t = m[1].trim();
    const heCount = (t.match(/[֐-׿]/g) || []).length;
    const enCount = (t.match(/[A-Za-z]/g) || []).length;
    (heCount > enCount ? he : en).push(t);
  }
  return { en, he };
}

// --- release notes ---
const FBG = 'https://www.facebook.com/share/g/1DbzBW7MWB/';
const FBP = 'https://www.facebook.com/share/18DkzAx47R/';
const TG = 'https://t.me/homekitisrael';
const FOOTER = [
  '',
  '---',
  '',
  '### 📢 Apple Home Israel · בית חכם',
  '',
  `**👉 [Follow the WhatsApp channel · עקבו אחרי ערוץ הוואטסאפ](${CHAN}) 👈**`,
  '',
  'New plugins, updates and smart-home tips – first on the channel · פלאגינים חדשים, עדכונים וטיפים – קודם כל בערוץ',
  '',
  `👥 [WhatsApp community · קהילה](${COMM}) · 👍 [Facebook group · קבוצה](${FBG}) · 📘 [Facebook page · דף](${FBP}) · ✈️ [Telegram · טלגרם](${TG})`,
  '',
].join('\n');
const notesBody = current && current.version === version ? current.body : `Version ${version}`;
fs.writeFileSync('release-notes.md', notesBody + '\n' + FOOTER);
if (process.argv.includes('--notes-only') || !current) process.exit(0);

// --- settings screen ---
const { en, he } = bullets(current.body);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const md2html = (s) => esc(s)
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
  .replace(/`([^`]+)`/g, '<code>$1</code>');

const ui = 'homebridge-ui/public/index.html';
if (fs.existsSync(ui)) {
  const html = fs.readFileSync(ui, 'utf8');
  const re = /<!-- whats-new:start -->[\s\S]*?<!-- whats-new:end -->/;
  if (re.test(html)) {
    const li = (arr) => arr.map((t) => `<li style="margin:3px 0">${md2html(t)}</li>`).join('');
    const block = `<!-- whats-new:start -->
<details class="oa-whats-new" open style="border:1px solid rgba(128,128,128,.35);border-left:4px solid #25d366;border-radius:12px;padding:10px 14px;margin:0 0 14px;font-size:14px;line-height:1.45">
  <summary style="cursor:pointer;font-weight:700;font-size:15px">📰 What's new in v${esc(version)} · <bdi dir="rtl">מה חדש בגרסה ${esc(version)}</bdi></summary>
  ${en.length ? `<ul style="margin:8px 0 0;padding-left:20px">${li(en)}</ul>` : ''}
  ${he.length ? `<ul dir="rtl" style="margin:8px 0 0;padding-right:20px;padding-left:0;text-align:right">${li(he)}</ul>` : ''}
</details>
<!-- whats-new:end -->`;
    fs.writeFileSync(ui, html.replace(re, block));
    console.log(`What's new v${version} -> ${ui}`);
    process.exit(0);
  }
}

const schemaPath = 'config.schema.json';
const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
if (!schema.customUi) {
  const lines = [`**📰 What's new in v${version}**`, '', ...en.map((t) => `- ${t}`)];
  if (he.length) lines.push('', `**📰 מה חדש בגרסה ${version}**`, '', ...he.map((t) => `- ${t}`));
  schema.footerDisplay = lines.join('\n');
  const raw = fs.readFileSync(schemaPath, 'utf8');
  fs.writeFileSync(schemaPath, JSON.stringify(schema, null, /\n {2}"/.test(raw) ? 2 : 4) + '\n');
  console.log(`What's new v${version} -> ${schemaPath} footerDisplay`);
}
