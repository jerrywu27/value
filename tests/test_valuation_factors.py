import sqlite3,unittest,pathlib
class ValuationFactorPrivacy(unittest.TestCase):
 def test_frozen_cohort_and_revocation_are_database_constraints(self):
  db=sqlite3.connect(":memory:");db.execute("PRAGMA foreign_keys=ON")
  for f in sorted((pathlib.Path(__file__).resolve().parents[1]/"migrations").glob("*.sql")):db.executescript(f.read_text())
  db.execute("INSERT INTO posts(id,title,category,currency,ask,ask_minor) VALUES('p','Example','闲置好物','CNY',100,10000)")
  for i in range(13):db.execute("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,'p',?,100,10000)",('b'+str(i),'v'+str(i)))
  db.execute("INSERT INTO blind_estimate_notes(bid_id,context_version,basis,low_minor,high_minor) SELECT 'b0',0,'spec',1,20000 WHERE 0") # no retroactive notes
  def signal(i,version=0,factor='condition'):
   db.execute("INSERT INTO valuation_factors(bid_id,post_id,context_version,factor,gap) VALUES(?,'p',?,?, 'proof')",('b'+str(i),version,factor))
  with self.assertRaises(sqlite3.IntegrityError):signal(0,factor='scope')
  with self.assertRaises(sqlite3.IntegrityError):signal(0,version=1)
  for i in range(11):signal(i)
  self.assertEqual(db.execute("SELECT COUNT(*) FROM valuation_factor_publications").fetchone()[0],0)
  signal(11);self.assertEqual(db.execute("SELECT cutoff_seq,revoked FROM valuation_factor_publications").fetchone(),(12,0))
  with self.assertRaises(sqlite3.IntegrityError):signal(12)
  db.execute("DELETE FROM valuation_factors WHERE bid_id='b0'")
  self.assertEqual(db.execute("SELECT revoked FROM valuation_factor_publications").fetchone()[0],1)
  with self.assertRaises(sqlite3.IntegrityError):signal(12)
  self.assertEqual(db.execute("SELECT COUNT(*) FROM bids").fetchone()[0],13)
  db.execute("UPDATE posts SET title='Modified' WHERE id='p'")
  signal(12,1);self.assertEqual(db.execute("SELECT COUNT(*) FROM valuation_factor_publications").fetchone()[0],1)
