import sqlite3,unittest
from pathlib import Path
class ExperimentSchema(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:');self.db.execute("PRAGMA foreign_keys=ON")
  for p in sorted((Path(__file__).resolve().parents[1]/'migrations').glob('*.sql')):self.db.executescript(p.read_text())
  self.db.execute("INSERT INTO posts(id,title,category,ask,ask_minor) VALUES('p','Post','闲置好物',1,100)")
 def create(self,i):
  self.db.execute("INSERT INTO creator_experiments(id,post_id,action,days,started_at,baseline_full,baseline_views,baseline_bids,start_context) VALUES(?,'p','title',7,unixepoch(),0,0,0,0)",(i,))
 def test_single_active_pause_and_terminal_history(self):
  self.create('1')
  with self.assertRaises(sqlite3.IntegrityError):self.create('2')
  self.db.execute("UPDATE posts SET status='hidden' WHERE id='p'")
  self.assertEqual(self.db.execute("SELECT state FROM creator_experiments").fetchone()[0],'interrupted')
  self.db.execute("UPDATE posts SET status='active' WHERE id='p'")
  self.create('2')
  with self.assertRaisesRegex(sqlite3.IntegrityError,'TERMINAL'):self.db.execute("UPDATE creator_experiments SET state='observing',finished_at=NULL WHERE id='1'")
  self.db.execute("DELETE FROM posts")
  self.assertEqual(self.db.execute("SELECT count(*) FROM creator_experiments").fetchone()[0],0)
 def test_history_cap_and_completion_window(self):
  for i in range(20):
   self.create(str(i))
   self.db.execute("UPDATE creator_experiments SET state='cancelled',finished_at=unixepoch() WHERE state='observing'")
  with self.assertRaisesRegex(sqlite3.IntegrityError,'LIMIT'):self.create('20')
  self.db.execute("DELETE FROM creator_experiments WHERE id='0'")
  self.create('20')
  with self.assertRaises(sqlite3.IntegrityError):
   self.db.execute("UPDATE creator_experiments SET state='completed',finished_at=unixepoch(),follow_views=0,follow_bids=0,additional_change=0 WHERE id='20'")
