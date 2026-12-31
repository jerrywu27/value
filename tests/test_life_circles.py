import sqlite3,unittest,pathlib
class LifeCircles(unittest.TestCase):
 def test_closing_a_question_atomically_unpublishes_children_and_keeps_legacy(self):
  db=sqlite3.connect(':memory:')
  for p in sorted((pathlib.Path(__file__).resolve().parents[1]/'migrations').glob('*.sql')):db.executescript(p.read_text())
  for id,kind,root in [('T','question',None),('A','note','T'),('B','note',None)]:
   db.execute("INSERT INTO life_notes(id,kind,root_id,attempt,owner_hash,topic,lane,title,story,mood) VALUES(?,?,?,?,'x','open-eat','eat','x','x','again')",(id,kind,root,id))
  db.execute("UPDATE life_notes SET state='withdrawn' WHERE id='T'")
  self.assertEqual(db.execute("SELECT state FROM life_notes WHERE id='A'").fetchone(),('hidden',));self.assertEqual(db.execute("SELECT state FROM life_notes WHERE id='B'").fetchone(),('visible',))
  self.assertIn('life_circles_recent',str(db.execute("EXPLAIN QUERY PLAN SELECT id FROM life_notes WHERE state='visible' AND kind='question' ORDER BY created_at DESC,id DESC LIMIT 200").fetchall()))
