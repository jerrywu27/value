import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)].map(match => match[1]).filter(value => value.trim());

test("public application JavaScript parses without syntax errors", () => {
  assert.equal(scripts.length, 1, "expected one inline application script");
  assert.doesNotThrow(() => new vm.Script(scripts[0], { filename: "public/index.html:inline-script" }));
});

test("media deletion failures retain an actionable pending retry state", () => {
  assert.match(html, /error\\.code === "MEDIA_DELETE_PENDING"/);
  assert.match(html, /function markCreatorMediaDeletionPending\\(item\\)/);
  assert.match(html, /仍保留勾选，可再次批量处理/);
  assert.match(html, /重试删除/);
});
