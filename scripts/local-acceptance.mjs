// Full launch rehearsal. All writes are confined to disposable local D1/R2.
// This script never imports wrangler.jsonc, uses remote IDs, or deploys anything.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'worther-acceptance-'));
const config = join(temp, 'wrangler.json');
const state = join(temp, 'state');
const configHome = join(temp, 'config');
const database = 'worther-local-only';
const databaseId = '00000000-0000-4000-8000-000000000001';
const bucket = 'worther-local-only-media';
const adminToken = 'local-acceptance-fixture-not-a-production-secret';
const bindings = { ADMIN_TOKEN: adminToken, TURNSTILE_REQUIRED: 'false' };
const expectedMigrations = (await readdir(join(root, 'migrations')))
  .filter(name => /^\d{4}_.+\.sql$/.test(name)).sort();
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLuoAAAAASUVORK5CYII=', 'base64');
let mf;
let count = 0;
function pass(name) { console.log(`PASS ${++count}: ${name}`); }

async function call(path, {
  method = 'GET', body, cookie, expect = 200, admin = false, raw = false, ip = '192.0.2.1'
} = {}) {
  const headers = { 'CF-Connecting-IP': ip };
  if (cookie) headers.cookie = cookie;
  if (admin) headers.authorization = `Bearer ${adminToken}`;
  if (body !== undefined && !raw) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await mf.dispatchFetch('http://localhost' + path, { method, headers, body });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.arrayBuffer();
  assert.equal(response.status, expect, `${method} ${path}: ${JSON.stringify(data)}`);
  return data;
}
const postPayload = (title, price, imageKeys = []) => ({ title, category: '闲置好物', ask: price, currency: 'CNY', imageKeys });
const cookie = (key = 'value_owner') => `${key}=${randomUUID()}`;
const updateMedia = (id, owner, mediaKeys, expect = 200) => call(`/api/me/posts/${id}/media`, { method: 'PUT', cookie: owner, body: { mediaKeys }, expect });
const updateStatus = (id, owner, status, expect = 200) => call(`/api/me/posts/${id}/status`, { method: 'POST', cookie: owner, body: { status }, expect });
const removeMedia = (key, owner, expect = 200) => call(`/api/media/${key}`, { method: 'DELETE', cookie: owner, expect });
const upload = owner => call('/api/media', { method: 'POST', raw: true, body: image, cookie: owner, expect: 201 });

