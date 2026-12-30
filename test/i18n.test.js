"use strict";
// Every settings-screen translation has the same texts as the built-in
// Hebrew one, with the same {placeholders}, so no line falls back to English
// by mistake and no {room} gets lost.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const ui = path.join(__dirname, "..", "homebridge-ui");
const html = fs.readFileSync(path.join(ui, "public", "index.html"), "utf8");
const start = html.indexOf("const STR = {");
const end = html.indexOf("\n    };", start);
const STR = new Function(`${html.slice(start, end)}\n    }; return STR;`)();
const marks = (s) => [...new Set(String(s).match(/\{[a-zA-Z]+\}/g) || [])].sort().join(",");
const ref = STR.he;
const skip = new Set(["form.intro", "form.list"]);

const files = fs.readdirSync(path.join(ui, "i18n")).filter((f) => f.endsWith(".json"));

test("there is a translation file for every language in the picker", () => {
  const langs = (html.match(/const UI_LANGS = \[([^\]]+)\]/) || [])[1];
  assert.ok(langs, "UI_LANGS not found");
  const codes = langs.match(/"([a-z]{2})"/g).map((s) => s.slice(1, 3)).filter((c) => c !== "en" && c !== "he");
  assert.deepStrictEqual(files.map((f) => f.slice(0, 2)).sort(), codes.sort());
  for (const c of [...codes, "en", "he"]) assert.match(html, new RegExp(`<option value="${c}"`));
});

for (const file of files) {
  test(`${file} has every text, with the same placeholders`, () => {
    const data = JSON.parse(fs.readFileSync(path.join(ui, "i18n", file), "utf8"));
    for (const key of Object.keys(ref)) {
      if (skip.has(key)) continue;
      assert.ok(key in data, `${file}: missing ${key}`);
      const a = ref[key], b = data[key];
      if (Array.isArray(a)) {
        assert.ok(Array.isArray(b) && b.length === a.length, `${file}: ${key} shape`);
        a.forEach((v, i) => assert.strictEqual(marks(b[i]), marks(v), `${file}: ${key}[${i}]`));
      } else {
        assert.strictEqual(typeof b, "string", `${file}: ${key}`);
        assert.strictEqual(marks(b), marks(a), `${file}: ${key}`);
      }
    }
    for (const key of Object.keys(data)) assert.ok(key in ref, `${file}: unknown ${key}`);
  });
}
