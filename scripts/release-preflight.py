#!/usr/bin/env python3
"""Read-only source snapshot, disposable migration rehearsal. Never connect to Cloudflare."""
import argparse
from contextlib import closing
import hashlib
import json
import pathlib
import sqlite3
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
MIGRATIONS = sorted((ROOT / "migrations").glob("*.sql"))
NAMES = [p.name for p in MIGRATIONS]
BASELINE = json.loads((ROOT / "scripts/legacy-baseline.json").read_text())


def qi(name):
    return '"' + name.replace('"', '""') + '"'


def objects(db):
    return {(kind, name): (table, " ".join((sql or "").split()))
            for kind, name, table, sql in db.execute(
                "SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' "
                "AND type IN ('table','index','trigger')")}


def columns(db, name):
    return [r[1] for r in db.execute("PRAGMA table_info(" + qi(name) + ")")]


def migrate(db, files):
    db.execute("PRAGMA foreign_keys=ON")
    for f in files:
        db.executescript(f.read_text(encoding="utf8"))


def signature(db, query):
    digest = hashlib.sha256()
    count = 0
    for row in db.execute(query):
        # Never output row values or the fingerprint of private content.
        digest.update(json.dumps(row, ensure_ascii=False, default=lambda x: {"bytes": bytes(x).hex()}).encode("utf8"))
        digest.update(b"\n")
        count += 1
    return count, digest.digest()


def stable_query(table, fields, condition=""):
    return "SELECT " + ",".join(fields) + " FROM " + qi(table) + condition + " ORDER BY " + ",".join(
        str(i + 1) for i in range(len(fields)))


def snapshots(db):
    tables = {name for (kind, name) in objects(db) if kind == "table"}
    mappings = {}
    for table in sorted(tables - {"d1_migrations", "preview_history"}):
        if table in ["posts", "bids", "post_views"]:
            continue
        mappings[table] = columns(db, table)
    return mappings


def core_queries(db):
    result = {}
    if "id" in columns(db, "posts"):
        c = columns(db, "posts")
        currency = "currency" if "currency" in c else "'CNY'"
        money = "ask_minor" if "ask_minor" in c else "ask * CASE WHEN "+currency+"='JPY' THEN 1 ELSE 100 END"
        result["posts"] = stable_query("posts", ["id","title","category","ask","views","votes","status","created_at",currency,money])
    if "id" in columns(db, "bids"):
        c = columns(db, "bids")
        voter = "COALESCE(voter_id,visitor_id)" if "visitor_id" in c and "voter_id" in c else ("visitor_id" if "visitor_id" in c else "voter_id")
        currency="(SELECT currency FROM posts WHERE posts.id=bids.post_id)" if "currency" in columns(db,"posts") else "'CNY'"
        amount="amount_minor" if "amount_minor" in c else "amount * CASE WHEN "+currency+"='JPY' THEN 1 ELSE 100 END"
        result["bids"] = stable_query("bids", ["id","post_id",voter,"amount","created_at",amount])
    c=columns(db,"post_views")
    if "post_id" in c:
        result["post_views"]=stable_query("post_views",["post_id","viewer_id","viewed_at"] if "viewer_id" in c else
            ["post_id","visitor_id","CAST(strftime('%s',created_at) AS INTEGER)*1000"])
    return result