try {
  await mkdir(configHome);
  await writeFile(config, JSON.stringify({
    name: 'worther-local-acceptance', main: join(root, 'src/index.js'), compatibility_date: '2025-01-01',
    d1_databases: [{ binding: 'DB', database_name: database, database_id: databaseId, migrations_dir: join(root, 'migrations') }],
    r2_buckets: [{ binding: 'MEDIA', bucket_name: bucket }]
  }));
  const result = spawnSync(process.execPath, [join(root, 'node_modules/wrangler/bin/wrangler.js'),
    'd1', 'migrations', 'apply', database, '--local', '--persist-to', state, '--config', config], {
    cwd: root, encoding: 'utf8', env: { ...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false', XDG_CONFIG_HOME: configHome },
    maxBuffer: 8 * 1024 * 1024
  });
  if (result.status !== 0) throw new Error(`Local migration failed: ${result.error || result.stderr}\n${result.stdout}`);

  mf = new Miniflare(convertV4MiniflareOptions({
    name: 'worther-local-acceptance', modules: true, scriptPath: join(root, 'src/index.js'), compatibilityDate: '2025-01-01',
    host: '127.0.0.1', port: 0, resourcePersistencePath: join(state, 'v3'), d1Databases: { DB: databaseId },
    r2Buckets: { MEDIA: bucket }, bindings,
    assets: { directory: join(root, 'public'), binding: 'ASSETS', routerConfig: {
      has_user_worker: true, static_routing: { user_worker: ['/api/*'] }
    } }
  }));
  const db = await mf.getD1Database('DB');
  const ledger = await db.prepare('SELECT name FROM d1_migrations ORDER BY name').all();
  assert.deepEqual(ledger.results.map(row => row.name), expectedMigrations);
  pass(`all ${expectedMigrations.length} D1 migrations applied on fresh local D1`);
  assert.equal((await call('/api/health')).database, 'ok');
  pass('Worker and D1 health');

  const owner = cookie(), other = cookie();
  const uploaded = await upload(owner);
  const key = uploaded.key;
  assert.deepEqual(Buffer.from(await call('/media/' + key)), image);
  pass('R2 image upload and byte-exact public read');
  const profile = (await call('/api/me/profile', {
    method: 'PUT', cookie: owner, body: { displayName: 'Local creator', bio: 'Synthetic fixture', isPublic: true }
  })).profile;
  const a = await call('/api/posts', { method: 'POST', cookie: owner, body: postPayload('Acceptance A', '125.25', [key]), expect: 201 });
  const b = await call('/api/posts', { method: 'POST', cookie: owner, body: postPayload('Acceptance B', '50.05', [key]), expect: 201 });
  assert.equal((await call('/api/posts/' + a.id)).ask, null);
  assert.deepEqual((await call('/api/posts/' + b.id)).imageUrls, ['/media/' + key]);
  assert.equal((await call('/api/me/media', { cookie: owner })).items.find(item => item.key === key).referenced, true);
  await removeMedia(key, owner, 409);
  pass('shared asset references block deletion; unrevealed ask stays private');

  await call('/api/me/posts/' + a.id, { method: 'DELETE', cookie: other, expect: 404 });
  await call('/api/me/posts/' + a.id, { method: 'DELETE', cookie: owner });
  await call('/api/posts/' + a.id, { expect: 404 });
  await call('/share/' + a.id, { expect: 404 });
  assert.deepEqual((await call('/api/posts/' + b.id)).imageUrls, ['/media/' + key]);
  await removeMedia(key, owner, 409);
  await call(`/api/me/posts/${a.id}/restore`, { method: 'POST', cookie: owner });
  await call('/api/posts/' + a.id, { expect: 404 });
  const paused = await call('/api/me/posts', { cookie: owner });
  assert.equal(paused.items.find(item => item.id === a.id).status, 'closed');
  assert.equal(paused.totals.paused, 1);
  assert.equal(paused.totals.hidden, 0);
  await updateStatus(a.id, owner, 'active');
  assert.deepEqual((await call('/api/posts/' + a.id)).imageUrls, ['/media/' + key]);
  pass('owner isolation, soft delete, paused restoration, reopen, and shared asset retention');

  const replacement = await upload(owner);
  await updateMedia(a.id, owner, [replacement.key, key]);
  assert.deepEqual((await call('/api/posts/' + a.id)).imageUrls, ['/media/' + replacement.key, '/media/' + key]);
  await updateMedia(a.id, owner, [replacement.key]);
  await removeMedia(key, owner, 409);
  await updateMedia(b.id, owner, []);
  await removeMedia(key, owner);
  await call('/media/' + key, { expect: 404 });
  assert.equal((await removeMedia(key, owner)).alreadyDeleted, true);
  assert.equal((await updateMedia(a.id, owner, [key], 409)).error, 'MEDIA_DELETING');
  pass('gallery order, detach, delete, idempotent retry, and deletion tombstone');

  const media = await mf.getR2Bucket('MEDIA');
  const ownerHash = createHash('sha256').update(owner.split('=')[1]).digest('hex');
  await Promise.all(Array.from({ length: 99 }, () => media.put(`${ownerHash.slice(0,12)}/${randomUUID()}.png`, image, {
    customMetadata: { ownerHash }, httpMetadata: { contentType: 'image/png' }
  })));
  const assetPage = await call('/api/me/media?limit=100', { cookie: owner });
  assert.equal(assetPage.items.length, 100);
  assert.equal(assetPage.items.find(item => item.key === replacement.key).referenced, true);
  pass('100-object R2 asset inventory stays inside D1 bind limits');

  await call(`/api/posts/${a.id}/bids`, { method: 'POST', cookie: owner, body: { amount: '100' }, expect: 403 });
  const voters = Array.from({ length: 5 }, () => cookie('value_voter'));
  for (let i = 0; i < voters.length; i++) {
    const response = await call(`/api/posts/${a.id}/bids`, {
      method: 'POST', cookie: voters[i], body: { amount: String(100 + 10 * i) }, expect: 201, ip: '192.0.2.2'
    });
    assert.equal(response.revealed, i === 4);
    assert.equal(response.average, i === 4 ? 120 : null);
    if (i < 4) assert.equal((await call('/api/posts/' + a.id)).ask, null);
  }
  await call(`/api/posts/${a.id}/bids`, { method: 'POST', cookie: voters[0], body: { amount: '99' }, expect: 409, ip: '192.0.2.2' });
  const revealed = await call('/api/posts/' + a.id);
  assert.equal(revealed.ask, 125.25);
  assert.equal(revealed.median, 120);
  assert.equal(revealed.votes, 5);
  assert.equal(revealed.revealed, true);
  pass('five-estimate reveal, real bid primary keys, duplicate protection, and decimal prices');

  const c = await call(`/api/posts/${a.id}/comments`, {
    method: 'POST', cookie: voters[0], body: { content: 'Synthetic root' }, expect: 201
  });
  const reply = await call(`/api/posts/${a.id}/comments`, {
    method: 'POST', cookie: voters[1], body: { content: 'Synthetic reply', parentId: c.comment.id }, expect: 201
  });
  await call(`/api/posts/${a.id}/comments`, { method: 'POST', cookie: voters[2], body: { content: 'Invalid nested reply', parentId: reply.comment.id }, expect: 400 });
  assert.equal((await call(`/api/posts/${a.id}/comments`)).total, 2);
  pass('discussion, replies, and nesting protection');
  await call('/api/me/following', { method: 'PUT', cookie: other, body: { publicId: profile.publicId, following: true } });
  assert.equal((await call('/api/creators/' + profile.publicId)).stats.followers, 1);
  const saved = await call('/api/me/saved', { method: 'PUT', cookie: other, body: { postId: a.id, saved: true } });
  assert.ok(saved.savedIds.includes(a.id));
  assert.ok(!(await call('/api/me/saved', { cookie: owner })).savedIds.includes(a.id));
  const notices = await call('/api/me/notifications', { cookie: owner });
  for (const type of ['new_reveal', 'new_comment', 'new_follower']) assert.ok(notices.items.some(item => item.type === type), type);
  await call('/api/me/analytics', { cookie: owner });
  await call('/api/me/export?format=json', { cookie: owner });
  pass('creator profile, follow, private saves, notifications, analytics and export');

  const found = await call('/api/discover?q=Acceptance&sort=price-high');
  assert.equal(found.total, 2);
  assert.equal(found.posts[0].id, a.id);
  await call(`/api/posts/${b.id}/reports`, { method: 'POST', cookie: voters[0], body: { reason: '其他', details: 'Synthetic report' }, expect: 201 });
  await call('/api/admin/reports', { expect: 401 });
  const queue = await call('/api/admin/reports', { admin: true });
  const reportId = queue.reports.find(item => item.post_id === b.id).id;
  await updateStatus(b.id, owner, 'closed');
  await call(`/api/admin/reports/${reportId}/action`, { method: 'POST', admin: true, body: { action: 'actioned', hidePost: true } });
  await updateStatus(b.id, owner, 'active', 404);
  await call('/api/me/posts/' + b.id, { method: 'DELETE', cookie: owner, expect: 404 });
  const moderated = await call('/api/me/posts', { cookie: owner });
  assert.equal(moderated.items.find(item => item.id === b.id).status, 'hidden');
  assert.equal(moderated.totals.hidden, 1);
  assert.equal(moderated.totals.paused, 0);
  await call('/api/admin/audit', { admin: true });
  pass('search, report, moderation/audit, and no owner bypass of platform hiding');

  // Seed roots directly into the disposable DB to exercise realistic pagination
  // without disabling production rate-limit semantics.
  const rows = Array.from({ length: 50 }, () => db.prepare('INSERT INTO post_comments (id, post_id, author_hash, content) VALUES (?, ?, ?, ?)')
    .bind(randomUUID(), a.id, createHash('sha256').update(randomUUID()).digest('hex'), 'Synthetic pagination root'));
  await db.batch(rows);
  const page = await call(`/api/posts/${a.id}/comments`);
  assert.equal(page.total, 52);
  assert.equal(page.hasMore, true);
  assert.ok(page.nextCursor);
  const next = await call(`/api/posts/${a.id}/comments?before=${encodeURIComponent(page.nextCursor)}`);
  assert.equal(next.hasMore, false);
  pass('50-root discussion pagination and cursor within D1 parameter ceiling');

  const rootId = page.comments.find(comment => !comment.parentId).id;
  const replyIds = Array.from({ length: 60 }, () => randomUUID());
  await db.batch(replyIds.map(id => db.prepare('INSERT INTO post_comments (id, post_id, parent_id, author_hash, content) VALUES (?, ?, ?, ?, ?)')
    .bind(id, a.id, rootId, ownerHash, 'Synthetic high-volume reply')));
  const reporter = cookie('value_reporter');
  const reporterHash = createHash('sha256').update(reporter.split('=')[1]).digest('hex');
  await db.prepare('INSERT INTO comment_reports (id, comment_id, post_id, reporter_hash, reason) VALUES (?, ?, ?, ?, ?)')
    .bind(randomUUID(), replyIds.at(-1), a.id, reporterHash, '其他').run();
  const longThread = await call(`/api/posts/${a.id}/comments`, { cookie: reporter });
  assert.ok(longThread.comments.length > 100);
  assert.equal(longThread.comments.find(comment => comment.id === replyIds.at(-1)).reportedByMe, true);
  pass('report badges remain correct when a page contains over 100 replies');
  const foreignKeys = await db.prepare('PRAGMA foreign_key_check').all();
  assert.deepEqual(foreignKeys.results, []);
  pass('database foreign-key integrity');

  if (process.env.RUN_BROWSER === '1') {
    const child = spawn('python3', [join(root, 'scripts/browser_acceptance.py'), String(await mf.ready)], { cwd: root, stdio: 'inherit' });
    const code = await new Promise((resolve, reject) => { child.on('close', resolve); child.on('error', reject); });
    assert.equal(code, 0, 'browser acceptance failed');
    pass('desktop and mobile browser acceptance');
  }
  console.log(`ALL ${count} ACCEPTANCE GATES PASSED`);
} finally {
  try { if (mf) await mf.dispose(); }
  finally { await rm(temp, { recursive: true, force: true }); }
}
