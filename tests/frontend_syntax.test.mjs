import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

test("inline browser scripts parse without syntax errors", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
    .filter(match => !/\bsrc\s*=/.test(match[1]))
    .map(match => match[2]);
  assert.ok(scripts.length > 0, "expected at least one inline application script");
  for (const [index, source] of scripts.entries()) {
    assert.doesNotThrow(
      () => new vm.Script(source, { filename: "public/index.html:inline-script-" + index }),
      "inline script " + index + " should parse"
    );
  }
});

test("admin queue ignores stale responses when switching between reports and audit", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /let adminQueueRequestId = 0/);
  assert.match(html, /adminCurrentView = "reports"/);
  assert.match(html, /adminCurrentView = "audit"/);
  assert.match(html, /requestId !== adminQueueRequestId \|\| document\.querySelector\("#adminQueue"\) !== queue/);
  assert.match(html, /if \(adminCurrentView === "reports"\) await loadAdminReports\(\)/);
});
