-- Private, self-directed observation records. No new event tracking or deal data.
CREATE TABLE creator_experiments (
 id TEXT PRIMARY KEY NOT NULL,
 post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
 action TEXT NOT NULL CHECK(action IN ('title','evidence','gallery','intake')),
 days INTEGER NOT NULL CHECK(days IN (7,14)),
 state TEXT NOT NULL DEFAULT 'observing' CHECK(state IN ('observing','completed','cancelled','interrupted')),
 started_at INTEGER NOT NULL CHECK(started_at>0),
 baseline_full INTEGER NOT NULL CHECK(baseline_full IN (0,1)),
 baseline_views INTEGER NOT NULL CHECK(baseline_views>=0),
 baseline_bids INTEGER NOT NULL CHECK(baseline_bids>=0),
 start_context INTEGER NOT NULL CHECK(start_context>=0),
 start_intake TEXT,
 finished_at INTEGER,
 follow_views INTEGER,
 follow_bids INTEGER,
 additional_change INTEGER CHECK(additional_change IN (0,1)),
 CHECK((state='observing' AND finished_at IS NULL) OR (state<>'observing' AND finished_at IS NOT NULL)),
 CHECK((state='completed' AND follow_views IS NOT NULL AND follow_views>=0 AND follow_bids IS NOT NULL AND follow_bids>=0 AND additional_change IS NOT NULL AND finished_at>=started_at+days*86400)
    OR (state<>'completed' AND follow_views IS NULL AND follow_bids IS NULL AND additional_change IS NULL))
);
CREATE UNIQUE INDEX creator_experiment_active ON creator_experiments(post_id) WHERE state='observing';
CREATE INDEX creator_experiment_recent ON creator_experiments(post_id,started_at DESC,id DESC);
CREATE TRIGGER creator_experiment_terminal BEFORE UPDATE ON creator_experiments WHEN OLD.state<>'observing' BEGIN SELECT RAISE(ABORT,'EXPERIMENT_TERMINAL'); END;
CREATE TRIGGER creator_experiment_limit BEFORE INSERT ON creator_experiments
WHEN (SELECT COUNT(*) FROM creator_experiments WHERE post_id=NEW.post_id)>=20
BEGIN SELECT RAISE(ABORT,'EXPERIMENT_LIMIT'); END;
CREATE TRIGGER creator_experiment_interruption AFTER UPDATE OF status ON posts
WHEN OLD.status='active' AND NEW.status<>'active'
BEGIN UPDATE creator_experiments SET state='interrupted',finished_at=unixepoch() WHERE post_id=NEW.id AND state='observing'; END;
