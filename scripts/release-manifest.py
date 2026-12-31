#!/usr/bin/env python3
"""Generate application schema manifest from all repository SQL migrations."""
import json
import pathlib
import sqlite3
ROOT=pathlib.Path(__file__).resolve().parents[1]
files=sorted((ROOT/"migrations").glob("*.sql"))
db=sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
for path in files:
    db.executescript(path.read_text(encoding="utf8"))
value={"migrations":[p.name for p in files],"tables":{},"indexes":[],"triggers":[]}
for kind,name in db.execute("SELECT type,name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND type IN ('table','index','trigger') ORDER BY type,name"):
    if kind=="table":
        value["tables"][name]=[row[1] for row in db.execute('PRAGMA table_info("'+name.replace('"','""')+'")')]
    elif kind=="index":
        value["indexes"].append(name)
    else:
        value["triggers"].append(name)
print("// Generated from repository migrations. Regenerate and test when adding a migration.")
print("export default "+json.dumps(value,ensure_ascii=False,indent=2)+";")
