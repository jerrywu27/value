import pathlib,sqlite3,unittest
class PriceDuelSchema(unittest.TestCase):
 def test_duel_table_refresh_does_not_touch_real_estimates_and_guest_is_immutable(self):
  db=sqlite3.connect(":memory:");db.execute("PRAGMA foreign_keys=ON")
  files=sorted((pathlib.Path(__file__).resolve().parents[1]/"migrations").glob("*.sql"))
  for p in files:
   if p.name.startswith("0054_"):break
   db.executescript(p.read_text())
  db.execute("INSERT INTO posts(id,title,category,ask,ask_minor) VALUES('p','fixture','闲置好物',100,10000)")
  db.execute("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES('b','p','v',100,10000)")
  before=db.execute("SELECT * FROM bids").fetchall()
  db.executescript(p.read_text());self.assertEqual(db.execute("SELECT * FROM bids").fetchall(),before)
  db.execute("INSERT INTO practice_duels(id,post_id,context_version,reference_minor,reference_count,host_hash,host_score,expires_at) VALUES(?,'p',0,10000,5,?,4,2000000000)",('a'*32,'b'*64))
  with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE practice_duels SET guest_score=5")
  db.execute("UPDATE practice_duels SET guest_hash=?,guest_score=5",('c'*64,))
  with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE practice_duels SET guest_score=1")
  with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE practice_duels SET host_score=1")
  with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE practice_duels SET expires_at=3000000000")
  db.execute("DELETE FROM practice_duels")
  self.assertEqual(db.execute("SELECT * FROM bids").fetchall(),before)