def rehearsal(path, ledger_path=None):
    report={"scope":"offline snapshot only","sourceReadOnly":True,"productionAuthorized":False,
            "baselineCommit":BASELINE["commit"],"status":"blocked","blockers":[]}
    def fail(reason):
        report["blockers"].append(reason)
        return report
    if any(hashlib.sha256((ROOT/"migrations"/name).read_bytes()).hexdigest()!=sha for name,sha in BASELINE["migrations"].items()):
        return fail("baseline_migration_changed")
    try:
        with closing(sqlite3.connect(pathlib.Path(path).resolve().as_uri()+"?mode=ro",uri=True)) as source:
            source.execute("PRAGMA query_only=ON")
            existing=objects(source)
            if ("table","d1_migrations") in existing:
                applied=[r[0] for r in source.execute("SELECT name FROM d1_migrations ORDER BY id")]
                report["ledgerSource"]="snapshot"
            elif ledger_path:
                applied=[x.strip() for x in pathlib.Path(ledger_path).read_text().splitlines() if x.strip()]
                report["ledgerSource"]="operator_verified_file"
            else:
                return fail("missing_migration_ledger")
            if len(applied)<3 or applied!=NAMES[:len(applied)]:
                return fail("unknown_or_non_prefix_ledger")
            report["appliedCount"]=len(applied)
            report["pending"]=NAMES[len(applied):]
            with closing(sqlite3.connect(":memory:")) as expected:
                migrate(expected,MIGRATIONS[:len(applied)])
                wanted=objects(expected)
            # Unknown app modifications require review, not guesses or repairs.
            differences=[name for (kind,name),value in wanted.items() if existing.get((kind,name))!=value]
            app_tables={name for (kind,name) in wanted if kind=="table"}
            differences+= [name for (kind,name),(table,sql) in existing.items()
                           if kind in ("index","trigger") and table in app_tables and (kind,name) not in wanted]
            if differences:
                report["schemaDrift"]=sorted(set(differences))
                return fail("schema_does_not_match_ledger")
            report["foreignKeyIssues"]=sum(1 for _ in source.execute("PRAGMA foreign_key_check"))
            if report["foreignKeyIssues"]:
                return fail("source_foreign_key_issues")
            if len(applied)<4:
                dup=source.execute("SELECT COUNT(*) FROM (SELECT 1 FROM bids GROUP BY post_id,COALESCE(voter_id,visitor_id) HAVING COUNT(*)>1)").fetchone()[0]
                if dup:
                    report["canonicalIdentityConflicts"]=dup
                    return fail("legacy_canonical_identity_collision")
                bad=source.execute("SELECT COUNT(*) FROM post_views WHERE strftime('%s',created_at) IS NULL").fetchone()[0]
                if bad:
                    report["invalidLegacyViewTimes"]=bad
                    return fail("legacy_view_timestamp_invalid")
            if source.execute("PRAGMA quick_check").fetchone()[0]!="ok":
                return fail("source_integrity_failed")
            if len(applied)>=10 and (source.execute("SELECT EXISTS(SELECT 1 FROM posts WHERE ask_minor IS NULL)").fetchone()[0]
                    or source.execute("SELECT EXISTS(SELECT 1 FROM bids WHERE amount_minor IS NULL)").fetchone()[0]):
                return fail("missing_exact_minor_amount")
            before_queries=core_queries(source)
            raw_core_columns={}
            for table in ("posts","bids"):
                core=columns(source,table)
                # Preserve ownership, media, evidence, receipts and other
                # already-existing columns as well as normalized core data.
                skip={"id","post_id","voter_id","visitor_id","amount","created_at","amount_minor"} if table=="bids" else {"id","title","category","ask","views","votes","status","created_at","currency","ask_minor"}
                extra=[qi(c) for c in core if c not in skip]
                if extra:
                    fields=[qi("id"),*extra]
                    raw_core_columns[table]=fields
                    before_queries[table+"_existing_fields"]=stable_query(table,fields)

            other=snapshots(source)
            # The documented 0036 notification deduplication intentionally
            # retains the earliest ID of each unread per-post comment group.
            for table,fields in other.items():
                if table not in app_tables:
                    continue
                condition=""
                if table=="creator_notifications" and len(applied)<36:
                    condition=(" WHERE NOT (type='new_comment' AND read_at IS NULL AND post_id IS NOT NULL "
                     "AND id NOT IN (SELECT MIN(id) FROM creator_notifications WHERE type='new_comment' "
                     "AND read_at IS NULL AND post_id IS NOT NULL GROUP BY owner_hash,post_id))")
                before_queries[table]=stable_query(table,[qi(c) for c in fields],condition)
            pre={table:signature(source,query) for table,query in before_queries.items()}
            with tempfile.TemporaryDirectory(prefix="worther-offline-") as temp, closing(sqlite3.connect(pathlib.Path(temp)/"rehearsal.sqlite")) as copy:
                source.backup(copy)
                try:
                    migrate(copy,MIGRATIONS[len(applied):])
                except sqlite3.Error as e:
                    report["migrationErrorClass"]=type(e).__name__
                    return fail("migration_copy_failed")
                after_queries=core_queries(copy)
                for table,fields in raw_core_columns.items():
                    after_queries[table+"_existing_fields"]=stable_query(table,fields)
                for table,fields in other.items():
                    if table in pre:
                        after_queries[table]=stable_query(table,[qi(c) for c in fields])
                post={table:signature(copy,query) for table,query in after_queries.items()}
                preservation={table:pre[table]==post[table] for table in pre}
                report["preserved"]=preservation
                report["postMigrationForeignKeyIssues"]=sum(1 for _ in copy.execute("PRAGMA foreign_key_check"))
                report["integrityOk"]=copy.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
                # Verify the resulting application structure too, not just row count.
                with closing(sqlite3.connect(":memory:")) as final:
                    migrate(final,MIGRATIONS)
                    final_objects=objects(final)
                post_objects=objects(copy)
                report["targetSchemaOk"]=all(post_objects.get(k)==v for k,v in final_objects.items())
                if not all(preservation.values()) or report["postMigrationForeignKeyIssues"] or not report["integrityOk"] or not report["targetSchemaOk"]:
                    return fail("post_upgrade_invariant_failed")
                report["status"]="rehearsed"
                report["targetMigrations"]=len(MIGRATIONS)
                return report
    except (sqlite3.Error,OSError,ValueError) as e:
        report["errorClass"]=type(e).__name__
        return fail("snapshot_unreadable_or_incompatible")


def cli():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot",help="An explicitly authorized local SQLite COPY (not a live service)")
    parser.add_argument("--ledger-file",help="Verified ordered migration names, one per line, only if missing from export")
    args=parser.parse_args()
    report=rehearsal(args.snapshot,args.ledger_file)
    print(json.dumps(report,ensure_ascii=False,indent=2))
    return 0 if report["status"]=="rehearsed" else 2


if __name__=="__main__":
    raise SystemExit(cli())
