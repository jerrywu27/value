import unittest,sqlite3,pathlib
class MuseumRules(unittest.TestCase):
 def test_empty_migration_and_targeted_index(self):
  db=sqlite3.connect(':memory:');db.execute('PRAGMA foreign_keys=ON')
  for f in sorted((pathlib.Path(__file__).resolve().parents[1]/'migrations').glob('*.sql')):db.executescript(f.read_text())
  self.assertEqual(db.execute('SELECT COUNT(*) FROM museum_entries').fetchone()[0],0)
  self.assertIn('museum_room_wall',str(db.execute("EXPLAIN QUERY PLAN SELECT ticket FROM museum_entries WHERE active=1 AND room='odd-use' ORDER BY opened_at DESC,ticket DESC LIMIT 13").fetchall()))
  self.assertEqual(db.execute("SELECT count(*) FROM sqlite_master WHERE name LIKE 'museum_revoke_%' AND type='trigger'").fetchone()[0],3)
