import unittest,sqlite3,pathlib
class MuseumTourConsent(unittest.TestCase):
 def test_existing_entry_not_made_reusable_and_withdrawal_removes_key(self):
  d=sqlite3.connect(':memory:');d.execute('PRAGMA foreign_keys=ON');files=sorted((pathlib.Path(__file__).resolve().parents[1]/'migrations').glob('*.sql'))
  for f in files:
   if f.name.startswith('0057_'):break
   d.executescript(f.read_text())
  d.execute("INSERT INTO posts(id,category,title,ask) VALUES('p','闲置好物','Old',100)");d.execute("INSERT INTO museum_entries(post_id,room,lens,version,active,revision,ticket) VALUES('p','second-life',1,0,1,'r','t')")
  d.executescript(f.read_text());self.assertIsNone(d.execute('SELECT tour_key FROM museum_entries').fetchone()[0]);
  with self.assertRaises(sqlite3.IntegrityError):d.execute("UPDATE museum_entries SET tour_key='user-controlled phrase'")
  d.execute("UPDATE museum_entries SET tour_key=?",('a'*32,));d.execute('UPDATE museum_entries SET active=0');self.assertIsNone(d.execute('SELECT tour_key FROM museum_entries').fetchone()[0]);self.assertIn('museum_tour_grant',str(d.execute("EXPLAIN QUERY PLAN SELECT post_id FROM museum_entries WHERE tour_key=?",('b'*32,)).fetchall()))
