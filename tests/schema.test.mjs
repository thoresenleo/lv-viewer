// SPDX-License-Identifier: MIT
// The test files against the official schema. The schema is not part of this
// repository: set A2063_SCHEMA to the folder with onlv.xsd (see README).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { exampleText, root } from "./load.mjs";
import { EXAMPLES, restructure } from "./testdata.mjs";

const schema = process.env.A2063_SCHEMA;
const skip = !schema ? "A2063_SCHEMA is not set" : process.platform !== "win32" ? "needs Windows PowerShell" : false;

function validate(files) {
  const folder = mkdtempSync(join(tmpdir(), "lv-xsd-"));
  try {
    const paths = Object.entries(files).map(([name, content]) => {
      const path = join(folder, name);
      writeFileSync(path, content, "utf8");
      return path;
    });
    return paths.map((path) => spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
      join(root, "tests", "validate.ps1"), "-Schema", schema, path], { encoding: "utf8" }))
      .map((run) => ({ status: run.status, output: run.stdout + run.stderr }));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

test("the examples on disk are what the generator writes", () => {
  for (const [name, make] of Object.entries(EXAMPLES)) assert.equal(exampleText(name), make(), name);
});

test("examples and outline forms are valid ONLV", { skip }, () => {
  const offer = exampleText("angebot_huber.onlv");
  const files = Object.fromEntries(Object.entries(EXAMPLES).map(([name, make]) => [name, make()]));
  for (const form of ["og", "hg", "posfrei"]) files[`${form}.onlv`] = restructure(offer, form);
  for (const run of validate(files)) assert.equal(run.status, 0, run.output);
});
