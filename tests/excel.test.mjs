// SPDX-License-Identifier: MIT
// The Excel export, read back with Python as an independent reader.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { crc32 } from "node:zlib";
import { file, page } from "./fakedom.mjs";
import { LV, example, exampleText, load, root } from "./load.mjs";

const PYTHON = process.env.PYTHON || "python";
let havePython = true;
try {
  execFileSync(PYTHON, ["--version"], { stdio: "ignore" });
} catch {
  havePython = false;
}
const skip = havePython ? false : "Python is not installed";

function read(data) {
  const folder = mkdtempSync(join(tmpdir(), "lv-xlsx-"));
  try {
    const path = join(folder, "test.xlsx");
    writeFileSync(path, data);
    return JSON.parse(execFileSync(PYTHON, ["-X", "utf8", join(root, "tests", "check_xlsx.py"), path], { encoding: "utf8" }));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const huber = example("angebot_huber.onlv");
const gruber = example("angebot_gruber.onlv");
const rowStarting = (rows, first) => rows.find((r) => r[0] === first);

test("the checksum matches the one of zlib", () => {
  const data = new TextEncoder().encode("Leistungsverzeichnis ÄÖÜ ".repeat(50));
  assert.equal(LV.crc32(data), crc32(data));
});

test("one LV: every position with numbers as numbers", { skip }, () => {
  const { sheets, parts } = read(LV.makeXlsx(LV.sheetsForLv(huber)));
  assert.equal(parts.length, 7);
  assert.deepEqual(Object.keys(sheets), ["LV", "Kopfdaten"]);
  const rows = sheets.LV;
  assert.deepEqual(rows[0].slice(0, 8), ["Pos.Nr.", "Ebene", "Stichwort", "Positionsart", "Menge", "EH", "Einheitspreis", "EP Lohn"]);
  assert.equal(rows.filter((r) => r[1] === "Pos").length, 9);
  assert.equal(rowStarting(rows, "00")[10], 5286);
  const excavation = rowStarting(rows, "02.01.01A");
  assert.equal(excavation[4], 420);
  assert.equal(excavation[6], 13.9);
  assert.equal(excavation[9], 5838);
  assert.match(excavation[12], /Aushubtiefe bis 2,0 m/);
  assert.equal(rowStarting(rows, "02.01.05")[11], "Schottergrube Nord");
  assert.equal(rowStarting(rows, "02.01.09")[3], "Eventualposition");
  assert.equal(rowStarting(sheets.Kopfdaten, "Bieter")[1], "Baumeister Huber GmbH");
  assert.equal(rowStarting(sheets.Kopfdaten, "Gesamtpreis netto")[1], 80812.93);
});

test("comparison: offers side by side, differences and group sums", { skip }, () => {
  const { sheets } = read(LV.makeXlsx(LV.sheetsForCompare(LV.compare(huber, gruber))));
  assert.deepEqual(Object.keys(sheets), ["Übersicht", "Vergleich", "Gruppen"]);
  const site = rowStarting(sheets.Vergleich, "00.11.01");
  assert.equal(site[5], 4300);
  assert.equal(site[8], 4500);
  assert.equal(site[9], 200);
  assert.ok(Math.abs(site[10] - 200 / 4300) < 1e-9);
  const insulation = rowStarting(sheets.Vergleich, "07.02.04");
  assert.equal(insulation[9], null);
  assert.match(insulation[11], /B bietet nicht an/);
  assert.equal(rowStarting(sheets.Vergleich, "02.01.09")[11], "Eventualposition (zählt nicht)");
  assert.equal(rowStarting(sheets.Gruppen, "Summe")[4], -8223.38);
  assert.equal(rowStarting(sheets["Übersicht"], "Gesamtpreis netto")[2], 72589.55);
  assert.ok(rowStarting(sheets["Übersicht"], "Achtung: Die Gesamtpreise sind nicht direkt vergleichbar."));
});

test("awkward texts survive, and nothing is turned into a formula", { skip }, () => {
  const text = exampleText("angebot_huber.onlv")
    .replace("Baustelle einrichten", "=1+2 &amp; \"Anführung\" &lt;x&gt; 😀")
    .replace("Einrichten der Baustelle", "x".repeat(40000))
    .replace("Bauzaun aufstellen", "Zeichen &#x1;&#x8; weg");
  const data = LV.makeXlsx(LV.sheetsForLv(load(text)));
  const { sheets } = read(data);
  assert.equal(rowStarting(sheets.LV, "00.11.01")[2], '=1+2 & "Anführung" <x> 😀');
  assert.equal(rowStarting(sheets.LV, "00.11.01")[12].length, 32000);
  assert.equal(rowStarting(sheets.LV, "00.11.02")[2], "Zeichen  weg");
  assert.ok(!new TextDecoder().decode(data).includes("<f>"));
});

test("an LV without positions still gives a readable workbook", { skip }, () => {
  const empty = load("<onlv><angebots-lv><gliederung-lg><lg-liste/></gliederung-lg></angebots-lv></onlv>");
  const { sheets } = read(LV.makeXlsx(LV.sheetsForLv(empty)));
  assert.equal(sheets.LV.length, 1);
});

test("the export buttons hand over a named file", async () => {
  const { document, $, ui, blobs } = page();
  await ui.take([file("Angebot Huber.onlv", exampleText("angebot_huber.onlv"))], "view");
  $("export-view").click();
  assert.equal(document.downloads[0].name, "Angebot Huber.xlsx");
  assert.equal(blobs[0].type, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  await ui.take([file("h.onlv", exampleText("angebot_huber.onlv")), file("g.onlv", exampleText("angebot_gruber.onlv"))], null);
  $("export-compare").click();
  assert.equal(document.downloads[1].name, "Vergleich h - g.xlsx");
  assert.ok(blobs[1].size > 3000);
  assert.equal($("message").hidden, true);
});
