import hashlib
import importlib.util
import json
import pathlib
import sqlite3
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("release_preflight",ROOT/"scripts/release-preflight.py")
PREFLIGHT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PREFLIGHT)


class ReleasePreflightTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=pathlib.Path(self.tmp.name)/"legacy.sqlite"
        with sqlite3.connect(self.path) as db:
            PREFLIGHT.migrate(db,PREFLIGHT.MIGRATIONS[:3])
            db.execute("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE)")
            db.executemany("INSERT INTO d1_migrations(name) VALUES(?)",[(n,) for n in PREFLIGHT.NAMES[:3]])
            db.execute("INSERT INTO posts(id,title,ask,category,views,status) VALUES('p','Private fixture title',300,'闲置好物',2,'active')")
            db.execute("INSERT INTO bids(id,post_id,visitor_id,voter_id,amount) VALUES('a','p','synthetic-visitor',NULL,200)")
            db.execute("INSERT INTO bids(id,post_id,visitor_id,voter_id,amount) VALUES('b','p','another','canonical',100)")
            db.execute("INSERT INTO post_views(post_id,visitor_id,created_at) VALUES('p','viewer','2026-01-01 00:00:00')")

    def tearDown(self):
        self.tmp.cleanup()

    def test_legacy_copy_keeps_source_bytes_and_preserves_data(self):
        before=hashlib.sha256(self.path.read_bytes()).hexdigest()
        report=PREFLIGHT.rehearsal(self.path)
        self.assertEqual(report["status"],"rehearsed",report)
        self.assertEqual(report["appliedCount"],3)
        self.assertTrue(all(report["preserved"].values()))
        self.assertFalse(report["productionAuthorized"])
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),before)
        self.assertNotIn("Private fixture title",json.dumps(report))
        self.assertNotIn("synthetic-visitor",json.dumps(report))

    def test_canonical_collision_blocks_without_deleting_records(self):
        with sqlite3.connect(self.path) as db:
            db.execute("INSERT INTO bids(id,post_id,visitor_id,voter_id,amount) VALUES('c','p','different','synthetic-visitor',99)")
        report=PREFLIGHT.rehearsal(self.path)
        self.assertIn("legacy_canonical_identity_collision",report["blockers"])
        self.assertEqual(report["canonicalIdentityConflicts"],1)
        with sqlite3.connect(self.path) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM bids").fetchone()[0],3)

    def test_manual_schema_or_nonprefix_ledger_is_blocked(self):
        with sqlite3.connect(self.path) as db:
            db.execute("ALTER TABLE post_views ADD COLUMN viewer_id TEXT")
        report=PREFLIGHT.rehearsal(self.path)
        self.assertIn("schema_does_not_match_ledger",report["blockers"])
        with sqlite3.connect(self.path) as db:
            db.execute("DELETE FROM d1_migrations WHERE id=2")
        self.assertIn("unknown_or_non_prefix_ledger",PREFLIGHT.rehearsal(self.path)["blockers"])

    def test_midstage_copy_keeps_ownership_exact_prices_and_saved_rows(self):
        path=pathlib.Path(self.tmp.name)/"midstage.sqlite"
        with sqlite3.connect(path) as db:
            PREFLIGHT.migrate(db,PREFLIGHT.MIGRATIONS[:42])
            db.execute("CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE)")
            db.executemany("INSERT INTO d1_migrations(name) VALUES(?)",[(n,) for n in PREFLIGHT.NAMES[:42]])
            db.execute("INSERT INTO posts(id,title,category,ask,ask_minor,currency,owner_hash) VALUES ('mid','Mid fixture','技能服务',12,1234,'USD','synthetic-owner')")
            db.execute("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES ('mid-bid','mid','synthetic-voter',10,1005)")
            db.execute("INSERT INTO saved_posts(owner_hash,post_id) VALUES ('synthetic-bookmark-owner','mid')")
        report=PREFLIGHT.rehearsal(path)
        self.assertEqual(report["status"],"rehearsed",report)
        self.assertTrue(report["preserved"]["posts_existing_fields"])
        self.assertTrue(report["preserved"]["bids"])
        self.assertTrue(report["preserved"]["saved_posts"])

    def test_release_config_uses_guarded_entrypoint_and_never_defaults_live(self):
        config=json.loads((ROOT/"wrangler.jsonc").read_text())
        self.assertEqual(config["main"],"src/worker.js")
        self.assertNotEqual(config.get("vars",{}).get("PUBLIC_WRITES_ENABLED"),"true")
        self.assertEqual(config["previews"]["vars"]["COMMUNITY_MODE"],"sandbox")
        self.assertNotIn("d1_databases",config["previews"])

    def test_manifest_tracks_actual_migrations(self):
        raw=(ROOT/"src/release-manifest.js").read_text().split("export default ",1)[1].rstrip(";\n")
        manifest=json.loads(raw)
        with sqlite3.connect(":memory:") as db:
            PREFLIGHT.migrate(db,PREFLIGHT.MIGRATIONS)
            actual=PREFLIGHT.objects(db)
            self.assertEqual(manifest["migrations"],PREFLIGHT.NAMES)
            self.assertEqual(manifest["tables"],{name:PREFLIGHT.columns(db,name) for kind,name in actual if kind=="table"})
            self.assertEqual(set(manifest["indexes"]),{name for kind,name in actual if kind=="index"})
            self.assertEqual(set(manifest["triggers"]),{name for kind,name in actual if kind=="trigger"})
