import pathlib,sqlite3,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
class TopicIndexTests(unittest.TestCase):
    def test_visible_recent_index_on_real_migrations(self):
        db=sqlite3.connect(":memory:")
        for f in sorted((ROOT/"migrations").glob("*.sql")): db.executescript(f.read_text())
        indexes={r[1]:r for r in db.execute("PRAGMA index_list(post_comments)")}
        self.assertIn("idx_topic_visible_recent",indexes)
        self.assertEqual(indexes["idx_topic_visible_recent"][-1],1)
        query="""EXPLAIN QUERY PLAN SELECT post_id,id FROM post_comments INDEXED BY idx_topic_visible_recent
         WHERE status='visible' AND created_at>=datetime('now','-7 days') AND created_at<=CURRENT_TIMESTAMP
         ORDER BY created_at DESC,id DESC LIMIT 360"""
        plan=" ".join(str(r) for r in db.execute(query))
        self.assertIn("idx_topic_visible_recent",plan)
        self.assertNotIn("USE TEMP B-TREE FOR ORDER BY",plan)
        db.close()
