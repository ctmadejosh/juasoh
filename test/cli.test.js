import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { caseStudies, createVCard, profile, projects } from "../src/profile.js";
import { parseArgs, renderCard, renderDetails, renderList } from "../src/cli.js";

test("profile card uses verified portfolio details", () => {
  const card = renderCard({ color: false });
  assert.match(card, /JOSHUA ASOH/);
  assert.match(card, /PLATFORM ENGINEER/);
  assert.match(card, /AT THE HARTFORD/);
  assert.match(card, /https:\/\/juasoh\.com/);
  assert.match(card, /╔═+/);
  assert.match(card, /JUASOH \/ ENGINEERING PROFILE/);
});

test("argument parser accepts supported shortcuts and options", () => {
  assert.equal(parseArgs(["--help"]).action, "help");
  assert.equal(parseArgs(["-v"]).action, "version");
  assert.equal(parseArgs(["--projects"]).action, "projects");
  assert.equal(parseArgs(["--work"]).action, "work");
  assert.equal(parseArgs(["--qr"]).action, "qr");
  assert.equal(parseArgs(["--no-color"]).color, false);
  assert.deepEqual(parseArgs(["--vcard"]), {
    action: "vcard",
    color: true,
    path: "joshua-asoh.vcf",
  });
  assert.equal(parseArgs(["--vcard=contact.vcf"]).path, "contact.vcf");
});

test("argument parser rejects unknown and empty vCard options", () => {
  assert.throws(() => parseArgs(["--other"]), /Unknown option: --other/);
  assert.throws(() => parseArgs(["--vcard="]), /Provide a file path/);
});

test("vCard output contains the public contact information", () => {
  const card = createVCard();
  assert.match(card, /BEGIN:VCARD/);
  assert.match(card, new RegExp(`FN:${profile.name}`));
  assert.match(card, new RegExp(`EMAIL;TYPE=WORK:${profile.email}`));
  assert.match(card, /TEL;TYPE=WORK,VOICE:2036130475/);
  assert.match(card, /END:VCARD\r\n$/);
});

// npx on macOS and Linux starts the package through a link. Version 1.0.0
// printed nothing there.
test("runs when started through a link, as npx does", { skip: process.platform === "win32" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "juasoh-"));
  try {
    const link = join(dir, "juasoh");
    symlinkSync(fileURLToPath(new URL("../src/bin.js", import.meta.url)), link);
    const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    assert.equal(execFileSync(process.execPath, [link, "--version"], { encoding: "utf8" }), `${version}\n`);
    assert.match(execFileSync(process.execPath, [link], { encoding: "utf8" }), /JOSHUA ASOH/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("every project and case study can be listed and read", () => {
  assert.ok(projects.length > 0 && caseStudies.length > 0);
  for (const items of [projects, caseStudies]) {
    const list = renderList(items);
    for (const item of items) {
      assert.ok(list.includes(item.title));
      assert.ok(item.links.length > 0, `${item.title} has no link`);
      for (const { url } of item.links) assert.match(url, /^https:\/\//);
      for (const line of renderDetails(item).split("\n").slice(3)) assert.ok(line.length <= 74, line);
    }
  }
});
