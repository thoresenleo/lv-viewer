// SPDX-License-Identifier: MIT
// One file, nothing loaded, nothing sent, nothing stored.
import assert from "node:assert/strict";
import { test } from "node:test";
import { html, script } from "./load.mjs";

test("the content security policy forbids every connection", () => {
  const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)[1];
  assert.match(policy, /default-src 'none'/);
  assert.match(policy, /form-action 'none'/);
  assert.doesNotMatch(policy, /https?:|\*|connect-src/);
});

test("no external files and no web addresses except XML namespace names", () => {
  assert.doesNotMatch(html, /<link\b|<script\b[^>]*\bsrc=|<img\b|<iframe\b|@import/i);
  assert.doesNotMatch(/<style>([\s\S]*?)<\/style>/.exec(html)[1], /url\(/i);
  for (const address of html.match(/https?:\/\/[^\s"'<>`)]+/g) || []) {
    assert.match(address, /^http:\/\/schemas\.openxmlformats\.org\//, address);
  }
});

test("the program uses nothing that could send, keep or run foreign data", () => {
  const code = script("lv-core") + script("lv-ui");
  for (const word of ["fetch(", "XMLHttpRequest", "WebSocket", "sendBeacon", "localStorage", "sessionStorage",
    "indexedDB", "document.cookie", "innerHTML", "outerHTML", "insertAdjacentHTML", "document.write", "eval(",
    "new Function", "window.open", "location."]) {
    assert.ok(!code.includes(word), word);
  }
});

test("every element the program asks for is in the page, and ids are unique", () => {
  const markup = html.slice(0, html.indexOf("<script"));
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, id] of script("lv-ui").matchAll(/\$\("([a-z-]+)"\)/g)) assert.ok(ids.includes(id), id);
});

test("no placeholders are left", () => {
  assert.doesNotMatch(html, /TODO|FIXME|XXX|Lorem ipsum/);
});
