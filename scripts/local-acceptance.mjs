import {verifyFieldBook} from './field-book-acceptance.mjs';
// Full launch rehearsal. All writes are confined to disposable local D1/R2.
// This script never imports wrangler.jsonc, uses remote IDs, or deploys anything.
import assert from 'node:assert/strict';
import {verifyCovers} from './cover-acceptance.mjs';
import {verifyFriendOpening} from './friend-opening-acceptance.mjs';
import {verifyTags} from './choice-tags-acceptance.mjs';
import {verifyWorth} from './worth-acceptance.mjs';
import {verifyEdition} from './life-edition-acceptance.mjs';
import {verifyCircles} from './life-circles-acceptance.mjs';
import {verifyLife} from './life-acceptance.mjs';
import {verifyCall} from './museum-call-acceptance.mjs';
import {verifyTour} from './museum-tour-acceptance.mjs';
import {verifyMuseum} from './museum-acceptance.mjs';
import {verifyResearch} from './research-acceptance.mjs';
import {verifyBlindNotes} from './blind-note-acceptance.mjs';
import {verifyExperiments} from './experiment-acceptance.mjs';
import {verifyDuel} from './duel-acceptance.mjs';
import {verifyPlayground} from './playground-acceptance.mjs';
import {verifyPosters} from './poster-acceptance.mjs';
import {verifyTopics} from './topics-acceptance.mjs';
import {verifyDossier} from './dossier-acceptance.mjs';
import {verifyFactors} from './factors-acceptance.mjs';
import {verifyInvitation} from './invitation-acceptance.mjs';
import {verifyPractice} from './practice-acceptance.mjs';
import {verifyTaxonomy} from './taxonomy-acceptance.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { buildSync } from 'esbuild';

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
    name: 'worther-local-acceptance', modules: true, script:buildSync({entryPoints:[join(root,'src/index.js')],bundle:true,format:'esm',write:false}).outputFiles[0].text, compatibilityDate: '2025-01-01',
    host: '127.0.0.1', port: 0, resourcePersistencePath: join(state, 'v3'), d1Databases: { DB: databaseId },
    r2Buckets: { MEDIA: bucket }, bindings,
    assets: { directory: join(root, 'public'), binding: 'ASSETS', routerConfig: {
      has_user_worker: true, static_routing: { user_worker: ['/api/*','/play/case','/play/case/*','/museum','/museum/*','/life','/life/*'] }
    } }
  }));
  const db = await mf.getD1Database('DB');
  const ledger = await db.prepare('SELECT name FROM d1_migrations ORDER BY name').all();
  assert.deepEqual(ledger.results.map(row => row.name), expectedMigrations);
  pass(`all ${expectedMigrations.length} D1 migrations applied on fresh local D1`);
  assert.equal((await call('/api/health')).database, 'ok');
  assert.equal((await call('/api/readiness')).ready,true);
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
    if (i === 3) {
      const almost = await call('/api/me/estimates?state=almost', { cookie: voters[0] });
      assert.equal(almost.summary.almost, 1);
      assert.equal(almost.items[0].median, null);
      assert.equal(almost.items[0].difference, null);
      assert.equal(almost.items[0].myEstimate, 100);
      assert.equal((await call('/api/discover?reveal=eligible&sort=near-reveal', { cookie: voters[0] })).total, 1);
      assert.equal((await call('/api/discover?reveal=eligible&sort=near-reveal', { cookie: voters[4] })).total, 2);
    }
    if (i < 4) assert.equal((await call('/api/posts/' + a.id)).ask, null);
  }
  const insights = await call('/api/posts/' + a.id + '/insights');
  assert.equal(insights.median, 120);
  assert.equal(insights.revealed, true);
  assert.equal(insights.marketContext.maturePosts, 0);
  assert.deepEqual(insights.comparables, []);
  pass('post-reveal valuation report and same-category market benchmark');
  const board = (mode, identity, filter = '') => call('/api/community?mode=' + mode + filter, { cookie: identity });
  assert.equal((await board('week')).items[0].id, a.id);
  assert.equal((await board('day')).items[0].count, 5);
  assert.equal((await board('all')).items[0].count, 5);
  assert.equal((await board('month', owner, '&category=技能服务')).items.length, 0);
  assert.deepEqual((await board('first')).items.map(row => row.id), [b.id]);
  assert.equal((await board('waiting', owner)).items.length, 0);
  const blind = (await board('waiting', voters[1])).items[0];
  assert.deepEqual(Object.keys(blind).sort(), ['category','count','currency','id','imageUrl','title']);
  assert.equal(blind.count, 0);
  assert.equal((await call('/api/posts')).find(post => post.id === a.id).imageUrl, '/media/' + replacement.key);
  await call('/api/community?mode=constructor', { expect: 400 });
  await call('/api/community?mode=week&category=bad', { expect: 400 });
  pass('community rankings, category filtering, blind picks and home cover');
  const myResults = '/api/me/estimates';
  const myPage = await call(myResults + '?state=unread', { cookie: voters[0] });
  assert.deepEqual(myPage.summary, { total: 1, unread: 1, waiting: 0, almost: 0, revealed: 1 });
  assert.equal(myPage.items[0].myEstimate, 100);
  assert.equal(myPage.items[0].median, 120);
  assert.equal(myPage.items[0].difference, -20);
  assert.equal((await call(myResults, { cookie: owner })).items.length, 0);
  const mark = () => call(myResults + '/read', { method: 'POST', cookie: voters[0], body: { ids: [a.id] } });
  assert.equal((await mark()).updated, 1);
  assert.equal((await mark()).updated, 0);
  assert.equal((await call(myResults + '/summary', { cookie: voters[0] })).unread, 0);
  assert.equal((await call(myResults + '/summary', { cookie: voters[1] })).unread, 1);
  const available = '/api/discover?reveal=eligible&sort=near-reveal';
  assert.deepEqual((await call(available, { cookie: voters[0] })).posts.map(row => row.id), [b.id]);
  assert.equal((await call(available, { cookie: owner })).total, 0);
  pass('private results, median difference, isolated read state and eligible discovery');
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
  const noticeIds = notices.items.filter(item => !item.readAt).map(item => item.id);
  assert.ok(noticeIds.length >= 3 && noticeIds.length <= 10);
  const bulkNotice = (action, ids, identity = owner) => call('/api/me/notifications/bulk', {
    method: 'POST', cookie: identity, body: { action, ids }
  });
  assert.equal((await bulkNotice('read', noticeIds, other)).updated, 0);
  assert.equal((await bulkNotice('read', noticeIds)).updated, noticeIds.length);
  assert.equal((await bulkNotice('read', noticeIds)).updated, 0);
  const restoredNotices = await bulkNotice('unread', noticeIds);
  assert.equal(restoredNotices.updated, noticeIds.length);
  assert.equal(restoredNotices.unreadCount, notices.unreadCount);
  assert.equal((await bulkNotice('unread', noticeIds)).updated, 0);
  assert.equal((await call('/api/me/notifications/unread-count', { cookie: owner })).unreadCount, notices.unreadCount);
  pass('real D1 bulk notification updates, owner isolation, counts and idempotent retries');
  const homeCounts = () => call('/api/me/notifications/unread-count?home=1', { cookie: owner });
  const replyPath = '/api/me/comments/' + c.comment.id + '/reply';
  const sendReply = { method: 'POST', body: { content: 'Thank you for the question' } };
  const beforeReply = await homeCounts();
  assert.equal(beforeReply.unanswered, 2);
  await call(replyPath, { ...sendReply, cookie: other, expect: 404 });
  assert.deepEqual(await homeCounts(), beforeReply);
  await call(replyPath, { ...sendReply, cookie: owner });
  const afterReply = { unanswered: 1, unreadCount: beforeReply.unreadCount - 1 };
  assert.deepEqual(await homeCounts(), afterReply);
  await call(replyPath, { ...sendReply, cookie: owner });
  assert.deepEqual(await homeCounts(), afterReply);
  const resolved = (await call('/api/me/notifications?status=read', { cookie: owner })).items;
  assert.deepEqual(resolved.map(item => item.commentId), [c.comment.id]);
  // Independent visitors and a creator, each with a different set of rights.
  const inbox = '/api/me/discussions';
  const inboxPage = (cookie, query = '') => call(inbox + query, {cookie});
  const acknowledge = (items, cookie = voters[0], expect = 200) =>
    call(inbox + '/read', {method:'POST', cookie, body:{items}, expect});
  const receipts = page => page.items.map(({id,kind,version}) => ({id,kind,version}));
  const incoming = await inboxPage(voters[0]);
  assert.deepEqual(incoming.summary, {replies:2,unread:2,creator:1,guest:1,mine:1});
  assert.deepEqual((await inboxPage(voters[0],'/summary')),incoming.summary);
  assert.ok(incoming.items.every(item => item.original === 'Synthetic root' && item.rootId === c.comment.id));
  assert.ok(!/author_hash|owner_hash|voter_id|ask_minor|parent_read_at|creator_read_version/.test(JSON.stringify(incoming)));
  assert.equal((await inboxPage(voters[1])).summary.unread,0);
  assert.equal((await inboxPage(voters[1],'?state=mine')).items[0].original,'Synthetic root');
  assert.equal((await inboxPage(owner)).summary.mine,0);
  assert.equal((await acknowledge(receipts(incoming),voters[1])).updated,0);
  assert.equal((await acknowledge(receipts(incoming),owner,401)).error,'VOTER_REQUIRED');
  for (const query of ['?state=constructor','?before=bogus','?state=']) await call(inbox+query,{cookie:voters[0],expect:400});
  for (const bad of [[],[null],[{kind:'guest',id:'x',version:2}],Array(25).fill(receipts(incoming)[0])])
    await acknowledge(bad,voters[0],400);
  assert.equal((await acknowledge(receipts(incoming))).updated,2);
  assert.equal((await acknowledge(receipts(incoming))).updated,0);
  assert.equal((await inboxPage(voters[0],'?state=unread')).items.length,0);
  assert.deepEqual(await homeCounts(),afterReply);
  pass('discussion inbox separates guests, authors and creators and scopes mixed read receipts');
  await call(replyPath, { ...sendReply, cookie: owner });
  assert.equal((await inboxPage(voters[0],'/summary')).unread,0);
  await call(replyPath, { method:'POST', cookie:owner, body:{content:'Updated response'} });
  assert.equal((await acknowledge(receipts(incoming))).updated,0);
  const edited = await inboxPage(voters[0],'?state=creator');
  assert.equal(edited.items[0].message,'Updated response');
  assert.equal(edited.items[0].version,2);
  assert.equal(edited.summary.unread,1);
  assert.equal((await acknowledge(receipts(edited))).updated,1);
  assert.equal((await inboxPage(voters[0],'?state=guest')).items[0].unread,false);
  pass('unchanged creator retries stay read and edits resist stale acknowledgements');
  const unreadPath = '/api/me/notifications/' + resolved[0].id + '/unread';
  await call(unreadPath, { cookie: other, method: 'POST', body: {}, expect: 404 });
  await call(unreadPath, { cookie: owner, method: 'POST', body: {} });
  assert.deepEqual(await homeCounts(), { unanswered: 1, unreadCount: beforeReply.unreadCount });
  pass('creator reply clears only its own notice, refreshes home totals and supports restoring unread');

  const marketFilter = '/api/market/overview?currency=CNY&days=90&category=' + encodeURIComponent('闲置好物');
  const immatureMarket = await call(marketFilter);
  assert.deepEqual(immatureMarket.summary, {
    maturePosts: 1, eligiblePosts: 2, matureCoveragePercent: 50, quotes: 5, average: null, median: null
  });
  assert.deepEqual(immatureMarket.categories, []);
  assert.deepEqual(immatureMarket.trends, []);
  assert.equal((await call('/api/market/overview?currency=USD&days=30')).summary.eligiblePosts, 0);
  pass('real D1 market coverage and minimum sample suppression');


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
  // Equal timestamps exercise the secondary cursor key. Use a fixture voter
  // separate from the UI journeys and keep public discovery before this seed.
  const historyVoter = randomUUID();
  const voterCookie = 'value_voter=' + historyVoter;
  const historyPage = query => call(myResults + query, { cookie: voterCookie });
  const seed = [];
  const timestamp = '2026-01-02 03:04:05';
  for (let i = 0; i < 17; i++) {
    const id = 'history-' + String(i).padStart(2, '0');
    const currency = i === 12 ? 'JPY' : 'CNY';
    const status = i === 15 ? 'hidden' : i === 16 ? 'deleted' : 'active';
    seed.push(db.prepare('INSERT INTO posts (id,title,category,currency,ask,ask_minor,status) VALUES (?, ?, ?, ?, 500, ?, ?)')
      .bind(id, 'Fixture ' + i, '技能服务', currency, currency === 'JPY' ? 500 : 50000, status));
    const prices = i === 12 ? [800, 200, 300, 400, 500] : i === 13 ? [11, 12, 13, 14, 15, 16]
      : i === 14 ? [217, 240, 512, 730] : i >= 15 ? [100, 200, 300, 400, 500] : [1];
    prices.forEach((amount, index) => {
      seed.push(db.prepare('INSERT INTO bids (id,post_id,voter_id,amount,amount_minor,created_at) VALUES (?,?,?,?,?,?)')
        .bind(randomUUID(), id, index ? randomUUID() : historyVoter, currency === 'JPY' ? amount : Math.max(1, Math.round(amount / 100)), amount, timestamp));
    });
  }
  await db.batch(seed);
  const counts = async mode => (await board(mode, voterCookie)).items;
  assert.ok(!(await counts('week')).some(item => item.id.startsWith('history-')));
  assert.ok((await counts('all')).some(item => item.id === 'history-13'));
  assert.ok(!(await counts('all')).some(item => ['history-15','history-16'].includes(item.id)));
  assert.ok(!(await counts('waiting')).some(item => item.id.startsWith('history-')));
  assert.ok(!(await counts('suggested')).some(item => item.id.startsWith('history-')));
  const suggested = (await board('suggested', owner, '&category=技能服务')).items;
  assert.equal(suggested.length, 6);
  assert.ok(suggested.every(item => item.count < 5 && Number(item.id.split('-')[1]) < 15));
  assert.equal((await board('waiting', owner, '&category=技能服务')).items[0].id, 'history-14');
  pass('historical bids, hidden posts and previous participation excluded from live recommendations');
  const first = await historyPage('');
  assert.deepEqual(first.summary, { total: 15, waiting: 13, almost: 1, revealed: 2, unread: 2 });
  assert.equal(first.items.length, 12);
  assert.ok(first.nextCursor);
  assert.equal(JSON.stringify(first).includes(historyVoter), false);
  assert.ok(first.items.every(row => !('ask' in row) && !('owner_hash' in row) && !('voter_id' in row)));
  const [four, decimal, yen] = first.items;
  assert.equal(four.myEstimate, 2.17);
  assert.equal(four.median, null);
  assert.equal(four.difference, null);
  assert.equal(four.unread, false);
  assert.equal(decimal.median, 0.14);
  assert.equal(decimal.difference, -0.03);
  assert.equal(yen.median, 400);
  assert.equal(yen.difference, 400);
  assert.equal((await call('/api/posts/history-13')).median, decimal.median);
  assert.equal((await call('/api/posts/history-13/insights')).median, decimal.median);
  assert.equal((await historyPage('?state=waiting')).items.length, 12);
  assert.equal((await historyPage('?state=almost')).items[0].id, four.id);
  assert.deepEqual((await historyPage('?state=revealed')).items.map(item => item.id), [decimal.id, yen.id]);
  const second = await historyPage('?before=' + encodeURIComponent(first.nextCursor));
  assert.equal(second.nextCursor, null);
  assert.deepEqual(second.items.map(item => item.id), ['history-02','history-01','history-00']);
  assert.equal(new Set(first.items.concat(second.items).map(row => row.id)).size, 15);
  pass('private history covers same-second pagination, active-only filtering, JPY and exact decimal differences');
  const review = await historyPage('/review');
  assert.deepEqual(review, {
    limit: 30, summary: { total: 2, lower: 1, close: 0, higher: 1 },
    categories: [{ category: '技能服务', total: 2, lower: 1, close: 0, higher: 1 }]
  });
  assert.equal((await call(myResults + '/review', { cookie: owner })).summary.total, 0);
  assert.equal((await historyPage('/summary')).unread, 2);
  pass('private review counts each revealed estimate once across JPY and CNY without changing read receipts');

  await call(myResults + '?before=invalid', { cookie: voterCookie, expect: 400 });
  await call(myResults + '?state=constructor', { cookie: voterCookie, expect: 400 });
  assert.equal((await call(myResults, { cookie: 'value_owner=' + historyVoter })).summary.total, 0);
  assert.equal((await call(myResults, { cookie: 'value_voter=malformed' })).summary.total, 0);
  const writeRead = (ids, expect = 200, identity = voterCookie) =>
    call(myResults + '/read', { cookie: identity, method: 'POST', body: { ids }, expect });
  await writeRead([yen.id], 401, owner);
  await writeRead([], 400);
  await writeRead(Array(51).fill(yen.id), 400);
  assert.equal((await writeRead([yen.id], 200, voters[0])).updated, 0);
  const receipt = await writeRead([yen.id, decimal.id, decimal.id, four.id, 'history-15', 'history-16']);
  assert.equal(receipt.updated, 2);
  assert.equal(receipt.summary.unread, 0);
  assert.equal((await historyPage('?state=unread')).items.length, 0);
  const seen = await db.prepare('SELECT post_id FROM bids WHERE voter_id=? AND reveal_seen_at IS NOT NULL ORDER BY post_id')
    .bind(historyVoter).all();
  assert.deepEqual(seen.results.map(row => row.post_id), [yen.id, decimal.id]);
  pass('read receipts reject missing credentials, unknown filters, invalid cursors, stale and pending results');
  const catalog = await call('/api/catalog?q=Fixture&category=技能服务');
  assert.equal(catalog.items.length,15);
  assert.deepEqual(Object.keys(catalog.items[0]).sort(),['category','title','views']);
  // Build three mature posts in a distinct category to test public aggregates,
  // plus an immature post for the denominator and hidden/foreign-currency exclusions.
  const marketSeed = [];
  for (const [i, price, status, currency, votes] of [
    [0,100,'active','CNY',5], [1,200,'active','CNY',5], [2,300,'active','CNY',5],
    [3,500,'active','CNY',4], [4,900,'hidden','CNY',5], [5,900,'active','USD',5]
  ]) {
    const id = 'market-fixture-' + i;
    marketSeed.push(db.prepare('INSERT INTO posts (id,title,category,currency,ask,ask_minor,status,votes) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id, 'Market acceptance ' + i, '奇怪需求', currency, price, price*100, status, votes));
    for (let j = 0; j < votes; j++) marketSeed.push(db.prepare('INSERT INTO bids (id,post_id,voter_id,amount,amount_minor) VALUES (?,?,?,?,?)')
      .bind(randomUUID(), id, randomUUID(), price, price*100));
  }
  await db.batch(marketSeed);
  const matureMarket = await call('/api/market/overview?currency=CNY&days=90&category=' + encodeURIComponent('奇怪需求'));
  assert.deepEqual(matureMarket.summary, {maturePosts:3, eligiblePosts:4, matureCoveragePercent:75, quotes:15, average:200, median:200});
  assert.equal(matureMarket.categories[0].median, 200);
  assert.equal(matureMarket.categories[0].posts, 3);
  assert.equal(matureMarket.categories[0].lower,null);
  assert.equal(matureMarket.categories[0].upper,null);
  assert.equal(matureMarket.trends[0].median, 200);
  assert.equal(matureMarket.trends[0].quotes, 15);
  pass('market median, equal post weighting, coverage and weekly trends exclude hidden and other-currency data');
  assert.deepEqual(matureMarket.coverage,[{category:'奇怪需求',active:4,mature:3,oneAway:1,noBids:0}]);
  assert.equal(new Date(matureMarket.trends[0].week + 'T00:00:00Z').getUTCDay(),1);
  const scope = 'currency=JPY&category=' + encodeURIComponent('奇怪需求');
  const bench = (filter = '', identity = owner) =>
    call('/api/me/benchmarks?' + scope + filter, {cookie:identity});
  // Same currency, two independent weeks. Deliberately more bids on the
  // cheapest peer, and extreme prices for the creator's own other posts.
  const fixtures = [];
  const instrument = (id, ownerId, price, quantity, age = 1, status = 'active') => {
    const modifier = '-' + age + ' days';
    fixtures.push(db.prepare(`INSERT INTO posts(id,title,category,currency,ask,ask_minor,status,owner_hash,created_at)
      VALUES (?,?,'奇怪需求','JPY',?,?,?, ?,datetime('now',?))`)
      .bind(id, 'Price sample ' + id, price,price,status,ownerId,modifier));
    for (let i=0;i<quantity;i++) {
      fixtures.push(db.prepare(`INSERT INTO bids(id,post_id,voter_id,amount,amount_minor,created_at)
        VALUES (?,?,?,?,?,datetime('now',?))`).bind(randomUUID(),id,randomUUID(),price,price,modifier));
    }
  };
  for (let n=1;n<=3;n++) {
    instrument('peer-'+n,null,n*100,n===1 ? 12 : 5);
    instrument('older-'+n,null,n*200,5,43);
  }
  instrument('own-a',ownerHash,250,5);
  instrument('own-b',ownerHash,900,5);
  instrument('hidden-peer',null,1,7,1,'hidden');
  instrument('hidden-own',ownerHash,900,5,1,'hidden');
  instrument('expired-own',ownerHash,900,5,120);
  for (let n=0;n<8;n++) instrument('needs-'+n,ownerHash,170,n%5);
  for (let n=0;n<fixtures.length;n+=40) await db.batch(fixtures.slice(n,n+40));
  const short = await bench('&state=revealed&days=30');
  const ownA = short.items.find(item=>item.id==='own-a');
  assert.equal(short.total,2);
  assert.equal(ownA.median,250);
  assert.equal(ownA.peerPosts,3);
  assert.equal(ownA.peerMedian,200);
  assert.equal(ownA.gapPercent,25);
  assert.equal((await bench('&state=revealed&days=90')).items[0].peerPosts,6);
  assert.equal((await bench('&state=revealed&days=30',other)).total,0);
  const pageOne = await bench('&days=30');
  assert.equal(pageOne.total,10);
  assert.equal(pageOne.nextOffset,6);
  assert.equal(pageOne.items[0].remaining,1);
  assert.ok(pageOne.items.every(item=>!('median' in item || 'gapPercent' in item || 'peerMedian' in item || 'ask' in item)));
  const pageTwo = await bench('&days=30&offset='+pageOne.nextOffset);
  assert.equal(pageTwo.nextOffset,null);
  assert.equal(new Set([...pageOne.items,...pageTwo.items].map(item=>item.id)).size,10);
  assert.ok(!JSON.stringify(short).includes(ownerHash));
  pass('creator benchmarks exclude all own posts, support pagination and enforce currency, maturity and period filters');

  const periods = await call('/api/market/overview?days=90&'+scope);
  assert.equal(periods.trends.length,2);
  assert.equal(periods.categories[0].lower,200);
  assert.equal(periods.categories[0].upper,400);
  assert.equal(Date.parse(periods.trends[1].week)-Date.parse(periods.trends[0].week),42*86400000);
  assert.equal(periods.trends[0].median,400);
  assert.equal(periods.trends[1].median,250);
  assert.deepEqual(periods.coverage,[{category:'奇怪需求',active:16,mature:8,oneAway:1,noBids:2}]);
  const ageCheck = '/api/discover?category='+encodeURIComponent('奇怪需求')+'&currency=JPY&age=';
  for(const [age,total] of [['30d',13],['90d',16],['365d',17]]) {
    assert.equal((await call(ageCheck+age)).total,total);
  }
  pass('market and discovery use the same date range and preserve six-week gaps in public trends');
  {
    const ownerOutcome = id => '/api/me/posts/'+id+'/outcome';
    const publicOutcome = async id => (await call('/api/posts/'+id+'/outcome')).outcome;
    const writeOutcome = (id, body, identity=owner, expect=200) => call(ownerOutcome(id),{cookie:identity,method:'PUT',body,expect});
    const sold = {kind:'sold',amount:'113.08',shared:false,revision:null};
    await call('/api/me/outcomes',{expect:401});
    await call(ownerOutcome(a.id),{cookie:other,expect:404});
    await writeOutcome(a.id,sold,other,404);
    const initial=(await writeOutcome(a.id,sold)).outcome;
    assert.equal(initial.amount,113.08);
    assert.equal(initial.shared,false);
    assert.deepEqual(initial.snapshot,{median:120,votes:5,difference:-6.92});
    assert.equal(await publicOutcome(a.id),null);
    await writeOutcome(a.id,sold,owner,409);
    // Supply a different sixth bid; corrections must retain the original median.
    await call('/api/posts/'+a.id+'/bids',{method:'POST',cookie:cookie('value_voter'),body:{amount:'900'},expect:201,ip:'192.0.2.98'});
    const shared=(await writeOutcome(a.id,{...sold,shared:true,revision:initial.revision})).outcome;
    assert.deepEqual(shared.snapshot,initial.snapshot);
    const visible=await publicOutcome(a.id);
    assert.deepEqual(Object.keys(visible).sort(),['amount','currency','kind','recordedAt','snapshot','source']);
    assert.equal(visible.source,'creator_reported');
    const ledger=await call('/api/me/outcomes',{cookie:owner});
    assert.deepEqual(ledger.summary,{total:1,sold:1,notSold:0});
    assert.equal(ledger.items[0].postId,a.id);
    assert.deepEqual((await call('/api/me/outcomes',{cookie:other})).items,[]);
    await call('/api/me/outcomes?before=bad',{cookie:owner,expect:400});
    await updateStatus(a.id,owner,'closed');
    assert.equal(await publicOutcome(a.id),null);
    await updateStatus(a.id,owner,'active');
    const revoked=(await call(ownerOutcome(a.id),{cookie:owner})).outcome;
    assert.equal(revoked.shared,false);
    assert.notEqual(revoked.revision,shared.revision);
    assert.equal(await publicOutcome(a.id),null);
    await writeOutcome(a.id,{...sold,revision:shared.revision},owner,409);
    const unsold=(await writeOutcome(a.id,{kind:'not_sold',amount:null,shared:true,revision:revoked.revision})).outcome;
    assert.equal(unsold.amount,null);
    assert.equal((await publicOutcome(a.id)).snapshot.difference,null);
    await call(ownerOutcome(a.id),{cookie:owner,method:'DELETE',body:{revision:revoked.revision},expect:409});
    await call(ownerOutcome(a.id),{cookie:owner,method:'DELETE',body:{revision:unsold.revision}});
    assert.equal(await publicOutcome(a.id),null);
    pass('private outcome lifecycle, first-report median, edit conflicts, withdrawal, owner isolation and no automatic republication');

    const outcomePosts=[];
    for(let i=0;i<22;i++) {
      const id='journal-page-'+String(i).padStart(2,'0');outcomePosts.push(id);
      await db.prepare("INSERT INTO posts(id,title,ask,ask_minor,currency,category,owner_hash) VALUES (?, ?, 99,99,'JPY','技能服务',?)")
        .bind(id,id,ownerHash).run();
      if(i<21)await db.prepare("INSERT INTO creator_outcomes(post_id,kind,shared,sample_count,revision,recorded_at) VALUES (?,'not_sold',0,0,?,'2025-01-02 03:04:05')")
        .bind(id,'a'.repeat(32)).run();
    }
    const yenId=outcomePosts.at(-1);
    await writeOutcome(yenId,{...sold,amount:'3.33'},owner,400);
    await writeOutcome(yenId,{...sold,kind:'not_sold'},owner,400);
    const without=(await writeOutcome(yenId,{...sold,amount:'135',shared:true})).outcome;
    assert.equal(without.snapshot,null);
    assert.equal(await publicOutcome(yenId),null);
    await db.prepare('UPDATE posts SET votes=100 WHERE id=?').bind(yenId).run();
    assert.equal(await publicOutcome(yenId),null,'a denormalized vote count cannot unlock a public result');
    await db.batch(Array.from({length:5},()=>db.prepare('INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,100,100)').bind(randomUUID(),yenId,randomUUID())));
    assert.equal((await publicOutcome(yenId)).amount,135);
    assert.equal((await publicOutcome(yenId)).snapshot,null,'a formerly blind snapshot must never be backfilled');
    const firstJournal=await call('/api/me/outcomes',{cookie:owner});
    const secondJournal=await call('/api/me/outcomes?before='+encodeURIComponent(firstJournal.nextCursor),{cookie:owner});
    assert.equal(firstJournal.items.length,20);
    assert.equal(secondJournal.items.length,2);
    assert.equal(new Set(firstJournal.items.concat(secondJournal.items).map(x=>x.postId)).size,22);
    assert.equal(secondJournal.nextCursor,null);
    pass('blind guards, JPY precision, no retroactive snapshots and same-second private journal pagination');
  }
  {
    const create = (title,evidence,expect=201) => call('/api/posts',{method:'POST',cookie:owner,body:{title,ask:'120.25',currency:'CNY',category:'闲置好物',evidence},expect,ip:'192.0.2.99'});
    const invalid = {description:'x'.repeat(601),context:'used'};
    await create('invalid evidence size',invalid,400);
    await create('invalid context',{description:'x',context:'remote'},400);
    const original={description:'合成 ＡＢＣ-模块 <img src=x onerror=alert(1)>',limits:'不含扩展坞',context:'used'};
    const e=(await create('合成物品',original));
    const exact=(await create('ABC-模块',{description:'对照',context:'new'}));
    const path='/api/posts/'+e.id,manage='/api/me/posts/'+e.id+'/evidence';
    const detail=await call(path);
    assert.equal(detail.ask,null);
    assert.equal(detail.evidence.description,'合成 ABC-模块 <img src=x onerror=alert(1)>');
    assert.equal(detail.evidence.limits,'不含扩展坞');
    assert.equal(detail.evidence.context,'used');
    assert.equal(detail.evidence.priorEstimates,false);
    assert.ok(!('revision' in detail.evidence));
    const discover=await call('/api/discover?sort=relevance&q=ABC-模块');
    assert.deepEqual(discover.posts.slice(0,2).map(p=>p.id),[exact.id,e.id]);
    const both=await call('/api/discover?sort=relevance&q='+encodeURIComponent('ABC-模块 不含扩展坞'));
    assert.equal(both.total,1);
    assert.equal(both.posts[0].evidenceSummary.context,'used');
    assert.equal(both.posts[0].ask,null);
    assert.ok(!('evidence_revision' in both.posts[0]));
    await call(manage,{expect:401});
    await call(manage,{cookie:other,expect:404});
    const prev=(await call(manage,{cookie:owner})).evidence;
    const edit=(evidence,revision=prev.revision,identity=owner,expect=200)=>call(manage,{method:'PUT',cookie:identity,body:{revision,evidence},expect});
    await edit(original,prev.revision,other,404);
    await edit({...original,limits:'a'.repeat(251)},prev.revision,owner,400);
    const before=(await edit({...original,description:'新的 ABC-模块 配置'})).evidence;
    assert.equal(before.priorEstimates,false);
    assert.notEqual(before.revision,prev.revision);
    await edit(original,prev.revision,owner,409);
    await call(path+'/bids',{method:'POST',cookie:voters[0],body:{amount:'100.03'},expect:201,ip:'192.0.2.100'});
    const after=(await edit({...original,description:'更正 ABC-模块 配置'},before.revision)).evidence;
    assert.equal(after.priorEstimates,true);
    assert.equal((await call(path)).votes,1);
    assert.equal((await call(path)).ask,null);
    const same=(await edit({...original,description:'更正 ABC-模块 配置'},after.revision)).evidence;
    assert.equal(same.revision,after.revision);
    await call(path+'/reports',{method:'POST',cookie:voters[1],body:{reason:'其他',details:'合成举报'},expect:201,ip:'192.0.2.100'});
    const queue=await call('/api/admin/reports',{admin:true});
    const evidenceReport=queue.reports.find(r=>r.post_id===e.id);
    assert.equal(evidenceReport.evidence_description,'更正 ABC-模块 配置');
    assert.equal(evidenceReport.evidence_prior_estimates,1);
    await updateStatus(e.id,owner,'closed');
    await call(path,{expect:404});
    assert.equal((await call('/api/discover?q='+encodeURIComponent('不含扩展坞'))).total,0);
    const paused=(await edit({context:'',description:'',limits:''},after.revision)).evidence;
    assert.equal(paused.priorEstimates,true);
    await call('/api/admin/reports/'+evidenceReport.id+'/action',{method:'POST',admin:true,body:{action:'actioned',hidePost:true}});
    await edit(original,paused.revision,owner,404);
    pass('evidence publication, exact-title ranking, mixed-field discovery, concurrent edits, blind guard and moderation');
  }
  {
    const watcher=cookie(), ip='192.0.2.101', target='watch-target';
    const who=createHash('sha256').update(watcher.split('=')[1]).digest('hex');
    await db.prepare("INSERT INTO posts(id,title,category,ask,ask_minor,currency,owner_hash) VALUES (?,'Sensitive hidden fixture','闲置好物',100,10000,'CNY',?)").bind(target,ownerHash).run();
    const save=(id,saved=true,identity=watcher,expect=200)=>call('/api/me/saved',{method:'PUT',cookie:identity,body:{postId:id,saved},expect,ip});
    const list=(identity=watcher)=>call('/api/me/watchlist',{cookie:identity,ip});
    const read=(receipts,identity=watcher,expect=200)=>call('/api/me/watchlist/read',{method:'POST',cookie:identity,body:{receipts},ip,expect});
    const clear=(confirm,expect=200)=>call('/api/me/watchlist/clear-unavailable',{method:'POST',cookie:watcher,body:{confirm},ip,expect});
    const watchRow=async()=>(await list()).items.find(r=>r.id===target);
    await call('/api/me/watchlist',{expect:401,ip});
    await save(target);
    const original=await watchRow();
    assert.equal(original.unread,false);
    assert.equal(original.progress,0);
    assert.equal((await list(other)).items.some(r=>r.id===target),false);
    assert.ok(!('items' in await call('/api/me/watchlist?summary=1',{cookie:watcher,ip})));
    const add=()=>db.prepare('INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,100,10000)').bind(randomUUID(),target,randomUUID());
    await db.batch(Array.from({length:4},add));
    const near=await watchRow();
    assert.deepEqual(near.updates,{near:true,revealed:false,evidence:false});
    assert.equal((await read([near.receipt],other)).updated,0);
    const edit=revision=>call('/api/me/posts/'+target+'/evidence',{method:'PUT',cookie:owner,ip,body:{revision,evidence:{description:revision?'corrected version':'first evidence',context:'used'}}});
    const version1=(await edit(null)).evidence;
    const mid=await watchRow();
    assert.equal(mid.updates.evidence,true);
    await add().run();
    const version2=(await edit(version1.revision)).evidence;
    assert.notEqual(version1.revision,version2.revision);
    assert.equal((await read([mid.receipt])).updated,1);
    const late=await watchRow();
    assert.deepEqual(late.updates,{near:false,revealed:true,evidence:true});
    assert.ok(!('ask' in late||'median' in late||'owner_hash' in late));
    assert.equal((await read([late.receipt])).updated,1);
    assert.equal((await read([late.receipt])).updated,0);
    assert.equal((await watchRow()).unread,false);
    await read([late.receipt,late.receipt],watcher,400);
    await save(target);
    assert.equal((await watchRow()).receipt.generation,late.receipt.generation);
    const status=value=>call('/api/me/posts/'+target+'/status',{method:'POST',cookie:owner,body:{status:value},ip});
    await status('closed');
    const hidden=await watchRow();
    assert.deepEqual(Object.keys(hidden).sort(),['available','id','savedAt']);
    assert.equal(hidden.available,false);
    assert.equal((await read([late.receipt])).updated,0);
    await clear(false,400);
    await status('active');
    assert.equal((await clear(true)).removed,0);
    await status('closed');
    assert.equal((await clear(true)).removed,1);
    assert.equal((await list()).summary.total,0);
    await status('active');
    await save(target);
    const newer=await watchRow();
    assert.notEqual(newer.receipt.generation,late.receipt.generation);
    assert.equal(newer.unread,false,'saving an already-revealed post starts from current conditions');
    assert.equal((await read([late.receipt])).updated,0);
    pass('watchlist actual reveal milestones, stale acknowledgement safety, revision updates, hidden redaction, cleanup and identity isolation');

    await db.batch(Array.from({length:30},(_,i)=>db.prepare("INSERT INTO posts(id,title,category,ask,ask_minor,currency) VALUES (?,?,'奇怪需求',100,10000,'CNY')").bind('watch-cap-'+i,'Cap '+i)));
    await db.batch(Array.from({length:28},(_,i)=>db.prepare('INSERT INTO saved_posts(owner_hash,post_id) VALUES (?,?)').bind(who,'watch-cap-'+i)));
    const racers=await Promise.all([28,29].map(i=>mf.dispatchFetch('http://local/api/me/saved',{method:'PUT',headers:{cookie:watcher,'Content-Type':'application/json','CF-Connecting-IP':ip},body:JSON.stringify({saved:true,postId:'watch-cap-'+i})})));
    assert.deepEqual(racers.map(r=>r.status).sort(),[200,409]);
    assert.equal((await list()).summary.total,30);
    await save(target,true);
    assert.equal((await list()).summary.total,30);
    assert.equal((await watchRow()).receipt.generation,newer.receipt.generation);
    pass('real concurrent bookmark quota and idempotent re-save at capacity');
  }
  {
    const ip='192.0.2.111',id='intent-test-post',viewer=cookie(),viewer2=cookie(),viewer3=cookie();
    await db.prepare("INSERT INTO posts(id,title,category,ask,ask_minor,currency,owner_hash) VALUES(?,'Private intent fixture','技能服务',100,10000,'CNY',?)").bind(id,ownerHash).run();
    const intake='/api/posts/'+id+'/intake',manage='/api/me/posts/'+id+'/intake',desk='/api/me/intents';
    const readPublic=(identity)=>call(intake,{cookie:identity,ip});
    const setIntake=(open,revision,identity=owner,expect=200)=>call(manage,{method:'PUT',cookie:identity,body:{open,revision},expect,ip});
    const submit=(kind,rev,version,identity=viewer,expect=200)=>call(intake,{method:'POST',cookie:identity,body:{kind,revision:rev,intakeRevision:version},expect,ip});
    const list=(role,identity=owner,filter='')=>call(desk+'?role='+role+filter,{cookie:identity,ip});
    const respond=(r,state,identity=owner,expect=200)=>call(desk+'/'+r.id+'/respond',{method:'POST',cookie:identity,body:{state,revision:r.revision},expect,ip});
    const mark=(r,identity=viewer)=>call(desk+'/'+r.id+'/read',{method:'POST',cookie:identity,body:{revision:r.revision},ip});
    const withdraw=(r,identity=viewer,expect=200)=>call(desk+'/'+r.id,{method:'DELETE',cookie:identity,body:{revision:r.revision},ip,expect});
    assert.equal((await readPublic()).open,false);
    await call(manage,{cookie:other,expect:404,ip});
    await setIntake(true,null,other,404);
    let version=(await setIntake(true,null)).revision;
    await setIntake(false,null,owner,409);
    assert.equal((await readPublic()).open,false);
    await submit('ready',null,version,viewer,409);
    const bid=()=>db.prepare('INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,100,10000)').bind(randomUUID(),id,randomUUID());
    await db.batch(Array.from({length:4},bid));
    assert.equal((await readPublic()).open,false);
    await bid().run();
    assert.equal((await readPublic()).open,true);
    await submit('ready',null,version,owner,403);
    await submit('ready',null,version,'',401);
    await submit('contact me',null,version,viewer,400);
    const r=(await submit('ready',null,version)).intent;
    assert.deepEqual(Object.keys(r).sort(),['createdAt','id','kind','responseCode','revision','state','topic','unread','updatedAt']);
    assert.equal(r.state,'pending');
    assert.equal((await submit('ready',r.revision,version)).intent.revision,r.revision);
    await submit('exploring',null,version,viewer,409);
    const otherIntent=(await submit('exploring',null,version,viewer2)).intent;
    const inbox=await list('creator');
    assert.equal(inbox.counts.creatorPending,2);
    assert.equal(inbox.counts.creatorReady,1);
    assert.ok(inbox.items.every(i=>!('visitor_hash' in i||'unread' in i||'owner_hash' in i)));
    assert.equal((await list('creator',other)).items.length,0);
    assert.equal((await readPublic()).ownIntent,null);
    assert.equal((await readPublic(viewer2)).ownIntent.id,otherIntent.id);
    await respond(r,'acknowledged',other,409);
    await withdraw(r,viewer2,409);
    assert.equal((await mark(r,viewer2)).updated,0);
    await respond(r,'acknowledged');
    const ack=(await readPublic(viewer)).ownIntent;
    assert.equal(ack.state,'acknowledged');
    assert.equal(ack.unread,true);
    assert.equal((await mark(r)).updated,0);
    assert.equal((await mark(ack)).updated,1);
    assert.equal((await mark(ack)).updated,0);
    assert.equal((await list('visitor',viewer,'&state=unread')).items.length,0);
    assert.equal((await call('/api/posts/'+id)).votes,5);
    assert.equal((await call('/api/posts/'+id)).median,100);
    await submit('ready',ack.revision,version,viewer,409);
    const postReq=(route,method,identity,body)=>mf.dispatchFetch('http://localhost'+route,{method,headers:{cookie:identity,'Content-Type':'application/json','CF-Connecting-IP':ip},body:JSON.stringify(body)});
    const [closed,race]=await Promise.all([postReq(manage,'PUT',owner,{open:false,revision:version}),postReq(intake,'POST',viewer3,{kind:'ready',revision:null,intakeRevision:version})]);
    assert.equal(closed.status,200);assert.ok([200,409].includes(race.status));
    const closedVersion=(await closed.json()).revision;
    const closedRow=(await readPublic(viewer)).ownIntent;
    assert.equal(closedRow.state,'closed');
    assert.equal(closedRow.unread,true);
    assert.equal((await list('creator')).counts.creatorPending,0);
    assert.equal((await readPublic()).open,false);
    assert.equal((await readPublic(viewer2)).ownIntent.state,'closed');
    await respond(otherIntent,'acknowledged',owner,409);
    version=(await setIntake(true,closedVersion)).revision;
    assert.notEqual(version,closedVersion);
    assert.equal((await list('creator')).counts.creatorPending,0);
    await submit('ready',closedRow.revision,closedVersion,viewer,409);
    const explicitly=(await submit('ready',closedRow.revision,version)).intent;
    assert.equal(explicitly.state,'pending');
    assert.equal((await mark(closedRow)).updated,0);
    await call('/api/posts/'+id+'/reports',{method:'POST',cookie:voters[1],body:{reason:'其他',details:'合成意向测试'},expect:201,ip});
    const reports=(await call('/api/admin/reports',{admin:true,ip})).reports;
    await call('/api/admin/reports/'+reports.find(r=>r.post_id===id).id+'/action',{method:'POST',admin:true,body:{action:'actioned',hidePost:true},ip});
    await call(intake,{expect:404,ip});
    await call(manage,{cookie:owner,expect:404,ip});
    const hidden=(await list('visitor',viewer)).items.find(row=>row.id===explicitly.id);
    assert.equal(hidden.state,'closed');assert.equal(hidden.available,false);
    assert.ok(!('title' in hidden||'postId' in hidden||'category' in hidden||'ask' in hidden));
    assert.equal((await list('creator')).counts.creatorPending,0);
    await withdraw(hidden);
    assert.equal((await list('visitor',viewer)).items.length,0);
    pass('intent opt-in, actual reveal threshold, private creator/viewer separation, stale responses, concurrent close and moderation redaction');

    const capId='intent-cap-post';
    const capVersion='a'.repeat(32);
    await db.prepare("INSERT INTO posts(id,title,category,ask,ask_minor,currency,owner_hash,intake_open,intake_revision) VALUES(?,'Cap fixture','技能服务',100,10000,'CNY',?,1,?)").bind(capId,ownerHash,capVersion).run();
    await db.batch(Array.from({length:5},()=>db.prepare('INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,100,10000)').bind(randomUUID(),capId,randomUUID())));
    await db.batch(Array.from({length:99},()=>db.prepare("INSERT INTO post_intents(id,post_id,visitor_hash,kind,state,revision) VALUES(?,?,?,'ready','pending',?)").bind(randomUUID(),capId,randomUUID(),randomUUID().replaceAll('-',''))));
    const capRoute='/api/posts/'+capId+'/intake';
    const raced=await Promise.all([cookie(),cookie()].map(c=>postReq(capRoute,'POST',c,{kind:'ready',revision:null,intakeRevision:capVersion})));
    assert.deepEqual(raced.map(r=>r.status).sort(),[200,409]);
    assert.equal((await raced.find(r=>r.status===409).json()).error,'INTENT_POST_LIMIT');
    const capped=await list('creator',owner,'&state=pending');
    assert.equal(capped.counts.creatorPending,100);
    assert.equal((await call('/api/discover?reveal=accepting',{ip})).posts.some(p=>p.id===capId),false);
    assert.equal(capped.workload[0].pending,100);
    assert.equal(capped.items.length,20);
    const second=await list('creator',owner,'&state=pending&before='+encodeURIComponent(capped.nextCursor));
    assert.equal(second.items.length,20);
    assert.equal(new Set([...capped.items,...second.items].map(r=>r.id)).size,40);
    const visitorCap=cookie(),visitorHash=createHash('sha256').update(visitorCap.split('=')[1]).digest('hex');
    const seeded=[];
    for(let j=0;j<30;j++){
      const postId='intent-visitor-cap-'+j;
      seeded.push(db.prepare("INSERT INTO posts(id,title,category,ask,ask_minor,currency) VALUES(?,?,'奇怪需求',100,10000,'CNY')").bind(postId,postId),
        db.prepare("INSERT INTO post_intents(id,post_id,visitor_hash,kind,state,revision) VALUES(?,?,?,'ready','closed',?)").bind(randomUUID(),postId,visitorHash,randomUUID().replaceAll('-','')));
    }
    await db.batch(seeded);
    await db.prepare("DELETE FROM post_intents WHERE id=?").bind(capped.items[0].id).run();
    const tooMany=await postReq(capRoute,'POST',visitorCap,{kind:'ready',revision:null,intakeRevision:capVersion});
    assert.equal(tooMany.status,409);
    assert.equal((await tooMany.json()).error,'INTENT_VISITOR_LIMIT');
    pass('intent creator inbox pagination and transactional visitor/post caps under concurrent demand');
    const batch=(rows,expect,who=owner,postId=capId,responseCode='reviewing')=>call('/api/me/intents/respond',{
      method:'POST',cookie:who,ip,expect,body:{postId,state:'acknowledged',responseCode,items:rows.map(({id,revision})=>({id,revision}))}});
    const twenty=second.items;
    await batch([],400);
    await batch([twenty[0],twenty[0]],400);
    await batch([...twenty,capped.items[1]],400);
    await batch(twenty,400,owner,capId,'capacity');
    await batch(twenty,409,other);
    await batch(twenty,409,owner,id);
    await batch([capped.items[0],...twenty.slice(1)],409); // one withdrawn
    await batch([{...twenty[0],revision:'0'.repeat(32)},...twenty.slice(1)],409);
    assert.equal((await list('creator',owner,'&state=pending&post='+capId)).counts.creatorPending,99);
    assert.deepEqual(await batch(twenty,200),{updated:20});
    await batch(twenty,409);
    const receipts=(await list('creator',owner,'&state=acknowledged&post='+capId)).items;
    assert.equal(receipts.length,20);
    assert.ok(receipts.every(r=>r.responseCode==='reviewing'&&twenty.some(t=>t.id===r.id&&t.revision!==r.revision)));
    assert.equal(new Set(receipts.map(r=>r.revision)).size,20);
    assert.equal((await list('creator',owner,'&state=pending&post='+capId)).counts.creatorPending,79);
    pass('creator selection validates 20 revisions atomically, blocks mismatched scope, duplicates, withdrawn items and stale replay');
  }
  {
    const ip='192.0.2.176',maker=cookie(),first=cookie(),second=cookie(),stranger=cookie();
    const create=(acceptInterest,expect=201)=>call('/api/posts',{method:'POST',ip,cookie:maker,expect,
      body:{...postPayload('Studio ceramic service','90'),acceptInterest}});
    await create('yes',400);
    const {id}=await create(true),disabled=(await create(false)).id;
    const publicPath='/api/posts/'+id+'/intake',settings='/api/me/posts/'+id+'/intake';
    const get=(url,who=first,expect=200)=>call(url,{cookie:who,ip,expect});
    const find=async who=>(await get('/api/discover?reveal=accepting&sort=quality&q=ceramic&currency=CNY',who)).posts;
    const me=who=>get(publicPath,who);
    const bid=post=>db.prepare('INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,90,9000)').bind(randomUUID(),post,randomUUID());
    await db.batch([...Array.from({length:4},()=>bid(id)),...Array.from({length:5},()=>bid(disabled))]);
    const pref=await get(settings,maker);
    assert.equal(pref.open,true);assert.equal(pref.mature,false);
    assert.equal((await find()).length,0);
    assert.equal((await me()).open,false);
    await bid(id).run();
    const [listed]=await find(first);
    assert.equal(listed.id,id);assert.equal(listed.acceptingInterest,true);
    assert.equal((await find(first)).length,1);
    assert.equal((await find(maker)).length,0);
    assert.equal((await me()).open,true);
    const send=(who,topic,revision=null,expect=200,kind='ready',intakeRevision=pref.revision)=>
      call(publicPath,{ip,cookie:who,method:'POST',body:{kind,topic,revision,intakeRevision},expect});
    await send(first,'contact',null,400);
    const original=(await send(first,'scope')).intent;
    const edited=(await send(first,'timing',original.revision)).intent;
    assert.notEqual(edited.revision,original.revision);
    assert.equal(edited.topic,'timing');
    assert.deepEqual((await send(first,'timing',edited.revision)).intent,edited);
    assert.deepEqual((await send(first,undefined,edited.revision)).intent,edited);
    await send(first,'details',original.revision,409);
    assert.equal((await find(first)).length,0);
    assert.equal((await find(second)).length,1);
    const later=(await send(second,'details',null,200,'exploring')).intent;
    await db.prepare("UPDATE post_intents SET updated_at=datetime('now','-49 hours') WHERE id=?").bind(edited.id).run();
    const queue='/api/me/intents?role=creator&state=pending&post='+id;
    const inbox=await get(queue,maker);
    assert.equal(inbox.items[0].id,edited.id);
    assert.equal(inbox.workload.length,1);
    assert.equal(inbox.workload[0].timing,1);assert.equal(inbox.workload[0].details,1);
    const {pending,waiting,ready,postId}=inbox.workload[0];
    assert.deepEqual({pending,waiting,ready,postId},{pending:2,waiting:1,ready:1,postId:id});
    assert.deepEqual((await get(queue+'&kind=ready&topic=timing',maker)).items.map(i=>i.id),[edited.id]);
    assert.equal((await get(queue+'&kind=exploring&topic=timing',maker)).items.length,0);
    assert.deepEqual((await get(queue,stranger)).workload,[]);
    assert.deepEqual((await get(queue,stranger)).items,[]);
    const visitor='/api/me/intents?role=visitor';
    assert.ok(!('workload' in await get(visitor)));
    await get(visitor+'&post='+id,first,400);
    await get(queue+'&kind=buyer',maker,400);
    await get(queue+'&topic=direct',maker,400);
    assert.equal((await me(stranger)).ownIntent,null);
    for(const data of [await get('/api/posts/'+id),await find(stranger),await get('/api/me/intents?summary=1',maker)]){
      assert.doesNotMatch(JSON.stringify(data),/responseCode|intakeRevision|visitor_hash|workload|"topic"|intake_revision/);
    }
    pass('opt-in publish, discover eligibility and capacity, topic revision, private FIFO workload and filters');
    const reply=(r,state,responseCode,expect=200,who=maker)=>call('/api/me/intents/'+r.id+'/respond',
      {ip,cookie:who,method:'POST',body:{state,responseCode,revision:r.revision},expect});
    await reply(edited,'acknowledged','capacity',400);
    await reply(later,'declined','see_details',400);
    await reply(later,'declined','arbitrary message',400);
    await reply(edited,'acknowledged','discussion',409,stranger);
    await reply(original,'acknowledged','reviewing',409);
    await reply(edited,'acknowledged','discussion');
    await reply(edited,'declined','capacity',409);
    await reply(later,'declined','capacity');
    assert.equal((await get(queue,maker)).workload.length,0);
    const receipt=(await get(visitor+'&state=unread&topic=timing')).items[0];
    assert.equal(receipt.responseCode,'discussion');
    assert.equal((await me(second)).ownIntent.responseCode,'capacity');
    assert.equal((await find(second)).length,0);
    assert.equal((await me(stranger)).ownIntent,null);
    const set=(open,revision)=>call(settings,{ip,cookie:maker,method:'PUT',body:{open,revision}});
    const close=await set(false,pref.revision);
    const closed=(await me()).ownIntent;
    assert.equal(closed.state,'closed');assert.equal(closed.responseCode,null);
    const reopened=await set(true,close.revision);
    assert.equal((await find(first)).length,1);
    const next=(await send(first,'handoff',closed.revision,200,'exploring',reopened.revision)).intent;
    assert.equal(next.responseCode,null);
    assert.equal(next.state,'pending');
    await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(id).run();
    const hidden=(await get(visitor,second)).items[0];
    assert.equal(hidden.available,false);
    for(const key of ['topic','responseCode','postId','title','category'])assert.ok(!(key in hidden));
    assert.equal((await get(visitor+'&topic=details',second)).items.length,0);
    assert.equal((await find(stranger)).length,0);
    assert.equal((await get(queue,maker)).workload.length,0);
    pass('state-specific response codes, revision conflicts, role isolation, closure reset and hidden redaction');
  }
  {
    const ip='192.0.2.177',base='/api/me/searches',user=cookie(),stranger=cookie(),publisher=cookie();
    const viewerHash=createHash('sha256').update(user.split('=')[1]).digest('hex');
    const get=(path='',identity=user,expect=200)=>call(base+path,{cookie:identity,ip,expect});
    const post=(path,body,expect=200,identity=user,method='POST')=>call(base+path,{ip,cookie:identity,body,expect,method});
    const save=async(filters,expect=201,who=user)=>(await post('',{filters},expect,who)).rule;
    const mark=(r,events,expect=200,who=user)=>post('/read',{id:r.id,revision:r.revision,events},expect,who);
    const page=(r,...args)=>get('/'+r.id,...args);
    const pause=async (r,paused,expect=200)=>(await post('/'+r.id,{revision:r.revision,paused},expect,user,'PUT')).rule;
    const remove=(r,who=user,expect=200)=>post('/'+r.id,{revision:r.revision},expect,who,'DELETE');
    const bid=id=>db.prepare('INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,104,10400)').bind(randomUUID(),id,randomUUID());
    const seed=(id,hash='fixture',currency='CNY')=>db.prepare("INSERT INTO posts(id,title,category,ask,ask_minor,currency,owner_hash,evidence_description) VALUES(?,'Radar A1 <b>sample</b>','闲置好物',119,11900,?,?,'全套蓝轴配件')").bind(id,currency,hash);
    const filters={q:'Ｒadar   蓝轴',category:'闲置好物',currency:'CNY',age:'7d',sort:'relevance'};
    await seed('radar-prior').run();
    await get('','',401);
    await post('',{filters:{reveal:'bogus'}},400);
    await post('',{filters:{q:123}},400);
    await post('',{filters:{reveal:'eligible',minVotes:'5'}},400);
    await post('',{filters:{snapshot:'x'}},400);
    const fresh=await save(filters);
    assert.equal(fresh.filters.q,'Radar 蓝轴');
    assert.equal((await save({...filters,q:'Radar 蓝轴',sort:'quality'},200)).id,fresh.id);
    const five=await save({...filters,reveal:'revealed'});
    const ten=await save({...filters,minVotes:'10'});
    const accept=await save({...filters,reveal:'accepting'});
    const top=await save({...filters,reveal:'accepting',minVotes:'20'});
    const eligible=await save({...filters,reveal:'eligible'});
    const images=await save({...filters,media:'with-image'});
    assert.deepEqual(await get('?summary=1'),{updated:0});
    assert.deepEqual((await get('',stranger)).rules,[]);
    await page(fresh,stranger,404);
    await remove(fresh,stranger,404);
    const quota=await Promise.all(['last A','last B'].map(q=>mf.dispatchFetch('http://localhost'+base,{method:'POST',
      headers:{cookie:user,'Content-Type':'application/json','CF-Connecting-IP':ip},body:JSON.stringify({filters:{q}})})));
    assert.deepEqual(quota.map(r=>r.status).sort(),[201,409]);
    assert.equal((await get()).rules.length,8);
    assert.equal((await save(filters,200)).id,fresh.id);
    await db.batch([seed('radar-mine',viewerHash),seed('radar-currency','owner','USD')]);
    assert.deepEqual(await get('?summary=1'),{updated:0});
    const target='radar-matched';
    await seed(target).run();
    const newHit=(await page(fresh)).items[0];
    assert.equal(newHit.postId,target);
    assert.equal(newHit.milestone,'posted');
    assert.deepEqual(Object.keys(newHit).sort(),['at','category','currency','event','milestone','postId','saved','title','votes']);
    assert.equal(newHit.saved,false);
    await call('/api/me/saved',{method:'PUT',cookie:user,ip,body:{saved:true,postId:target}});
    assert.equal((await page(fresh)).items[0].saved,true);
    assert.equal((await page(images)).items.length,0);
    assert.deepEqual(await get('?summary=1'),{updated:2});
    assert.equal((await page(eligible)).items.length,1);
    await mark(fresh,[newHit.event],404,stranger);
    await mark(fresh,[newHit.event,newHit.event],400);
    await db.prepare("UPDATE posts SET votes=99 WHERE id=?").bind(target).run();
    assert.equal((await page(five)).items.length,0);
    const voter=randomUUID();
    await db.prepare("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,90,9000)").bind(randomUUID(),target,voter).run();
    assert.equal((await page(eligible,user+'; value_voter='+voter)).items.length,0);
    await db.batch(Array.from({length:4},()=>bid(target)));
    assert.equal((await page(eligible)).items.length,0);
    assert.equal((await page(five)).items[0].milestone,'5');
    assert.equal((await page(accept)).items.length,0);
    await db.prepare("UPDATE posts SET intake_open=1,intake_revision='revision' WHERE id=?").bind(target).run();
    const firstOpen=(await page(accept)).items[0];
    assert.equal(firstOpen.milestone,'intake');
    assert.equal((await page(accept)).items.length,1);
    assert.equal((await page(ten)).items.length,0);
    await db.batch(Array.from({length:5},()=>bid(target)));
    assert.equal((await page(ten)).items[0].milestone,'10');
    assert.equal((await page(top)).items.length,0);
    await db.batch(Array.from({length:11},()=>bid(target)));
    assert.equal((await page(top)).items[0].milestone,'20');
    assert.equal((await page(top)).items.length,1);
    assert.equal((await mark(accept,[firstOpen.event])).updated,1);
    await db.prepare("UPDATE posts SET intake_open=0 WHERE id=?").bind(target).run();
    assert.equal((await page(top)).items.length,0);
    await db.prepare("UPDATE posts SET intake_open=1 WHERE id=?").bind(target).run();
    assert.equal((await mark(accept,[firstOpen.event])).updated,0);
    assert.equal((await page(accept)).items.length,1);
    assert.equal((await mark(fresh,[newHit.event])).updated,1);
    const current=(await page(five)).items[0];
    await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(target).run();
    assert.equal((await mark(five,[current.event])).updated,0);
    assert.deepEqual(await get('?summary=1'),{updated:0});
    assert.equal((await page(five)).items.length,0);
    pass('saved search identity, canonical filters, quota races, real 5/10/20 milestones, intake reopen, eligibility and moderation');
    await db.batch(Array.from({length:22},(_,i)=>seed('radar-page-'+i)));
    const list=await page(fresh);
    assert.equal(list.items.length,20);assert.equal(list.items[0].postId,'radar-page-21');
    await seed('radar-late').run();
    const more=await get('/'+fresh.id+'?before='+list.nextCursor);
    assert.deepEqual(more.items.map(i=>i.postId),['radar-page-1','radar-page-0']);
    const batch=list.items.map(i=>i.event);
    assert.equal((await mark(fresh,batch)).updated,20);
    assert.equal((await mark(fresh,batch)).updated,0);
    assert.equal((await page(fresh)).items.length,3);
    assert.equal((await page(eligible)).items.length,20);
    assert.equal((await page(fresh)).items[0].postId,'radar-late');
    const paused=await pause(fresh,true);
    await pause(fresh,false,409);
    await page(paused,user,409);
    await seed('radar-paused').run();
    const resumed=await pause(paused,false);
    assert.equal((await page(resumed)).items.length,0);
    await seed('radar-after').run();
    const event=(await page(resumed)).items[0].event;
    await mark(fresh,[event],409);
    assert.equal((await mark(resumed,[event])).updated,1);
    await remove(resumed);
    const replacement=await save(filters);
    assert.notEqual(replacement.id,fresh.id);
    await mark(resumed,[event],404);
    assert.equal((await page(replacement)).items.length,0);
    assert.equal((await db.prepare('SELECT COUNT(*) n FROM search_receipts WHERE search_id=?').bind(fresh.id).first()).n,0);
    const publicRows=await call('/api/discover?q=Radar&sort=relevance',{cookie:publisher,ip});
    assert.doesNotMatch(JSON.stringify(publicRows),/start_seq|search_receipts|saved_search|owner_hash|visitor_hash|event_seq/);
    assert.equal((await call('/api/readiness')).checks.searches,true);
    pass('search alert same-second pagination, per-rule receipt replay, late arrivals, pause, resume, delete and re-create');
  }
  {
    // Actual legacy-format cookies and stable historical ownership records.
    // Never log recovery keys or sessions even in synthetic tests.
    const legacy=cookie(), legacyCode=legacy.split('=')[1], hash=createHash('sha256').update(legacyCode).digest('hex');
    const key=(await upload(legacy)).key;
    const post=await call('/api/posts',{method:'POST',cookie:legacy,body:postPayload('Identity migration fixture','120',[key]),expect:201});
    const p=await call('/api/me/profile',{method:'PUT',cookie:legacy,body:{displayName:'Recovery fixture',bio:'Synthetic',isPublic:true}});
    await call('/api/me/saved',{method:'PUT',cookie:legacy,body:{postId:post.id,saved:true}});
    await call('/api/me/following',{method:'PUT',cookie:legacy,body:{publicId:profile.publicId,following:true}});
    await db.prepare("INSERT INTO creator_notifications(id,owner_hash,type,message) VALUES(?,?,'new_follower','Synthetic identity notice')").bind(randomUUID(),hash).run();
    await db.prepare("INSERT INTO post_intents(id,post_id,visitor_hash,kind,state,revision) VALUES(?,?,?,'exploring','closed',?)").bind(randomUUID(),post.id,hash,randomUUID().replaceAll("-","")).run();
    const original=(await db.prepare("SELECT owner_hash FROM posts WHERE id=?").bind(post.id).first()).owner_hash;
    assert.equal(original,hash);
    let ipCounter=100;
    const requestIdentity=async(path,body,auth,expect)=>{
      const headers={'CF-Connecting-IP':'198.51.100.'+(ipCounter++),'Content-Type':'application/json'};
      if(auth)headers.cookie=auth;
      const res=await mf.dispatchFetch('http://localhost/api/me/'+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
      const data=await res.json();
      if(expect!==undefined)assert.equal(res.status,expect,path+' status');
      assert.equal(res.headers.get('cache-control'),'no-store');
      const raw=res.headers.get('set-cookie');
      return {status:res.status,data,cookie:raw?raw.split(';')[0]:null,raw};
    };
    const prepare=async()=>{const p=await requestIdentity('recovery-code/prepare',{},null,200);assert.match(p.data.code,/^wr1_[a-f0-9]{64}$/);assert.equal(p.data.expiresIn,900);return p.data.code};
    const activate=(replacement,auth)=>requestIdentity('recovery-code',{replacement,saved:true},auth);
    const recover=(code,replacement,auth)=>requestIdentity('recover',{code,replacement,saved:true,switchIdentity:true},auth);
    const state=(auth)=>requestIdentity('identity',undefined,auth,200);
    const lensPath='/api/choice-tags/creator/'+p.profile.publicId;const initialLens=await call(lensPath,{method:'PUT',cookie:legacy,body:{tags:['budget'],revision:'',publicConsent:true}});
    assert.equal((await state(legacy)).data.state,'legacy');
    assert.equal((await requestIdentity('recovery-code',undefined,legacy,410)).data.error,'RECOVERY_FLOW_UPDATED');
    const expired=await prepare();await db.prepare('UPDATE recovery_candidates SET expires_at=0 WHERE key_hash=?').bind(createHash('sha256').update(expired).digest('hex')).run();
    assert.equal((await activate(expired,legacy)).status,409);
    assert.equal((await activate('wr1_'+'a'.repeat(64),legacy)).status,409);
    const replacementA=await prepare(),replacementB=await prepare();
    const activated=await Promise.all([activate(replacementA,legacy),activate(replacementB,legacy)]);
    assert.equal(activated.filter(v=>v.status===200).length,1);
    assert.ok(activated.every(v=>[200,401,409].includes(v.status)));
    const winner=activated.findIndex(v=>v.status===200);
    let current=activated[winner].cookie, recovery=[replacementA,replacementB][winner];
    assert.match(activated[winner].raw,/value_owner=ws1_[a-f0-9]{64};.*HttpOnly; Secure; SameSite=Lax/);
    assert.deepEqual(activated[winner].data,{protected:true,restored:false});
    assert.equal((await state(legacy)).data.state,'invalid');
    assert.equal((await state(current)).data.state,'protected');
    await call('/api/me/posts',{cookie:legacy,expect:401});
    await call('/api/me/media',{cookie:legacy,expect:401});
    await call('/api/me/saved',{cookie:legacy,expect:401});
    await call('/api/posts',{method:'POST',cookie:legacy,body:postPayload('Stale session must not publish','1'),expect:401});
    assert.ok((await call('/api/me/posts',{cookie:current})).items.some(item=>item.id===post.id));
    assert.equal((await call('/api/me/profile',{cookie:current})).profile.publicId,p.profile.publicId);
    assert.ok((await call('/api/me/saved',{cookie:current})).savedIds.includes(post.id));
    assert.equal((await call('/api/me/following',{cookie:current})).following[0].publicId,profile.publicId);
    assert.equal((await call('/api/me/media',{cookie:current})).items[0].key,key);
    assert.ok((await call('/api/me/notifications/unread-count',{cookie:current})).unreadCount>=1);
    assert.equal((await call('/api/me/watchlist',{cookie:current})).summary.total,1);
    assert.equal((await call('/api/me/intents?role=visitor',{cookie:current})).items.length,1);
    await call('/api/me/intents',{cookie:legacy,expect:401});
    assert.equal((await call('/api/posts/'+post.id,{cookie:current})).viewerCanEstimate,false);
    const persisted=await db.prepare('SELECT * FROM owner_credentials WHERE owner_hash=?').bind(hash).first();
    assert.equal(persisted.session_hash,createHash('sha256').update(current.split('=')[1]).digest('hex'));
    assert.equal(persisted.recovery_hash,createHash('sha256').update(recovery).digest('hex'));
    assert.ok(!JSON.stringify(persisted).includes(recovery));
    assert.equal((await db.prepare('SELECT COUNT(*) n FROM recovery_candidates WHERE key_hash=?').bind(persisted.recovery_hash).first()).n,0);
    assert.equal((await db.prepare('SELECT owner_hash FROM posts WHERE id=?').bind(post.id).first()).owner_hash,original);
    pass('legacy identity upgrade, candidate expiry and single consumption, concurrent activation, preserved creator data and revoked UUID');
    const nextA=await prepare(),nextB=await prepare();
    const raced=await Promise.all([recover(recovery,nextA),recover(recovery,nextB)]);
    assert.deepEqual(raced.map(v=>v.status).sort(),[200,409]);
    const recoveredIndex=raced.findIndex(v=>v.status===200);
    const next=raced[recoveredIndex].cookie, nextKey=[nextA,nextB][recoveredIndex];
    assert.equal((await state(current)).data.state,'invalid');
    assert.equal((await state(next)).data.state,'protected');
    await call(lensPath,{method:'PUT',cookie:current,expect:401,body:{tags:[],revision:initialLens.revision,publicConsent:true}});assert.deepEqual((await call(lensPath,{method:'PUT',cookie:next,body:{tags:[],revision:initialLens.revision,publicConsent:true}})).tags,[]);
    assert.equal((await call('/api/me/estimates',{cookie:next})).summary.total,0);
    assert.equal((await call('/api/me/profile',{cookie:next})).profile.publicId,p.profile.publicId);
    assert.equal((await recover(recovery,await prepare())).status,409);
    assert.equal((await recover(legacyCode,await prepare())).status,409);
    assert.equal((await recover(randomUUID(),await prepare())).status,409);
    const rotateKey=await prepare(),raceKey=await prepare();
    const rotateRace=await Promise.all([activate(rotateKey,next),recover(nextKey,raceKey)]);
    assert.equal(rotateRace.filter(v=>v.status===200).length,1);
    assert.ok(rotateRace.every(v=>[200,401,409].includes(v.status)));
    const finalIndex=rotateRace.findIndex(v=>v.status===200);
    current=rotateRace[finalIndex].cookie;recovery=[rotateKey,raceKey][finalIndex];
    assert.equal((await state(next)).data.state,'invalid');
    assert.equal((await requestIdentity('session/end',{confirm:true},current,200)).data.ended,true);
    assert.equal((await state(current)).data.state,'invalid');
    const restored=await recover(recovery,await prepare());
    assert.equal(restored.status,200);
    assert.equal((await call('/api/me/posts',{cookie:restored.cookie})).items[0].id,post.id);
    // A different known old-format code is supported, while unknown UUIDs
    // and public post IDs are not evidence of ownership.
    const subscriptionOnly=cookie();
    const privateRule=await call('/api/me/searches',{method:'POST',cookie:subscriptionOnly,body:{filters:{q:'only subscription'}},expect:201});
    const recoveredSearch=await recover(subscriptionOnly.split('=')[1],await prepare());
    assert.equal(recoveredSearch.status,200);
    assert.equal((await call('/api/me/searches',{cookie:recoveredSearch.cookie})).rules[0].id,privateRule.rule.id);
    await call('/api/me/searches',{cookie:subscriptionOnly,expect:401});
    const old=cookie();
    const oldPost=await call('/api/posts',{method:'POST',cookie:old,body:postPayload('Legacy saved code fixture','30'),expect:201});
    const legacyRestore=await recover(old.split('=')[1],await prepare());
    assert.equal(legacyRestore.status,200);
    assert.equal((await state(old)).data.state,'invalid');
    assert.equal((await call('/api/me/posts',{cookie:legacyRestore.cookie})).items[0].id,oldPost.id);
    pass('single-use recovery race, protected rotation versus recovery race, logout and restore, known legacy-only recovery and separate voter identity');
  }
  assert.equal((await call('/api/readiness')).checks.identity,true);
  assert.equal((await call('/api/readiness')).checks.intents,true);
  assert.equal((await call('/api/readiness')).checks.watchlist,true);
  assert.equal((await call('/api/readiness')).checks.evidence,true);
  assert.equal((await call('/api/readiness')).checks.outcomes,true);
  // Exercise the full research UI on a healthy schema, before destructive release-gate fixtures.
  await verifyResearch({db,call,mf,pass});
  await verifyBlindNotes({db,call,mf,pass});
  await verifyExperiments({db,call,mf,pass});
  await verifyTaxonomy({db,call,mf,pass});
  await verifyPractice({db,call,mf,pass});
  await verifyInvitation({db,call,mf,pass});
  await verifyFactors({db,call,mf,pass});
  await verifyDossier({db,call,mf,pass});
  await verifyDuel({db,call,mf,pass});
  await verifyPlayground({db,call,mf,pass});
  await verifyPosters({db,call,mf,pass});
  await verifyTopics({db,call,mf,pass});
  await verifyMuseum({db,call,mf,pass});
  await verifyTour({db,call,mf,pass});
  await verifyCall({db,call,mf,pass});
  await verifyLife({db,call,mf,pass});
  await verifyCircles({db,call,mf,pass});
  await verifyFieldBook({call,mf,pass});
  await verifyEdition({db,call,mf,pass});
  await verifyWorth({call,mf,pass});
  await verifyTags({call,mf,db,pass});
  await verifyFriendOpening({call,mf,db,pass});
  await verifyCovers({call,mf,db,pass});
  // The browser that confirmed draft authorship might lose its cookie or have another tab replace it.
  // Use two ordinary synthetic sessions and the server's actual confirmation response, never forge it.
  const countEntries=()=>db.prepare("SELECT (SELECT COUNT(*) FROM life_notes) AS notes,(SELECT COUNT(*) FROM posts) AS posts").first();
  async function firstOwner(){
    const r=await mf.dispatchFetch("http://localhost/api/me/saved");assert.equal(r.status,200);
    const cookie=r.headers.get("set-cookie")?.split(";")[0];assert.ok(cookie?.startsWith("value_owner="));return cookie;
  }
  const authorA=await firstOwner(),authorB=await firstOwner();assert.notEqual(authorA,authorB);
  const baseBody={title:"合成：首发管理凭证回执测试",story:"合成场景，仅做真实数据库回归。",consent:true};
  for(const [url,body] of [["/api/life/circles",{...baseBody,lane:"roam",attempt:randomUUID()}],["/api/life/notes",{...baseBody,topic:"open-roam",mood:"again",attempt:randomUUID()}],["/api/posts",{title:"合成：核对完机况后的首次询价",ask:"435.17",category:"闲置好物",currency:"CNY",imageKeys:[]}]]){
    const before=await countEntries(),attempt=randomUUID();
    const checked=await mf.dispatchFetch("http://localhost/api/me/identity",{headers:{Cookie:authorA,"X-Worther-Publish-Attempt":attempt}});
    assert.equal(checked.status,200);const {publicationCheck}=await checked.json();assert.equal(typeof publicationCheck,"string");
    const send=(owner,guarded=true)=>mf.dispatchFetch("http://localhost"+url,{method:"POST",headers:{"Origin":"http://localhost","Content-Type":"application/json",...(guarded?{"X-Worther-Existing-Owner":"1","X-Worther-Publish-Attempt":attempt,"X-Worther-Publish-Check":publicationCheck}:{}),...(owner?{Cookie:owner}:{}),"CF-Connecting-IP":"198.51.100.233"},body:JSON.stringify(body)});
    for(const denied of [await send(null,false),await send(null),await send(authorB)]){
      assert.equal(denied.status,401);assert.equal(denied.headers.get("Set-Cookie"),null);
    }
    assert.deepEqual(await countEntries(),before);
    const valid=await send(authorA);assert.equal(valid.status,201);const created=await valid.json();
    if(url==="/api/posts")await updateStatus(created.id,authorA,'closed');
    else await call("/api/life/notes/"+created.id,{method:"DELETE",cookie:authorA,ip:"198.51.100.233"});
  }
  pass("three publication paths require a usable creator: after legitimate A confirmation, missing or switched B identity cannot mutate; stable A can publish and withdraw or close");
  if(process.env.RUN_BROWSER==="1"){
    const before=await db.prepare("SELECT COUNT(*) AS n FROM life_notes").first();
    const p=spawn("python3",[join(root,"scripts/release-truth-browser.py"),String(await mf.ready),"open"],{stdio:"inherit"});assert.equal(await new Promise((ok,no)=>{p.once("exit",ok);p.once("error",no)}),0);
    assert.deepEqual(await db.prepare("SELECT COUNT(*) AS n FROM life_notes").first(),before);
    pass("real disposable open D1/R2: checked release transitions, fresh recipient isolation, opt-in text-only draft/recovery and no accidental submission");
    const visible=()=>db.prepare("SELECT COUNT(*) AS n FROM life_notes WHERE state='visible'").first();
    const oldVisible=await visible();
    const mod=spawn("python3",[join(root,"scripts/participation-moderation-browser.py"),String(await mf.ready)],{stdio:"inherit"});assert.equal(await new Promise((ok,no)=>{mod.once("exit",ok);mod.once("error",no)}),0);
    assert.deepEqual(await visible(),oldVisible);
    const ack=spawn("python3",[join(root,"scripts/participation-receipt-browser.py"),String(await mf.ready)],{stdio:"inherit"});assert.equal(await new Promise((ok,no)=>{ack.once("exit",ok);ack.once("error",no)}),0);
    assert.deepEqual(await visible(),oldVisible);pass("first-time author preflight and lost acknowledgement: actual D1 commit stays manageable, and denied identity sends no public body");
    pass("separate author and reporter: no mutation while authoritative status unavailable; manual report and withdrawal receipts; saved reply cannot cross a question angle");
  }
  if(process.env.RUN_BROWSER==="1"){
    const snapshot=()=>db.prepare("SELECT (SELECT COUNT(*) FROM bids) AS bids, (SELECT COUNT(*) FROM posts) AS posts,(SELECT COUNT(*) FROM post_comments) AS comments,(SELECT TOTAL(views) FROM posts) AS views").first();
    const before=await snapshot();
    const child=spawn("python3",["scripts/flip-browser.py",String(await mf.ready)],{stdio:"inherit"});assert.equal(await new Promise((ok,no)=>{child.once("exit",ok);child.once("error",no)}),0);
    assert.deepEqual(await snapshot(),before);pass("first-visit editorial flip, bilingual sharing, category-matched real journeys; no writes to posts, bids, discussions or views");
    const invite=spawn("python3",["scripts/case-share-browser.py",String(await mf.ready)],{stdio:"inherit"});assert.equal(await new Promise((ok,no)=>{invite.once("exit",ok);invite.once("error",no)}),0);
    assert.deepEqual(await snapshot(),before);pass("six bilingual editorial invitations, no-JS unfurl, independent mobile choices, native-share boundary and manual fallback; no business metrics changed");
    const atlas=spawn("python3",["scripts/atlas-browser.py",String(await mf.ready)],{stdio:"inherit"});assert.equal(await new Promise((ok,no)=>{atlas.once("exit",ok);atlas.once("error",no)}),0);
    assert.deepEqual(await snapshot(),before);pass("full site navigation and fallback, keyboard route access, four viewports and restricted mode; no posts, estimates, discussions or views written");
    const studio=spawn("python3",["scripts/creator-studio-browser.py",String(await mf.ready)],{stdio:"inherit"});assert.equal(await new Promise((ok,no)=>{studio.once("exit",ok);studio.once("error",no)}),0);
    const after=await snapshot();assert.equal(after.posts,before.posts+1);assert.equal(after.bids,before.bids);assert.equal(after.comments,before.comments);pass("creator studio: three optional briefs, immediate local draft recovery, blind rehearsal, contact/price guard, deliberate staged media then exactly one real publication");

  }
  // Verify writable recovery before intentionally disabling releases by damaging the fixture schema.
  if(process.env.RUN_BROWSER==='1'){
    const proc=spawn('python3',['scripts/form-recovery-browser.py',String(await mf.ready)],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{proc.once('error',no);proc.once('exit',ok)}),0);
    pass('three viewport sizes: local correction before identity/upload/publication, focused visible field, one explicit successful write, unpublished drafts survive unrelated errors');
  }
  await db.prepare('DROP TRIGGER creator_outcomes_revoke_after_hide').run();
  const unsafeOutcomes = await call('/api/readiness');
  assert.equal(unsafeOutcomes.ready,false);
  assert.equal(unsafeOutcomes.checks.outcomes,false);
  const participant = cookie('value_voter');
  const sender = cookie('value_voter');
  const inboxHash = identity => createHash('sha256').update(identity.split('=')[1]).digest('hex');
  const seedComment = (id, author, parent=null, text='hello', status='visible') =>
    db.prepare("INSERT INTO post_comments(id,post_id,author_hash,parent_id,content,status,created_at) VALUES (?,'thread-test',?,?,?,?,?)")
      .bind(id,inboxHash(author),parent,text,status,timestamp);
  await db.prepare("INSERT INTO posts(id,title,category,ask,ask_minor,owner_hash) VALUES('thread-test','Old comments','技能服务',25,2500,?)")
    .bind(ownerHash).run();
  await db.batch([
    seedComment('a-root',participant,null,'My old question'),
    seedComment('own',participant,'a-root','Added context'),
    seedComment('hidden',sender,'a-root','Moderated','hidden'),
    ...Array.from({length:52},(_,i) => seedComment('z'+i,sender)),
    ...Array.from({length:15},(_,i) => seedComment('r'+String(i).padStart(2,'0'),sender,'a-root'))
  ]);
  const baseThread = '/api/posts/thread-test/comments';
  const ordinary = await call(baseThread);
  assert.equal(ordinary.total,69);
  assert.ok(!ordinary.comments.some(r=>r.id==='a-root'));
  const target = await call(baseThread+'?focus=r14');
  assert.equal(target.focusFound,true);
  assert.equal(ordinary.nextCursor,target.nextCursor);
  assert.ok(target.comments.some(r=>r.id==='a-root') && target.comments.some(r=>r.id==='r14'));
  assert.equal((await call(baseThread+'?focus='+reply.comment.id)).focusFound,false);
  await call(baseThread+'?focus=r14&offset=1',{expect:400});
  pass('deep-linked older reply loads with its root without shifting public pagination');
  await call('/api/me/comments/r14/reply',{...sendReply,cookie:owner});
  const creatorToChild = await inboxPage(sender,'?state=creator');
  assert.equal(creatorToChild.items[0].original,'hello');
  assert.equal(creatorToChild.items[0].unread,true);
  const firstReplies = await inboxPage(participant);
  assert.deepEqual(firstReplies.summary,{replies:15,unread:15,guest:15,creator:0,mine:2});
  assert.equal(firstReplies.items.length,12);
  const remaining = await inboxPage(participant,'?before='+encodeURIComponent(firstReplies.nextCursor));
  assert.equal(remaining.items.length,3);
  assert.equal(remaining.nextCursor,null);
  assert.equal(new Set([...remaining.items,...firstReplies.items].map(i=>i.id)).size,15);
  assert.equal((await acknowledge(receipts(firstReplies),participant)).summary.unread,3);
  assert.equal((await inboxPage(sender,'/summary')).unread,1);
  await db.prepare("INSERT INTO comment_reactions(comment_id,voter_hash) VALUES('a-root',?)").bind(inboxHash(sender)).run();
  assert.equal((await inboxPage(participant,'?state=mine')).items.find(i=>i.id==='a-root').helpful,1);
  pass('discussion pagination, self-reply suppression, helpful totals and independent receipts on one child');
  await db.prepare("UPDATE post_comments SET status='hidden' WHERE id='a-root'").run();
  assert.equal((await inboxPage(participant)).summary.replies,0);
  assert.equal((await inboxPage(sender,'?state=creator')).items.length,0);
  assert.equal((await acknowledge(receipts(creatorToChild),sender)).updated,0);
  assert.equal((await acknowledge(receipts(remaining),participant)).updated,0);
  assert.equal((await call(baseThread+'?focus=r14')).focusFound,false);
  assert.equal((await call(baseThread+'?offset=10')).total,52);
  assert.ok(!(await call(baseThread+'?offset=10')).comments.some(r=>r.parentId));
  await db.prepare("UPDATE post_comments SET status='visible' WHERE id='a-root'").run();
  assert.equal((await inboxPage(participant,'/summary')).unread,3);
  await db.prepare("UPDATE posts SET status='hidden' WHERE id='thread-test'").run();
  assert.equal((await inboxPage(participant,'/summary')).mine,0);
  assert.equal((await acknowledge(receipts(remaining),participant)).updated,0);
  assert.equal((await acknowledge(receipts(creatorToChild),sender)).updated,0);
  pass('hidden threads and unavailable posts vanish from feeds and cannot be marked read');
  // A post owner may reverse their own moderation only. They cannot undo
  // author withdrawal or a subsequent platform decision, including in bulk.
  {
    const who=cookie(), visitor=cookie('value_voter'), peer=cookie('value_voter');
    const postId='discussion-lifecycle';
    await db.prepare("INSERT INTO posts(id,title,category,ask,ask_minor,owner_hash) VALUES(?,'Lifecycle','技能服务',25,2500,?)")
      .bind(postId,inboxHash(who)).run();
    const say=async (identity,content,parentId=null)=>(await call('/api/posts/'+postId+'/comments',{
      method:'POST',cookie:identity,body:{content,parentId},expect:201,ip:'192.0.2.155'
    })).comment.id;
    const mod=(id,action,expect=200)=>call('/api/me/comments/'+id,{method:'POST',cookie:who,body:{action},expect});
    const bulkRestore=ids=>call('/api/me/comments/bulk',{method:'POST',cookie:who,body:{ids,action:'restore'}});
    const todo=()=>call('/api/me/notifications/unread-count?home=1',{cookie:who});
    const root=await say(visitor,'Question');
    const child=await say(peer,'Reply',root);
    assert.deepEqual(await todo(),{unreadCount:1,unanswered:2});
    await mod(root,'hide');
    assert.deepEqual(await todo(),{unreadCount:0,unanswered:0});
    assert.equal((await inboxPage(visitor,'/summary')).unread,0);
    await call('/api/me/comments/'+child+'/reply',{...sendReply,cookie:who,expect:409});
    await call('/api/comments/'+child+'/reaction',{method:'POST',cookie:visitor,body:{},expect:404});
    assert.equal((await bulkRestore([root])).updated,1);
    assert.equal((await inboxPage(visitor,'/summary')).unread,1);
    const later=await say(peer,'Second reply',root);
    assert.deepEqual(await todo(),{unreadCount:1,unanswered:3});
    await call('/api/comments/'+root,{method:'DELETE',cookie:visitor});
    assert.deepEqual(await todo(),{unreadCount:0,unanswered:0});
    await mod(root,'restore',409);
    assert.equal((await bulkRestore([root])).updated,0);
    assert.equal((await inboxPage(visitor,'/summary')).mine,0);
    assert.equal((await inboxPage(peer,'/summary')).mine,0);
    assert.equal((await call('/api/me/comments?status=all',{cookie:who})).items.length,0);
    assert.equal((await call('/api/posts/'+postId+'/comments?focus='+later)).focusFound,false);
    const flagged=await say(peer,'Moderated comment');
    const rid=randomUUID();
    await db.prepare("INSERT INTO comment_reports (id,comment_id,post_id,reporter_hash,reason) VALUES (?,?,?,?,'其他')")
      .bind(rid,flagged,postId,inboxHash(visitor)).run();
    await mod(flagged,'hide');
    await call('/api/admin/comment-reports/'+rid+'/action',{method:'POST',admin:true,body:{action:'actioned'}});
    await mod(flagged,'restore',409);
    assert.equal((await bulkRestore([flagged])).updated,0);
    assert.equal((await call('/api/posts/'+postId+'/comments')).total,0);
    pass('author withdrawal, reversible creator hide, platform override and thread-specific reminder resolution');
  }
  await db.prepare('DROP TABLE saved_posts').run();
  const partial = await call('/api/readiness');
  assert.equal(partial.ready,false);
  assert.equal(partial.checks.saves,false);
  assert.equal(partial.checks.watchlist,false);
  assert.equal(partial.checks.catalog,true);
  pass('incomplete schema detection and public catalog with no private fields');
  console.log(`ALL ${count} ACCEPTANCE GATES PASSED`);
} finally {
  try { if (mf) await mf.dispose(); }
  finally { await rm(temp, { recursive: true, force: true }); }
}
