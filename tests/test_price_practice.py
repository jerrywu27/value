import sqlite3, unittest
from pathlib import Path
class PracticeIntegrity(unittest.TestCase):
 def test_first_bid_snapshot_and_conservative_legacy_rehearsal(self):
  db=sqlite3.connect(":memory:");db.execute("PRAGMA foreign_keys=ON")
  files=sorted((Path(__file__).resolve().parents[1]/"migrations").glob("*.sql"))
  for f in files:
   if f.name.startswith("0052_"):break
   db.executescript(f.read_text())
  def post(pid):
   db.execute("INSERT INTO posts(id,title,category,ask,ask_minor) VALUES(?,'Vintage radio','闲置好物',100,10000)",(pid,))
  def vote(pid,seq,at):
   bid=pid+str(seq);db.execute("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor,created_at) VALUES(?,?,?,100,10000,?)",(bid,pid,'v'+str(seq),at));return bid
  def note(bid,context=0):
   db.execute("INSERT INTO blind_estimate_notes(bid_id,context_version,basis,low_minor,high_minor) VALUES(?,?,'condition',50,20000)",(bid,context))
  for pid in ['old','sure','ambiguous','new']:post(pid)
  vote('old',1,'2025-01-01 00:00:00');note(vote('sure',1,'2025-01-01 00:00:00'));note(vote('ambiguous',1,'2025-01-01 00:00:00'));vote('ambiguous',2,'2025-01-01 00:00:00')
  history=db.execute("SELECT * FROM bids ORDER BY id").fetchall();events=db.execute("SELECT * FROM discovery_events ORDER BY seq").fetchall()
  db.executescript(f.read_text());self.assertEqual(db.execute("SELECT * FROM bids ORDER BY id").fetchall(),history)
  self.assertEqual(db.execute("SELECT * FROM discovery_events ORDER BY seq").fetchall(),events)
  self.assertEqual(dict(db.execute("SELECT id,practice_first_context FROM posts")),{'old':None,'sure':0,'ambiguous':None,'new':None})
  vote('old',2,'2025-01-02 00:00:00');db.execute("UPDATE posts SET title='Before first estimate' WHERE id='new'");vote('new',1,'2025-01-02 00:00:00');db.execute("UPDATE posts SET title='After first estimate' WHERE id='new'");vote('new',2,'2025-01-03 00:00:00')
  self.assertEqual(db.execute("SELECT practice_first_context,note_context_version FROM posts WHERE id='new'").fetchone(),(1,2))
  self.assertIsNone(db.execute("SELECT practice_first_context FROM posts WHERE id='old'").fetchone()[0])
  plan=db.execute("EXPLAIN QUERY PLAN SELECT id,category,note_context_version FROM posts INDEXED BY practice_current_pool WHERE status='active' AND evidence_prior_estimates=0 AND practice_first_context=note_context_version ORDER BY created_at DESC,id DESC LIMIT 120").fetchall()
  self.assertIn("practice_current_pool",str(plan))
