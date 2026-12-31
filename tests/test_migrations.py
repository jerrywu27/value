import pathlib
import sqlite3
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "migrations"


class MigrationTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        for name in (
            "0001_initial.sql",
            "0002_prevent_duplicate_bids.sql",
            "0003_unique_post_views.sql",
        ):
            self.db.executescript((MIGRATIONS / name).read_text())

        self.db.execute(
            "INSERT INTO posts (id, title, ask, category) VALUES (?, ?, ?, ?)",
            ("post-1", "Test item", 100, "闲置好物"),
        )
        self.db.execute(
            "INSERT INTO bids (id, post_id, visitor_id, voter_id, amount) VALUES (?, ?, ?, ?, ?)",
            ("bid-1", "post-1", "legacy-voter", "canonical-voter", 80),
        )
        self.db.execute(
            "INSERT INTO bids (id, post_id, visitor_id, voter_id, amount) VALUES (?, ?, ?, ?, ?)",
            ("bid-legacy", "post-1", "legacy-only-voter", None, 70),
        )
        self.db.execute(
            "INSERT INTO post_views (post_id, visitor_id, created_at) VALUES (?, ?, ?)",
            ("post-1", "legacy-viewer", "2026-01-02 03:04:05"),
        )
        self.db.commit()

        self.db.executescript((MIGRATIONS / "0004_normalize_identity_columns.sql").read_text())
        self.db.executescript((MIGRATIONS / "0005_api_rate_limits.sql").read_text())
        self.db.executescript((MIGRATIONS / "0006_post_reports.sql").read_text())
        self.db.executescript((MIGRATIONS / "0007_admin_audit_log.sql").read_text())
        self.db.executescript((MIGRATIONS / "0008_bid_statistics_index.sql").read_text())
        self.db.executescript((MIGRATIONS / "0009_post_currency.sql").read_text())
        self.db.executescript((MIGRATIONS / "0010_exact_money_minor_units.sql").read_text())
        self.db.executescript((MIGRATIONS / "0011_stable_discovery_pagination.sql").read_text())
        self.db.executescript((MIGRATIONS / "0012_discovery_filter_indexes.sql").read_text())
        self.db.executescript((MIGRATIONS / "0013_post_comments.sql").read_text())
        self.db.executescript((MIGRATIONS / "0014_valuation_history_index.sql").read_text())
        self.db.executescript((MIGRATIONS / "0015_market_intelligence_indexes.sql").read_text())
        self.db.executescript((MIGRATIONS / "0016_creator_ownership.sql").read_text())
        self.db.executescript((MIGRATIONS / "0017_comment_reactions.sql").read_text())
        self.db.executescript((MIGRATIONS / "0018_comment_reports.sql").read_text())
        self.db.executescript((MIGRATIONS / "0019_creator_public_profiles.sql").read_text())
        self.db.executescript((MIGRATIONS / "0020_post_media.sql").read_text())
        self.db.executescript((MIGRATIONS / "0021_saved_posts.sql").read_text())
        self.db.executescript((MIGRATIONS / "0022_creator_follows.sql").read_text())
        self.db.execute("UPDATE posts SET image_key = ? WHERE id = ?", ("abcdef123456/12345678-1234-4234-8234-123456789abc.jpg", "post-1"))
        self.db.executescript((MIGRATIONS / "0023_post_media_gallery.sql").read_text())
        self.db.executescript((MIGRATIONS / "0024_creator_analytics_time_index.sql").read_text())
        self.db.executescript((MIGRATIONS / "0025_creator_feed_index.sql").read_text())
        self.db.executescript((MIGRATIONS / "0026_creator_comment_replies.sql").read_text())
        self.db.executescript((MIGRATIONS / "0027_creator_notifications.sql").read_text())
        self.db.executescript((MIGRATIONS / "0028_comment_thread_indexes.sql").read_text())
        self.db.executescript((MIGRATIONS / "0029_notification_order_index.sql").read_text())
        self.db.executescript((MIGRATIONS / "0030_creator_valuation_reveals.sql").read_text())
        self.db.executescript((MIGRATIONS / "0031_unique_reveal_notifications.sql").read_text())
        self.db.executescript((MIGRATIONS / "0032_active_creator_count_index.sql").read_text())
        self.db.executescript((MIGRATIONS / "0033_creator_follow_mutes.sql").read_text())
        self.db.executescript((MIGRATIONS / "0034_restore_notification_order_index.sql").read_text())
        self.db.executescript((MIGRATIONS / "0035_creator_public_discovery_index.sql").read_text())
        self.db.executescript((MIGRATIONS / "0036_creator_unread_comment_notification_unique.sql").read_text())
        self.db.executescript((MIGRATIONS / "0037_reusable_post_media_assets.sql").read_text())
        self.db.executescript((MIGRATIONS / "0038_media_deletion_tombstones.sql").read_text())
        self.db.executescript((MIGRATIONS / "0039_creator_pause_state.sql").read_text())
        self.db.executescript((MIGRATIONS / "0040_voter_estimate_history.sql").read_text())
        self.db.executescript((MIGRATIONS / "0041_creator_outcomes.sql").read_text())
        self.db.executescript((MIGRATIONS / "0042_post_evidence.sql").read_text())
        self.db.executescript((MIGRATIONS / "0043_saved_watch_state.sql").read_text())
        self.db.executescript((MIGRATIONS / "0044_post_intents.sql").read_text())
        self.db.executescript((MIGRATIONS / "0045_owner_credentials.sql").read_text())
        self.db.executescript((MIGRATIONS / "0046_discussion_inbox.sql").read_text())
        self.db.executescript((MIGRATIONS / "0047_interest_details.sql").read_text())
        self.db.executescript((MIGRATIONS / "0048_search_alerts.sql").read_text())

    def tearDown(self):
        self.db.close()

    def test_owner_credentials_hash_constraints_and_candidate_consumption(self):
        owner,session,key,second=("a"*64,"b"*64,"c"*64,"d"*64)
        self.db.execute("INSERT INTO recovery_candidates VALUES(?,9999999999)",(key,))
        self.db.execute("INSERT INTO owner_credentials(owner_hash,session_hash,recovery_hash,session_expires_at) VALUES(?,?,?,9999999999)",(owner,session,key))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM recovery_candidates").fetchone()[0],0)
        self.db.execute("INSERT INTO recovery_candidates VALUES(?,9999999999)",(second,))
        self.db.execute("UPDATE owner_credentials SET recovery_hash=? WHERE owner_hash=?",(second,owner))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM recovery_candidates").fetchone()[0],0)
        self.assertEqual(self.db.execute("SELECT recovery_hash FROM owner_credentials WHERE owner_hash=?",(owner,)).fetchone()[0],second)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO recovery_candidates VALUES('plaintext',9999999999)")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO owner_credentials(owner_hash,session_hash,recovery_hash,session_expires_at) VALUES(?,?,?,9999999999)",("e"*64,session,"f"*64))

    def test_intake_hidden_and_explicit_close_revoke_without_resurrection(self):
        self.assertEqual(self.db.execute("SELECT intake_open,intake_revision FROM posts WHERE id='post-1'").fetchone(),(0,None))
        self.db.execute("UPDATE posts SET intake_open=1,intake_revision='enable' WHERE id='post-1'")
        for i,state in enumerate(('pending','acknowledged','declined')):
            self.db.execute("INSERT INTO post_intents(id,post_id,visitor_hash,kind,state,revision) VALUES (?,'post-1',?,'ready',?,'rev')",(str(i),'visitor'+str(i),state))
        self.db.execute("UPDATE posts SET intake_open=0 WHERE id='post-1'")
        self.assertEqual(self.db.execute("SELECT state FROM post_intents ORDER BY id").fetchall(),[('closed',),('closed',),('declined',)])
        self.db.execute("UPDATE posts SET intake_open=1 WHERE id='post-1'")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM post_intents WHERE state='pending'").fetchone()[0],0)
        self.db.execute("UPDATE post_intents SET state='pending' WHERE id='0'")
        self.db.execute("UPDATE posts SET status='hidden' WHERE id='post-1'")
        self.assertEqual(self.db.execute("SELECT intake_open FROM posts WHERE id='post-1'").fetchone()[0],0)
        self.assertEqual(self.db.execute("SELECT state FROM post_intents WHERE id='0'").fetchone()[0],'closed')
        self.db.execute("DELETE FROM posts WHERE id='post-1'")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM post_intents").fetchone()[0],0)

    def test_watch_baseline_and_database_cap(self):
        with sqlite3.connect(":memory:") as db:
            db.execute("PRAGMA foreign_keys=ON")
            for migration in sorted(MIGRATIONS.glob("*.sql")):
                if migration.name >= "0043_": break
                db.executescript(migration.read_text())
            db.execute("INSERT INTO posts(id,title,category,ask,ask_minor,currency,evidence_revision) VALUES ('old','Legacy','闲置好物',100,10000,'CNY','old-rev')")
            for i in range(4):
                db.execute("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES (?,'old',?,100,10000)",(str(i),'v'+str(i)))
            db.execute("INSERT INTO saved_posts(owner_hash,post_id,created_at) VALUES ('owner','old','2026-01-01 00:00:00')")
            db.executescript((MIGRATIONS/"0043_saved_watch_state.sql").read_text())
            row=db.execute("SELECT created_at,watch_progress,watch_revision,length(watch_generation) FROM saved_posts").fetchone()
            self.assertEqual(row,('2026-01-01 00:00:00',4,'old-rev',32))
            for i in range(30):
                db.execute("INSERT INTO posts(id,title,category,ask,ask_minor,currency) VALUES (?,?, '闲置好物',100,10000,'CNY')",(f'new{i}',f'New {i}'))
            for i in range(29):
                db.execute("INSERT INTO saved_posts(owner_hash,post_id) VALUES ('owner',?)",(f'new{i}',))
            db.execute("INSERT OR IGNORE INTO saved_posts(owner_hash,post_id) VALUES ('owner','old')")
            with self.assertRaisesRegex(sqlite3.IntegrityError,"SAVED_POST_LIMIT"):
                db.execute("INSERT OR IGNORE INTO saved_posts(owner_hash,post_id) VALUES ('owner','new29')")
            self.assertEqual(db.execute("SELECT COUNT(*) FROM saved_posts WHERE owner_hash='owner'").fetchone()[0],30)
            db.execute("INSERT INTO saved_posts(owner_hash,post_id) VALUES ('other','new29')")
            self.assertEqual(db.execute("SELECT watch_progress,length(watch_generation) FROM saved_posts WHERE owner_hash='other'").fetchone(),(0,32))

    def test_optional_evidence_migration_preserves_legacy_posts_and_checks_category(self):
        v=self.db.execute("SELECT evidence_description,evidence_limits,evidence_context,evidence_revision,evidence_prior_estimates FROM posts WHERE id='post-1'").fetchone()
        self.assertEqual(v,('', '', '',None,0))
        self.db.execute("UPDATE posts SET evidence_context='used' WHERE id='post-1'")
        for sql in ("evidence_context='remote'","evidence_prior_estimates=2","evidence_description='"+'x'*601+"'"):
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute("UPDATE posts SET "+sql+" WHERE id='post-1'")

    def test_outcomes_enforce_money_and_disclosure_constraints(self):
        root = "INSERT INTO creator_outcomes (post_id,kind,amount_minor,shared,sample_count,snapshot_minor,revision) VALUES ('post-1',?,?,?,?,?,'revision')"
        for bad in [('sold',None,0,0,None),('not_sold',100,0,0,None),('sold',1,1,4,111),('sold',1,1,5,None)]:
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(root,bad)
        self.db.execute(root,('sold',111,1,5,110))
        self.db.execute("UPDATE posts SET status='hidden' WHERE id='post-1'")
        self.db.execute("UPDATE posts SET status='active' WHERE id='post-1'")
        self.assertEqual(self.db.execute('SELECT shared FROM creator_outcomes').fetchone()[0],0)
        self.db.execute("DELETE FROM posts WHERE id='post-1'")
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM creator_outcomes').fetchone()[0],0)

    def test_creator_pause_state_preserves_moderation_and_children(self):
        self.assertEqual(self.db.execute("SELECT creator_paused FROM posts WHERE id='post-1'").fetchone(), (0,))
        self.db.execute("UPDATE posts SET status='hidden', creator_paused=1 WHERE id='post-1'")
        self.assertEqual(self.db.execute("SELECT status, creator_paused FROM posts WHERE id='post-1'").fetchone(), ('hidden', 1))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM bids WHERE post_id='post-1'").fetchone(), (2,))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM post_media WHERE post_id='post-1'").fetchone(), (1,))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE posts SET status='active' WHERE id='post-1'")
        self.db.execute("UPDATE posts SET status='hidden', creator_paused=0 WHERE id='post-1'")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM posts WHERE status='hidden' AND creator_paused=1").fetchone(), (0,))
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_existing_posts_default_to_cny_and_currency_is_validated(self):
        row = self.db.execute("SELECT currency FROM posts WHERE id = 'post-1'").fetchone()
        self.assertEqual(row, ("CNY",))
        self.db.execute("UPDATE posts SET currency = 'SGD' WHERE id = 'post-1'")
        self.assertEqual(self.db.execute("SELECT currency FROM posts WHERE id = 'post-1'").fetchone(), ("SGD",))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE posts SET currency = 'XYZ' WHERE id = 'post-1'")

    def test_exact_minor_unit_migration_backfills_currency_aware_values(self):
        self.assertEqual(self.db.execute("SELECT ask_minor FROM posts WHERE id = ?", ("post-1",)).fetchone(), (10000,))
        self.assertEqual(self.db.execute("SELECT amount_minor FROM bids WHERE id = ?", ("bid-1",)).fetchone(), (8000,))
        self.db.execute("UPDATE posts SET currency = 'JPY' WHERE id = ?", ("post-1",))
        self.db.execute("UPDATE posts SET ask_minor = ask WHERE id = ?", ("post-1",))
        self.assertEqual(self.db.execute("SELECT ask_minor FROM posts WHERE id = ?", ("post-1",)).fetchone(), (100,))

    def test_voter_history_preserves_prior_bids_and_supports_ordered_lookup(self):
        statement = ("SELECT amount_minor, reveal_seen_at FROM bids WHERE voter_id = ? "
                     "ORDER BY created_at DESC, post_id DESC LIMIT 13")
        self.assertEqual(self.db.execute(statement, ("canonical-voter",)).fetchall(), [(8000, None)])
        plan = self.db.execute("EXPLAIN QUERY PLAN " + statement, ("canonical-voter",)).fetchall()
        self.assertIn("idx_bids_voter_history", str(plan))
        self.assertNotIn("TEMP B-TREE", str(plan))

    def test_minor_unit_index_exists(self):
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list('bids')")}
        self.assertIn("idx_bids_post_amount_minor", indexes)

    def test_legacy_bid_identity_and_amount_are_preserved(self):
        row = self.db.execute(
            "SELECT voter_id, amount FROM bids WHERE id = 'bid-1'"
        ).fetchone()
        self.assertEqual(row, ("canonical-voter", 80))

    def test_legacy_bid_identity_is_used_when_canonical_identity_is_null(self):
        row = self.db.execute(
            "SELECT voter_id, amount FROM bids WHERE id = 'bid-legacy'"
        ).fetchone()
        self.assertEqual(row, ("legacy-only-voter", 70))

    def test_legacy_view_is_preserved_and_converted_to_epoch_ms(self):
        row = self.db.execute(
            "SELECT viewer_id, viewed_at FROM post_views WHERE post_id = 'post-1'"
        ).fetchone()
        self.assertEqual(row[0], "legacy-viewer")
        self.assertEqual(row[1], 1767323045000)

    def test_duplicate_bid_is_rejected_after_migration(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO bids (id, post_id, voter_id, amount) VALUES (?, ?, ?, ?)",
                ("bid-2", "post-1", "canonical-voter", 90),
            )

    def test_post_media_backfills_legacy_cover(self):
        rows = self.db.execute("SELECT media_key, position FROM post_media WHERE post_id = 'post-1'").fetchall()
        self.assertEqual(rows, [("abcdef123456/12345678-1234-4234-8234-123456789abc.jpg", 0)])

    def test_post_media_enforces_six_images_and_unique_positions(self):
        for index in range(1, 6):
            key = f"abcdef123456/{index:08x}-1234-4234-8234-123456789abc.jpg"
            self.db.execute("INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)", (key, "post-1", index))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)",
                ("abcdef123456/ffffffff-1234-4234-8234-123456789abc.jpg", "post-1", 5))
        self.db.execute("DELETE FROM post_media WHERE post_id = 'post-1' AND position = 5")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)",
                ("abcdef123456/eeeeeeee-1234-4234-8234-123456789abc.jpg", "post-1", 0))

    def test_post_detail_gallery_order_matches_position_and_cover(self):
        second = "abcdef123456/22222222-2222-4222-8222-222222222222.jpg"
        third = "abcdef123456/33333333-3333-4333-8333-333333333333.jpg"
        self.db.execute(
            "INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)",
            (third, "post-1", 2),
        )
        self.db.execute(
            "INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)",
            (second, "post-1", 1),
        )
        ordered_gallery_sql = """
            SELECT COALESCE((
                SELECT GROUP_CONCAT(ordered_media.media_key, '|')
                FROM (
                    SELECT pm.media_key
                    FROM post_media pm
                    WHERE pm.post_id = p.id
                    ORDER BY pm.position ASC
                ) AS ordered_media
            ), p.image_key) AS gallery_keys
            FROM posts p WHERE p.id = ?
        """
        gallery = self.db.execute(ordered_gallery_sql, ("post-1",)).fetchone()[0]
        self.assertEqual(gallery.split("|"), [
            "abcdef123456/12345678-1234-4234-8234-123456789abc.jpg",
            second,
            third,
        ])
        worker_source = (ROOT / "src" / "index.js").read_text()
        self.assertIn("ORDER BY pm.position ASC) AS ordered_media", worker_source)
        self.assertIn('imageUrl: galleryKeys[0] ? "/media/" + galleryKeys[0] : null', worker_source)

    def test_post_media_asset_can_be_reused_across_posts_but_not_twice_on_one_post(self):
        key = "abcdef123456/12345678-1234-4234-8234-123456789abc.jpg"
        self.db.execute(
            "INSERT INTO posts (id, title, ask, category) VALUES (?, ?, ?, ?)",
            ("post-2", "第二条内容", 100, "闲置好物"),
        )
        self.db.execute(
            "INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)",
            (key, "post-2", 0),
        )
        self.assertEqual(
            self.db.execute("SELECT COUNT(*) FROM post_media WHERE media_key = ?", (key,)).fetchone(),
            (2,),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)",
                (key, "post-1", 1),
            )

    def test_media_deletion_tombstone_blocks_new_post_and_gallery_references(self):
        key = "abcdef123456/12345678-1234-4234-8234-123456789abc.jpg"
        self.db.execute(
            "INSERT INTO media_deletions (media_key, owner_hash) VALUES (?, ?)",
            (key, "owner-hash"),
        )
        with self.assertRaisesRegex(sqlite3.IntegrityError, "MEDIA_DELETING"):
            self.db.execute(
                "INSERT INTO posts (id, title, ask, category, image_key) VALUES (?, ?, ?, ?, ?)",
                ("post-locked", "锁定图片", 100, "闲置好物", key),
            )
        with self.assertRaisesRegex(sqlite3.IntegrityError, "MEDIA_DELETING"):
            self.db.execute(
                "INSERT INTO post_media (media_key, post_id, position) VALUES (?, ?, ?)",
                (key, "post-1", 1),
            )
        replacement = "abcdef123456/22222222-2222-4222-8222-222222222222.jpg"
        self.db.execute(
            "UPDATE posts SET image_key = ? WHERE id = ?",
            (replacement, "post-1"),
        )
        with self.assertRaisesRegex(sqlite3.IntegrityError, "MEDIA_DELETING"):
            self.db.execute(
                "UPDATE posts SET image_key = ? WHERE id = ?",
                (key, "post-1"),
            )
        current_media = self.db.execute(
            "SELECT media_key, position FROM post_media WHERE post_id = 'post-1' ORDER BY position LIMIT 1"
        ).fetchone()
        if current_media:
            with self.assertRaisesRegex(sqlite3.IntegrityError, "MEDIA_DELETING"):
                self.db.execute(
                    "UPDATE post_media SET media_key = ? WHERE post_id = ? AND position = ?",
                    (key, "post-1", current_media[1]),
                )

    def test_media_deletion_tombstone_does_not_block_unrelated_assets(self):
        key = "abcdef123456/33333333-3333-4333-8333-333333333333.jpg"
        self.db.execute(
            "INSERT INTO posts (id, title, ask, category, image_key) VALUES (?, ?, ?, ?, ?)",
            ("post-new-media", "新图片", 100, "闲置好物", key),
        )
        self.assertEqual(
            self.db.execute("SELECT image_key FROM posts WHERE id = ?", ("post-new-media",)).fetchone(),
            (key,),
        )

    def test_post_media_cascades_when_post_is_deleted(self):
        self.db.execute("DELETE FROM posts WHERE id = 'post-1'")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM post_media").fetchone(), (0,))

    def test_rate_limit_counter_increments_atomically(self):
        sql = """
          INSERT INTO api_rate_limits (key_hash, window_start, request_count)
          VALUES (?, ?, 1)
          ON CONFLICT (key_hash, window_start)
          DO UPDATE SET request_count = request_count + 1
          RETURNING request_count
        """
        first = self.db.execute(sql, ("hashed-key", 1000)).fetchone()[0]
        second = self.db.execute(sql, ("hashed-key", 1000)).fetchone()[0]
        self.assertEqual((first, second), (1, 2))


    def test_admin_audit_log_records_valid_moderation_actions(self):
        self.db.execute(
            "INSERT INTO post_reports (id, post_id, reporter_hash, reason) VALUES (?, ?, ?, ?)",
            ("report-1", "post-1", "hashed-reporter", "其他"),
        )
        self.db.execute(
            "INSERT INTO admin_audit_log (report_id, post_id, action, post_hidden) VALUES (?, ?, ?, ?)",
            ("report-1", "post-1", "actioned", 1),
        )
        row = self.db.execute(
            "SELECT action, post_hidden FROM admin_audit_log WHERE report_id = ?",
            ("report-1",),
        ).fetchone()
        self.assertEqual(row, ("actioned", 1))

    def test_admin_audit_log_rejects_unknown_actions(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO admin_audit_log (report_id, post_id, action) VALUES (?, ?, ?)",
                ("report-x", "post-1", "delete-everything"),
            )

    def test_bid_statistics_index_covers_post_and_amount(self):
        indexes = {
            row[1]: [column[2] for column in self.db.execute(f"PRAGMA index_info('{row[1]}')")]
            for row in self.db.execute("PRAGMA index_list('bids')")
        }
        self.assertEqual(indexes.get("idx_bids_post_amount"), ["post_id", "amount"])

    def test_stable_discovery_pagination_index_matches_ordering(self):
        indexes = {
            row[1]: [column[2] for column in self.db.execute(f"PRAGMA index_info('{row[1]}')")]
            for row in self.db.execute("PRAGMA index_list('posts')")
        }
        self.assertEqual(
            indexes.get("idx_posts_status_created_id"),
            ["status", "created_at", "id"],
        )
        plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT id FROM posts
            WHERE status = 'active'
            ORDER BY created_at DESC, id DESC
            LIMIT 100
        """).fetchall()
        self.assertTrue(any("idx_posts_status_created_id" in row[3] for row in plan), plan)

    def test_discovery_filter_indexes_match_category_and_currency_queries(self):
        category_plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT id FROM posts
            WHERE status = 'active' AND category = '闲置好物'
            ORDER BY created_at DESC, id DESC LIMIT 100
        """).fetchall()
        currency_plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT id FROM posts
            WHERE status = 'active' AND currency = 'CNY'
            ORDER BY created_at DESC, id DESC LIMIT 100
        """).fetchall()
        self.assertTrue(any("idx_posts_status_category_created_id" in row[3] for row in category_plan), category_plan)
        self.assertTrue(any("idx_posts_status_currency_created_id" in row[3] for row in currency_plan), currency_plan)

    def test_valuation_history_index_exists(self):
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list(bids)")}
        self.assertIn("idx_bids_post_created_amount_minor", indexes)

    def test_market_intelligence_indexes_exist(self):
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list(posts)")}
        indexes.update(row[1] for row in self.db.execute("PRAGMA index_list(bids)"))
        self.assertIn("idx_posts_market_scope", indexes)
        self.assertIn("idx_bids_market_time_post_amount", indexes)


    def test_active_creator_count_index_is_partial_and_used(self):
        self.db.execute(
            "INSERT INTO posts (id, title, ask, category, owner_hash, status) VALUES (?, ?, ?, ?, ?, ?)",
            ("creator-active-1", "Active creator post", 100, "闲置好物", "creator-hash", "active"),
        )
        self.db.execute(
            "INSERT INTO posts (id, title, ask, category, owner_hash, status) VALUES (?, ?, ?, ?, ?, ?)",
            ("creator-hidden-1", "Hidden creator post", 100, "闲置好物", "creator-hash", "hidden"),
        )
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list('posts')")}
        self.assertIn("idx_posts_active_owner_hash", indexes)
        plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT owner_hash, COUNT(*) AS active_posts
            FROM posts
            WHERE status = 'active' AND owner_hash IS NOT NULL
            GROUP BY owner_hash
        """).fetchall()
        self.assertTrue(any("idx_posts_active_owner_hash" in row[3] for row in plan), plan)
        counts = self.db.execute("""
            SELECT owner_hash, COUNT(*) FROM posts
            WHERE status = 'active' AND owner_hash IS NOT NULL
            GROUP BY owner_hash
        """).fetchall()
        self.assertEqual(counts, [("creator-hash", 1)])

    def test_foreign_keys_remain_valid(self):
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])


    def test_comment_reports_are_unique_private_and_cascade(self):
        self.db.execute(
            "INSERT INTO post_comments (id, post_id, author_hash, content) VALUES (?, ?, ?, ?)",
            ("comment-1", "post-1", "author-hash", "A useful comment"),
        )
        self.db.execute(
            "INSERT INTO comment_reports (id, comment_id, post_id, reporter_hash, reason) VALUES (?, ?, ?, ?, ?)",
            ("comment-report-1", "comment-1", "post-1", "reporter-hash", "骚扰辱骂"),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO comment_reports (id, comment_id, post_id, reporter_hash, reason) VALUES (?, ?, ?, ?, ?)",
                ("comment-report-2", "comment-1", "post-1", "reporter-hash", "骚扰辱骂"),
            )
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list('comment_reports')")}
        self.assertIn("idx_comment_reports_status_created", indexes)
        self.db.execute("DELETE FROM post_comments WHERE id = 'comment-1'")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM comment_reports").fetchone(), (0,))




    def test_creator_feed_index_supports_owner_status_and_newest_first_scan(self):
        indexes = {
            row[1]: [column[2] for column in self.db.execute(f"PRAGMA index_info('{row[1]}')")]
            for row in self.db.execute("PRAGMA index_list('posts')")
        }
        self.assertEqual(
            indexes.get("idx_posts_owner_status_created_id"),
            ["owner_hash", "status", "created_at", "id"],
        )
        plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT p.id
            FROM creator_follows f
            CROSS JOIN creator_profiles cp
            CROSS JOIN posts p
            WHERE f.follower_hash = ?
              AND cp.public_id = f.creator_public_id AND cp.is_public = 1
              AND p.owner_hash = cp.owner_hash AND p.status = 'active'
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT 30
        """, ("a" * 64,)).fetchall()
        self.assertTrue(
            any("idx_posts_owner_status_created_id" in row[3] for row in plan),
            plan,
        )

    def test_creator_analytics_time_index_supports_recent_view_range_scans(self):
        indexes = {
            row[1]: [column[2] for column in self.db.execute(f"PRAGMA index_info('{row[1]}')")]
            for row in self.db.execute("PRAGMA index_list('post_views')")
        }
        self.assertEqual(
            indexes.get("idx_post_views_viewed_at_post_id"),
            ["viewed_at", "post_id"],
        )
        plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT post_id FROM post_views
            WHERE viewed_at >= 1767225600000 AND viewed_at < 1767312000000
        """).fetchall()
        self.assertTrue(any("idx_post_views_viewed_at_post_id" in row[3] for row in plan), plan)


    def test_post_comments_support_threads_visibility_and_cascade_cleanup(self):
        self.db.execute(
            "INSERT INTO post_comments (id, post_id, author_hash, content) VALUES (?, ?, ?, ?)",
            ("comment-root", "post-1", "a" * 64, "根评论"),
        )
        self.db.execute(
            "INSERT INTO post_comments (id, post_id, parent_id, author_hash, content) VALUES (?, ?, ?, ?, ?)",
            ("comment-reply", "post-1", "comment-root", "b" * 64, "回复"),
        )
        self.assertEqual(
            self.db.execute("SELECT COUNT(*) FROM post_comments WHERE post_id = ? AND status = 'visible'", ("post-1",)).fetchone(),
            (2,),
        )
        self.db.execute("UPDATE post_comments SET status = 'hidden' WHERE id = ?", ("comment-root",))
        self.assertEqual(self.db.execute("SELECT status FROM post_comments WHERE id = ?", ("comment-root",)).fetchone(), ("hidden",))
        self.db.execute("DELETE FROM posts WHERE id = ?", ("post-1",))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM post_comments").fetchone(), (0,))

    def test_comment_thread_indexes_match_root_cursor_and_reply_lookups(self):
        indexes = {
            row[1]: [column[2] for column in self.db.execute(f"PRAGMA index_info('{row[1]}')")]
            for row in self.db.execute("PRAGMA index_list('post_comments')")
        }
        self.assertEqual(
            indexes.get("idx_post_comments_root_cursor"),
            ["post_id", "status", "parent_id", "created_at", "id"],
        )
        self.assertEqual(
            indexes.get("idx_post_comments_thread_lookup"),
            ["post_id", "parent_id", "status", "created_at", "id"],
        )

        root_plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT id, created_at FROM post_comments INDEXED BY idx_post_comments_root_cursor
            WHERE post_id = ? AND status = 'visible' AND parent_id IS NULL
            ORDER BY created_at DESC, id DESC LIMIT 51
        """, ("post-1",)).fetchall()
        self.assertTrue(
            any("idx_post_comments_root_cursor" in row[3] for row in root_plan),
            root_plan,
        )

        reply_plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT id FROM post_comments
            WHERE post_id = ? AND parent_id IN (?, ?) AND status = 'visible'
        """, ("post-1", "root-a", "root-b")).fetchall()
        self.assertTrue(
            any("idx_post_comments_thread_lookup" in row[3] for row in reply_plan),
            reply_plan,
        )

    def test_post_comments_reject_empty_or_oversized_content(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO post_comments (id, post_id, author_hash, content) VALUES (?, ?, ?, ?)",
                ("comment-empty", "post-1", "a" * 64, ""),
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO post_comments (id, post_id, author_hash, content) VALUES (?, ?, ?, ?)",
                ("comment-long", "post-1", "a" * 64, "x" * 501),
            )


    def test_creator_ownership_is_nullable_for_legacy_posts_and_indexed(self):
        columns = {row[1] for row in self.db.execute("PRAGMA table_info(posts)")}
        self.assertIn("owner_hash", columns)
        self.assertIsNone(self.db.execute("SELECT owner_hash FROM posts WHERE id = 'post-1'").fetchone()[0])
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list(posts)")}
        self.assertIn("idx_posts_owner_created", indexes)

    def test_creator_public_profiles_are_unique_and_private_by_default(self):
        columns = {row[1] for row in self.db.execute("PRAGMA table_info('creator_profiles')")}
        self.assertEqual(columns, {"owner_hash", "public_id", "display_name", "bio", "is_public", "created_at", "updated_at"})
        self.db.execute("INSERT INTO creator_profiles (owner_hash, public_id, display_name, bio) VALUES (?, ?, ?, ?)", ("a" * 64, "public-1", "Creator", "About"))
        self.assertEqual(self.db.execute("SELECT is_public FROM creator_profiles WHERE owner_hash = ?", ("a" * 64,)).fetchone(), (0,))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO creator_profiles (owner_hash, public_id, display_name) VALUES (?, ?, ?)", ("b" * 64, "public-1", "Other"))

    def test_posts_can_reference_uploaded_media(self):
        columns = {row[1] for row in self.db.execute("PRAGMA table_info('posts')")}
        self.assertIn("image_key", columns)

    def test_creator_follows_are_unique_indexed_and_cascade_with_profiles(self):
        columns = {row[1] for row in self.db.execute("PRAGMA table_info('creator_follows')")}
        self.assertEqual(columns, {"follower_hash", "creator_public_id", "created_at", "muted_at"})
        owner = "a" * 64
        self.db.execute("INSERT INTO creator_profiles (owner_hash, public_id, display_name, is_public) VALUES (?, ?, ?, 1)", (owner, "creator-follow-target", "Creator"))
        self.db.execute("INSERT INTO creator_follows (follower_hash, creator_public_id) VALUES (?, ?)", ("b" * 64, "creator-follow-target"))
        self.assertIsNone(self.db.execute("SELECT muted_at FROM creator_follows WHERE follower_hash = ?", ("b" * 64,)).fetchone()[0])
        self.db.execute("UPDATE creator_follows SET muted_at = CURRENT_TIMESTAMP WHERE follower_hash = ?", ("b" * 64,))
        self.assertIsNotNone(self.db.execute("SELECT muted_at FROM creator_follows WHERE follower_hash = ?", ("b" * 64,)).fetchone()[0])
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO creator_follows (follower_hash, creator_public_id) VALUES (?, ?)", ("b" * 64, "creator-follow-target"))
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list('creator_follows')")}
        self.assertIn("idx_creator_follows_follower_created", indexes)
        self.assertIn("idx_creator_follows_creator_created", indexes)
        self.db.execute("DELETE FROM creator_profiles WHERE public_id = ?", ("creator-follow-target",))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM creator_follows").fetchone()[0], 0)

    def test_saved_posts_are_unique_and_cascade_with_posts(self):
        columns = {row[1] for row in self.db.execute("PRAGMA table_info('saved_posts')")}
        self.assertEqual(columns, {"owner_hash", "post_id", "created_at", "watch_progress", "watch_revision", "watch_generation"})
        owner = "a" * 64
        self.db.execute("INSERT INTO saved_posts (owner_hash, post_id) VALUES (?, ?)", (owner, "post-1"))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO saved_posts (owner_hash, post_id) VALUES (?, ?)", (owner, "post-1"))
        self.db.execute("DELETE FROM posts WHERE id = ?", ("post-1",))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM saved_posts WHERE owner_hash = ?", (owner,)).fetchone()[0], 0)


    def test_creator_notifications_are_private_indexed_and_cascade_with_content(self):
        columns = {row[1] for row in self.db.execute("PRAGMA table_info('creator_notifications')")}
        self.assertEqual(columns, {"id", "owner_hash", "type", "post_id", "comment_id", "message", "created_at", "read_at"})
        owner = "a" * 64
        self.db.execute("INSERT INTO creator_notifications (id, owner_hash, type, post_id, message) VALUES (?, ?, 'new_follower', NULL, ?)", ("notice-follow", owner, "有新用户关注"))
        self.db.execute("INSERT INTO post_comments (id, post_id, author_hash, content) VALUES (?, ?, ?, ?)", ("comment-notice", "post-1", "b" * 64, "你好"))
        self.db.execute("INSERT INTO creator_notifications (id, owner_hash, type, post_id, comment_id, message) VALUES (?, ?, 'new_comment', ?, ?, ?)", ("notice-comment", owner, "post-1", "comment-notice", "收到评论"))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM creator_notifications WHERE owner_hash = ? AND read_at IS NULL", (owner,)).fetchone(), (2,))
        self.db.execute("UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE owner_hash = ? AND read_at IS NULL", (owner,))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM creator_notifications WHERE owner_hash = ? AND read_at IS NULL", (owner,)).fetchone(), (0,))
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list('creator_notifications')")}
        self.assertIn("idx_creator_notifications_owner_created", indexes)
        self.assertIn("idx_creator_notifications_owner_unread", indexes)
        self.assertIn("idx_creator_notifications_reveal_once", indexes)
        reveal_indexes = self.db.execute("PRAGMA index_list('creator_notifications')").fetchall()
        self.assertTrue(any(row[1] == "idx_creator_notifications_reveal_once" and row[2] == 1 for row in reveal_indexes))
        self.db.execute("INSERT INTO creator_notifications (id, owner_hash, type, post_id, message) VALUES (?, ?, 'new_reveal', ?, ?)", ("notice-reveal", owner, "post-1", "估价已揭晓"))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO creator_notifications (id, owner_hash, type, post_id, message) VALUES (?, ?, 'new_reveal', ?, ?)", ("notice-reveal-duplicate", owner, "post-1", "重复通知"))
        unread_columns = [row[2] for row in self.db.execute("PRAGMA index_info('idx_creator_notifications_owner_unread')")]
        self.assertEqual(unread_columns, ["owner_hash", "read_at", "created_at", "id"])
        self.assertEqual(
            [row[2] for row in self.db.execute("PRAGMA index_info('idx_creator_notifications_owner_unread')")],
            ["owner_hash", "read_at", "created_at", "id"],
        )
        self.db.execute("DELETE FROM post_comments WHERE id = ?", ("comment-notice",))
        self.assertIsNone(self.db.execute("SELECT id FROM creator_notifications WHERE id = 'notice-comment'").fetchone())

    def test_creator_feed_query_uses_follow_and_active_post_indexes(self):
        plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT p.id
            FROM creator_follows f
            CROSS JOIN creator_profiles cp
            CROSS JOIN posts p
            WHERE f.follower_hash = ?
              AND cp.public_id = f.creator_public_id
              AND cp.is_public = 1
              AND f.muted_at IS NULL
              AND p.owner_hash = cp.owner_hash
              AND p.status = 'active'
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT 31
        """, ("a" * 64,)).fetchall()
        details = [row[3] for row in plan]
        # SQLite may prefer the PRIMARY KEY autoindex because its leading
        # follower_hash column already supports this equality lookup. Assert
        # the access pattern rather than pinning the planner to one index name.
        self.assertTrue(
            any("SEARCH f USING" in detail and "follower_hash=?" in detail for detail in details),
            details,
        )
        self.assertTrue(
            any("idx_posts_owner_status_created_id" in detail for detail in details),
            details,
        )

    def test_public_creator_discovery_starts_from_public_profiles_and_uses_active_post_index(self):
        plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT cp.public_id, COUNT(*) AS active_posts, MAX(p.created_at) AS latest_post
            FROM creator_profiles cp
            CROSS JOIN posts p
            WHERE cp.is_public = 1
              AND cp.owner_hash <> ?
              AND p.owner_hash = cp.owner_hash
              AND p.status = 'active'
            GROUP BY cp.public_id, cp.owner_hash, cp.display_name, cp.bio
        """, ("a" * 64,)).fetchall()
        details = [row[3] for row in plan]
        profile_indexes = {
            row[1]: row[4] for row in self.db.execute("PRAGMA index_list('creator_profiles')")
        }
        self.assertIn("idx_creator_profiles_public_owner", profile_indexes)
        self.assertEqual(profile_indexes["idx_creator_profiles_public_owner"], 1)
        # SQLite may choose the unique owner_hash autoindex over the new partial
        # index when the table is tiny. Guard the intended join order and indexed
        # lookup, not a planner-specific choice between equivalent profile indexes.
        self.assertTrue(
            any(detail.startswith("SCAN cp USING INDEX") for detail in details),
            details,
        )
        self.assertTrue(
            any(
                detail.startswith("SEARCH p USING") and "owner_hash=?" in detail
                and "status=?" in detail
                for detail in details
            ),
            details,
        )

    def test_creator_notification_inbox_indexes_support_stable_cursor_scans(self):
        owner = "a" * 64
        all_plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT id, created_at FROM creator_notifications
            WHERE owner_hash = ?
              AND (created_at < '2026-12-22 12:00:00'
                OR (created_at = '2026-12-22 12:00:00' AND id < 'notice-cursor'))
            ORDER BY created_at DESC, id DESC
            LIMIT 51
        """, (owner,)).fetchall()
        self.assertTrue(
            any("idx_creator_notifications_owner_created" in row[3] for row in all_plan),
            all_plan,
        )
        self.assertFalse(
            any("USE TEMP B-TREE FOR ORDER BY" in row[3] for row in all_plan),
            all_plan,
        )

        unread_plan = self.db.execute("""
            EXPLAIN QUERY PLAN
            SELECT id, created_at FROM creator_notifications
            WHERE owner_hash = ? AND read_at IS NULL
            ORDER BY created_at DESC, id DESC
            LIMIT 51
        """, (owner,)).fetchall()
        self.assertTrue(
            any("idx_creator_notifications_owner_unread" in row[3] for row in unread_plan),
            unread_plan,
        )
        self.assertFalse(
            any("USE TEMP B-TREE FOR ORDER BY" in row[3] for row in unread_plan),
            unread_plan,
        )

    def test_upgrade_discussion_history_without_guessing_hidden_ownership(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        for path in sorted(MIGRATIONS.glob("*.sql")):
            if path.name.startswith("0046_"):
                break
            db.executescript(path.read_text())
        db.execute("INSERT INTO posts(id,title,category,ask,ask_minor) VALUES('old','History','技能服务',1,100)")
        db.executemany("INSERT INTO post_comments(id,post_id,author_hash,content,status,creator_reply,creator_replied_at) "
                       "VALUES(?,'old','author',?,?,'Old reply','2026-12-01 12:00:00')",
                       [('one','Original','visible'),('two','Withdrawn','hidden')])
        db.executescript((MIGRATIONS / "0046_discussion_inbox.sql").read_text())
        self.assertEqual(db.execute("SELECT id,content,status,creator_reply,creator_replied_at,creator_reply_version,"
                                    "creator_read_version,parent_read_at,creator_hidden FROM post_comments ORDER BY id").fetchall(), [
            ('one','Original','visible','Old reply','2026-12-01 12:00:00',1,0,None,0),
            ('two','Withdrawn','hidden','Old reply','2026-12-01 12:00:00',1,0,None,0)])
        plan = db.execute("EXPLAIN QUERY PLAN SELECT id FROM post_comments WHERE author_hash=? AND status='visible' "
                          "ORDER BY created_at DESC, id DESC", ('author',)).fetchall()
        self.assertIn('idx_comments_by_participant', str(plan))
        self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_interest_details_upgrade_preserves_ownership_and_receipts(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        for path in sorted(MIGRATIONS.glob("*.sql")):
            if path.name.startswith("0047_"):
                break
            db.executescript(path.read_text())
        db.execute("INSERT INTO posts(id,title,category,ask,ask_minor,owner_hash,intake_open,intake_revision) "
                   "VALUES('old','History','技能服务',1,100,'owner',1,'open')")
        db.executemany("INSERT INTO post_intents(id,post_id,visitor_hash,kind,state,revision,seen_revision) "
                       "VALUES(?,'old',?,'ready',?,'rev',?)",
                       [('a','visitor','acknowledged','rev'),('b','other','pending',None)])
        db.executescript((MIGRATIONS / "0047_interest_details.sql").read_text())
        self.assertEqual(db.execute("SELECT visitor_hash,state,revision,seen_revision,topic,response_code "
                                    "FROM post_intents ORDER BY id").fetchall(), [
            ('visitor','acknowledged','rev','rev','general',None), ('other','pending','rev',None,'general',None)])
        self.assertEqual(db.execute("SELECT owner_hash,intake_open,intake_revision FROM posts").fetchone(),
                         ('owner',1,'open'))
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("UPDATE post_intents SET topic='contact' WHERE id='b'")
        with self.assertRaises(sqlite3.IntegrityError):
            db.execute("UPDATE post_intents SET response_code='private text' WHERE id='a'")
        db.execute("UPDATE post_intents SET response_code='reviewing' WHERE id='a'")
        db.execute("UPDATE posts SET intake_open=0 WHERE id='old'")
        self.assertEqual(db.execute("SELECT state,response_code,revision<>seen_revision FROM post_intents "
                                    "WHERE id='a'").fetchone(), ('closed',None,1))
        self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_discovery_milestones_ignore_legacy_posts_and_retire_old_receipts(self):
        # post-1 existed before the migration. Adding a rule should not replay it.
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM discovery_events").fetchone()[0], 0)
        self.db.execute("INSERT INTO posts(id,title,category,ask,ask_minor) VALUES('fresh','Fresh','闲置好物',1,100)")
        event, token = self.db.execute("SELECT seq,token FROM discovery_events WHERE post_id='fresh'").fetchone()
        self.assertEqual(len(token), 32)
        self.db.execute("INSERT INTO saved_searches(id,owner_hash,criteria,ordering,start_seq,revision) "
                        "VALUES('r','owner','{}','newest',0,'v')")
        self.db.execute("INSERT INTO search_receipts VALUES('r',?)", (event,))
        self.db.execute("UPDATE discovery_events SET recorded_at=datetime('now','-31 days')")
        self.db.execute("INSERT INTO posts(id,title,category,ask,ask_minor) VALUES('new','After','技能服务',1,100)")
        self.assertEqual(self.db.execute("SELECT post_id FROM discovery_events").fetchall(), [('new',)])
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM search_receipts").fetchone()[0], 0)
        self.db.execute("UPDATE posts SET status='hidden' WHERE id='new'")
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM discovery_events").fetchone()[0], 0)
        self.db.execute("INSERT INTO posts(id,title,category,ask,ask_minor) VALUES('next','Next','技能服务',1,100)")
        self.assertGreater(self.db.execute("SELECT seq FROM discovery_events").fetchone()[0], event+1)
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])

    def test_discovery_milestones_are_bounded_and_independent_of_cached_vote_count(self):
        self.db.execute("INSERT INTO posts(id,title,category,ask,ask_minor,votes) "
                        "VALUES('hot','Hot','闲置好物',1,100,9999)")
        def milestones():
            return [r[0] for r in self.db.execute("SELECT milestone FROM discovery_events WHERE post_id='hot' ORDER BY seq")]
        self.assertEqual(milestones(), ['posted'])
        self.db.executemany("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,'hot',?,1,100)",
                            [('milestone-bid-'+str(i),'milestone-voter-'+str(i)) for i in range(60)])
        self.assertEqual(milestones(), ['posted','5','10','20'])
        for _ in range(3):
            self.db.execute("UPDATE posts SET intake_open=1 WHERE id='hot'")
            self.db.execute("UPDATE posts SET intake_open=0 WHERE id='hot'")
        self.assertEqual(milestones(), ['posted','5','10','20','intake'])
        self.db.execute("UPDATE posts SET status='hidden' WHERE id='hot'")
        self.assertEqual(milestones(), [])

    def test_cover_is_optional_stock_art_never_in_addition_to_evidence_photo(self):
        for name in ("0058_life_notes.sql","0059_life_circles.sql"):
            self.db.executescript((MIGRATIONS / name).read_text())
        self.db.execute("INSERT INTO life_notes(id,attempt,owner_hash,topic,lane,title,story,mood) VALUES('legacy','a','b','open-eat','eat','old','old','again')")
        self.db.executescript((MIGRATIONS / "0060_life_editorial_covers.sql").read_text())
        def change(query):
            self.db.execute('UPDATE life_notes SET '+query+" WHERE id='legacy'")
        self.assertEqual(tuple(self.db.execute("SELECT cover_key,cover_motion FROM life_notes WHERE id='legacy'").fetchone()),('',0))
        for q in ["cover_key='unknown'", "cover_motion=1", "cover_key='camp',cover_motion=2", "cover_key='camp',photo_key='a.test'"]:
            with self.assertRaises(sqlite3.IntegrityError):
                change(q)
        change("cover_key='walk',cover_motion=1")
        with self.assertRaises(sqlite3.IntegrityError):
            change("photo_key='actual.webp'")
        change("cover_key='',cover_motion=0,photo_key='actual.webp'")
        self.assertEqual(self.db.execute("SELECT photo_key FROM life_notes WHERE id='legacy'").fetchone()[0],'actual.webp')

    def test_launch_runbook_lists_every_database_migration(self):
        migration_files = sorted(path.name for path in MIGRATIONS.glob("*.sql"))
        runbook = (ROOT / "docs" / "LAUNCH_RUNBOOK.md").read_text(encoding="utf-8")
        missing = [name for name in migration_files if name not in runbook]
        self.assertEqual(missing, [], f"launch runbook is missing migrations: {missing}")
        self.assertEqual(len(migration_files), 63)


if __name__ == "__main__":
    unittest.main()
