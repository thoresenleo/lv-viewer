// SPDX-License-Identifier: MIT
// Things someone new to the page would stumble over.
import assert from "node:assert/strict";
import { test } from "node:test";
import { file, page } from "./fakedom.mjs";
import { LV, exampleText, load } from "./load.mjs";
import { largeLv } from "./testdata.mjs";

const huber = exampleText("angebot_huber.onlv");
const gruber = exampleText("angebot_gruber.onlv");

test("two files on the start page become a comparison", async () => {
  const { $, ui } = page();
  await ui.take([file("h.onlv", huber), file("g.onlv", gruber)], "view");
  assert.equal($("compare").hidden, false);
  assert.equal($("compare-result").hidden, false);
  assert.equal($("tab-compare").getAttribute("aria-selected"), "true");
});

test("the offer being looked at is already offer A", async () => {
  const { $, ui } = page();
  await ui.take([file("h.onlv", huber)], "view");
  ui.selectTab("compare");
  assert.match($("name-a").textContent, /Huber/);
  await ui.take([file("g.onlv", gruber)], null);
  assert.equal($("compare-result").hidden, false);
  // Two new files replace both.
  await ui.take([file("g2.onlv", gruber), file("h2.onlv", huber)], null);
  assert.equal(ui.state.a.fileName, "g2.onlv");
  assert.equal(ui.state.b.fileName, "h2.onlv");
});

test("a tender without prices is not offered as offer A", async () => {
  const { $, ui } = page();
  await ui.take([file("a.onlv", exampleText("ausschreibung.onlv"))], "view");
  ui.selectTab("compare");
  assert.equal($("name-a").textContent, "Noch keine Datei");
});

test("discounts are shown as the difference they make, whatever sign the file uses", async () => {
  // About 2 % off the whole LV, written once as a positive and once as a negative sum.
  const net = 7919667;
  for (const written of ["1616.26", "-1616.26"]) {
    const text = huber
      .replace("<summe-nachlaesse>0.00", `<summe-nachlaesse>${written}`)
      .replace("<gesamtpreis>80812.93", `<gesamtpreis>${(net / 100).toFixed(2)}`);
    const model = load(text);
    assert.equal(LV.adjustment(model), net - 8081293);
    assert.deepEqual(model.warnings, []);
    const { $, ui } = page();
    await ui.take([file("n.onlv", text), file("h.onlv", huber)], null);
    assert.match($("compare-notes").textContent, /enthalten Nachlässe und Aufschläge/);
    await ui.take([file("n.onlv", text)], "view");
    assert.match($("stats").textContent, /79\.196,67.*inkl\. Nachlässe\/Aufschläge −1\.616,26/);
  }
  assert.equal(LV.adjustment(load(huber)), 0);
});

test("a large file says that it is being read", async () => {
  const text = largeLv(40, 99) + " ".repeat(2 * 1024 * 1024);
  const { $, ui } = page();
  const running = ui.take([file("gross.onlv", text)], "view");
  await Promise.resolve();
  await Promise.resolve();
  assert.equal($("message").hidden, false);
  assert.match($("message").textContent, /„gross\.onlv“ wird gelesen/);
  await running;
  assert.equal($("message").hidden, true);
  assert.equal($("view-loaded").hidden, false);
});
