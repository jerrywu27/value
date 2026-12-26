import sqlite3,unittest
from pathlib import Path
class TaxonomySchema(unittest.TestCase):
 def test_migration_preserves_legacy_post_and_events_and_index_matches_filter(self):
  db=sqlite3.connect(":memory:");db.execute("PRAGMA foreign_keys=ON")
  files=sorted((Path(__file__).resolve().parents[1]/"migrations").glob("*.sql"))
  for p in files:
   if p.name.startswith("0051_"):break
   db.executescript(p.read_text())
  db.execute("INSERT INTO posts(id,title,category,ask,ask_minor,currency) VALUES('a','Old keyboard','闲置好物',30,3000,'CNY')")
  old=db.execute("SELECT id,title,category,ask_minor FROM posts").fetchall()
  count=db.execute("SELECT count(*) FROM discovery_events").fetchone()[0]
  db.executescript(p.read_text())
  self.assertEqual(db.execute("SELECT id,title,category,ask_minor FROM posts").fetchall(),old)
  self.assertEqual(db.execute("SELECT subcategory,taxonomy_revision FROM posts").fetchone(),("",0))
  self.assertEqual(db.execute("SELECT count(*) FROM discovery_events").fetchone()[0],count)
  plan=db.execute("EXPLAIN QUERY PLAN SELECT id FROM posts WHERE status='active' AND category='闲置好物' AND subcategory='goods-digital' ORDER BY created_at DESC,id DESC").fetchall()
  self.assertIn("posts_active_subcategory",str(plan))
  with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE posts SET subcategory='service-tech' WHERE id='a'")
  db.execute("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES('b','a','v',30,3000)")
  db.execute("UPDATE posts SET subcategory='goods-digital' WHERE id='a'")
  self.assertEqual(db.execute("SELECT taxonomy_revision,evidence_prior_estimates FROM posts").fetchone(),(1,1))
  self.assertGreater(db.execute("SELECT note_context_version FROM posts").fetchone()[0],0)
  self.assertEqual(db.execute("SELECT count(*) FROM discovery_events WHERE milestone='posted'").fetchone()[0],1)
  db.execute("UPDATE posts SET subcategory='' WHERE id='a'")
  self.assertEqual(db.execute("SELECT taxonomy_revision,evidence_prior_estimates FROM posts").fetchone(),(2,1))
  self.assertEqual(db.execute("SELECT count(*) FROM bids").fetchone()[0],1)
