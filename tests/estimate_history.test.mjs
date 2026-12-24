import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const workerCode = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(workerCode).toString("base64"));
const base = "https://example.test/api/me/estimates";
const id = "11d2007c-3229-4178-9899-9baffe9e9c60";

test("the browser history asset is wired to the estimates route and can initialize independently", async () => {
  const ui = await readFile(new URL("../public/estimates.js", import.meta.url), "utf8");
  const home = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const window = {};
  vm.runInNewContext(ui, { window });
  assert.equal(typeof window.ValueEstimates.render, "function");
  assert.equal(typeof window.ValueEstimates.refreshBadge, "function");
  assert.match(home, /<script src="\/estimates\.js"><\/script>/);
  assert.match(home, /data-page="estimates" data-go="estimates"/);
  assert.match(home, /if \(page === "estimates"\) return estimateHistory\.render\(\)/);
});

test("private history without a valid voter cookie stays empty, uncached and read-only", async () => {
  for (const cookie of ["", "value_owner=" + id, "value_voter=%zz", "value_voter=legacy-name"]) {
    for (const suffix of ["", "/summary"]) {
      const response = await worker.fetch(new Request(base + suffix + "?voter_id=" + id, { headers: { cookie } }), {});
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.has("set-cookie"), false);
      const data = await response.json();
      const empty = { total: 0, unread: 0, revealed: 0, waiting: 0, almost: 0 };
      assert.deepEqual(data, suffix ? empty : { summary: empty, items: [], nextCursor: null });
    }
  }
});

test("estimate filters and read receipts validate inputs before database access", async () => {
  const cookie = "value_voter=" + id;
  for (const query of ["?state=toString", "?state=unknown", "?before=", "?before=2026-01-02%2003:04:05%7Cpost/1"]) {
    const response = await worker.fetch(new Request(base + query, { headers: { cookie } }), {});
    assert.equal(response.status, 400);
  }
  for (const [type, ids] of [["text/plain", [id]], ["application/json", [null]], ["application/json", [""]], ["application/json", [id.repeat(3)]]]) {
    const response = await worker.fetch(new Request(base + "/read", {
      method: "POST", headers: { cookie, "content-type": type }, body: JSON.stringify({ ids })
    }), {});
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "INVALID_IDS" });
  }
});
