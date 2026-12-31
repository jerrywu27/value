import unittest,sqlite3,pathlib
class Lifestyle(unittest.TestCase):
 def test_new_stream_is_empty_disjoint_and_uses_public_recent_index(self):
  d=sqlite3.connect(':memory:')
  for f in sorted((pathlib.Path(__file__).resolve().parents[1]/'migrations').glob('*.sql')):d.executescript(f.read_text())
  self.assertEqual(d.execute('SELECT count(*) FROM life_notes').fetchone()[0],0)
  self.assertIn('life_notes_recent',str(d.execute("EXPLAIN QUERY PLAN SELECT id FROM life_notes WHERE state='visible' ORDER BY created_at DESC,id DESC LIMIT 13").fetchall()))
  self.assertNotIn('amount',[r[1] for r in d.execute("PRAGMA table_info('life_notes')")])
