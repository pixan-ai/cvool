// Acceptance checks for the model cvool runs on. They read the source, so they
// run without a network or an API key: `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const routes = ["src/app/api/analyze/route.ts", "src/app/api/parse/route.ts"];
const LANGS = ["es", "en", "fr", "pt", "it"];

test("cvool runs on Claude Sonnet 5.5 unless CLAUDE_MODEL says otherwise", () => {
  assert.match(read("src/lib/anthropic.ts"), /process\.env\.CLAUDE_MODEL \|\| "claude-sonnet-5-5"/);
});

// CLAUDE_EFFORT sets how much the model thinks: low unless it names another
// level, and only a known level (anything else falls back to low).
test("the effort comes from CLAUDE_EFFORT, low by default, from a fixed list", () => {
  const source = read("src/lib/anthropic.ts");
  assert.match(source, /const EFFORTS = \["low", "medium", "high", "xhigh", "max"\]/);
  assert.match(source, /EFFORTS\.includes\(process\.env\.CLAUDE_EFFORT[^)]*\) \? process\.env\.CLAUDE_EFFORT : "low"/);
});

// Thinking settings differ per model (between_tools exists only on Sonnet 5.5,
// disabled is a 400 there and on Opus 5.5), so a route that sends one only
// works on that model, and changing CLAUDE_MODEL breaks every request. The
// routes send no thinking setting and set the effort, which every current
// model accepts.
for (const route of routes) {
  test(`${route} sends no thinking setting and sets the effort`, () => {
    const source = read(route);
    assert.doesNotMatch(source, /\bthinking:/);
    assert.match(source, /\.\.\.EFFORT_PARAM/);
  });

  test(`${route} sends no sampling parameters (Sonnet 5.5 rejects them)`, () => {
    assert.doesNotMatch(read(route), /\b(temperature|top_p|top_k):/);
  });
}

// A Sonnet 5.5 response can start with a thinking block, so the text is found
// by its type, not by position.
test("the PDF route takes the text block by type", () => {
  assert.match(read("src/app/api/parse/route.ts"), /content\.find\(\(block\) => block\.type === "text"\)/);
});

test("the home page names the model in all five languages", () => {
  const home = JSON.parse(read("src/content/home.json"));
  for (const lang of LANGS) assert.match(home[lang].analyzeFooter, /Claude Sonnet 5\.5/, lang);
});

// Every file the site serves or ships: src/ and public/, plus the README.
// A fixed list missed the page metadata in src/app/layout.tsx once.
// .env.example is what gets copied into Vercel: it must not drift from the
// model the code runs by default.
test(".env.example names the same model as the code default", () => {
  const example = read(".env.example").match(/^CLAUDE_MODEL=(.*)$/m)?.[1];
  const fallback = read("src/lib/anthropic.ts").match(/process\.env\.CLAUDE_MODEL \|\| "([^"]+)"/)?.[1];
  assert.equal(example, fallback);
});

const shipped = (dir) =>
  readdirSync(new URL(`../${dir}`, import.meta.url), { recursive: true })
    .filter((file) => /\.(tsx?|json|txt|md)$/.test(file))
    .map((file) => `${dir}/${file}`);

test("no page, guide or doc still names Sonnet 5 as the model", () => {
  for (const file of [...shipped("src"), ...shipped("public"), "README.md"]) {
    assert.doesNotMatch(read(file), /Sonnet 5(?!\.5)/, file);
    assert.doesNotMatch(read(file), /claude-sonnet-5(?!-5)/, file);
  }
});
