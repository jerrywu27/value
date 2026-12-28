-- Firsthand lifestyle notes are not listings, estimates, verified reviews, or purchases.
CREATE TABLE life_notes(
 id TEXT PRIMARY KEY, attempt TEXT UNIQUE NOT NULL, owner_hash TEXT NOT NULL,
 topic TEXT NOT NULL, lane TEXT NOT NULL CHECK(lane IN ('eat','roam','play')),
 title TEXT NOT NULL, story TEXT NOT NULL, tip TEXT NOT NULL DEFAULT '',
 photo_key TEXT, photo_alt TEXT NOT NULL DEFAULT '', mood TEXT NOT NULL CHECK(mood IN ('again','twist','skip')),
 state TEXT NOT NULL DEFAULT 'visible' CHECK(state IN ('visible','hidden','withdrawn')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX life_notes_recent ON life_notes(created_at DESC,id DESC) WHERE state='visible';
CREATE INDEX life_notes_lane ON life_notes(lane,created_at DESC,id DESC) WHERE state='visible';
CREATE INDEX life_notes_topic ON life_notes(topic,created_at DESC,id DESC) WHERE state='visible';
CREATE INDEX life_notes_owner ON life_notes(owner_hash,created_at DESC,id DESC);
CREATE TABLE life_flags(id TEXT PRIMARY KEY, note_id TEXT NOT NULL REFERENCES life_notes(id), reporter_hash TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','dismissed','hidden')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(note_id,reporter_hash));
CREATE INDEX life_flags_queue ON life_flags(status,created_at,id);
