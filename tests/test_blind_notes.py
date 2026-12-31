import sqlite3, unittest
from pathlib import Path
class BlindNoteSchema(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(":memory:");self.db.execute("PRAGMA foreign_keys=ON")
  for p in sorted((Path(__file__).resolve().parents[1]/"migrations").glob("*.sql")):self.db.executescript(p.read_text())
  self.db.execute("INSERT INTO posts(id,title,category,ask,ask_minor,currency) VALUES('p','item','闲置好物',100,10000,'CNY')")
 def bid(self,n):
  self.db.execute("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?, 'p',?,100,10000)",(str(n),str(n)))
 def note(self,n,version=0):
  self.db.execute("INSERT INTO blind_estimate_notes VALUES(?,?,'condition',9000,11000)",(str(n),version))
 def version(self):return self.db.execute("SELECT note_context_version FROM posts WHERE id='p'").fetchone()[0]
 def test_existing_rows_never_get_synthetic_notes_and_sealed_rows_allow_only_delete(self):
  self.bid(1);self.assertEqual(self.db.execute("SELECT count(*) FROM blind_estimate_notes").fetchone()[0],0);self.note(1)
  with self.assertRaisesRegex(sqlite3.IntegrityError,'IMMUTABLE'):self.db.execute("UPDATE blind_estimate_notes SET high_minor=12000")
  self.db.execute("DELETE FROM bids");self.assertEqual(self.db.execute("SELECT count(*) FROM blind_estimate_notes").fetchone()[0],0)
 def test_missing_current_context_or_five_other_bids_reject_notes(self):
  for n in range(1,6):self.bid(n)
  self.note(5);self.bid(6)
  with self.assertRaisesRegex(sqlite3.IntegrityError,'CHANGED'):self.note(6)
 def test_material_and_availability_changes_are_monotonic_but_views_and_bids_do_not_retire_context(self):
  self.bid(1);v=self.version();self.db.execute("UPDATE posts SET views=views+1");self.assertEqual(v,self.version())
  for sql in ["UPDATE posts SET evidence_description='new'","UPDATE posts SET status='hidden'","UPDATE posts SET status='active'",
              "INSERT INTO post_media(media_key,post_id,position) VALUES('asset','p',0)","UPDATE post_media SET position=1","DELETE FROM post_media"]:
   self.db.execute(sql);self.assertGreater(self.version(),v);v=self.version()
  with self.assertRaisesRegex(sqlite3.IntegrityError,'CHANGED'):self.note(1,0)
