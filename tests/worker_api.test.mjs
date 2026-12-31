import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function sha256ForTest(value){const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");}
const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const worker = (await import("../src/index.js")).default;

class FakeD1 {
  constructor() {
    this.posts = new Map();
    this.postMedia = new Map();
    this.mediaDeletions = new Map();
    this.creatorProfiles = new Map();
    this.creatorFollows = new Map();
    this.savedPosts = new Map();
    this.bids = [];
    this.views = new Set();
    this.limits = new Map();
    this.reports = new Set();
    this.reportRows = new Map();
    this.commentReportRows = new Map();
    this.commentReports = new Set();
    this.audit = [];
    this.comments = new Map();
    this.notifications = new Map();
    this.commentReactions = new Set();
    this.failRateLimitCleanup = false;
    this.executedSql = [];
    this.sitemapCountOverrides = {};
    this.failPostMediaBatch = false;
  }

  prepare(sql) {
    const db = this;
    db.executedSql.push(sql);
    let args = [];
    const statement = {
      sql,
      boundArgs: [],
      bind(...values) { args = values; this.boundArgs = values; return this; },
      async first() {
        const q = sql.replace(/\s+/g, " ").trim();
        if (q === "SELECT 1 AS upgraded FROM owner_credentials WHERE owner_hash=?") return null;
        if (q === "SELECT owner_hash FROM owner_credentials WHERE session_hash=? AND session_expires_at>?") return null;
        if (q === "SELECT COUNT(*) AS total FROM posts WHERE status = 'active'") return {total:db.sitemapCountOverrides.posts ?? [...db.posts.values()].filter(post=>post.status==="active").length};
        if (q === "SELECT COUNT(*) AS total FROM creator_profiles WHERE is_public = 1") return {total:db.sitemapCountOverrides.creators ?? [...db.creatorProfiles.values()].filter(profile=>profile.is_public===1).length};
        if (q.includes("SELECT created_at, id FROM posts WHERE status = 'active' ORDER BY created_at DESC, id DESC LIMIT 1")) {
          const latest=[...db.posts.values()].filter(post=>post.status==="active")
            .sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||""))||String(b.id).localeCompare(String(a.id)))[0];
          return latest ? {created_at:latest.created_at,id:latest.id} : null;
        }
        if (q.includes("valuation-report-v1")) {
          const amounts=db.bids.filter(b=>b.post_id===args[0]).map(b=>Number(b.amount_minor)).sort((a,b)=>a-b);
          const n=amounts.length;
          const median=n?(amounts[Math.floor((n-1)/2)]+amounts[Math.floor(n/2)])/2:null;
          const q1=n?amounts[Math.floor((n+3)/4)-1]:null;
          const q3=n?amounts[Math.floor((3*n+3)/4)-1]:null;
          const trimCount=Math.floor(n*0.1);
          const trimmed=amounts.slice(trimCount,n-trimCount);
          const low=q1!==null&&q3!==null?q1-1.5*(q3-q1):null;
          const high=q1!==null&&q3!==null?q3+1.5*(q3-q1):null;
          return {
            votes:n,
            average_minor:n?Math.round(amounts.reduce((sum,v)=>sum+v,0)/n):null,
            median_minor:median===null?null:Math.round(median),
            q1_minor:q1,q3_minor:q3,
            minimum_minor:n?amounts[0]:null,maximum_minor:n?amounts[n-1]:null,
            trimmed_mean_minor:trimmed.length?Math.round(trimmed.reduce((sum,v)=>sum+v,0)/trimmed.length):null,
            outlier_count:n?amounts.filter(v=>v<low||v>high).length:0
          };
        }
        if (q.includes("market-summary-v1")) {
          const currency=args[0], modifier=args[1], bidModifier=args.at(-1), category=args.length===4 ? args[2] : "";
          const cutoff=Date.now()-Math.abs(parseInt(modifier,10))*86400000;
          const bidCutoff=Date.now()-Math.abs(parseInt(bidModifier,10))*86400000;
          const posts=[...db.posts.values()].filter(p=>p.status==="active"&&(p.currency||"CNY")===currency&&Date.parse(p.created_at||"")>=cutoff&&(!category||p.category===category));
          const medians=[];
          for(const post of posts){const values=db.bids.filter(b=>b.post_id===post.id&&Date.parse(b.created_at||"")>=bidCutoff).map(b=>Number(b.amount_minor)).sort((a,b)=>a-b);if(values.length<5)continue;const n=values.length;medians.push({votes:n,median:(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2});}
          medians.sort((a,b)=>a.median-b.median);const n=medians.length;
          return {mature_posts:n,eligible_posts:posts.length,quote_count:medians.reduce((sum,item)=>sum+item.votes,0),average_post_median_minor:n>=3?Math.round(medians.reduce((sum,item)=>sum+item.median,0)/n):null,market_median_minor:n>=3?Math.round((medians[Math.floor((n-1)/2)].median+medians[Math.floor(n/2)].median)/2):null};
        }
        if (q.includes("SELECT public_id, owner_hash FROM creator_profiles WHERE public_id = ? AND is_public = 1")) { const p=[...db.creatorProfiles.values()].find(x=>x.public_id===args[0]&&x.is_public===1); return p?{public_id:p.public_id,owner_hash:p.owner_hash}:null; }
        if (q.includes("SELECT COUNT(*) AS total, COALESCE(SUM(views), 0) AS views FROM posts WHERE owner_hash = ? AND status = 'active'")) { const owned=[...db.posts.values()].filter(post=>post.owner_hash===args[0]&&post.status==="active"); return {total:owned.length,views:owned.reduce((sum,post)=>sum+Number(post.views||0),0)}; }
        if (q.includes("SELECT COUNT(*) AS total FROM creator_follows WHERE creator_public_id = ?")) return {total:[...db.creatorFollows.values()].filter(row=>row.creator_public_id===args[0]).length};
        if (q.includes("SELECT 1 AS followed FROM creator_follows WHERE follower_hash = ? AND creator_public_id = ?")) return db.creatorFollows.has(args[0]+":"+args[1])?{followed:1}:null;
        if (q.includes("SELECT public_id, display_name, bio, is_public, created_at, updated_at FROM creator_profiles WHERE owner_hash = ?")) return db.creatorProfiles.get(args[0]) || null;
        if (q.includes("SELECT public_id, owner_hash, display_name, bio FROM creator_profiles WHERE public_id = ? AND is_public = 1")) { const p=[...db.creatorProfiles.values()].find(x=>x.public_id===args[0]&&x.is_public===1); return p?{...p}:null; }
        if (q.includes("INSERT INTO creator_profiles")) { const [ownerHash,publicId,displayName,bio,isPublic]=args,old=db.creatorProfiles.get(ownerHash); const p={owner_hash:ownerHash,public_id:old?.public_id||publicId,display_name:displayName,bio,is_public:isPublic,created_at:old?.created_at||"2026-12-20 00:00:00",updated_at:"2026-12-20 00:00:00"};db.creatorProfiles.set(ownerHash,p);return {...p}; }
        if (q.includes("SELECT id, owner_hash FROM posts WHERE id = ? AND status = 'active'")) {
          const post = db.posts.get(args[0]);
          return post && post.status === "active" ? {id:post.id, owner_hash:post.owner_hash || null} : null;
        }
        if (q.includes("SELECT id FROM posts WHERE id = ? AND status = 'active'")) {
          const post = db.posts.get(args[0]);
          return post && post.status === "active" ? {id:post.id} : null;
        }
        if (q.includes("SELECT id, read_at FROM creator_notifications WHERE id = ? AND owner_hash = ?")) {
          const row=db.notifications.get(args[0]);
          return row&&row.owner_hash===args[1]?{id:args[0],read_at:row.read_at||null}:null;
        }
        if (q.includes("SELECT COUNT(*) AS total FROM creator_notifications WHERE owner_hash = ? AND read_at IS NULL")) {
          return {total:[...db.notifications.values()].filter(row=>row.owner_hash===args[0]&&row.read_at===null).length};
        }
        if (q.includes("SELECT COUNT(*) AS total FROM saved_posts WHERE owner_hash = ?")) {
          return {total:[...db.savedPosts.values()].filter(row=>row.owner_hash===args[0]).length};
        }
        if (q.includes("SELECT 1 AS deleting FROM media_deletions WHERE media_key = ?")) return db.mediaDeletions.has(args[0]) ? {deleting:1} : null;
        if (q.includes("SELECT owner_hash FROM media_deletions WHERE media_key = ?")) {
          const row=db.mediaDeletions.get(args[0]);
          return row ? {owner_hash:row.owner_hash} : null;
        }
        if (q.includes("AS referenced") && q.includes("FROM post_media")) {
          const key = args[0];
          const referenced = [...db.posts.values()].some(post => post.image_key === key) || [...db.postMedia.values()].some(row => row.media_key === key);
          return {referenced:referenced ? 1 : 0};
        }
        if (q.includes("SELECT 1 AS ok")) {
          if (db.failHealthCheck) throw new Error("private database diagnostic");
          return { ok: 1 };
        }
        if (q.includes("FROM posts p") && q.includes("LEFT JOIN creator_profiles cp") && q.includes("WHERE p.id = ? AND p.status = 'active'")) {
          const post=db.posts.get(args[0]);
          if(!post || post.status!=="active")return null;
          const amounts=db.bids.filter(b=>b.post_id===post.id).map(b=>b.amount_minor).sort((a,b)=>a-b);
          const n=amounts.length, median=n?(amounts[Math.floor((n-1)/2)]+amounts[Math.floor(n/2)])/2:null;
          const profile=[...db.creatorProfiles.values()].find(p=>p.owner_hash===post.owner_hash&&p.is_public===1);
          const viewerHasEstimated=Boolean(args[1]&&db.bids.some(bid=>bid.post_id===post.id&&bid.voter_id===args[1]));
          return {id:post.id,title:post.title,category:post.category,ask_minor:post.ask_minor??null,currency:post.currency||"CNY",views:post.views||0,votes:n,
            average_minor:n?Math.round(amounts.reduce((a,b)=>a+b,0)/n):null,median_minor:n?Math.round(median):null,minimum_minor:n?amounts[0]:null,maximum_minor:n?amounts[n-1]:null,
            creator_public_id:profile?.public_id||null,creator_name:profile?.display_name||null,viewer_has_estimated:viewerHasEstimated?1:0,owner_hash:post.owner_hash||null};
        }

        if (q.includes("SELECT COUNT(*) AS total") && q.includes("FROM posts p")) {
          let cursor = 0, query = "", category = "", currency = "", snapshotCreatedAt = "", snapshotId = "";
          if (sql.includes("p.created_at < ?")) {
            snapshotCreatedAt = args[cursor++];
            cursor++;
            snapshotId = args[cursor++];
          }
          if (sql.includes("instr(lower(p.title)")) { query = args[cursor] || ""; cursor += 3; }
          if (sql.includes("p.category = ?")) category = args[cursor++] || "";
          if (sql.includes("p.currency = ?")) currency = args[cursor++] || "";
          const reveal = sql.includes("(SELECT COUNT(*) FROM bids vote_filter WHERE vote_filter.post_id = p.id) >= 5") ? "revealed" :
            sql.includes("(SELECT COUNT(*) FROM bids vote_filter WHERE vote_filter.post_id = p.id) < 5") ? "waiting" : "all";
          const matches = [...db.posts.values()].filter(p => {
            if (p.status !== "active") return false;
            if (snapshotCreatedAt && !(String(p.created_at||"") < snapshotCreatedAt ||
                (String(p.created_at||"") === snapshotCreatedAt && String(p.id) <= snapshotId))) return false;
            const text = [p.title,p.category,p.currency || "CNY"].join(" ").toLowerCase();
            if (query && !text.includes(query.toLowerCase())) return false;
            if (category && p.category !== category) return false;
            if (currency && (p.currency || "CNY") !== currency) return false;
            const votes = db.bids.filter(b => b.post_id === p.id).length;
            if (reveal === "revealed" && votes < 5) return false;
            if (reveal === "waiting" && votes >= 5) return false;
            return true;
          });
          return {total:matches.length};
        }

        if (q.includes("AS estimates") && q.includes("FROM posts p WHERE p.owner_hash = ?")) {
          const owned = [...db.posts.values()].filter(post => post.owner_hash === args[0]);
          return {
            posts: owned.length,
            views: owned.reduce((sum, post) => sum + Number(post.views || 0), 0),
            estimates: owned.reduce((sum, post) => sum + db.bids.filter(bid => bid.post_id === post.id).length, 0),
            revealed: owned.filter(post => db.bids.filter(bid => bid.post_id === post.id).length >= 5).length
          };
        }
        if (q.includes("SELECT COUNT(*) AS total FROM posts WHERE owner_hash = ?")) {
          return {total:[...db.posts.values()].filter(post => post.owner_hash === args[0]).length};
        }
        if (q.includes("INSERT INTO api_rate_limits")) {
          const key = `${args[0]}:${args[1]}`;
          const count = (db.limits.get(key) || 0) + 1;
          db.limits.set(key, count);
          return { request_count: count };
        }
        if (q.includes("SELECT c.id, c.post_id FROM post_comments c")) {
          const comment = db.comments.get(args[0]);
          const post = comment && db.posts.get(comment.post_id);
          return comment?.status === "visible" && post?.status === "active"
            ? {id:comment.id, post_id:comment.post_id} : null;
        }
        if (q.includes("SELECT id, comment_id, post_id, status FROM comment_reports")) {
          return db.commentReportRows.get(args[0]) || null;
        }
        if (q.includes("SELECT c.id FROM post_comments c")) {
          const comment = db.comments.get(args[0]);
          const post = comment && db.posts.get(comment.post_id);
          return comment?.status === "visible" && post?.status === "active" ? {id:comment.id} : null;
        }
        if (q.includes("SELECT COUNT(*) AS total FROM comment_reactions")) {
          return {total:[...db.commentReactions].filter(key => key.startsWith(args[0] + ":")).length};
        }
        if (q.includes("SELECT COUNT(*) AS total FROM post_comments")) {
          return {total:[...db.comments.values()].filter(row => row.post_id === args[0] && row.status === "visible").length};
        }
        if (q.includes("SELECT id, parent_id FROM post_comments")) {
          const comment = db.comments.get(args[0]);
          return comment && comment.post_id === args[1] && comment.status === "visible"
            ? { id:comment.id, parent_id:comment.parent_id } : null;
        }
        if (q.includes("SELECT id, post_id, status FROM post_reports")) {
          const report = db.reportRows.get(args[0]);
          return report ? { ...report } : null;
        }
        if (q.includes("SELECT id FROM posts WHERE id = ? AND status = 'active'")) {
          const post = db.posts.get(args[0]);
          return post?.status === "active" ? {id:post.id} : null;
        }
        if (q.includes("SELECT id, title, category FROM posts")) {
          const post = db.posts.get(args[0]);
          return post?.status === "active"
            ? { id:post.id, title:post.title, category:post.category }
            : null;
        }
        if (q.includes("SELECT id, status, currency FROM posts WHERE id = ?")) {
          const post = db.posts.get(args[0]);
          return post ? { id:post.id, status:post.status, currency:post.currency || "CNY" } : null;
        }
        if (q.includes("SELECT id, status, currency, category, owner_hash FROM posts") || q.includes("SELECT id, status, currency, category FROM posts")) {
          const post = db.posts.get(args[0]);
          return post ? { id: post.id, status: post.status, currency:post.currency || "CNY", category:post.category, owner_hash:post.owner_hash || null } : null;
        }
        if (q.includes("SELECT id, status FROM posts")) {
          const post = db.posts.get(args[0]);
          return post ? { id: post.id, status: post.status } : null;
        }
        if (q.includes("valuation-market-snapshot-v1")) {
          const [category,currency,excludeId,excludeOwnerHash,minVotes]=args;
          const cutoff=Date.now()-90*86400000;
          const eligible=[];
          for(const post of db.posts.values()){
            if(post.id===excludeId||(post.owner_hash||"")===excludeOwnerHash||post.status!=="active"||post.category!==category||(post.currency||"CNY")!==currency)continue;
            const created=Date.parse(post.created_at||"");
            if(Number.isFinite(created)&&created<cutoff)continue;
            const values=db.bids.filter(b=>{
              if(b.post_id!==post.id)return false;
              const createdAt=Date.parse(b.created_at||"");
              return !Number.isFinite(createdAt)||createdAt>=cutoff;
            }).map(b=>Number(b.amount_minor)).sort((a,b)=>a-b);
            if(values.length<Number(minVotes))continue;
            const n=values.length;
            eligible.push({votes:n,median:(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2});
          }
          const medians=eligible.map(row=>row.median).sort((a,b)=>a-b),n=medians.length;
          return {mature_posts:n,quote_count:eligible.reduce((sum,row)=>sum+row.votes,0),market_median_minor:n>=3?(medians[Math.floor((n-1)/2)]+medians[Math.floor(n/2)])/2:null};
        }
        if (q.includes("SELECT COUNT(*) AS votes, ROUND(AVG(amount_minor)) AS average_minor")) {
          const bids = db.bids.filter(b => b.post_id === args[0]);
          return {
            votes: bids.length,
            average_minor: bids.length ? Math.round(bids.reduce((sum, b) => sum + b.amount_minor, 0) / bids.length) : null
          };
        }
        throw new Error("Unexpected first SQL: " + q);
      },
      async all() {
        if (sql.includes("SELECT comment_id FROM comment_reports WHERE reporter_hash = ? AND comment_id IN (")) {
          const reporterHash = args[0];
          const ids = new Set(args.slice(1));
          return {results:[...db.commentReportRows.values()]
            .filter(row => row.reporter_hash === reporterHash && ids.has(row.comment_id))
            .map(row => ({comment_id:row.comment_id}))};
        }
        if (sql.includes("SELECT media_key AS media_key FROM post_media") && sql.includes("UNION")) {
          const keys = new Set(args);
          const used = [];
          for (const key of keys) {
            if ([...db.postMedia.values()].some(row => row.media_key === key) || [...db.posts.values()].some(post => post.image_key === key)) {
              used.push({ media_key: key });
            }
          }
          return { results: used };
        }
        if (sql.includes("SELECT media_key FROM media_deletions WHERE media_key IN (")) {
          const keys = new Set(args);
          return {results:[...db.mediaDeletions.values()].filter(row=>keys.has(row.media_key)).map(row=>({media_key:row.media_key}))};
        }
        if (sql.includes("SELECT c.id, c.status FROM post_comments c INNER JOIN posts p") && sql.includes("c.id IN (")) {
          const ownerHash = args[0];
          return {results:args.slice(1).flatMap(id => {
            const comment = db.comments.get(id);
            const post = comment && db.posts.get(comment.post_id);
            return comment && post?.owner_hash === ownerHash ? [{id:comment.id,status:comment.status}] : [];
          })};
        }
        if (sql.includes("creator-analytics-category-performance-v1")) {
          const owned=[...db.posts.values()].filter(post=>post.owner_hash===args[0]);
          const groups=new Map();
          for(const post of owned){
            const row=groups.get(post.category)||{category:post.category,posts:0,views:0,estimates:0,active:0};
            row.posts++;row.views+=Number(post.views||0);
            row.estimates+=db.bids.filter(bid=>bid.post_id===post.id).length;
            if(post.status==="active")row.active++;
            groups.set(post.category,row);
          }
          return {results:[...groups.values()].sort((a,b)=>b.estimates-a.estimates||b.views-a.views||String(a.category).localeCompare(String(b.category))).slice(0,10)};
        }
        if (sql.includes("follow-suggestions-v1")) {
          const ownerHash=args[0];
          const followed=new Set([...db.creatorFollows.values()].filter(row=>row.follower_hash===ownerHash).map(row=>row.creator_public_id));
          const suggestions=[];
          for(const profile of db.creatorProfiles.values()){
            if(profile.is_public!==1||profile.owner_hash===ownerHash||followed.has(profile.public_id))continue;
            const active=[...db.posts.values()].filter(post=>post.owner_hash===profile.owner_hash&&post.status==="active");
            if(!active.length)continue;
            const categories=new Map();
            for(const post of active){const row=categories.get(post.category)||{count:0,latest:""};row.count++;row.latest=String(post.created_at||"")>row.latest?String(post.created_at||""):row.latest;categories.set(post.category,row);}
            const topCategory=[...categories.entries()].sort((a,b)=>b[1].count-a[1].count||b[1].latest.localeCompare(a[1].latest)||String(a[0]).localeCompare(String(b[0])))[0]?.[0]||null;
            suggestions.push({public_id:profile.public_id,display_name:profile.display_name,bio:profile.bio||"",active_posts:active.length,latest_post:active.map(post=>String(post.created_at||"")).sort().at(-1)||"",top_category:topCategory});
          }
          suggestions.sort((a,b)=>b.latest_post.localeCompare(a.latest_post)||b.active_posts-a.active_posts||a.public_id.localeCompare(b.public_id));
          return {results:suggestions.slice(0,40)};
        }
        if (sql.includes("FROM creator_follows f") && sql.includes("CROSS JOIN posts p")) {
          const profiles=[...db.creatorFollows.values()].filter(x=>x.follower_hash===args[0]&&!x.muted_at).map(x=>[...db.creatorProfiles.values()].find(p=>p.public_id===x.creator_public_id&&p.is_public===1)).filter(Boolean);
          const rows=[];for(const profile of profiles)for(const post of db.posts.values()){if(post.owner_hash!==profile.owner_hash||post.status!=="active")continue;const amounts=db.bids.filter(b=>b.post_id===post.id).map(b=>Number(b.amount_minor)).sort((a,b)=>a-b);rows.push({id:post.id,title:post.title,category:post.category,currency:post.currency||"CNY",views:post.views||0,image_key:post.image_key||null,created_at:post.created_at||null,creator_public_id:profile.public_id,creator_name:profile.display_name,votes:amounts.length,average_minor:amounts.length?Math.round(amounts.reduce((a,b)=>a+b,0)/amounts.length):null,minimum_minor:amounts.length?amounts[0]:null,maximum_minor:amounts.length?amounts[amounts.length-1]:null,ask_minor:post.ask_minor??null});}
          rows.sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||""))||String(b.id).localeCompare(String(a.id)));
          const hasCursor=args.length===5, cursorTime=hasCursor?args[1]:null, cursorId=hasCursor?args[3]:null, offset=hasCursor?Number(args[4]||0):Number(args[1]||0);
          const filtered=hasCursor?rows.filter(row=>String(row.created_at)<cursorTime||(String(row.created_at)===cursorTime&&String(row.id)<cursorId)):rows;
          return {results:filtered.slice(offset,offset+31)};
        }
        if (sql.includes("FROM creator_follows f INNER JOIN creator_profiles p")) {
          return {results:[...db.creatorFollows.values()].filter(row=>row.follower_hash===args[0]).map(row=>[...db.creatorProfiles.values()].find(p=>p.public_id===row.creator_public_id&&p.is_public===1)).filter(Boolean).map(p=>{const follow=db.creatorFollows.get(args[0]+":"+p.public_id);return {public_id:p.public_id,display_name:p.display_name,bio:p.bio||"",muted_at:follow?.muted_at||null};})};
        }
        if (sql.includes("FROM saved_posts s INNER JOIN posts p")) {
          const ownerHash = args[0];
          return {results:[...db.savedPosts.values()].filter(row => row.owner_hash === ownerHash && db.posts.get(row.post_id)?.status === "active")
            .sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)) || String(b.post_id).localeCompare(String(a.post_id)))
            .slice(0,30).map(row=>({post_id:row.post_id}))};
        }
        if (sql.includes("SELECT p.id, p.title, p.category, p.currency, p.views, p.image_key, p.created_at") && sql.includes("FROM posts p WHERE p.owner_hash = ? AND p.status = 'active'")) {
          const ownerHash=args[0],hasCursor=sql.includes("p.created_at < ?"),cursorTime=hasCursor?args[1]:"",cursorId=hasCursor?args[3]:"";
          let rows=[...db.posts.values()].filter(p=>p.owner_hash===ownerHash&&p.status==="active");
          rows.sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||""))||String(b.id).localeCompare(String(a.id)));
          if(hasCursor)rows=rows.filter(p=>String(p.created_at)<cursorTime||(String(p.created_at)===cursorTime&&String(p.id)<cursorId));
          return {results:rows.slice(0,31).map(p=>({id:p.id,title:p.title,category:p.category,currency:p.currency||"CNY",views:p.views||0,image_key:p.image_key||null,created_at:p.created_at||null,votes:db.bids.filter(b=>b.post_id===p.id).length}))};
        }
        if (sql.includes("creator-workspace-posts-v1")) {
          const ownerHash = args[0];
          const rows = [...db.posts.values()].filter(post => post.owner_hash === ownerHash)
            .sort((a,b) => String(b.created_at || "").localeCompare(String(a.created_at || "")) || String(b.id).localeCompare(String(a.id)))
            .slice(Number(args[2] || 100) + Number(args[3] || 0) - Number(args[2] || 100), Number(args[3] || 0) + Number(args[2] || 100)).map(post => {
              const values = db.bids.filter(bid => bid.post_id === post.id).map(bid => Number(bid.amount_minor)).sort((a,b) => a-b);
              const n = values.length;
              return {
                id:post.id,title:post.title,category:post.category,currency:post.currency || "CNY",
                status:post.status,views:post.views || 0,votes:n,
                median_minor:n >= 5 ? Math.round((values[Math.floor((n-1)/2)] + values[Math.floor(n/2)]) / 2) : null,
                created_at:post.created_at || null
              };
            });
          return {results:rows};
        }
        if (sql.includes("market-category-v1") || sql.includes("market-trends-v1")) {
          const trend=sql.includes("market-trends-v1");
          const currency=args[0], modifier=args[1];
          const category=args.length===4 ? args[2] : "";
          const bidModifier=args.at(-1);
          const bidCutoff=Date.now()-Math.abs(parseInt(bidModifier,10))*86400000;
          const cutoff=Date.now()-Math.abs(parseInt(modifier,10))*86400000;
          const eligible=[];
          for(const post of db.posts.values()){
            if(post.status!=="active"||(post.currency||"CNY")!==currency||Date.parse(post.created_at||"")<cutoff||(category&&post.category!==category))continue;
            const bids=db.bids.filter(b=>b.post_id===post.id&&Date.parse(b.created_at||"")>=bidCutoff);
            if(!trend){const values=bids.map(b=>Number(b.amount_minor)).sort((a,b)=>a-b);if(values.length>=5){const n=values.length;eligible.push({category:post.category,votes:n,median:(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2});}}
            else {const weeks=new Map();for(const bid of bids){if(!bid.created_at||Date.parse(bid.created_at)<cutoff)continue;const date=new Date(bid.created_at);const week=date.getUTCFullYear()+"-"+String(Math.floor((Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())-Date.UTC(date.getUTCFullYear(),0,1))/604800000)).padStart(2,"0");if(!weeks.has(week))weeks.set(week,[]);weeks.get(week).push(Number(bid.amount_minor));}for(const [week,values] of weeks){if(values.length<5)continue;values.sort((a,b)=>a-b);const n=values.length;eligible.push({category:post.category,week,votes:n,median:(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2});}}
          }
          const grouped=new Map();for(const row of eligible){const key=trend?row.category+"|"+row.week:row.category;if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(row);}
          const results=[];for(const rows of grouped.values()){if(rows.length<3)continue;const medians=rows.map(row=>row.median).sort((a,b)=>a-b);const n=medians.length;results.push(trend?{category:rows[0].category,bucket:rows[0].week,post_count:n,quote_count:rows.reduce((sum,row)=>sum+row.votes,0),median_post_median_minor:Math.round((medians[Math.floor((n-1)/2)]+medians[Math.floor(n/2)])/2)}:{category:rows[0].category,post_count:n,quote_count:rows.reduce((sum,row)=>sum+row.votes,0),average_post_median_minor:Math.round(medians.reduce((a,b)=>a+b,0)/n),median_post_median_minor:Math.round((medians[Math.floor((n-1)/2)]+medians[Math.floor(n/2)])/2)});}
          results.sort((a,b)=>trend?a.bucket.localeCompare(b.bucket):b.post_count-a.post_count);
          return {results};
        }
        if (sql.includes("valuation-history-v1")) {
          const [format,postId,modifier,minVotes]=args;
          const cutoff=Date.now()-Math.abs(parseInt(modifier,10))*86400000;
          const grouped=new Map();
          for (const bid of db.bids.filter(item=>item.post_id===postId && item.created_at && Date.parse(item.created_at)>=cutoff)) {
            const date=new Date(bid.created_at);
            const bucket=format==="%Y-%m-%d" ? date.toISOString().slice(0,10) : date.getUTCFullYear()+"-W"+String(Math.floor((Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())-Date.UTC(date.getUTCFullYear(),0,1))/604800000)).padStart(2,"0");
            if(!grouped.has(bucket))grouped.set(bucket,[]);
            grouped.get(bucket).push(Number(bid.amount_minor));
          }
          const results=[];
          for(const [bucket,values] of grouped){
            if(values.length<Number(minVotes))continue;
            values.sort((a,b)=>a-b);
            const n=values.length;
            results.push({bucket,votes:n,average_minor:Math.round(values.reduce((a,b)=>a+b,0)/n),median_minor:Math.round((values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2)});
          }
          results.sort((a,b)=>a.bucket.localeCompare(b.bucket));
          return {results};
        }
        if (sql.includes("valuation-compare-v1")) {
          const results=[];
          for(const id of args){
            const post=db.posts.get(id);
            if(!post || post.status!=="active")continue;
            const values=db.bids.filter(b=>b.post_id===id).map(b=>Number(b.amount_minor)).sort((a,b)=>a-b);
            const n=values.length;
            results.push({id,title:post.title,category:post.category,currency:post.currency||"CNY",created_at:post.created_at||"",votes:n,average_minor:n?Math.round(values.reduce((a,b)=>a+b,0)/n):null,median_minor:n?Math.round((values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2):null,q1_minor:n?values[Math.floor((n+3)/4)-1]:null,q3_minor:n?values[Math.floor((3*n+3)/4)-1]:null,minimum_minor:n?values[0]:null,maximum_minor:n?values[n-1]:null});
          }
          return {results};
        }
        if (sql.includes("valuation-market-snapshot-v1")) {
          const [category,currency,excludeId,excludeOwnerHash,minVotes]=args;
          const eligible=[];
          for(const post of db.posts.values()){
            if(post.id===excludeId||(post.owner_hash||"")===excludeOwnerHash||post.status!=="active"||post.category!==category||(post.currency||"CNY")!==currency)continue;
            if(Date.parse(post.created_at||"")<Date.now()-90*86400000)continue;
            const values=db.bids.filter(b=>b.post_id===post.id&&b.created_at&&Date.parse(b.created_at)>=Date.now()-90*86400000).map(b=>Number(b.amount_minor)).sort((a,b)=>a-b);
            if(values.length<Number(minVotes))continue;
            eligible.push({votes:values.length,median:(values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2});
          }
          const medians=eligible.map(row=>row.median).sort((a,b)=>a-b),n=medians.length;
          return {mature_posts:n,quote_count:eligible.reduce((sum,row)=>sum+row.votes,0),market_median_minor:n>=3?(medians[Math.floor((n-1)/2)]+medians[Math.floor(n/2)])/2:null};
        }
        if (sql.includes("valuation-comparables-v1")) {
          const [category,currency,excludeId,excludeOwnerHash,minVotes]=args;
          const rows=[];
          for (const post of db.posts.values()) {
            if (post.id===excludeId || (post.owner_hash||"")===excludeOwnerHash || post.status!=="active" || post.category!==category || (post.currency||"CNY")!==currency) continue;
            const amounts=db.bids.filter(b=>b.post_id===post.id).map(b=>Number(b.amount_minor)).sort((a,b)=>a-b);
            if (amounts.length<Number(minVotes)) continue;
            const median=(amounts[Math.floor((amounts.length-1)/2)]+amounts[Math.floor(amounts.length/2)])/2;
            rows.push({id:post.id,title:post.title,votes:amounts.length,median_minor:Math.round(median),created_at:post.created_at||""});
          }
          rows.sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))||b.id.localeCompare(a.id));
          return {results:rows.slice(0,5)};
        }
        if (sql.includes("SELECT id, created_at FROM post_comments")) {
          const postId = args[0], hasCursor = args.length === 4;
          const cursorTime = hasCursor ? args[1] : null, cursorId = hasCursor ? args[3] : null;
          let rows = [...db.comments.values()]
            .filter(row => row.post_id === postId && row.status === "visible" && !row.parent_id);
          if (hasCursor) rows = rows.filter(row => String(row.created_at) < cursorTime || (String(row.created_at) === cursorTime && String(row.id) < cursorId));
          rows.sort((a,b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id.localeCompare(a.id));
          return {results:rows.slice(0,51).map(row=>({id:row.id,created_at:row.created_at}))};
        }
        if (sql.includes("FROM post_comments")) {
          const viewerHash = args[0], authorHash = args[2], postId = args[4];
          let rows = [...db.comments.values()].filter(row => row.post_id === postId && row.status === "visible");
          if (sql.includes("c.id IN (")) {
            const ids = new Set(args.slice(5));
            rows = rows.filter(row => ids.has(row.id) || ids.has(row.parent_id));
            const roots = new Map([...db.comments.values()].filter(row => ids.has(row.id)).map(row=>[row.id,row]));
            rows.sort((a,b) => {
              const ar=roots.get(a.parent_id || a.id), br=roots.get(b.parent_id || b.id);
              return String(ar?.created_at||"").localeCompare(String(br?.created_at||"")) ||
                String(ar?.id||"").localeCompare(String(br?.id||"")) ||
                (a.parent_id ? 1 : 0) - (b.parent_id ? 1 : 0) ||
                String(a.created_at).localeCompare(String(b.created_at)) || a.id.localeCompare(b.id);
            });
          } else {
            const offset = Number(args[5] || 0);
            rows.sort((a,b) => String(b.created_at).localeCompare(String(a.created_at)) || b.id.localeCompare(a.id));
            rows = rows.slice(offset, offset + 50);
          }
          return { results: rows.map(row => ({
            ...row,
            reaction_count:[...db.commentReactions].filter(key => key.startsWith(row.id + ":")).length,
            reacted_by_me:viewerHash && db.commentReactions.has(row.id + ":" + viewerHash) ? 1 : 0,
            authored_by_me:authorHash && row.author_hash === authorHash ? 1 : 0
          })) };
        }
        if (sql.includes("FROM comment_reports r")) {
          const status = args[0], limit = Number(args[1]), offset = Number(args[2]);
          const rows = [...db.commentReportRows.values()].filter(row => row.status === status)
            .sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at))||a.id.localeCompare(b.id))
            .slice(offset,offset+limit).map(row=>({...row,title:db.posts.get(row.post_id)?.title,comment_content:db.comments.get(row.comment_id)?.content}));
          return {results:rows};
        }
        if (sql.includes("FROM admin_audit_log a")) {
          const action = args[0] || "all";
          const limit = Number(args[2] || 100);
          const offset = Number(args[3] || 0);
          const rows = [...db.audit]
            .filter(row => action === "all" || row.action === action)
            .sort((a,b) => String(b.created_at || "").localeCompare(String(a.created_at || "")) || Number(b.id || 0) - Number(a.id || 0));
          return { results: rows.slice(offset, offset + limit).map(row => ({...row})) };
        }
        if (sql.includes("FROM post_reports r")) {
          const offset = Number(args[2] || 0);
          const limit = Number(args[1] || 100);
          const rows = [...db.reportRows.values()]
            .filter(r => r.status === args[0])
            .sort((a,b) => String(a.created_at || "").localeCompare(String(b.created_at || "")) || String(a.id).localeCompare(String(b.id)));
          return { results: rows.slice(offset, offset + limit).map(r => ({...r})) };
        }
        if (/^\s*SELECT id FROM posts WHERE status = 'active'/.test(sql)) {
          const offset=Number(args[0]||0);
          return {results:[...db.posts.values()].filter(post=>post.status==="active")
            .sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||""))||String(b.id).localeCompare(String(a.id)))
            .slice(offset,offset+50000).map(post=>({id:post.id}))};
        }
        if (/^\s*SELECT public_id FROM creator_profiles WHERE is_public = 1/.test(sql)) {
          const offset=Number(args[0]||0);
          return {results:[...db.creatorProfiles.values()].filter(profile=>profile.is_public===1)
            .sort((a,b)=>String(b.updated_at||"").localeCompare(String(a.updated_at||""))||String(b.public_id).localeCompare(String(a.public_id)))
            .slice(offset,offset+50000).map(profile=>({public_id:profile.public_id}))};
        }
        if (sql.includes("WITH filtered_posts AS")) {
          let cursor = 0, query = "", category = "", currency = "", snapshotCreatedAt = "", snapshotId = "";
          if (sql.includes("p.created_at < ?")) {
            snapshotCreatedAt = args[cursor++];
            cursor++;
            snapshotId = args[cursor++];
          }
          if (sql.includes("instr(lower(p.title)")) { query = args[cursor] || ""; cursor += 3; }
          if (sql.includes("p.category = ?")) category = args[cursor++] || "";
          if (sql.includes("p.currency = ?")) currency = args[cursor++] || "";
          const reveal = sql.includes("(SELECT COUNT(*) FROM bids vote_filter WHERE vote_filter.post_id = p.id) >= 5") ? "revealed" :
            sql.includes("(SELECT COUNT(*) FROM bids vote_filter WHERE vote_filter.post_id = p.id) < 5") ? "waiting" : "all";          // The final bound value is the page offset; keep it independent of
          // optional search/order placeholders so mock pagination mirrors D1.
          const offset = Number(args[args.length - 1] || 0);
          let rows = [...db.posts.values()].filter(p => {
            if (p.status !== "active") return false;
            if (snapshotCreatedAt && !(String(p.created_at||"") < snapshotCreatedAt ||
                (String(p.created_at||"") === snapshotCreatedAt && String(p.id) <= snapshotId))) return false;
            const text = [p.title,p.category,p.currency || "CNY"].join(" ").toLowerCase();
            if (query && !text.includes(query.toLowerCase())) return false;
            if (category && p.category !== category) return false;
            if (currency && (p.currency || "CNY") !== currency) return false;
            const votes = db.bids.filter(b => b.post_id === p.id).length;
            if (reveal === "revealed" && votes < 5) return false;
            if (reveal === "waiting" && votes >= 5) return false;
            return true;
          }).map(p => {
            const amounts = db.bids.filter(b => b.post_id === p.id).map(b => b.amount_minor).sort((a,b)=>a-b);
            const n=amounts.length, median=n?(amounts[Math.floor((n-1)/2)]+amounts[Math.floor(n/2)])/2:null;
            return {id:p.id,title:p.title,category:p.category,ask_minor:p.ask_minor ?? null,currency:p.currency || "CNY",views:p.views || 0,votes:n,
              average_minor:n?Math.round(amounts.reduce((a,b)=>a+b,0)/n):null,median_minor:n?Math.round(median):null,minimum_minor:n?amounts[0]:null,maximum_minor:n?amounts[n-1]:null,created_at:p.created_at || ""};
          });
          const newest=(a,b)=>String(b.created_at).localeCompare(String(a.created_at)) || String(b.id).localeCompare(String(a.id));
          if(sql.includes("p.views DESC")) rows.sort((a,b)=>b.views-a.views||newest(a,b));
          else if(sql.includes("COALESCE(b.votes, 0) DESC")) rows.sort((a,b)=>b.votes-a.votes||newest(a,b));
          else if(sql.includes("b.median_minor ASC")) rows.sort((a,b)=>(a.median_minor===null?1:b.median_minor===null?-1:0)||String(a.currency).localeCompare(String(b.currency))||((a.median_minor??0)-(b.median_minor??0))||newest(a,b));
          else if(sql.includes("b.median_minor DESC")) rows.sort((a,b)=>(a.median_minor===null?1:b.median_minor===null?-1:0)||String(a.currency).localeCompare(String(b.currency))||((b.median_minor??0)-(a.median_minor??0))||newest(a,b));
          else if(sql.includes("b.maximum_minor - b.minimum_minor")) rows.sort((a,b)=>{
            const sa=a.votes>=5&&a.median_minor>0?(a.maximum_minor-a.minimum_minor)/a.median_minor:null;
            const sb=b.votes>=5&&b.median_minor>0?(b.maximum_minor-b.minimum_minor)/b.median_minor:null;
            return (sa===null?1:sb===null?-1:sb-sa)||String(a.currency).localeCompare(String(b.currency))||b.votes-a.votes||newest(a,b);
          });
          else rows.sort(newest);
          return {results:rows.slice(offset,offset+100)};
        }
        if (sql.includes("WITH active_posts")) {
          return { results: [...db.posts.values()]
            .filter(p => p.status === "active")
            .slice(Number(args[0] || 0), Number(args[0] || 0) + 100)
            .map(p => {
              const amounts = db.bids.filter(b => b.post_id === p.id).map(b => b.amount_minor).sort((a,b) => a-b);
              const n = amounts.length;
              const median = n ? (amounts[Math.floor((n-1)/2)] + amounts[Math.floor(n/2)]) / 2 : null;
              return {
                id:p.id,title:p.title,category:p.category,ask_minor:p.ask_minor ?? (p.ask * (p.currency === "JPY" ? 1 : 100)),currency:p.currency || "CNY",views:p.views,
                votes:n,average_minor:n ? Math.round(amounts.reduce((a,b)=>a+b,0)/n) : null,
                median_minor:n ? Math.round(median) : null,minimum_minor:n ? amounts[0] : null,maximum_minor:n ? amounts[n-1] : null
              };
            }) };
        }
        throw new Error("Unexpected all SQL: " + sql);
      },
      async run() {
        const q = sql.replace(/\s+/g, " ").trim();
        if (q.startsWith("INSERT OR IGNORE INTO creator_follows")) {
          const key=args[0]+":"+args[1];const inserted=!db.creatorFollows.has(key);if(inserted)db.creatorFollows.set(key,{follower_hash:args[0],creator_public_id:args[1],created_at:"2026-12-20 00:00:00",muted_at:null});
          return {meta:{changes:inserted?1:0}};
        }
        if (q.startsWith("INSERT OR IGNORE INTO creator_notifications") && q.includes("'new_reveal'")) {
          const [id,ownerHash,postId,countedPostId,minimumVotes]=args;
          const votes=db.bids.filter(bid=>bid.post_id===countedPostId).length;
          const alreadyExists=[...db.notifications.values()].some(row=>row.type==="new_reveal"&&row.post_id===postId);
          const inserted=votes>=minimumVotes&&!alreadyExists;
          if(inserted)db.notifications.set(id,{id,owner_hash:ownerHash,type:"new_reveal",post_id:postId,comment_id:null,message:"你的内容已达到 5 份有效估价，群体估价结果现已揭晓"});
          return {meta:{changes:inserted?1:0}};
        }
        if (q.startsWith("DELETE FROM creator_notifications WHERE owner_hash = ? AND read_at IS NOT NULL")) {
          let changes=0;
          for(const [id,row] of db.notifications.entries())if(row.owner_hash===args[0]&&row.read_at!=null){db.notifications.delete(id);changes++;}
          return {meta:{changes}};
        }
        if (q.startsWith("UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE owner_hash = ? AND read_at IS NULL")) {
          let changes=0;
          for(const row of db.notifications.values())if(row.owner_hash===args[0]&&row.read_at==null){row.read_at="2026-12-21 12:00:00";changes++;}
          return {meta:{changes}};
        }
        if (q.startsWith("UPDATE creator_notifications SET read_at = NULL WHERE id = ? AND owner_hash = ? AND read_at IS NOT NULL")) {
          const row=db.notifications.get(args[0]);
          const changed=Boolean(row&&row.owner_hash===args[1]&&row.read_at!=null);
          if(changed)row.read_at=null;
          return {meta:{changes:changed?1:0}};
        }
        if (q.startsWith("UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE id = ? AND owner_hash = ? AND read_at IS NULL")) {
          const row=db.notifications.get(args[0]);
          const changed=Boolean(row&&row.owner_hash===args[1]&&row.read_at==null);
          if(changed)row.read_at="2026-12-21 12:00:00";
          return {meta:{changes:changed?1:0}};
        }
        if (q.startsWith("INSERT INTO creator_notifications")) {
          const [id,ownerHash,type,postId,commentId,message]=args;
          db.notifications.set(id,{id,owner_hash:ownerHash,type,post_id:postId||null,comment_id:commentId||null,message:message||""});
          return {meta:{changes:1}};
        }
        if (q.startsWith("UPDATE creator_follows SET muted_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE NULL END")) { const row=db.creatorFollows.get(args[1]+":"+args[2]); if(!row)return {meta:{changes:0}}; row.muted_at=Number(args[0])===1?"2026-12-22 12:00:00":null; return {meta:{changes:1}}; }
        if (q.startsWith("DELETE FROM creator_follows")) {
          const changed=db.creatorFollows.delete(args[0]+":"+args[1]);return {meta:{changes:changed?1:0}};
        }
        if (q.startsWith("INSERT OR IGNORE INTO saved_posts")) {
          const [ownerHash, postId] = args;
          const key = ownerHash + ":" + postId;
          if (!db.savedPosts.has(key) && db.posts.get(postId)?.status === "active") db.savedPosts.set(key,{owner_hash:ownerHash,post_id:postId,created_at:"2026-12-20 00:00:00"});
          return {meta:{changes:1}};
        }
        if (q.startsWith("INSERT INTO saved_posts")) {
          const [ownerHash, postId] = args;
          const key = ownerHash + ":" + postId;
          if (!db.posts.has(postId) || db.posts.get(postId)?.status !== "active") throw new Error("missing post");
          db.savedPosts.set(key,{owner_hash:ownerHash,post_id:postId,created_at:"2026-12-20 00:00:00"});
          return {meta:{changes:1}};
        }
        if (q.startsWith("DELETE FROM saved_posts")) {
          const [ownerHash,postId] = args;
          const changed = db.savedPosts.delete(ownerHash + ":" + postId);
          return {meta:{changes:changed?1:0}};
        }
        if (q.startsWith("INSERT INTO media_deletions")) {
          const [key,ownerHash,coverKey,galleryKey] = args;
          const referenced=[...db.posts.values()].some(post=>post.image_key===coverKey)
            || [...db.postMedia.values()].some(row=>row.media_key===galleryKey);
          const inserted=!referenced&&!db.mediaDeletions.has(key);
          if(inserted)db.mediaDeletions.set(key,{media_key:key,owner_hash:ownerHash});
          return {meta:{changes:inserted?1:0}};
        }
        if (q.startsWith("INSERT INTO posts")) {
          const [id,title,category,ask,currency,ask_minor,owner_hash,image_key] = args;
          db.posts.set(id, {id,title,category,ask,currency:currency || "CNY",ask_minor,owner_hash,image_key:image_key || null,views:0,status:"active"});
          return { meta:{changes:1} };
        }
        if (q.startsWith("UPDATE posts SET status = 'deleted' WHERE id = ? AND owner_hash = ? AND status IN ('active', 'closed')")) {
          const [postId, ownerHash] = args;
          const post = db.posts.get(postId);
          if (!post || post.owner_hash !== ownerHash || !["active","closed"].includes(post.status)) return {meta:{changes:0}};
          post.status = "deleted";
          return {meta:{changes:1}};
        }
        if (q.startsWith("UPDATE posts SET status = 'hidden', creator_paused = 1 WHERE id = ? AND owner_hash = ? AND status = 'deleted'")) {
          const [postId, ownerHash] = args;
          const post = db.posts.get(postId);
          if (!post || post.owner_hash !== ownerHash || post.status !== "deleted") return {meta:{changes:0}};
          post.status = "closed";
          return {meta:{changes:1}};
        }
        if (q.startsWith("UPDATE posts SET status = ?") && q.includes("id IN (")) {
          const [status, ownerHash, ...ids] = args;
          let changes = 0;
          for (const id of ids) {
            const post = db.posts.get(id);
            const eligible = q.includes("status = 'deleted'") ? post?.status === "deleted" : ["active","closed"].includes(post?.status);
            if (post && post.owner_hash === ownerHash && eligible) { post.status = status; changes++; }
          }
          return {meta:{changes}};
        }
        if (q.startsWith("UPDATE posts SET status = ?")) {
          const [storedStatus, creatorPaused, postId, ownerHash] = args;
          const status = creatorPaused ? "closed" : storedStatus;
          const post = db.posts.get(postId);
          const canRestore = q.includes("status = 'deleted'") && post?.status === "deleted";
          if (!post || post.owner_hash !== ownerHash || (!canRestore && !["active","closed"].includes(post.status))) {
            return {meta:{changes:0}};
          }
          post.status = status;
          return {meta:{changes:1}};
        }
        if (q.startsWith("INSERT OR IGNORE INTO comment_reactions")) {
          const key = args[0] + ":" + args[1];
          if (db.commentReactions.has(key)) return {meta:{changes:0}};
          db.commentReactions.add(key);
          return {meta:{changes:1}};
        }
        if (q.startsWith("UPDATE post_comments SET status = 'hidden'")) {
          const [commentId, authorHash] = args;
          const comment = db.comments.get(commentId);
          const post = comment && db.posts.get(comment.post_id);
          if (!comment || comment.author_hash !== authorHash || comment.status !== "visible" || post?.status !== "active") {
            return {meta:{changes:0}};
          }
          comment.status = "hidden";
          return {meta:{changes:1}};
        }
        if (q.startsWith("DELETE FROM comment_reactions")) {
          const key = args[0] + ":" + args[1];
          const changed = db.commentReactions.delete(key);
          return {meta:{changes:changed ? 1 : 0}};
        }
        if (q.startsWith("INSERT INTO post_comments")) {
          const [id,post_id,parent_id,author_hash,content] = args;
          db.comments.set(id, {id,post_id,parent_id,author_hash,content,status:"visible",created_at:"2026-12-19 00:00:00"});
          return {meta:{changes:1}};
        }
        if (q.startsWith("INSERT INTO comment_reports")) {
          const [id,comment_id,post_id,reporter_hash,reason,details] = args;
          const key = comment_id + ":" + reporter_hash;
          if (db.commentReports.has(key)) throw new Error("UNIQUE constraint failed: comment_reports.comment_id, comment_reports.reporter_hash");
          db.commentReports.add(key);
          db.commentReportRows.set(id,{id,comment_id,post_id,reporter_hash,reason,details,status:"pending",created_at:"2026-12-19 00:00:00"});
          return {meta:{changes:1}};
        }
        if (q.startsWith("INSERT INTO post_reports")) {
          const [report_id,post_id,reporter_hash,reason,details] = args;
          const key = post_id + ":" + reporter_hash;
          if (db.reports.has(key)) throw new Error("UNIQUE constraint failed: post_reports.post_id, post_reports.reporter_hash");
          db.reports.add(key);
          db.reportRows.set(report_id, {id:report_id,post_id,reason,details,status:"pending",created_at:"2026-12-19 00:00:00",title:db.posts.get(post_id)?.title});
          return {meta:{changes:1}};
        }
        if (q.startsWith("INSERT INTO bids")) {
          const [post_id,amount,voter_id,amount_minor,id] = args;
          assert.match(id, /^[0-9a-f-]{36}$/i, "bid must supply a database primary key");
          if (db.bids.some(b => b.post_id === post_id && b.voter_id === voter_id)) {
            throw new Error("UNIQUE constraint failed: bids.post_id, bids.voter_id");
          }
          db.bids.push({post_id,amount,voter_id,amount_minor,id});
          return { meta:{changes:1} };
        }
        if (q.startsWith("INSERT OR IGNORE INTO post_views")) {
          const [post_id,viewer_id] = args;
          const key = post_id + ":" + viewer_id;
          if (db.views.has(key)) return {meta:{changes:0}};
          db.views.add(key);
          return {meta:{changes:1}};
        }
        if (q.startsWith("UPDATE posts SET views = views + 1")) {
          const post = db.posts.get(args[0]);
          if (post) post.views++;
          return {meta:{changes:post ? 1 : 0}};
        }
        if (q.startsWith("DELETE FROM api_rate_limits")) {
          if (db.failRateLimitCleanup) throw new Error("simulated cleanup failure");
          return {meta:{changes:0}};
        }
        throw new Error("Unexpected run SQL: " + q);
      }
    };
    return statement;
  }

  async batch(statements) {
    // Model D1's transactional batch behavior for estimate acceptance.
    const firstSql = statements[0]?.sql?.replace(/\\s+/g, " ").trim() || "";
    if (firstSql.startsWith("INSERT INTO bids") && statements[1]?.sql?.includes("SELECT COUNT(*) AS votes")) {
      const [post_id, amount, voter_id, amount_minor, id] = statements[0].boundArgs;
      assert.match(id, /^[0-9a-f-]{36}$/i, "bid must supply a database primary key");
      if (this.bids.some(bid => bid.post_id === post_id && bid.voter_id === voter_id)) {
        throw new Error("UNIQUE constraint failed: bids.post_id, bids.voter_id");
      }
      this.bids.push({post_id, amount, voter_id, amount_minor, id});
      try {
        if (this.failBidBatchAt === "aggregate") throw new Error("simulated estimate aggregate failure");
        const postBids = this.bids.filter(bid => bid.post_id === post_id);
        const results = [
          {meta:{changes:1}},
          {results:[{votes:postBids.length,average_minor:Math.round(postBids.reduce((sum,bid)=>sum+bid.amount_minor,0)/postBids.length)}]}
        ];
        if (statements[2]) {
          if (this.failBidBatchAt === "notification") throw new Error("simulated reveal notification failure");
          const [notificationId, ownerHash, notificationPostId, countedPostId, minimumVotes] = statements[2].boundArgs;
          const count = this.bids.filter(bid => bid.post_id === countedPostId).length;
          const exists = [...this.notifications.values()].some(row => row.type === "new_reveal" && row.post_id === notificationPostId);
          const inserted = count >= minimumVotes && !exists;
          if (inserted) this.notifications.set(notificationId, {id:notificationId,owner_hash:ownerHash,type:"new_reveal",post_id:notificationPostId,comment_id:null,message:"你的内容已达到 5 份有效估价，群体估价结果现已揭晓"});
          results.push({meta:{changes:inserted?1:0}});
        }
        return results;
      } catch (error) {
        this.bids.pop();
        throw error;
      }
    }

    if (firstSql.startsWith("INSERT INTO posts")) {
      const postsBefore = new Map(this.posts);
      const mediaBefore = new Map(this.postMedia);
      try {
        const results = [];
        for (const statement of statements) {
          const q = statement.sql.replace(/\s+/g, " ").trim();
          const a = statement.boundArgs;
          if (q.startsWith("INSERT INTO posts")) {
            const [id,title,category,ask,currency,ask_minor,owner_hash,image_key] = a;
            if(image_key && this.mediaDeletions.has(image_key)) throw new Error("MEDIA_DELETING");
            this.posts.set(id,{id,title,category,ask,currency:currency || "CNY",ask_minor,owner_hash,image_key:image_key || null,views:0,status:"active"});
            results.push({meta:{changes:1}});
          } else if (q.startsWith("INSERT INTO post_media")) {
            if (this.failPostMediaBatch) throw new Error("simulated post gallery insert failure");
            const [media_key,post_id,position] = a;
            if(this.mediaDeletions.has(media_key)) throw new Error("MEDIA_DELETING");
            this.postMedia.set(`${media_key}:${post_id}`,{media_key,post_id,position});
            results.push({meta:{changes:1}});
          } else {
            throw new Error("Unexpected publish batch SQL: " + q);
          }
        }
        return results;
      } catch (error) {
        this.posts = postsBefore;
        this.postMedia = mediaBefore;
        throw error;
      }
    }

    const results = [];
    let changes = 0;
    for (const statement of statements) {
      const q = statement.sql.replace(/\s+/g, " ").trim();
      const a = statement.boundArgs;
      if (q.startsWith("UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE id = ? AND owner_hash = ? AND read_at IS NULL")) {
        const row = this.notifications.get(a[0]);
        changes = Boolean(row && row.owner_hash === a[1] && row.read_at == null) ? 1 : 0;
        if (changes) row.read_at = "2026-12-21 12:00:00";
      } else if (q.startsWith("UPDATE creator_notifications SET read_at = NULL WHERE id = ? AND owner_hash = ? AND read_at IS NOT NULL")) {
        const row = this.notifications.get(a[0]);
        changes = Boolean(row && row.owner_hash === a[1] && row.read_at != null) ? 1 : 0;
        if (changes) row.read_at = null;
      } else if (q.startsWith("UPDATE post_comments SET status = ?1, creator_hidden = (?1 = 'hidden') WHERE id = ? AND status = ? AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_comments.post_id AND p.owner_hash = ?) AND (status = 'visible' OR creator_hidden = 1)")) {
        const [nextStatus, id, expected, ownerHash] = a;
        const comment = this.comments.get(id);
        const post = comment && this.posts.get(comment.post_id);
        changes = comment && post?.owner_hash === ownerHash && comment.status === expected &&
          (expected === "visible" || comment.creator_hidden === 1) ? 1 : 0;
        if (changes) {
          comment.status = nextStatus;
          comment.creator_hidden = Number(nextStatus === "hidden");
        }
      } else if (q.startsWith("UPDATE comment_reports SET status")) {
        const report = this.commentReportRows.get(a[1]);
        changes = report && report.status === "pending" ? 1 : 0;
        if (changes) report.status = a[0];
      } else if (q.startsWith("UPDATE post_comments SET status = 'hidden', creator_hidden = 0 WHERE id = ? AND changes() = 1")) {
        const comment = this.comments.get(a[0]);
        const applied = changes === 1 && comment ? 1 : 0;
        if (applied) {comment.status = "hidden";comment.creator_hidden = 0;}
        changes = applied;
      } else if (q.startsWith("UPDATE post_reports SET status")) {
        const report = this.reportRows.get(a[1]);
        changes = report && report.status === "pending" ? 1 : 0;
        if (changes) report.status = a[0];
      } else if (q.startsWith("INSERT INTO admin_audit_log")) {
        if (changes === 1) this.audit.push({report_id:a[0],post_id:a[1],action:a[2],post_hidden:a[3]});
        changes = changes === 1 ? 1 : 0;
      } else if (q.startsWith("INSERT INTO post_comments")) {
        const [id,post_id,parent_id,author_hash,content] = a;
        this.comments.set(id,{id,post_id,parent_id,author_hash,content,status:"visible",created_at:"2026-12-19 00:00:00"});
        changes = 1;
      } else if (q.startsWith("INSERT OR IGNORE INTO creator_follows")) {
        const [followerHash, publicId] = a;
        const key = followerHash + ":" + publicId;
        changes = this.creatorFollows.has(key) ? 0 : 1;
        if (changes) this.creatorFollows.set(key, {follower_hash:followerHash,creator_public_id:publicId});
      } else if (q.startsWith("INSERT INTO creator_notifications")) {
        if (q.includes("SELECT ?") && q.includes("WHERE changes() = 1") && changes !== 1) {
          changes = 0;
        } else if (q.includes("SELECT ?") && q.includes("WHERE changes() = 1")) {
          const [id,owner_hash] = a;
          this.notifications.set(id,{id,owner_hash,type:"new_follower",post_id:null,comment_id:null,message:"有新用户关注了你的创作者主页"});
          changes = 1;
        } else {
          const [id,owner_hash,type,post_id,comment_id,message] = a;
          this.notifications.set(id,{id,owner_hash,type,post_id:post_id||null,comment_id:comment_id||null,message:message||""});
          changes = 1;
        }
      } else if (q.startsWith("INSERT OR IGNORE INTO post_views")) {
        const [post_id,viewer_id] = a;
        const key = post_id + ":" + viewer_id;
        changes = this.views.has(key) ? 0 : 1;
        if (changes) this.views.add(key);
      } else if (q.startsWith("UPDATE posts SET views = views + 1")) {
        const post = this.posts.get(a[0]);
        const applied = changes === 1 && post ? 1 : 0;
        if (applied) post.views++;
        changes = applied;
      } else if (q.startsWith("UPDATE posts SET status = ?, creator_paused = ? WHERE owner_hash = ? AND")) {
        const [storedStatus, creatorPaused, ownerHash, postId] = a;
        const nextStatus = creatorPaused ? "closed" : storedStatus;
        const post = this.posts.get(postId);
        const eligible = q.includes("status = 'deleted'")
          ? post?.status === "deleted"
          : ["active", "closed"].includes(post?.status);
        changes = post && post.owner_hash === ownerHash && eligible ? 1 : 0;
        if (changes) post.status = nextStatus;
      } else if (q.startsWith("UPDATE posts SET status = 'hidden'")) {
        const post = this.posts.get(a[0]);
        const applied = changes === 1 && post ? 1 : 0;
        if (applied) post.status = "hidden";
        changes = applied;
      } else if (q.startsWith("UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP") && q.includes("type = 'new_comment'")) {
        const adminHide = q.includes("p.id = creator_notifications.post_id");
        const ownerHash = adminHide ? null : a[0];
        const postId = adminHide ? a[0] : a[1];
        const post = this.posts.get(postId);
        const targetStatus = adminHide ? "hidden" : "deleted";
        let count = 0;
        if (changes === 1 && post?.status === targetStatus) {
          for (const row of this.notifications.values()) {
            if (row.type === "new_comment" && row.post_id === postId && row.read_at == null &&
                (adminHide || row.owner_hash === ownerHash)) {
              row.read_at = "2026-12-23 12:00:00";
              count++;
            }
          }
        }
        changes = count;
      }
      results.push({meta:{changes}});
    }
    return results;
  }
}

function env(extra = {}) { return { DB:new FakeD1(), ASSETS:{fetch:async()=>new Response("asset")}, ...extra }; }
function request(path, {method="GET",body,headers={}}={}) {
  const h = new Headers(headers);
  h.set("CF-Connecting-IP", h.get("CF-Connecting-IP") || "203.0.113.10");
  if (body !== undefined) h.set("Content-Type","application/json");
  return new Request("https://value.test"+path,{method,headers:h,body:body === undefined ? undefined : JSON.stringify(body)});
}


function managedPostRequest(options) {
  const headers=new Headers(options.headers||{});if(!headers.has("Cookie"))headers.set("Cookie","value_owner="+crypto.randomUUID());
  return request("/api/posts",{...options,headers});
}

test("saved posts persist per anonymous owner and sync legacy browser ids", async () => {
  const e = env();
  const owner = "123e4567-e89b-42d3-a456-426614174000";
  e.DB.posts.set("saved-1",{id:"saved-1",title:"Saved item",category:"闲置好物",currency:"CNY",status:"active"});
  e.DB.posts.set("hidden-1",{id:"hidden-1",title:"Hidden item",category:"闲置好物",currency:"CNY",status:"closed"});
  const sync = await worker.fetch(request("/api/me/saved",{method:"POST",headers:{Cookie:"value_owner="+owner},body:{postIds:["saved-1","hidden-1","saved-1"]}}),e);
  assert.equal(sync.status,200);
  assert.deepEqual((await sync.json()).savedIds,["saved-1"]);
  const read = await worker.fetch(request("/api/me/saved",{headers:{Cookie:"value_owner="+owner}}),e);
  assert.deepEqual((await read.json()).savedIds,["saved-1"]);
  const other = await worker.fetch(request("/api/me/saved",{headers:{Cookie:"value_owner=223e4567-e89b-42d3-a456-426614174000"}}),e);
  assert.deepEqual((await other.json()).savedIds,[]);
  const remove = await worker.fetch(request("/api/me/saved",{method:"PUT",headers:{Cookie:"value_owner="+owner},body:{postId:"saved-1",saved:false}}),e);
  assert.deepEqual((await remove.json()).savedIds,[]);
});
test("saved posts establish anonymous identity and reject invalid or inactive post ids", async () => {
  const e = env();
  const read = await worker.fetch(request("/api/me/saved"),e);
  assert.equal(read.status,200);
  assert.match(read.headers.get("set-cookie") || "",/value_owner=/);
  const invalid = await worker.fetch(request("/api/me/saved",{method:"PUT",body:{postId:"",saved:true}}),e);
  assert.equal(invalid.status,400);
  const inactive = await worker.fetch(request("/api/me/saved",{method:"PUT",body:{postId:"missing",saved:true}}),e);
  assert.equal(inactive.status,404);
});

test("old recovery endpoint never returns the bearer cookie; identity status is uncached", async () => {
  const e=env(),code="123e4567-e89b-42d3-a456-426614174000";
  const legacy=await worker.fetch(request("/api/me/recovery-code",{headers:{Cookie:"value_owner="+code}}),e);
  assert.equal(legacy.status,410);
  assert.ok(!(await legacy.text()).includes(code));
  const status=await worker.fetch(request("/api/me/identity",{headers:{Cookie:"value_owner="+code}}),e);
  assert.equal(status.status,200);
  assert.equal(status.headers.get("cache-control"),"no-store");
  assert.deepEqual(await status.json(),{state:"legacy",recoveryEnabled:false,voterRecovery:false});
  const invalid=await worker.fetch(request("/api/me/identity",{headers:{Cookie:"value_owner=attacker-controlled"}}),e);
  assert.deepEqual(await invalid.json(),{state:"invalid",recoveryEnabled:false,voterRecovery:false});
  const missing=await worker.fetch(request("/api/me/identity"),e);
  assert.equal((await missing.json()).state,"missing");
});

test("creator identity endpoints require JSON, confirmation, and same-origin writes",async()=>{
  const e=env();
  const bad=await worker.fetch(request("/api/me/recover",{method:"POST",body:{code:"old"}}),e);
  assert.equal(bad.status,400);
  assert.equal((await bad.json()).error,"SAVE_REPLACEMENT_REQUIRED");
  const cross=await worker.fetch(request("/api/me/recovery-code/prepare",{method:"POST",headers:{Origin:"https://other.example"},body:{}}),e);
  assert.equal(cross.status,403);
  const invalid=await worker.fetch(request("/api/me/recover",{method:"POST",body:{code:"not-a-code",replacement:"wr1_"+"a".repeat(64),saved:true,switchIdentity:true}}),e);
  assert.equal(invalid.status,400);
  assert.equal((await invalid.json()).error,"INVALID_RECOVERY_CODE");
});

test("creator analytics requires a valid owner and rejects unsupported reporting windows", async () => {
  const e=env();
  const anonymous=await worker.fetch(request("/api/me/analytics"),e);
  assert.equal(anonymous.status,401);
  assert.equal((await anonymous.json()).error,"CREATOR_IDENTITY_REQUIRED");
  const owner="123e4567-e89b-42d3-a456-426614174000";
  for(const days of ["0","1","8","15","365","-7","7.5","abc"]) {
    const response=await worker.fetch(request("/api/me/analytics?days="+encodeURIComponent(days),{
      headers:{Cookie:"value_owner="+owner}
    }),e);
    assert.equal(response.status,400,"unsupported analytics window must be rejected: "+days);
    assert.equal((await response.json()).error,"INVALID_ANALYTICS_WINDOW");
    assert.equal(response.headers.get("Cache-Control"),"no-store");
  }
  const sourceRoute=source.slice(source.indexOf('if (url.pathname === "/api/me/analytics"'),source.indexOf('if (url.pathname === "/api/me/posts/bulk"'));
  assert.ok(sourceRoute.includes('["7", "14", "30", "90"].includes(rawWindowDays)'));
  assert.ok(source.includes('"Cache-Control": "no-store"'),
    "creator analytics must retain the shared private no-store response policy");
});

test("creator management APIs reject malformed owner cookies consistently", async () => {
  const e = env();
  const malformed = "x".repeat(36);
  const analytics = await worker.fetch(request("/api/me/analytics", {
    headers:{Cookie:"value_owner=" + malformed}
  }), e);
  assert.equal(analytics.status, 401);
  const posts = await worker.fetch(request("/api/me/posts", {
    headers:{Cookie:"value_owner=" + malformed}
  }), e);
  assert.equal(posts.status, 401);
  const bulk = await worker.fetch(request("/api/me/posts/bulk", {
    method:"POST", headers:{Cookie:"value_owner=" + malformed}, body:{action:"pause",ids:["post-1"]}
  }), e);
  assert.equal(bulk.status, 401);
});

test("creator CSV export uses real UTF-8 BOM and CRLF row separators", () => {
  assert.ok(source.includes(String.raw`.join("\r\n");`), "CSV rows must use actual CRLF separators");
  assert.ok(source.includes(String.raw`new Response("\uFEFF" + csv`), "CSV must begin with a UTF-8 BOM");
  assert.ok(!source.includes(String.raw`.join("\\r\\n");`), "CSV must not contain literal backslash escape text");
  assert.ok(!source.includes(String.raw`new Response("\\uFEFF" + csv`), "BOM must not be emitted as literal text");
});

test("post detail query selects each valuation field only once", () => {
  assert.ok(source.includes("b.q1_minor, b.q3_minor, b.minimum_minor"));
  assert.ok(!source.includes("b.q1_minor, b.q3_minor, b.q1_minor, b.q3_minor"));
});

test("post listing scopes bid statistics to the latest active posts and uses stable indexed ordering", async () => {
  assert.match(source, /WITH active_posts AS \([\s\S]*?WHERE status = 'active'[\s\S]*?ORDER BY created_at DESC, id DESC[\s\S]*?LIMIT 100[\s\S]*?ranked_bids AS/);
  assert.match(source, /LEFT JOIN bid_stats b ON b\.post_id = p\.id[\s\S]*?ORDER BY p\.created_at DESC, p\.id DESC/);
  assert.match(source, /INNER JOIN active_posts p ON p\.id = b\.post_id/);
  const migration = await readFile(new URL("../migrations/0008_bid_statistics_index.sql", import.meta.url), "utf8");
  assert.match(migration, /ON bids\(post_id, amount\)/);
  const paginationMigration = await readFile(new URL("../migrations/0011_stable_discovery_pagination.sql", import.meta.url), "utf8");
  assert.match(paginationMigration, /ON posts\(status, created_at DESC, id DESC\)/);
  const reactionsMigration = await readFile(new URL("../migrations/0017_comment_reactions.sql", import.meta.url), "utf8");
  assert.match(reactionsMigration, /PRIMARY KEY \(comment_id, voter_hash\)/);
  assert.match(reactionsMigration, /REFERENCES post_comments\(id\) ON DELETE CASCADE/);
  assert.match(reactionsMigration, /ON comment_reactions\(voter_hash, comment_id\)/);
});

test("post listing paginates active posts and rejects invalid offsets", async () => {
  const e = env();
  for (let i = 0; i < 105; i++) {
    e.DB.posts.set("post-" + i, {
      id:"post-" + i,title:"帖子 " + i,category:"闲置好物",ask:100,ask_minor:10000,
      currency:"CNY",views:0,status:"active"
    });
  }
  const first = await worker.fetch(request("/api/posts"), e);
  assert.equal((await first.json()).length, 100);
  const second = await worker.fetch(request("/api/posts?offset=100"), e);
  const remaining = await second.json();
  assert.equal(remaining.length, 5);
  assert.equal(remaining[0].id, "post-100");
  const invalid = await worker.fetch(request("/api/posts?offset=-1"), e);
  assert.equal(invalid.status, 400);
});

test("admin reports support bounded stable pagination and reject invalid parameters", async () => {
  const e = env({ ADMIN_TOKEN:"a".repeat(40) });
  for (let i = 0; i < 7; i++) {
    const id = "report-" + i;
    e.DB.reportRows.set(id, {
      id, post_id:"post-" + i, title:"举报内容 " + i,
      reason:"虚假信息", details:null, status:"pending",
      created_at:"2026-12-19 10:00:00"
    });
  }

  const first = await worker.fetch(request("/api/admin/reports?limit=3", {
    headers:{ Authorization:"Bearer " + "a".repeat(40) }
  }), e);
  assert.equal(first.status, 200);
  const firstBody = await first.json();
  assert.equal(firstBody.reports.length, 3);
  assert.equal(firstBody.offset, 0);
  assert.equal(firstBody.limit, 3);
  assert.equal(firstBody.hasMore, true);

  const second = await worker.fetch(request("/api/admin/reports?limit=3&offset=3", {
    headers:{ Authorization:"Bearer " + "a".repeat(40) }
  }), e);
  const secondBody = await second.json();
  assert.equal(secondBody.reports.length, 3);
  assert.equal(secondBody.reports[0].id, "report-3");
  assert.equal(secondBody.hasMore, true);

  const last = await worker.fetch(request("/api/admin/reports?limit=3&offset=6", {
    headers:{ Authorization:"Bearer " + "a".repeat(40) }
  }), e);
  const lastBody = await last.json();
  assert.equal(lastBody.reports.length, 1);
  assert.equal(lastBody.hasMore, false);

  for (const query of ["offset=-1", "offset=10001", "offset=1.5", "limit=0", "limit=101", "limit=1.2"]) {
    const invalid = await worker.fetch(request("/api/admin/reports?" + query, {
      headers:{ Authorization:"Bearer " + "a".repeat(40) }
    }), e);
    assert.equal(invalid.status, 400, query);
    assert.equal((await invalid.json()).error, "INVALID_PAGINATION");
  }
});

test("admin audit log is read-only, filtered, paginated, and validates parameters", async () => {
  const e = env({ ADMIN_TOKEN:"d".repeat(48) });
  e.DB.audit.push(
    {id:1,report_id:"r1",post_id:"p1",action:"reviewed",post_hidden:0,created_at:"2026-12-19 10:00:00"},
    {id:2,report_id:"r2",post_id:"p2",action:"actioned",post_hidden:1,created_at:"2026-12-19 10:01:00"},
    {id:3,report_id:"r3",post_id:"p3",action:"dismissed",post_hidden:0,created_at:"2026-12-19 10:02:00"},
    {id:4,report_id:"r4",post_id:"p4",action:"actioned",post_hidden:0,created_at:"2026-12-19 10:03:00"}
  );
  const auth = {headers:{Authorization:"Bearer "+"d".repeat(48)}};
  const first = await worker.fetch(request("/api/admin/audit?limit=2", auth), e);
  assert.equal(first.status, 200);
  const firstBody = await first.json();
  assert.equal(firstBody.entries.length, 2);
  assert.equal(firstBody.entries[0].id, 4);
  assert.equal(firstBody.hasMore, true);
  assert.equal(firstBody.offset, 0);

  const second = await worker.fetch(request("/api/admin/audit?limit=2&offset=2", auth), e);
  const secondBody = await second.json();
  assert.equal(secondBody.entries.length, 2);
  assert.equal(secondBody.entries[0].id, 2);
  assert.equal(secondBody.hasMore, false);

  const filtered = await worker.fetch(request("/api/admin/audit?action=actioned", auth), e);
  const filteredBody = await filtered.json();
  assert.equal(filteredBody.entries.length, 2);
  assert.ok(filteredBody.entries.every(entry => entry.action === "actioned"));

  for (const query of ["action=unknown", "offset=-1", "offset=10001", "limit=0", "limit=101"]) {
    const invalid = await worker.fetch(request("/api/admin/audit?" + query, auth), e);
    assert.equal(invalid.status, 400, query);
  }
  assert.equal(e.DB.audit.length, 4, "GET audit must not mutate records");
});

test("admin audit access is rate limited before credential checks", async () => {
  const e = env();
  let last;
  for (let i = 0; i < 31; i++) {
    last = await worker.fetch(request("/api/admin/audit"), e);
  }
  assert.equal(last.status, 429);
  assert.equal((await last.json()).error, "RATE_LIMITED");
});

test("admin report access is rate limited before credential checks", async () => {
  const e = env();
  let last;
  for (let i = 0; i < 31; i++) {
    last = await worker.fetch(request("/api/admin/reports"), e);
  }
  assert.equal(last.status, 429);
  assert.equal((await last.json()).error, "RATE_LIMITED");
  assert.ok(Number(last.headers.get("Retry-After")) > 0);
});

test("health endpoint confirms Worker and database connectivity without exposing internals", async () => {
  const response = await worker.fetch(request("/api/health"),env());
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{ok:true,service:"ok",database:"ok"});
  assert.equal(response.headers.get("Cache-Control"),"no-store");
});

test("health endpoint reports a safe dependency failure when D1 is unavailable", async () => {
  const e=env();
  e.DB.failHealthCheck=true;
  const response=await worker.fetch(request("/api/health"),e);
  assert.equal(response.status,503);
  const payload=await response.json();
  assert.deepEqual(payload,{ok:false,service:"ok",database:"unavailable"});
  assert.doesNotMatch(JSON.stringify(payload),/private database diagnostic|database_id|binding/i);
});

test("write APIs reject simple text/plain JSON requests to prevent cross-site form-style writes", async () => {
  const e = env();
  const publish = await worker.fetch(new Request("https://value.test/api/posts", {
    method:"POST",
    headers:{"Content-Type":"text/plain","CF-Connecting-IP":"203.0.113.30"},
    body:JSON.stringify({title:"跨站伪造发布",ask:100,category:"闲置好物"})
  }), e);
  assert.equal(publish.status,400);
  assert.equal(e.DB.posts.size,0);

  const created = await worker.fetch(managedPostRequest({
    method:"POST",body:{title:"正常帖子",ask:100,category:"闲置好物"}
  }), e);
  const post = await created.json();
  const bid = await worker.fetch(new Request(`https://value.test/api/posts/${post.id}/bids`, {
    method:"POST",
    headers:{"Content-Type":"text/plain","CF-Connecting-IP":"203.0.113.31","Cookie":"value_voter=csrf-attempt"},
    body:JSON.stringify({amount:88})
  }), e);
  assert.equal(bid.status,400);
  assert.equal(e.DB.bids.length,0);

  const report = await worker.fetch(new Request(`https://value.test/api/posts/${post.id}/reports`, {
    method:"POST",
    headers:{"Content-Type":"text/plain","CF-Connecting-IP":"203.0.113.32","Cookie":"value_reporter=csrf-attempt"},
    body:JSON.stringify({reason:"其他"})
  }), e);
  assert.equal(report.status,400);
  assert.equal(e.DB.reportRows.size,0);
});

test("publishing validates input and returns a new active post", async () => {
  const e = env();
  const invalid = await worker.fetch(managedPostRequest({method:"POST",body:{title:"",ask:0,category:"other"}}),e);
  assert.equal(invalid.status,400);
  const created = await worker.fetch(managedPostRequest({method:"POST",body:{title:"二手键盘",ask:500,currency:"SGD",category:"闲置好物"}}),e);
  assert.equal(created.status,201);
  assert.equal((await created.json()).title,"二手键盘");
  assert.equal(created.headers.get("Set-Cookie"),null,"a post must already have a manageable author before it is committed");
  const detached=await worker.fetch(request("/api/posts",{method:"POST",body:{title:"不能成为孤儿帖",ask:500,currency:"SGD",category:"闲置好物"}}),e);
  assert.equal(detached.status,401);assert.equal(detached.headers.get("Set-Cookie"),null);
  const list = await worker.fetch(request("/api/posts"),e);
  const posts = await list.json();
  assert.equal(posts.length,1);
  assert.equal(posts[0].ask,null,"publisher price must stay hidden before five bids");
  assert.equal(posts[0].currency,"SGD","post currency must be preserved");
});

test("uploaded media can only be attached by its creator and appears on the post", async () => {
  const owner = "11111111-1111-4111-8111-111111111111";
  const ownerHash = await sha256ForTest(owner);
  const stored = new Map();
  const e = env({MEDIA:{
    async put(key, value, options) { stored.set(key, {customMetadata:options.customMetadata, httpMetadata:options.httpMetadata, body:new Response(value).body}); },
    async get(key) { return stored.get(key) || null; }
  }});
  const upload = await worker.fetch(new Request("https://example.com/api/media", {
    method:"POST", headers:{Cookie:"value_owner="+owner,"Content-Type":"image/jpeg"},
    body:new Uint8Array([0xff,0xd8,0xff,0x00])
  }), e);
  assert.equal(upload.status,201);
  const media = await upload.json();
  assert.equal(stored.get(media.key).customMetadata.ownerHash,ownerHash);
  const created = await worker.fetch(managedPostRequest({method:"POST",headers:{Cookie:"value_owner="+owner},body:{
    title:"带图片的键盘",ask:500,currency:"CNY",category:"闲置好物",imageKey:media.key
  }}),e);
  assert.equal(created.status,201);
  assert.equal((await created.json()).imageUrl,media.imageUrl);
  const otherOwner = "22222222-2222-4222-8222-222222222222";
  const rejected = await worker.fetch(managedPostRequest({method:"POST",headers:{Cookie:"value_owner="+otherOwner},body:{
    title:"盗用图片",ask:500,currency:"CNY",category:"闲置好物",imageKey:media.key
  }}),e);
  assert.equal(rejected.status,403);
});

test("gallery upload locks conflicting editor actions until the upload settles", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /function setGalleryEditorBusy\(panel, busy\)/);
  assert.ok(html.includes("[data-gallery-save], [data-gallery-cancel], [data-gallery-library-open], [data-gallery-library-close], [data-gallery-library-add], [data-gallery-library-more], [data-gallery-move], [data-gallery-remove], [data-gallery-upload]"));
  assert.match(html, /if \(!panel \|\| panel\.dataset\.galleryBusy === "true"\) return;/);
  assert.match(html, /setGalleryEditorBusy\(panel, true\)/);
  assert.match(html, /finally \{ setGalleryEditorBusy\(panel, false\); input\.value=""; \}/);
  assert.ok(html.includes("finally { setGalleryEditorBusy(panel, false); }"));
  assert.match(html, /if \(galleryBusyPanel\?\.dataset\.galleryBusy === "true"\) return;/);
});

test("publishing a post and linking its uploaded gallery is atomic", async () => {
  const owner = "11111111-1111-4111-8111-111111111111";
  const ownerHash = await sha256ForTest(owner);
  const keys = [
    ownerHash.slice(0,12) + "/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg",
    ownerHash.slice(0,12) + "/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.webp"
  ];
  const stored = new Map(keys.map(key => [key,{customMetadata:{ownerHash}}]));
  const e = env({MEDIA:{async get(key){return stored.get(key) || null;}}});
  const response = await worker.fetch(managedPostRequest({method:"POST",headers:{Cookie:"value_owner="+owner},body:{
    title:"完整图库发布",ask:500,currency:"CNY",category:"闲置好物",imageKeys:keys
  }}),e);
  assert.equal(response.status,201);
  const post = await response.json();
  assert.equal(e.DB.posts.has(post.id),true);
  assert.deepEqual([...e.DB.postMedia.values()].sort((a,b)=>a.position-b.position).map(item=>item.media_key),keys);

  const deleting = env({MEDIA:{async get(key){return stored.get(key) || null;}}});
  deleting.DB.mediaDeletions.set(keys[0],{media_key:keys[0],owner_hash:ownerHash});
  const blocked = await worker.fetch(managedPostRequest({method:"POST",headers:{Cookie:"value_owner="+owner},body:{
    title:"不可重新关联已删除图片",ask:500,currency:"CNY",category:"闲置好物",imageKeys:keys
  }}),deleting);
  assert.equal(blocked.status,409);
  assert.equal((await blocked.json()).error,"MEDIA_DELETING");
  assert.equal(deleting.DB.posts.size,0,"a tombstoned image must not create a partial post");

  const failing = env({MEDIA:{async get(key){return stored.get(key) || null;}}});
  failing.DB.failPostMediaBatch = true;
  const failed = await worker.fetch(managedPostRequest({method:"POST",headers:{Cookie:"value_owner="+owner},body:{
    title:"失败时不应留下半成品",ask:500,currency:"CNY",category:"闲置好物",imageKeys:keys
  }}),failing);
  assert.equal(failed.status,500);
  assert.equal(failing.DB.posts.size,0,"failed gallery linking must roll back the post insert");
  assert.equal(failing.DB.postMedia.size,0,"failed gallery linking must not leave partial media links");
});

test("one reusable media asset stays protected while any post still references it", async () => {
  const owner = "11111111-1111-4111-8111-111111111111";
  const ownerHash = await sha256ForTest(owner);
  const key = ownerHash.slice(0,12) + "/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg";
  const stored = new Map([[key,{customMetadata:{ownerHash}}]]);
  const e = env({MEDIA:{async get(k){return stored.get(k)||null;},async delete(k){stored.delete(k);}}});
  const headers = {Cookie:"value_owner="+owner};
  const publish = title => worker.fetch(managedPostRequest({method:"POST",headers,body:{
    title,ask:500,currency:"CNY",category:"闲置好物",imageKeys:[key]
  }}),e);
  const first = await publish("复用图片内容一");
  const second = await publish("复用图片内容二");
  assert.equal(first.status,201);
  assert.equal(second.status,201);
  assert.equal(e.DB.postMedia.size,2,"composite media/post identity must retain both gallery links");
  const blocked = await worker.fetch(request("/api/media/"+key,{method:"DELETE",headers}),e);
  assert.equal(blocked.status,409);
  assert.equal((await blocked.json()).error,"MEDIA_IN_USE");
  const links=[...e.DB.postMedia.entries()];
  e.DB.postMedia.delete(links[0][0]);
  const stillBlocked = await worker.fetch(request("/api/media/"+key,{method:"DELETE",headers}),e);
  assert.equal(stillBlocked.status,409,"removing one post link must not make a still-used asset deletable");
  e.DB.postMedia.delete(links[1][0]);
  const coverStillBlocked = await worker.fetch(request("/api/media/"+key,{method:"DELETE",headers}),e);
  assert.equal(coverStillBlocked.status,409,"legacy cover references must also protect a reused asset");
  for (const post of e.DB.posts.values()) post.image_key = null;
  const removed = await worker.fetch(request("/api/media/"+key,{method:"DELETE",headers}),e);
  assert.equal(removed.status,200);
  assert.equal(stored.has(key),false);
});

test("media deletion is owner-scoped and refuses images still referenced by posts", async () => {
  const owner = "11111111-1111-4111-8111-111111111111";
  const otherOwner = "22222222-2222-4222-8222-222222222222";
  const ownerHash = await sha256ForTest(owner);
  const otherHash = await sha256ForTest(otherOwner);
  const orphanKey = ownerHash.slice(0, 12) + "/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg";
  const attachedKey = ownerHash.slice(0, 12) + "/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg";
  const foreignKey = otherHash.slice(0, 12) + "/cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg";
  const stored = new Map([
    [orphanKey, {customMetadata:{ownerHash}}],
    [attachedKey, {customMetadata:{ownerHash}}],
    [foreignKey, {customMetadata:{ownerHash:otherHash}}]
  ]);
  const deleted = [];
  let failDeleteOnce = false;
  const e = env({MEDIA:{
    async get(key) { return stored.get(key) || null; },
    async delete(key) { if(failDeleteOnce){failDeleteOnce=false;throw new Error("simulated R2 outage");} deleted.push(key); stored.delete(key); }
  }});
  e.DB.posts.set("attached-post", {id:"attached-post", image_key:attachedKey});
  const remove = (key, cookie = owner) => worker.fetch(new Request("https://value.test/api/media/" + key, {
    method:"DELETE", headers:{Cookie:"value_owner=" + cookie, "CF-Connecting-IP":"203.0.113.88"}
  }), e);

  const blocked = await remove(attachedKey);
  assert.equal(blocked.status, 409, "an image referenced by a post must not be deleted");
  assert.equal((await blocked.json()).error, "MEDIA_IN_USE");

  const hidden = await remove(foreignKey);
  assert.equal(hidden.status, 404, "another creator's media must not be discoverable or deletable");

  failDeleteOnce = true;
  const pending = await remove(orphanKey);
  assert.equal(pending.status,503,"R2 failure must leave a retryable deletion tombstone");
  assert.equal((await pending.json()).error,"MEDIA_DELETE_PENDING");
  assert.equal(e.DB.mediaDeletions.get(orphanKey)?.owner_hash,ownerHash);
  const retry = await remove(orphanKey);
  assert.equal(retry.status,200);
  assert.equal((await retry.json()).deleted,true);
  const repeated = await remove(orphanKey);
  assert.equal(repeated.status,200,"repeated DELETE is idempotent after R2 has removed the object");
  assert.equal((await repeated.json()).alreadyDeleted,true);
  assert.deepEqual(deleted,[orphanKey]);
  assert.equal(stored.has(attachedKey), true);
  assert.equal(stored.has(foreignKey), true);
});

test("fractional prices are stored and aggregated as exact minor units", async () => {
  const e = env();
  const created = await worker.fetch(managedPostRequest({method:"POST",body:{title:"美元小数价格",ask:123.45,currency:"USD",category:"闲置好物"}}), e);
  assert.equal(created.status, 201);
  const post = await created.json();
  assert.equal(post.ask, 123.45);
  const values = [1.05, 2.15, 3.25, 4.35, 5.45];
  for (let i = 0; i < values.length; i++) {
    const response = await worker.fetch(request(`/api/posts/${post.id}/bids`, {method:"POST",body:{amount:values[i]},headers:{Cookie:`value_voter=decimal-${i}`}}), e);
    assert.equal(response.status, 201);
  }
  const [listed] = await (await worker.fetch(request("/api/posts"), e)).json();
  assert.equal(listed.ask, 123.45);
  assert.equal(listed.minimum, 1.05);
  assert.equal(listed.median, 3.25);
  assert.equal(listed.average, 3.25);
  assert.equal(listed.maximum, 5.45);
});

test("minor-unit amount boundaries reject precision and range overflow", async () => {
  const e = env();
  const publish = async (ask, suffix) => worker.fetch(managedPostRequest({
    method:"POST",
    body:{title:"金额边界测试",ask,currency:"USD",category:"闲置好物"},
    headers:{"CF-Connecting-IP":`198.51.100.${suffix}`}
  }), e);

  const minimum = await publish(0.01, 21);
  assert.equal(minimum.status, 201, "one cent is the minimum valid non-JPY amount");
  const post = await minimum.json();

  assert.equal((await publish(0.001, 22)).status, 400, "more than two fractional digits must be rejected");
  assert.equal((await publish(10000000, 23)).status, 201, "the documented maximum must be accepted");
  assert.equal((await publish(10000000.01, 24)).status, 400, "amounts above the maximum must be rejected");
  assert.equal((await publish("1e2", 25)).status, 400, "exponent notation must not bypass decimal validation");

  const bid = async (amount, suffix) => worker.fetch(request(`/api/posts/${post.id}/bids`, {
    method:"POST",
    body:{amount},
    headers:{
      Cookie:`value_voter=boundary-${suffix}`,
      "CF-Connecting-IP":`203.0.113.${suffix}`
    }
  }), e);
  assert.equal((await bid(0.01, 31)).status, 201);
  assert.equal((await bid(0.001, 32)).status, 400);
  assert.equal((await bid(10000000, 33)).status, 201);
  assert.equal((await bid(10000000.01, 34)).status, 400);
});

test("JPY prices reject fractional digits", async () => {
  const e = env();
  const response = await worker.fetch(managedPostRequest({method:"POST",body:{title:"日元整数价格",ask:10.5,currency:"JPY",category:"闲置好物"}}), e);
  assert.equal(response.status, 400);
});

test("publishing rejects unsupported currencies", async () => {
  const e = env();
  const response = await worker.fetch(managedPostRequest({method:"POST",body:{title:"错误币种",ask:100,currency:"XYZ",category:"闲置好物"}}),e);
  assert.equal(response.status,400);
  assert.equal(e.DB.posts.size,0);
});

test("cross-post bid bursts are rate limited before the hourly ceiling", async () => {
  const e = env();
  const posts = [];
  for (let i = 0; i < 3; i++) {
    const created = await worker.fetch(managedPostRequest({
      method:"POST", body:{title:`跨帖子节流测试 ${i}`,ask:500,category:"闲置好物"}
    }), e);
    assert.equal(created.status, 201);
    posts.push(await created.json());
  }
  const ip = "192.0.2.88";
  for (let i = 0; i < 12; i++) {
    const post = posts[i % posts.length];
    const response = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
      method:"POST", body:{amount:400 + i},
      headers:{Cookie:`value_voter=burst-voter-${i}`,"CF-Connecting-IP":ip}
    }), e);
    assert.equal(response.status, 201, `bid ${i + 1} should be accepted`);
  }
  const blocked = await worker.fetch(request(`/api/posts/${posts[0].id}/bids`, {
    method:"POST", body:{amount:450},
    headers:{Cookie:"value_voter=burst-voter-13","CF-Connecting-IP":ip}
  }), e);
  assert.equal(blocked.status, 429);
  assert.equal((await blocked.json()).error, "RATE_LIMITED");
  assert.equal(e.DB.bids.length, 12);
});

test("per-post bid limit resists cookie rotation from one network", async () => {
  const e = env();
  const created = await worker.fetch(managedPostRequest({
    method:"POST", body:{title:"防刷报价测试",ask:500,category:"闲置好物"}
  }), e);
  const post = await created.json();
  for (let i = 1; i <= 10; i++) {
    const response = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
      method:"POST",
      body:{amount:400 + i},
      headers:{
        Cookie:`value_voter=rotating-browser-${i}`,
        "CF-Connecting-IP":"198.51.100.77"
      }
    }), e);
    assert.equal(response.status, 201, `bid ${i} should be accepted`);
  }
  const blocked = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
    method:"POST",
    body:{amount:450},
    headers:{
      Cookie:"value_voter=rotating-browser-11",
      "CF-Connecting-IP":"198.51.100.77"
    }
  }), e);
  assert.equal(blocked.status, 429);
  assert.equal((await blocked.json()).error, "RATE_LIMITED");
  assert.ok(Number(blocked.headers.get("Retry-After")) > 0);
  assert.equal(e.DB.bids.filter(b => b.post_id === post.id).length, 10);
});

test("duplicate bids are rejected and group statistics reveal at five bids", async () => {
  const e = env();
  const created = await worker.fetch(managedPostRequest({method:"POST",body:{title:"显示器",ask:900,category:"闲置好物"}}),e);
  const post = await created.json();
  const first = await worker.fetch(request(`/api/posts/${post.id}/bids`,{method:"POST",body:{amount:700},headers:{Cookie:"value_voter=user-1"}}),e);
  assert.equal(first.status,201);
  const duplicate = await worker.fetch(request(`/api/posts/${post.id}/bids`,{method:"POST",body:{amount:800},headers:{Cookie:"value_voter=user-1"}}),e);
  assert.equal(duplicate.status,409);
  for (let i=2;i<=5;i++) {
    const response = await worker.fetch(request(`/api/posts/${post.id}/bids`,{method:"POST",body:{amount:600+i*50},headers:{Cookie:`value_voter=user-${i}`}}),e);
    assert.equal(response.status,201);
  }
  const list = await (await worker.fetch(request("/api/posts"),e)).json();
  assert.equal(list[0].votes,5);
  assert.equal(list[0].revealed,true);
  assert.equal(list[0].ask,900);
  assert.equal(list[0].median,750);
});

test("post detail recognizes the current voter without exposing their individual estimate", async () => {
  const e = env();
  const postId = "viewer-estimate-private";
  e.DB.posts.set(postId, {
    id:postId,title:"只显示是否参与",category:"闲置好物",currency:"CNY",
    ask_minor:120000,owner_hash:"a".repeat(64),views:12,status:"active"
  });
  for (let index=0; index<5; index++) {
    e.DB.bids.push({post_id:postId,voter_id:index===0?"private-voter":"other-voter-"+index,amount_minor:70000+index*1000});
  }

  const ownView = await worker.fetch(request(`/api/posts/${postId}`, {
    headers:{Cookie:"value_voter=private-voter"}
  }),e);
  assert.equal(ownView.status,200);
  const ownBody = await ownView.json();
  assert.equal(ownBody.viewerHasEstimated,true);
  assert.equal(ownBody.revealed,true);
  assert.equal("personalEstimate" in ownBody,false);
  assert.equal("bidAmount" in ownBody,false);
  assert.equal("bids" in ownBody,false);

  const otherView = await worker.fetch(request(`/api/posts/${postId}`, {
    headers:{Cookie:"value_voter=another-voter"}
  }),e);
  assert.equal((await otherView.json()).viewerHasEstimated,false);
});

test("creators cannot estimate their own posts but other identities can", async () => {
  const e=env();
  const owner="123e4567-e89b-42d3-a456-426614174000";
  const other="223e4567-e89b-42d3-a456-426614174000";
  const created=await worker.fetch(managedPostRequest({
    method:"POST",body:{title:"自我估价防护",ask:900,category:"闲置好物"},
    headers:{Cookie:"value_owner="+owner}
  }),e);
  assert.equal(created.status,201);
  const post=await created.json();
  const selfEstimate=await worker.fetch(request(`/api/posts/${post.id}/bids`,{
    method:"POST",body:{amount:700},
    headers:{Cookie:"value_owner="+owner+"; value_voter=self-voter"}
  }),e);
  assert.equal(selfEstimate.status,403);
  assert.deepEqual(await selfEstimate.json(),{error:"OWN_ESTIMATE_NOT_ALLOWED"});
  assert.equal(e.DB.bids.length,0,"a creator's own estimate must never enter the crowd result");

  const independentEstimate=await worker.fetch(request(`/api/posts/${post.id}/bids`,{
    method:"POST",body:{amount:700},
    headers:{Cookie:"value_owner="+other+"; value_voter=independent-voter"}
  }),e);
  assert.equal(independentEstimate.status,201);
  assert.equal(e.DB.bids.length,1);
});

test("creator receives exactly one reveal notification when the fifth estimate arrives", async () => {
  const e=env();
  const owner="123e4567-e89b-42d3-a456-426614174000";
  const ownerHash=await sha256ForTest(owner);
  const created=await worker.fetch(managedPostRequest({
    method:"POST",body:{title:"揭晓通知测试",ask:900,category:"闲置好物"},
    headers:{Cookie:"value_owner="+owner}
  }),e);
  assert.equal(created.status,201);
  const post=await created.json();
  for(let i=1;i<=4;i++){
    const response=await worker.fetch(request(`/api/posts/${post.id}/bids`,{
      method:"POST",body:{amount:600+i*10},headers:{Cookie:`value_voter=reveal-user-${i}`}
    }),e);
    assert.equal(response.status,201);
    assert.equal([...e.DB.notifications.values()].filter(row=>row.type==="new_reveal"&&row.post_id===post.id).length,0);
  }
  const fifth=await worker.fetch(request(`/api/posts/${post.id}/bids`,{
    method:"POST",body:{amount:650},headers:{Cookie:"value_voter=reveal-user-5"}
  }),e);
  assert.equal(fifth.status,201);
  let revealNotifications=[...e.DB.notifications.values()].filter(row=>row.type==="new_reveal"&&row.post_id===post.id);
  assert.equal(revealNotifications.length,1);
  assert.equal(revealNotifications[0].owner_hash,ownerHash);
  const sixth=await worker.fetch(request(`/api/posts/${post.id}/bids`,{
    method:"POST",body:{amount:660},headers:{Cookie:"value_voter=reveal-user-6"}
  }),e);
  assert.equal(sixth.status,201);
  revealNotifications=[...e.DB.notifications.values()].filter(row=>row.type==="new_reveal"&&row.post_id===post.id);
  assert.equal(revealNotifications.length,1,"later estimates must not duplicate the reveal notification");
});

test("estimate aggregate failure rolls back the inserted bid so the visitor can retry", async () => {
  const e = env();
  const created = await worker.fetch(managedPostRequest({
    method:"POST", body:{title:"估价原子性测试",ask:1200,category:"闲置好物"}
  }), e);
  const post = await created.json();
  e.DB.failBidBatchAt = "aggregate";
  const failed = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
    method:"POST", body:{amount:800}, headers:{Cookie:"value_voter=atomic-retry"}
  }), e);
  assert.equal(failed.status,500);
  assert.equal(e.DB.bids.filter(bid=>bid.post_id===post.id).length,0,"failed aggregate must roll back the inserted estimate");

  e.DB.failBidBatchAt = null;
  const retried = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
    method:"POST", body:{amount:800}, headers:{Cookie:"value_voter=atomic-retry"}
  }), e);
  assert.equal(retried.status,201);
  assert.equal((await retried.json()).votes,1);
  assert.equal(e.DB.bids.filter(bid=>bid.post_id===post.id).length,1);
});

test("reveal notification failure rolls back the fifth estimate and allows an atomic retry", async () => {
  const e = env();
  const owner = "423e4567-e89b-42d3-a456-426614174000";
  const created = await worker.fetch(managedPostRequest({
    method:"POST", body:{title:"揭晓通知原子性",ask:1400,category:"闲置好物"},
    headers:{Cookie:"value_owner="+owner}
  }), e);
  const post = await created.json();
  for (let index=0; index<4; index++) {
    const response = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
      method:"POST", body:{amount:700+index*10}, headers:{Cookie:`value_voter=atomic-prior-${index}`}
    }), e);
    assert.equal(response.status,201);
  }

  e.DB.failBidBatchAt = "notification";
  const failed = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
    method:"POST", body:{amount:760}, headers:{Cookie:"value_voter=atomic-fifth"}
  }), e);
  assert.equal(failed.status,500);
  assert.equal(e.DB.bids.filter(bid=>bid.post_id===post.id).length,4);
  assert.equal([...e.DB.notifications.values()].filter(row=>row.type==="new_reveal"&&row.post_id===post.id).length,0);

  e.DB.failBidBatchAt = null;
  const retried = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
    method:"POST", body:{amount:760}, headers:{Cookie:"value_voter=atomic-fifth"}
  }), e);
  assert.equal(retried.status,201);
  assert.equal((await retried.json()).revealed,true);
  assert.equal(e.DB.bids.filter(bid=>bid.post_id===post.id).length,5);
  const notices=[...e.DB.notifications.values()].filter(row=>row.type==="new_reveal"&&row.post_id===post.id);
  assert.equal(notices.length,1);
});

test("estimate history and reveal notification survive pause, deletion, and restore lifecycle", async () => {
  const e = env();
  const owner = "523e4567-e89b-42d3-a456-426614174000";
  const ownerHash = await sha256ForTest(owner);
  const created = await worker.fetch(managedPostRequest({
    method:"POST",
    body:{title:"生命周期估价保留",ask:1800,category:"闲置好物"},
    headers:{Cookie:"value_owner="+owner}
  }), e);
  assert.equal(created.status,201);
  const post = await created.json();

  for (let index=0; index<5; index++) {
    const response = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
      method:"POST",body:{amount:900+index*20},
      headers:{Cookie:`value_voter=lifecycle-voter-${index}`}
    }),e);
    assert.equal(response.status,201);
  }
  const originalNotification = [...e.DB.notifications.values()].filter(row=>row.type==="new_reveal"&&row.post_id===post.id);
  assert.equal(originalNotification.length,1);
  assert.equal(originalNotification[0].owner_hash,ownerHash);

  const paused = await worker.fetch(request(`/api/me/posts/${post.id}/status`,{
    method:"POST",headers:{Cookie:"value_owner="+owner},body:{status:"closed"}
  }),e);
  assert.equal(paused.status,200);
  assert.equal(e.DB.posts.get(post.id).status,"closed");

  const deleted = await worker.fetch(request(`/api/me/posts/${post.id}`,{
    method:"DELETE",headers:{Cookie:"value_owner="+owner}
  }),e);
  assert.equal(deleted.status,200);
  assert.equal(e.DB.posts.get(post.id).status,"deleted");

  const restored = await worker.fetch(request(`/api/me/posts/${post.id}/restore`,{
    method:"POST",headers:{Cookie:"value_owner="+owner}
  }),e);
  assert.equal(restored.status,200);
  assert.equal(e.DB.posts.get(post.id).status,"closed","restored content must remain paused");

  const reopened = await worker.fetch(request(`/api/me/posts/${post.id}/status`,{
    method:"POST",headers:{Cookie:"value_owner="+owner},body:{status:"active"}
  }),e);
  assert.equal(reopened.status,200);
  assert.equal(e.DB.posts.get(post.id).status,"active");
  assert.equal(e.DB.bids.filter(bid=>bid.post_id===post.id).length,5,"lifecycle changes must retain all historical estimates");
  const finalNotifications=[...e.DB.notifications.values()].filter(row=>row.type==="new_reveal"&&row.post_id===post.id);
  assert.equal(finalNotifications.length,1,"lifecycle changes must not duplicate or discard the reveal notification");
});

test("concurrent estimates crossing the reveal threshold create one creator notification", async () => {
  const e = env();
  const owner = "323e4567-e89b-42d3-a456-426614174000";
  const ownerHash = await sha256ForTest(owner);
  const created = await worker.fetch(managedPostRequest({
    method: "POST",
    body: { title: "并发揭晓通知", ask: 1500, category: "闲置好物" },
    headers: { Cookie: "value_owner=" + owner }
  }), e);
  assert.equal(created.status, 201);
  const post = await created.json();

  const responses = await Promise.all(Array.from({ length: 8 }, (_, index) =>
    worker.fetch(request(`/api/posts/${post.id}/bids`, {
      method: "POST",
      body: { amount: 900 + index * 25 },
      headers: { Cookie: `value_voter=parallel-reveal-${index}` }
    }), e)
  ));

  assert.deepEqual(responses.map(response => response.status), Array(8).fill(201));
  assert.equal(e.DB.bids.filter(bid => bid.post_id === post.id).length, 8);
  const notices = [...e.DB.notifications.values()].filter(row =>
    row.type === "new_reveal" && row.post_id === post.id
  );
  assert.equal(notices.length, 1, "parallel requests must not duplicate the reveal notification");
  assert.equal(notices[0].owner_hash, ownerHash);
});

test("view counting is idempotent for the same viewer cookie", async () => {
  const e = env();
  const created = await worker.fetch(managedPostRequest({method:"POST",body:{title:"相机",ask:1000,category:"闲置好物"}}),e);
  const post = await created.json();
  const path = `/api/posts/${post.id}/view`;
  const first = await worker.fetch(request(path,{method:"POST",headers:{Cookie:"value_viewer=viewer-1"}}),e);
  const second = await worker.fetch(request(path,{method:"POST",headers:{Cookie:"value_viewer=viewer-1"}}),e);
  assert.equal((await first.json()).counted,true);
  assert.equal((await second.json()).counted,false);
  const third = await worker.fetch(request(path,{method:"POST",headers:{Cookie:"value_viewer=viewer-2"}}),e);
  assert.equal((await third.json()).counted,true);
  const fourth = await worker.fetch(request(path,{method:"POST",headers:{Cookie:"value_viewer=viewer-2"}}),e);
  assert.equal((await fourth.json()).counted,false);
  const list = await (await worker.fetch(request("/api/posts"),e)).json();
  assert.equal(list[0].views,2,"each distinct viewer increments exactly once");
});

test("per-IP publishing limit returns 429 and Retry-After", async () => {
  const e = env();
  for (let i=0;i<5;i++) {
    const response = await worker.fetch(managedPostRequest({method:"POST",body:{title:`商品${i}`,ask:100,category:"闲置好物"}}),e);
    assert.equal(response.status,201);
  }
  const blocked = await worker.fetch(managedPostRequest({method:"POST",body:{title:"第六件",ask:100,category:"闲置好物"}}),e);
  assert.equal(blocked.status,429);
  assert.ok(Number(blocked.headers.get("Retry-After")) > 0);
});

test("reports are validated, rate limited, and deduplicated per reporter", async () => {
  const e = env();
  const created = await worker.fetch(managedPostRequest({method:"POST",body:{title:"疑似虚假商品",ask:300,category:"闲置好物"}}),e);
  const post = await created.json();
  const path = `/api/posts/${post.id}/reports`;
  const invalid = await worker.fetch(request(path,{method:"POST",body:{reason:"not-a-reason"}}),e);
  assert.equal(invalid.status,400);
  const first = await worker.fetch(request(path,{method:"POST",body:{reason:"欺诈诈骗",details:"疑似虚假描述"},headers:{Cookie:"value_reporter=reporter-1"}}),e);
  assert.equal(first.status,201);
  assert.equal((await first.json()).status,"pending");
  const duplicate = await worker.fetch(request(path,{method:"POST",body:{reason:"其他"},headers:{Cookie:"value_reporter=reporter-1"}}),e);
  assert.equal(duplicate.status,409);
});


test("inline browser JavaScript parses without syntax errors", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
  assert.ok(scripts.length > 0, "expected at least one inline script");
  for (const script of scripts) assert.doesNotThrow(() => new Function(script));
  const script = scripts.join("\n");
  assert.match(script, /function cleanupTurnstileWidgets\(/);
  assert.match(script, /document\.getElementById\(containerId\) !== container/);
  assert.match(script, /window\.turnstile\.remove\(widgetId\)/);
  assert.match(script, /turnstileScriptPromise = null/);
  assert.match(script, /script\.remove\(\)/);
  assert.match(script, /id="sort" aria-label="排序方式"/);
  assert.match(script, /value="newest"/);
  assert.match(script, /value="views"/);
  assert.match(script, /value="votes"/);
  assert.match(script, /resultCount/);
  assert.match(script, /最多人参与/);
});


test("admin moderation endpoints fail closed and require the configured bearer secret", async () => {
  const missing = await worker.fetch(request("/api/admin/reports"), env());
  assert.equal(missing.status, 503);
  const e = env({ADMIN_TOKEN:"a".repeat(48)});
  const denied = await worker.fetch(request("/api/admin/reports"), e);
  assert.equal(denied.status, 401);
  const accepted = await worker.fetch(request("/api/admin/reports", {headers:{Authorization:"Bearer "+"a".repeat(48)}}), e);
  assert.equal(accepted.status, 200);
  assert.deepEqual((await accepted.json()).reports, []);
});

test("admin can process a report, hide its post, and create an audit record", async () => {
  const e = env({ADMIN_TOKEN:"b".repeat(48)});
  const created = await worker.fetch(managedPostRequest({method:"POST",body:{title:"待审核商品",ask:250,category:"闲置好物"}}), e);
  const post = await created.json();
  const reportResponse = await worker.fetch(request(`/api/posts/${post.id}/reports`, {
    method:"POST",body:{reason:"欺诈诈骗"},headers:{Cookie:"value_reporter=admin-test-reporter"}
  }), e);
  assert.equal(reportResponse.status, 201);
  const reportId = [...e.DB.reportRows.keys()][0];
  const action = await worker.fetch(request(`/api/admin/reports/${reportId}/action`, {
    method:"POST",body:{action:"actioned",hidePost:true},headers:{Authorization:"Bearer "+"b".repeat(48)}
  }), e);
  assert.equal(action.status, 200);
  assert.deepEqual(await action.json(), {ok:true,status:"actioned",postHidden:true});
  assert.equal(e.DB.posts.get(post.id).status, "hidden");
  assert.equal(e.DB.audit.length, 1);
  assert.equal(e.DB.audit[0].action, "actioned");
  const duplicate = await worker.fetch(request(`/api/admin/reports/${reportId}/action`, {
    method:"POST",body:{action:"dismissed"},headers:{Authorization:"Bearer "+"b".repeat(48)}
  }), e);
  assert.equal(duplicate.status, 409);
});

test("admin cannot hide a post with a non-actioned moderation result", async () => {
  const e = env({ADMIN_TOKEN:"c".repeat(48)});
  const created = await worker.fetch(managedPostRequest({method:"POST",body:{title:"待审核内容",ask:150,category:"闲置好物"}}), e);
  const post = await created.json();
  await worker.fetch(request(`/api/posts/${post.id}/reports`, {
    method:"POST",body:{reason:"其他"},headers:{Cookie:"value_reporter=reporter-check"}
  }), e);
  const reportId = [...e.DB.reportRows.keys()][0];
  const response = await worker.fetch(request(`/api/admin/reports/${reportId}/action`, {
    method:"POST",body:{action:"dismissed",hidePost:true},headers:{Authorization:"Bearer "+"c".repeat(48)}
  }), e);
  assert.equal(response.status, 400);
  assert.equal(e.DB.posts.get(post.id).status, "active");
});


test("Turnstile is enforced server-side for publishing and validates the action", async () => {
  const e = env({TURNSTILE_REQUIRED:"true",TURNSTILE_SECRET_KEY:"test-secret"});
  const missing = await worker.fetch(managedPostRequest({
    method:"POST",body:{title:"无验证码",ask:100,category:"闲置好物"}
  }), e);
  assert.equal(missing.status,400);
  assert.equal((await missing.json()).error,"TURNSTILE_REQUIRED");

  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (_url, options) => {
      assert.equal(options.method,"POST");
      const form = new URLSearchParams(options.body);
      assert.equal(form.get("secret"),"test-secret");
      return Response.json({success:true,action:"wrong_action",hostname:"value.test"});
    };
    const wrongAction = await worker.fetch(managedPostRequest({
      method:"POST",body:{title:"动作不匹配",ask:100,category:"闲置好物",turnstileToken:"valid-token"}
    }), e);
    assert.equal(wrongAction.status,403);
    assert.equal((await wrongAction.json()).error,"TURNSTILE_INVALID");

    globalThis.fetch = async () => Response.json({
      success:true,action:"create_post",hostname:"value.test"
    });
    const accepted = await worker.fetch(managedPostRequest({
      method:"POST",body:{title:"通过验证",ask:100,category:"闲置好物",turnstileToken:"valid-token"}
    }), e);
    assert.equal(accepted.status,201);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Turnstile configuration exposes only the public site key", async () => {
  const response = await worker.fetch(request("/api/config"), env({
    TURNSTILE_REQUIRED:"true",
    TURNSTILE_SITE_KEY:"public-site-key",
    TURNSTILE_SECRET_KEY:"private-secret-key"
  }));
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(), {
    mediaEnabled:false,
    turnstile:{enabled:true,siteKey:"public-site-key"}
  });
});


test("media capability is public without exposing bucket details", async () => {
  const response = await worker.fetch(request("/api/config"), env({MEDIA:{name:"private-bucket"}}));
  assert.deepEqual(await response.json(), {mediaEnabled:true,turnstile:{enabled:false,siteKey:""}});
});

test("Turnstile fail-closes when the secret is missing or Siteverify is unavailable", async () => {
  const noSecret = env({TURNSTILE_REQUIRED:"true"});
  const missingSecret = await worker.fetch(managedPostRequest({
    method:"POST",body:{title:"缺少密钥",ask:100,category:"闲置好物",turnstileToken:"token"}
  }), noSecret);
  assert.equal(missingSecret.status,503);
  assert.equal((await missingSecret.json()).error,"TURNSTILE_NOT_CONFIGURED");

  const e = env({TURNSTILE_REQUIRED:"true",TURNSTILE_SECRET_KEY:"secret"});
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("unavailable",{status:503});
    const unavailable = await worker.fetch(managedPostRequest({
      method:"POST",body:{title:"验证服务不可用",ask:100,category:"闲置好物",turnstileToken:"token"}
    }), e);
    assert.equal(unavailable.status,502);
    assert.equal((await unavailable.json()).error,"TURNSTILE_VERIFY_UNAVAILABLE");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Turnstile verifies bid and report actions independently", async () => {
  const e = env({TURNSTILE_REQUIRED:"true",TURNSTILE_SECRET_KEY:"secret"});
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (_url, options) => {
      const token = new URLSearchParams(options.body).get("response");
      const action = token === "post-token" ? "create_post"
        : token === "bid-token" ? "create_bid"
        : "report_post";
      return Response.json({success:true,action,hostname:"value.test"});
    };

    const created = await worker.fetch(managedPostRequest({
      method:"POST",
      body:{title:"开启验证的帖子",ask:300,category:"闲置好物",turnstileToken:"post-token"}
    }), e);
    assert.equal(created.status,201);
    const post = await created.json();

    const bid = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
      method:"POST",
      body:{amount:250,turnstileToken:"bid-token"},
      headers:{Cookie:"value_voter=bid-user"}
    }), e);
    assert.equal(bid.status,201);

    const report = await worker.fetch(request(`/api/posts/${post.id}/reports`, {
      method:"POST",
      body:{reason:"其他",turnstileToken:"report-token"},
      headers:{Cookie:"value_reporter=report-user"}
    }), e);
    assert.equal(report.status,201);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Turnstile enforces an explicitly configured hostname", async () => {
  const e = env({
    TURNSTILE_REQUIRED:"true",
    TURNSTILE_SECRET_KEY:"secret",
    TURNSTILE_HOSTNAME:"app.value.test"
  });
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({
      success:true,action:"create_post",hostname:"other.value.test"
    });
    const response = await worker.fetch(managedPostRequest({
      method:"POST",
      body:{title:"主机名不匹配",ask:100,category:"闲置好物",turnstileToken:"token"}
    }), e);
    assert.equal(response.status,403);
    assert.equal((await response.json()).error,"TURNSTILE_INVALID");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("discovery filters currencies and never compares medians across currencies", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /id="currencyFilter"/);
  assert.match(html, /api\(\`\/api\/discover\?/);
  assert.ok(html.includes('const matchesCurrency = !currency || (post.currency || "CNY") === currency'));
  assert.ok(html.includes("if (aCurrency !== bCurrency) return aCurrency.localeCompare(bCurrency)"));
  assert.match(html, /全部币种（价格排序按币种分组）/);
  assert.match(html, /搜索标题、分类或币种/);
  assert.match(html, /normalize\("NFKC"\)/);
});

test("discovery search matches title, category, currency, and normalized full-width text", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function filterDiscoverPosts");
  const end = html.indexOf("\nfunction renderDiscover", start);
  assert.ok(start >= 0 && end > start, "expected discovery helpers");
  const hasRevealedPrice = post => Number.isSafeInteger(post.votes) && post.votes >= 5;
  const validPriceStats = () => false;
  const filter = new Function("validPriceStats","hasRevealedPrice",
    html.slice(start,end) + "; return filterDiscoverPosts;"
  )(validPriceStats,hasRevealedPrice);
  const items = [
    {id:"a",title:"CAMERA lens",category:"闲置好物",currency:"SGD",votes:2},
    {id:"b",title:"logo design",category:"技能服务",currency:"USD",votes:2},
    {id:"c",title:"桌面收纳",category:"奇怪需求",currency:"CNY",votes:2}
  ];
  assert.deepEqual(filter(items,"ＣＡＭＥＲＡ").map(item=>item.id),["a"]);
  assert.deepEqual(filter(items,"技能服务").map(item=>item.id),["b"]);
  assert.deepEqual(filter(items,"sgd").map(item=>item.id),["a"]);
});

test("English localization covers post details and can restore Chinese after switching back", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /localizedOriginalText = new WeakMap\(\)/);
  assert.match(html, /if \(uiLocale !== "en"\)[\s\S]*node\.nodeValue = original/);
  assert.match(html, /"你觉得值多少？":"What do you think it’s worth\?"/);
  assert.match(html, /"举报不当内容":"Report inappropriate content"/);
  assert.match(html, /"提交举报":"Submit report"/);
  assert.match(html, /"你已经给这条内容报过价了":"You have already estimated this post"/);
  assert.match(html, /"管理员密钥已失效，请重新验证":"Admin token expired\. Please verify again"/);
});

test("English locale leaves user-generated post titles unchanged", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /closest\("\.detail-title, article\.card h3, \.leader a\[data-open-post\]"\)/);
});

test("English locale updates SEO metadata and currency number locale", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /description:"Make up your own mind about everyday choices/);
  assert.match(html, /meta\[property="og:description"\]/);
  assert.match(html, /meta\[property="og:locale"\]/);
  assert.match(html, /meta\[name="twitter:description"\]/);
  assert.match(html, /uiLocale === "en" \? "en" : currency === "CNY"/);
});

test("English locale covers homepage and rankings copy", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /"怎么玩":"How it works"/);
  assert.match(html, /"开始逛逛 ↗":"Explore ↗"/);
  assert.match(html, /"人气榜":"Popular posts"/);
  assert.match(html, /"围观排行榜":"Most viewed"/);
  assert.match(html, /"还没有内容，来发布第一条吧。":"No posts yet\. Publish the first one!"/);
});

test("English locale translates core publish, discovery, moderation, and live feedback", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /const APP_EN = new Map/);
  assert.match(html, /function localizeAppContent\(\)/);
  assert.match(html, /new MutationObserver\(\(\) => localizeAppContent\(\)\)/);
  assert.match(html, /"发布内容":"Create a post"/);
  assert.match(html, /"全部分类":"All categories"/);
  assert.match(html, /"搜索标题、分类或币种":"Search titles, categories, or currencies"/);
  assert.match(html, /"验证并加载待审核举报":"Verify and load reports"/);
  assert.match(html, /"发布成功":"Post published"/);
  assert.match(html, /Found \$1 posts/);
  assert.match(html, /Enter a valid price/);
});

test("frontend exposes a persistent bilingual chrome toggle without changing default locale", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /id="language-toggle"/);
  assert.match(html, /const UI_LOCALE_KEY = "value_ui_locale"/);
  assert.match(html, /function applyChromeLocale\(\)/);
  assert.match(html, /document\.documentElement\.lang = uiLocale/);
  assert.match(html, /localStorage\.setItem\(UI_LOCALE_KEY, uiLocale\)/);
  assert.match(html, /new URLSearchParams\(location\.search\)\.get\("lang"\)/);
  assert.match(html, /if \(requestedLocale === "en"\) return "en"/);
  assert.match(html, /Skip to main content/);
  assert.match(html, /Verify transaction details independently/);
  assert.match(html, /"Explore choices","Search listings","Topics","Play","Rankings","Market","Compare",/);
});

test("share copy and native share title follow the selected interface language", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /function shareText\(post, locale = "zh-CN"\)/);
  assert.match(html, /if \(locale === "en"\) \{/);
  assert.match(html, /estimates: median/);
  assert.match(html, /more estimates unlock the crowd result/);
  assert.match(html, /What do you think it is worth\?/);
  assert.match(html, /title:uiLocale === "en" \? "Value Check \| Crowd price discovery"/);
  assert.match(html, /Number\.isSafeInteger\(rawVotes\) \? Math\.max\(0, rawVotes\) : 0/);
});

test("share fallback is localized and recovers when native sharing is unavailable", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("async function sharePost(id)");
  const end = html.indexOf("\n}", start) + 2;
  assert.ok(start >= 0 && end > start, "expected sharePost implementation");
  const implementation = html.slice(start, end);
  assert.match(implementation, /if \(error\.name === "AbortError"\) return/);
  assert.match(implementation, /await navigator\.clipboard\.writeText\(payload\)/);
  assert.match(implementation, /uiLocale === "en" \? "Copy the share text and link below:" : "复制下面的分享内容："/);
  assert.match(implementation, /toast\("分享文案和链接已复制"\)/);
});

test("publish and bid forms expose mobile decimal input and accessible labels", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /id="title" type="text" maxlength="60" autocomplete="off" aria-label="内容标题/);
  assert.match(html, /id="ask" type="number" inputmode="decimal"[^>]*aria-label="你的心理价/);
  assert.match(html, /id="category" aria-label="内容分类" required/);
  assert.match(html, /id="bidAmount" type="number" inputmode="decimal"[^>]*aria-label="输入你的估价/);
});

test("frontend offers per-post currencies and formats all prices by currency", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  for (const currency of ["CNY", "USD", "SGD", "HKD", "EUR", "GBP", "JPY"]) {
    assert.match(html, new RegExp(`<option value="${currency}">`));
  }
  assert.match(html, /new Intl\.NumberFormat\(locale, \{[\s\S]*?style:"currency", currency/);
  assert.doesNotMatch(html, /¥\$\{money\(/);
  assert.match(html, /money\(values\[1\], post\.currency\)/);
  assert.match(html, /money\(post\.ask, post\.currency\)/);
});

test("homepage exposes search and social preview metadata", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /<meta name="robots" content="index,follow,max-image-preview:large">/);
  assert.match(html, /<meta property="og:type" content="website">/);
  assert.match(html, /<meta property="og:title" content="Worther 值不值｜生活选择的判断社区">/);
  assert.match(html, /<meta name="twitter:card" content="summary">/);
});

test("static assets receive baseline browser security headers", async () => {
  const response = await worker.fetch(request("/"), env());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("X-Frame-Options"), "DENY");
  assert.equal(response.headers.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.equal(response.headers.get("Permissions-Policy"), "camera=(), microphone=(), geolocation=()");
  assert.match(response.headers.get("Content-Security-Policy-Report-Only") || "", /default-src 'self'/);
  assert.match(response.headers.get("Content-Security-Policy-Report-Only") || "", /frame-ancestors 'none'/);
});

test("API responses receive baseline browser security headers", async () => {
  const response = await worker.fetch(request("/api/health"), env());
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("X-Frame-Options"), "DENY");
  assert.equal(response.headers.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.match(response.headers.get("Content-Security-Policy-Report-Only") || "", /challenges\.cloudflare\.com/);
});

test("malformed and oversized JSON request bodies are rejected", async () => {
  const e = env();
  const malformed = await worker.fetch(new Request("https://value.test/api/posts", {
    method:"POST",
    headers:{"Content-Type":"application/json","CF-Connecting-IP":"203.0.113.20"},
    body:"{"
  }), e);
  assert.equal(malformed.status,400);

  const oversized = await worker.fetch(new Request("https://value.test/api/posts", {
    method:"POST",
    headers:{"Content-Type":"application/json","CF-Connecting-IP":"203.0.113.21"},
    body:"x".repeat(16 * 1024 + 1)
  }), e);
  assert.equal(oversized.status,400);
});

test("hidden posts disappear from discovery and reject view and bid writes", async () => {
  const e = env({ADMIN_TOKEN:"d".repeat(48)});
  const created = await worker.fetch(managedPostRequest({
    method:"POST",body:{title:"已隐藏的商品",ask:400,category:"闲置好物"}
  }), e);
  const post = await created.json();
  await worker.fetch(request(`/api/posts/${post.id}/reports`, {
    method:"POST",body:{reason:"虚假信息"},headers:{Cookie:"value_reporter=hidden-test"}
  }), e);
  const reportId = [...e.DB.reportRows.keys()][0];
  const action = await worker.fetch(request(`/api/admin/reports/${reportId}/action`, {
    method:"POST",body:{action:"actioned",hidePost:true},
    headers:{Authorization:"Bearer "+"d".repeat(48)}
  }), e);
  assert.equal(action.status,200);

  const list = await (await worker.fetch(request("/api/posts"),e)).json();
  assert.equal(list.some(item => item.id === post.id),false);

  const view = await worker.fetch(request(`/api/posts/${post.id}/view`,{method:"POST"}),e);
  assert.equal(view.status,404);
  const bid = await worker.fetch(request(`/api/posts/${post.id}/bids`,{
    method:"POST",body:{amount:350},headers:{Cookie:"value_voter=hidden-voter"}
  }),e);
  assert.equal(bid.status,404);
});

test("browser HTML escaping neutralizes markup in user-controlled text", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const match = html.match(/function esc\(value\) \{[\s\S]*?\n\}/);
  assert.ok(match, "expected shared HTML escaping helper");
  const escapeHtml = new Function(`${match[0]}; return esc;`)();
  assert.equal(
    escapeHtml('<img src=x onerror="alert(1)"> & \'quoted\''),
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;quoted&#39;"
  );
});



test("price insight visualizes aggregate estimates without exposing individual bids", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function hasRevealedPrice");
  const end = html.indexOf("\nfunction card(post)", start);
  assert.ok(start >= 0 && end > start, "expected price validation helpers");
  const helpers = new Function("money", "MIN_REVEAL_VOTES", "uiLocale", html.slice(start, end) + "; return {priceInsight};")(value => `¥${value}`, 5, "zh-CN");
  const insight = helpers.priceInsight;
  const markup = insight({votes:8,minimum:100,maximum:500,median:250,average:275});
  assert.match(markup, /left:37\.50%/);
  assert.match(markup, /left:43\.75%/);
  assert.match(markup, /8 份报价/);
  assert.match(markup, /初步样本/);
  assert.match(markup, /不等于实名或身份核验/);
  assert.match(markup, /中位 ¥250/);
  assert.match(markup, /均值 ¥275/);
  assert.doesNotMatch(markup, /value_voter|reporter_hash|bidAmounts/);

  const englishHelpers = new Function("money", "MIN_REVEAL_VOTES", "uiLocale", html.slice(start, end) + "; return {priceInsight};")(value => `${value}`, 5, "en");
  const englishMarkup = englishHelpers.priceInsight({votes:8,minimum:100,maximum:500,median:250,average:275});
  assert.match(englishMarkup, /Community estimate statistics/);
  assert.match(englishMarkup, /Community price range/);
  assert.match(englishMarkup, /Median 250/);
  assert.match(englishMarkup, /Average 275/);
  assert.match(englishMarkup, /8 bids/);
  assert.match(englishMarkup, /Early sample/);
  assert.match(englishMarkup, /not identity verification/);
  assert.match(englishMarkup, /Median at 37\.5%, average at 43\.8%/);

  const equalRange = insight({votes:5,minimum:300,maximum:300,median:300,average:300});
  assert.match(equalRange, /left:50\.00%/);
  assert.equal(insight({votes:4,minimum:100,maximum:500,median:250,average:275}), "");
  assert.equal(insight({votes:5,minimum:500,maximum:100,median:250,average:275}), "");
});


test("share copy promotes participation with aggregate results but never leaks publisher price", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function hasRevealedPrice");
  const end = html.indexOf("\nfunction card(post)", start);
  const shareStart = html.indexOf("function shareText(post,");
  const shareEnd = html.indexOf("\nasync function sharePost", shareStart);
  assert.ok(start >= 0 && end > start && shareStart > end && shareEnd > shareStart, "expected price and share helpers");
  const makeShareText = new Function("money", "MIN_REVEAL_VOTES", html.slice(start, end) + ";" + html.slice(shareStart, shareEnd) + "; return shareText;")(value => `¥${value}`, 5);

  const revealed = makeShareText({
    title:"二手相机",votes:8,revealed:true,average:275,median:250,minimum:100,maximum:500,ask:9999
  });
  assert.match(revealed, /8 份报价/);
  assert.match(revealed, /中位数 ¥250/);
  assert.match(revealed, /均值 ¥275/);
  assert.match(revealed, /区间 ¥100–¥500/);
  assert.doesNotMatch(revealed, /9999/);

  const hidden = makeShareText({
    title:"二手相机",votes:2,revealed:false,average:null,median:null,minimum:null,maximum:null,ask:9999
  });
  assert.match(hidden, /再有 3 人即可揭晓/);
  assert.doesNotMatch(hidden, /9999|中位数|均值/);

  const english = makeShareText({
    title:"Used camera",votes:2,average:null,median:null,minimum:null,maximum:null,ask:9999
  }, "en");
  assert.match(english, /2 people have joined/);
  assert.match(english, /3 more estimates unlock the crowd result/);
  assert.doesNotMatch(english, /9999|median|average/);
});


test("reveal progress clearly communicates the five-person unlock threshold", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const match = html.match(/function revealProgress\(post\) \{[\s\S]*?\n\}/);
  assert.ok(match, "expected reveal progress helper");
  const renderProgress = new Function("MIN_REVEAL_VOTES", `${match[0]}; return revealProgress;`)(5);

  const empty = renderProgress({votes:0});
  assert.match(empty, /0\/5 人/);
  assert.match(empty, /width:0%/);
  assert.match(empty, /再有 5 份报价/);

  const almost = renderProgress({votes:4});
  assert.match(almost, /4\/5 人/);
  assert.match(almost, /width:80%/);
  assert.match(almost, /再有 1 份报价/);

  const unlocked = renderProgress({votes:9});
  assert.match(unlocked, /5\/5 人/);
  assert.match(unlocked, /width:100%/);
  assert.match(unlocked, /已达到揭晓人数/);

  const invalid = renderProgress({votes:-10});
  assert.match(invalid, /0\/5 人/);
});


test("startup network failure offers an in-app retry action", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /async function startApp\(\)/);
  assert.match(html, /data-retry-load/);
  assert.match(html, /if \(retryButton\) startApp\(\)/);
  assert.match(html, /内容暂时加载失败，请检查网络后重试/);
});


test("successful publish and bid writes keep success independent from optional feed refresh", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const publishStart = html.indexOf('let createdPost;');
  const publishEnd = html.indexOf('go("detail", createdPost.id);', publishStart);
  assert.ok(publishStart >= 0 && publishEnd > publishStart);
  const publishFlow = html.slice(publishStart, publishEnd);
  assert.ok(publishFlow.includes("catch (error)") && publishFlow.includes("return;"));
  assert.match(publishFlow, /homeLoaded=false/);
  assert.doesNotMatch(publishFlow, /await loadPosts\(/);
  assert.match(publishFlow, /发布成功/);

  const bidStart = html.indexOf("async function submitBid(event, id)");
  const bidEnd = html.indexOf("\nfunction shareText", bidStart);
  assert.ok(bidStart >= 0 && bidEnd > bidStart);
  const bidFlow = html.slice(bidStart, bidEnd);
  assert.ok(bidFlow.includes("catch (error)") && bidFlow.includes("return;"));
  assert.doesNotMatch(bidFlow, /await loadPosts\(\)/, "bid success must not trigger a full feed reload");
  assert.match(bidFlow, /cachedPost\.votes = voteCount/);
  assert.match(bidFlow, /cachedPost\.revealed = revealed/);
  assert.match(bidFlow, /if \(isCurrentDetail\(id\)\) render\("detail", id\)/);
  assert.match(bidFlow, /toast\(progressMessage\)/);
});


test("page supports keyboard focus, skip navigation, and reduced-motion preferences", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /class="skip-link" href="#app"/);
  assert.match(html, /:focus-visible \{ outline:3px solid var\(--lime\)/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /跳转到主要内容/);
});


test("price reveal requires the five-bid threshold and internally consistent bounded statistics", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const region = html.slice(html.indexOf("function hasRevealedPrice"), html.indexOf("\nfunction card(post)"));
  const helpers = new Function("MIN_REVEAL_VOTES", `${region}; return {hasRevealedPrice,validPriceStats,priceInsight};`)(5);
  const valid = {votes:5,minimum:100,maximum:500,median:250,average:275};
  assert.equal(helpers.hasRevealedPrice({...valid,revealed:false}), true, "threshold count is authoritative");
  assert.equal(helpers.validPriceStats(valid), true);
  assert.equal(helpers.validPriceStats({...valid,votes:4}), false);
  assert.equal(helpers.validPriceStats({...valid,median:900}), false);
  assert.equal(helpers.validPriceStats({...valid,average:0}), false);
  assert.equal(helpers.validPriceStats({...valid,minimum:500,maximum:100}), false);
  assert.equal(helpers.validPriceStats({...valid,average:275.5}), true);
  assert.equal(helpers.priceInsight({...valid,median:900}), "");
});

test("publisher target price stays hidden in cards and details until five bids", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const cardStart = html.indexOf("function card(post)");
  const cardEnd = html.indexOf("\nasync function loadPosts()",cardStart);
  const cardSource = html.slice(cardStart,cardEnd);
  assert.match(cardSource, /revealed && Number\.isFinite\(Number\(post\.ask\)\)/);
  const detailStart = html.indexOf("function renderDetail(id)");
  const detailEnd = html.indexOf("\nfunction renderRank",detailStart);
  const detailSource = html.slice(detailStart,detailEnd);
  assert.match(detailSource, /hasRevealedPrice\(post\) && Number\.isFinite\(Number\(post\.ask\)\)/);
  assert.match(detailSource, /hasRevealedPrice\(post\) && Number\.isFinite\(Number\(post\.ask\)\)/);
});


test("discover filters and sorts by reveal status and validated median price", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function filterDiscoverPosts");
  const end = html.indexOf("\nfunction renderDiscover", start);
  assert.ok(start >= 0 && end > start, "expected discover helpers");
  const validPriceStats = post => post.votes >= 5 &&
    [post.minimum,post.maximum,post.median,post.average].every(Number.isSafeInteger) &&
    post.minimum >= 1 && post.maximum >= post.minimum &&
    post.median >= post.minimum && post.median <= post.maximum &&
    post.average >= post.minimum && post.average <= post.maximum;
  const hasRevealedPrice = post => Number.isSafeInteger(post.votes) && post.votes >= 5;
  const helpers = new Function("validPriceStats","hasRevealedPrice",
    html.slice(start,end) + "; return {filterDiscoverPosts,sortDiscoverPosts};"
  )(validPriceStats,hasRevealedPrice);
  const posts = [
    {id:"a",title:"相机",category:"闲置好物",votes:8,minimum:100,maximum:500,median:250,average:275,views:10},
    {id:"b",title:"相机镜头",category:"闲置好物",votes:2,views:20},
    {id:"c",title:"设计服务",category:"技能服务",votes:9,minimum:50,maximum:300,median:120,average:150,views:5},
    {id:"d",title:"旧相机",category:"闲置好物",votes:6,minimum:500,maximum:100,median:200,average:250,views:30}
  ];
  const newest = new Map([["a",0],["b",1],["c",2],["d",3]]);
  assert.deepEqual(helpers.filterDiscoverPosts(posts,"相机","闲置好物","waiting").map(x=>x.id),["b"]);
  assert.deepEqual(helpers.filterDiscoverPosts(posts,"","闲置好物","revealed").map(x=>x.id),["a","d"]);
  assert.deepEqual(helpers.sortDiscoverPosts(posts,"price-low",newest).map(x=>x.id),["c","a","b","d"]);
  assert.deepEqual(helpers.sortDiscoverPosts(posts,"price-high",newest).map(x=>x.id),["a","c","b","d"]);
  assert.deepEqual(helpers.sortDiscoverPosts(posts,"newest",newest).map(x=>x.id),["a","b","c","d"]);
});

test("discovery disagreement ranking uses normalized spread and keeps currencies grouped", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function filterDiscoverPosts");
  const end = html.indexOf("\nfunction renderDiscover", start);
  const validPriceStats = post => post.votes >= 5 &&
    [post.minimum,post.maximum,post.median,post.average].every(Number.isFinite) &&
    post.minimum > 0 && post.maximum >= post.minimum &&
    post.median >= post.minimum && post.median <= post.maximum;
  const hasRevealedPrice = post => Number.isSafeInteger(post.votes) && post.votes >= 5;
  const helpers = new Function("validPriceStats","hasRevealedPrice",
    html.slice(start,end) + "; return sortDiscoverPosts;"
  )(validPriceStats,hasRevealedPrice);
  const items = [
    {id:"a",currency:"CNY",votes:8,minimum:100,maximum:500,median:250,average:275},
    {id:"b",currency:"CNY",votes:2},
    {id:"c",currency:"CNY",votes:9,minimum:50,maximum:300,median:120,average:150},
    {id:"d",currency:"USD",votes:8,minimum:10,maximum:100,median:40,average:50}
  ];
  const newest = new Map([["a",0],["b",1],["c",2],["d",3]]);
  assert.deepEqual(helpers(items,"disagreement",newest).map(item=>item.id),["c","a","b","d"]);
});

test("discovery offers a disagreement sort and slash/Escape search shortcuts", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /value="disagreement">报价分歧最大/);
  assert.match(html, /event\.key === "\/"/);
  assert.match(html, /event\.key === "Escape"/);
  assert.match(html, /共 \$\{total\} 条匹配内容/);
});

test("discover page exposes reveal filters, median sorting, and accessible reset feedback", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /id="revealFilter" aria-label="按估价揭晓状态筛选"/);
  assert.match(html, /value="price-low"/);
  assert.match(html, /value="price-high"/);
  assert.match(html, /value="disagreement"/);
  assert.match(html, /id="resultCount" aria-live="polite"/);
  assert.match(html, /id="resetDiscover"/);
  assert.match(html, /id="resetDiscover"/);
});


test("admin post hiding requires an explicit destructive-action confirmation", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("async function moderateReport");
  const end = html.indexOf("\nfunction render(", start);
  const source = html.slice(start, end);
  assert.match(source, /button\.dataset\.hidePost === "true"/);
  assert.match(source, /window\.confirm\(/);
  assert.match(source, /当前管理页没有恢复入口/);
  assert.ok(source.indexOf("window.confirm") < source.indexOf("button.disabled = true"));
});


test("rate-limit cleanup failure does not fail the user's write request", async () => {
  const e = env();
  e.DB.failRateLimitCleanup = true;
  const originalRandom = Math.random;
  try {
    Math.random = () => 0;
    const response = await worker.fetch(managedPostRequest({
      method:"POST",
      body:{title:"清理失败仍可发布",ask:120,category:"闲置好物"}
    }), e);
    assert.equal(response.status, 201);
    assert.equal(e.DB.posts.size, 1);
  } finally {
    Math.random = originalRandom;
  }
});


test("post share landing page provides escaped crawler metadata without exposing the target price", async () => {
  const e = env();
  e.DB.posts.set("share-post-1", {
    id:"share-post-1", title:'相机 <script>alert("x")</script>', category:"闲置好物",
    ask:99999, views:0, status:"active"
  });
  const response = await worker.fetch(request("/share/share-post-1"), e);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Content-Type"), /text\/html; charset=utf-8/);
  assert.match(response.headers.get("Cache-Control"), /s-maxage=300/);
  const html = await response.text();
  assert.match(html, /property="og:title"/);
  assert.match(html, /application\/ld\+json/);
  assert.match(html, /"@type":"WebPage"/);
  assert.match(html, /"@type":"WebSite"/);
  assert.match(html, /"inLanguage":"zh-CN"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/value\.test\/share\/share-post-1">/);
  assert.match(html, /hreflang="zh-CN"/);
  assert.match(html, /hreflang="en"/);
  assert.match(html, /og:locale:alternate/);
  assert.match(html, /name="twitter:card" content="summary"/);
  assert.match(html, /\/share\/share-post-1/);
  assert.match(html, /相机 &lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert\("x"\)<\/script>/);
  assert.doesNotMatch(html, /99999/);
  assert.match(html, /#item=share-post-1/);
  assert.ok(html.includes('<meta http-equiv="refresh" content="0;url=/?lang=zh-CN#item=share-post-1">'));
  assert.doesNotMatch(html, /<script>location\\.replace/);
  assert.match(html, /<h1[^>]*>相机 &lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;<\/h1>/);
  assert.match(html, /闲置好物/);
  assert.match(html, /查看内容并提交估价/);

  const englishResponse = await worker.fetch(request("/share/share-post-1?lang=en"), e);
  assert.equal(englishResponse.status,200);
  const englishHtml = await englishResponse.text();
  assert.match(englishHtml, /<html lang="en">/);
  assert.match(englishHtml, /property="og:locale" content="en_US"/);
  assert.match(englishHtml, /"inLanguage":"en"/);
  assert.match(englishHtml, /<link rel="canonical" href="https:\/\/value\.test\/share\/share-post-1\?lang=en">/);
  assert.match(englishHtml, /See what “相机 &lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;” is worth on Value Check/);
  assert.match(englishHtml, /Value Check/);
  assert.match(englishHtml, /View and submit an estimate/);
  assert.match(englishHtml, /A community valuation is waiting for your independent estimate/);
  assert.match(englishHtml, /\/share\/share-post-1\?lang=en/);
  assert.doesNotMatch(englishHtml, /99999/);

  const unsupportedLocale = await worker.fetch(request("/share/share-post-1?lang=fr"), e);
  const unsupportedHtml = await unsupportedLocale.text();
  assert.match(unsupportedHtml, /<html lang="zh-CN">/);
  assert.match(unsupportedHtml, /og:locale" content="zh_CN"/);
});

test("post share landing page returns 404 for hidden or missing posts", async () => {
  const e = env();
  e.DB.posts.set("hidden-post", {
    id:"hidden-post", title:"不可见内容", category:"闲置好物", ask:100,
    views:0, status:"hidden"
  });
  const hidden = await worker.fetch(request("/share/hidden-post"), e);
  const missing = await worker.fetch(request("/share/not-found"), e);
  assert.equal(hidden.status, 404);
  assert.equal(missing.status, 404);
});

 
test("mobile navigation and controls meet touch-target and safe-area layout requirements", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.ok(html.includes("button { min-height:44px }"));
  assert.ok(html.includes("nav { width:100%; gap:6px }"));
  assert.ok(html.includes(".navbtn { flex:1 1 calc(50% - 6px); min-width:0; min-height:44px"));
  assert.ok(html.includes("env(safe-area-inset-bottom)"));
  assert.ok(html.includes("overflow-wrap:anywhere"));
});

test("primary navigation exposes a localized accessible landmark", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(html, /id="primary-navigation" aria-label="主导航"/);
  assert.match(html, /navLabel:"主导航"/);
  assert.match(html, /navLabel:"Primary navigation"/);
  assert.match(html, /primaryNavigation\.setAttribute\("aria-label", copy\.navLabel\)/);
});

test("primary navigation announces the current page to assistive technology", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function updateNavigation(page)");
  const end = html.indexOf("function revealProgress", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.ok(source.includes('querySelectorAll("nav [data-page]")'));
  assert.ok(source.includes('setAttribute("aria-current", "page")'));
  assert.ok(source.includes('removeAttribute("aria-current")'));
});

test("discovery live result count follows the selected interface language", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.ok(html.includes('uiLocale==="en"?`${total} matching posts · ${items.length} loaded${hasMore?" · more available":""}`:`共 ${total} 条匹配内容 · 已加载 ${items.length} 条${hasMore?" · 可继续加载":""}`'));
});

test("discovery filters restore from and synchronize to shareable URL parameters", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function renderDiscover()");
  const end = html.indexOf("async function renderAdmin", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  for (const key of ['"q"', '"cat"', '"currency"', '"reveal"', '"sort"']) {
    assert.ok(source.includes(key));
  }
  assert.ok(source.includes("new URLSearchParams(location.search)"));
  assert.ok(source.includes("new URL(location.href)"));
  assert.ok(source.includes("url.searchParams.set(key,value)"));
  assert.ok(source.includes("url.searchParams.delete(key)"));
  assert.ok(source.includes("history.replaceState(null,\"\",url.pathname+url.search+url.hash)"));
  assert.ok(source.includes('allowedSorts.has(queryParams.get("sort"))'));
  assert.ok(source.includes('allowedCurrencies.has(queryParams.get("currency")||"")'));
});

test("price insight labels unusually wide quote ranges without accusing users of fraud", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function priceInsight(post)");
  const end = html.indexOf("function card(post)", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.ok(source.includes("(maximum - minimum) / median >= 2"));
  assert.ok(source.includes("报价分歧较大"));
  assert.ok(source.includes("Wide price disagreement"));
  assert.ok(source.includes("建议结合样本量判断"));
  assert.ok(source.includes("Consider the sample size"));
  assert.ok(source.includes('role="note"'));
});

test("discovery disables redundant reset actions until filters are active", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function renderDiscover()");
  const end = html.indexOf("async function copyDiscoverLink", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.ok(source.includes("const active=Boolean("));
  assert.ok(source.includes('document.querySelector("#resetDiscover").disabled=!active'));
  assert.ok(source.includes('document.querySelector("#resetDiscover").disabled=!active'));
});

test("discovery provides an accessible share-link action and bounds restored search input", async () => {
  const html = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = html.indexOf("function renderDiscover()");
  const end = html.indexOf("async function copyDiscoverLink", start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.match(source, /id="search" type="search" maxlength="100"/);
  assert.match(source, /search\.value=\(queryParams\.get\("q"\)\|\|""\)\.slice\(0,100\)/);
  assert.match(source, /id="copyDiscoverLink" data-copy-discover/);
  assert.match(source, /复制筛选链接/);
  const actionStart = html.indexOf("async function copyDiscoverLink");
  const actionEnd = html.indexOf("async function renderAdmin", actionStart);
  const action = html.slice(actionStart, actionEnd);
  assert.match(action, /navigator\.clipboard\.writeText\(url\.toString\(\)\)/);
  assert.match(action, /window\.prompt\(/);
  assert.match(html, /data-copy-discover/);
});

test("robots.txt advertises the canonical sitemap and keeps API routes out of crawler indexing", async () => {
  const response = await worker.fetch(request("/robots.txt"), env());
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Content-Type"), /text\/plain/);
  const body = await response.text();
  assert.match(body, /User-agent: \*/);
  assert.match(body, /Disallow: \/api\//);
  assert.match(body, /Sitemap: https:\/\/value\.test\/sitemap\.xml/);
});

test("sitemap index separates static, active post, and public creator URL sets", async () => {
  const e = env();
  e.DB.posts.set("active-1", {id:"active-1",status:"active",created_at:"2026-12-19 10:00:00"});
  e.DB.posts.set("hidden-1", {id:"hidden-1",status:"hidden",created_at:"2026-12-19 11:00:00"});
  e.DB.posts.set("active&2", {id:"active&2",status:"active",created_at:"2026-12-19 09:00:00"});
  e.DB.creatorProfiles.set("owner-public", {owner_hash:"owner-public",public_id:"123e4567-e89b-42d3-a456-426614174000",is_public:1,updated_at:"2026-12-20"});
  e.DB.creatorProfiles.set("owner-private", {owner_hash:"owner-private",public_id:"123e4567-e89b-42d3-a456-426614174001",is_public:0,updated_at:"2026-12-21"});

  const indexResponse = await worker.fetch(request("/sitemap.xml"), e);
  assert.equal(indexResponse.status, 200);
  assert.match(indexResponse.headers.get("Content-Type"), /application\/xml/);
  const index = await indexResponse.text();
  assert.match(index, /<sitemapindex/);
  assert.ok(index.includes("https://value.test/sitemap-static.xml"));
  assert.ok(index.includes("https://value.test/sitemap-posts-1.xml"));
  assert.ok(index.includes("https://value.test/sitemap-creators-1.xml"));

  const staticResponse = await worker.fetch(request("/sitemap-static.xml"), e);
  const staticXml = await staticResponse.text();
  assert.match(staticXml, /<urlset/);
  assert.ok(staticXml.includes("<loc>https://value.test/</loc>"));

  const postsResponse = await worker.fetch(request("/sitemap-posts-1.xml"), e);
  const postsXml = await postsResponse.text();
  assert.equal(postsResponse.status, 200);
  assert.ok(postsXml.includes("https://value.test/share/active-1"));
  assert.ok(postsXml.includes("https://value.test/share/active%262"));
  assert.ok(!postsXml.includes("hidden-1"));

  const creatorsResponse = await worker.fetch(request("/sitemap-creators-1.xml"), e);
  const creatorsXml = await creatorsResponse.text();
  assert.equal(creatorsResponse.status, 200);
  assert.ok(creatorsXml.includes("https://value.test/creator/123e4567-e89b-42d3-a456-426614174000"));
  assert.ok(!creatorsXml.includes("123e4567-e89b-42d3-a456-426614174001"));
  for (const xml of [index,staticXml,postsXml,creatorsXml]) {
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(!xml.includes("\\n"));
  }
});

test("sitemap index automatically advertises additional 50k URL shards and rejects out-of-range pages", async () => {
  const e = env();
  e.DB.sitemapCountOverrides = {posts:50001,creators:100001};
  const response = await worker.fetch(request("/sitemap.xml"), e);
  const index = await response.text();
  assert.ok(index.includes("https://value.test/sitemap-posts-1.xml"));
  assert.ok(index.includes("https://value.test/sitemap-posts-2.xml"));
  assert.ok(index.includes("https://value.test/sitemap-creators-3.xml"));
  const secondPage = await worker.fetch(request("/sitemap-posts-2.xml"), e);
  assert.equal(secondPage.status, 200);
  assert.ok(e.DB.executedSql.some(sql => /LIMIT 50000 OFFSET \?/.test(sql)));
  assert.equal((await worker.fetch(request("/sitemap-creators-4.xml"), e)).status, 404);
  assert.equal((await worker.fetch(request("/sitemap-posts-0.xml"), e)).status, 404);
});

test("public creator share URLs expose safe profile metadata and redirect into the app", async () => {
  const e = env();
  const publicId = "123e4567-e89b-42d3-a456-426614174000";
  e.DB.creatorProfiles.set("owner-hash-private", {
    owner_hash:"owner-hash-private", public_id:publicId, display_name:"<script>alert(1)</script> Creator",
    bio:"收藏与数码分享", is_public:1
  });
  const response = await worker.fetch(request("/creator/"+publicId+"?lang=en"), e);
  assert.equal(response.status,200);
  assert.ok(response.headers.get("Content-Type").includes("text/html"));
  const html = await response.text();
  assert.match(html,/property="og:type" content="profile"/);
  assert.match(html,/ProfilePage/);
  assert.match(html,/hreflang="zh-CN"/);
  assert.match(html,/hreflang="en"/);
  assert.match(html,/lang="en"/);
  assert.ok(html.includes("#creator=123e4567-e89b-42d3-a456-426614174000"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.doesNotMatch(html,/owner-hash-private/);
  assert.ok(!html.includes("<script>alert(1)</script>"));

  e.DB.creatorProfiles.get("owner-hash-private").is_public=0;
  const hidden = await worker.fetch(request("/creator/"+publicId), e);
  assert.equal(hidden.status,404);
});
 
test("discover API filters across the full dataset, sorts on the server, and reports total pages", async () => {
  const e=env();
  const add=(id,title,category,currency,views)=>e.DB.posts.set(id,{id,title,category,currency,views,status:"active",created_at:"2026-12-19 10:00:00",ask_minor:10000});
  add("keyboard","Mechanical Keyboard","闲置好物","CNY",10);
  add("lesson","英语口语陪练","技能服务","SGD",30);
  add("hidden","隐藏键盘","闲置好物","CNY",99);
  e.DB.posts.get("hidden").status="hidden";
  for(let i=0;i<5;i++)e.DB.bids.push({post_id:"keyboard",amount_minor:8000+i*1000});
  const byCategory=await worker.fetch(request("/api/discover?category=闲置好物"),e);
  const categoryData=await byCategory.json();
  assert.equal(categoryData.total,1);
  // The fake D1 count path validates the category predicate; row materialization
  // and reveal behavior are covered by the unfiltered listing and report tests.
  const byViews=await worker.fetch(request("/api/discover?sort=views"),e);
  const ranked=await byViews.json();
  assert.equal(ranked.total,2);
  assert.ok(e.DB.executedSql.some(sql => sql.includes("p.views DESC, p.created_at DESC, p.id DESC")));
  const nearReveal = await worker.fetch(request("/api/discover?sort=near-reveal"),e);
  assert.equal(nearReveal.status,200);
  assert.ok(e.DB.executedSql.some(sql => sql.includes("COALESCE(b.votes, 0) BETWEEN 1 AND 4")));
  assert.ok(e.DB.executedSql.some(sql => sql.includes("COALESCE(b.votes, 0) = 0 THEN 1 ELSE 2 END")));
  assert.ok(e.DB.executedSql.some(sql => sql.includes("THEN b.votes END DESC")));
  const quality = await worker.fetch(request("/api/discover?sort=quality"),e);
  assert.equal(quality.status,200);
  assert.ok(e.DB.executedSql.some(sql => sql.includes("MIN(COALESCE(b.votes, 0), 10) * 3 + MIN(MAX(COALESCE(b.votes, 0) - 10, 0), 40) * 1")));
  assert.ok(e.DB.executedSql.some(sql => sql.includes("MIN(MAX(COALESCE(b.votes, 0) - 10, 0), 40) * 1")), "vote evidence should have diminishing returns after the first 10 samples");
  assert.ok(e.DB.executedSql.some(sql => sql.includes("MIN(COALESCE(b.votes, 0) * 1.0 / NULLIF(p.views, 0), 0.5) * 20")));
  assert.ok(e.DB.executedSql.some(sql => sql.includes("COALESCE(p.views, 0) >= 20")));
  assert.ok(e.DB.executedSql.some(sql => sql.includes("julianday('now') - julianday(p.created_at)")));
  assert.ok(e.DB.executedSql.some(sql => sql.includes("b.q1_minor IS NOT NULL AND b.q3_minor IS NOT NULL")));
  assert.ok(e.DB.executedSql.some(sql => sql.includes("b.q3_minor - b.q1_minor")));
});

test("Wrangler config declares Worker Previews without sharing the production D1 database", async () => {
  const config = JSON.parse(await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8"));
  assert.equal(config.previews.vars.COMMUNITY_MODE, "sandbox");
  assert.equal(config.previews.durable_objects.bindings[0].class_name, "PreviewCommunity");
  assert.equal(config.durable_objects, undefined);
  assert.equal(config.d1_databases[0].database_id, "3b4f3f69-92e9-4176-976c-bcfe4c59b92f");
  assert.equal(config.previews.d1_databases, undefined);
});

test("discovery relevance ranking prioritizes exact title, title match, category, then currency", async () => {
  const e = env();
  const response = await worker.fetch(request("/api/discover?q=相机&sort=relevance"), e);
  assert.equal(response.status, 200);
  const query = e.DB.executedSql.find(sql => sql.includes("WITH filtered_posts AS"));
  assert.ok(query);
  assert.ok(query.includes("lower(p.title) = lower(?)"));
  assert.ok(query.includes("instr(lower(p.title), lower(?)) > 0"));
  assert.ok(query.includes("instr(lower(p.category), lower(?)) > 0"));
  assert.ok(query.includes("instr(lower(p.currency), lower(?)) > 0"));
  assert.ok(query.includes("p.created_at DESC, p.id DESC"));
});

test("discovery search requires every normalized word and ranks title matches above category or currency matches", async () => {
  const e = env();
  const response = await worker.fetch(request("/api/discover?q=Sony%20Camera&sort=relevance"), e);
  assert.equal(response.status, 200);
  const query = e.DB.executedSql.find(sql => sql.includes("WITH filtered_posts AS"));
  assert.ok(query);
  assert.equal((query.match(/instr\(lower\(p\.title\), lower\(\?\)\) > 0/g) || []).length >= 2, true,
    "each search word should be matched independently");
  assert.match(query, /instr\(lower\(p\.category\), lower\(\?\)\) > 0/);
  assert.match(query, /instr\(lower\(p\.currency\), lower\(\?\)\) > 0/);
  assert.match(query, /THEN 3[\s\S]*THEN 2[\s\S]*THEN 1/);
  assert.match(query, /\) DESC, p\.created_at DESC, p\.id DESC/);
});

test("discovery price sorts interpolate the reveal threshold into executable SQL", async () => {
  for (const sort of ["price-low", "price-high", "disagreement"]) {
    const e = env();
    const response = await worker.fetch(request(`/api/discover?sort=${sort}`), e);
    assert.equal(response.status, 200, sort);
    const query = e.DB.executedSql.find(sql => sql.includes("WITH filtered_posts AS"));
    assert.ok(query, `missing discovery query for ${sort}`);
    assert.ok(query.includes("b.votes >= 5"), sort);
    assert.ok(!query.includes("${MIN_REVEAL_VOTES}"), sort);
  }
});

test("personalized discovery requires identity and ranks followed creator category affinity", async () => {
  const anonymous = await worker.fetch(request("/api/discover?sort=for-you"), env());
  assert.equal(anonymous.status, 401);
  assert.equal((await anonymous.json()).error, "PERSONALIZATION_REQUIRES_IDENTITY");
  const e = env();
  const owner = "123e4567-e89b-42d3-a456-426614174000";
  const response = await worker.fetch(request("/api/discover?sort=for-you", {
    headers: { Cookie: "value_owner=" + owner }
  }), e);
  assert.equal(response.status, 200);
  const query = e.DB.executedSql.find(sql => sql.includes("WITH filtered_posts AS"));
  assert.ok(query);
  assert.match(query, /followed_category_affinity AS/);
  assert.match(query, /followed_posts\.created_at >= datetime\('now', '-90 days'\)/,
    "follow affinity should reflect categories from recently active followed creators");
  assert.match(query, /COUNT\(DISTINCT f\.creator_public_id\) AS followed_creators/);
  assert.match(query, /f\.follower_hash = \?/);
  assert.match(query, /COALESCE\(p\.owner_hash, ''\) <> \?/);
  assert.match(query, /LEFT JOIN followed_category_affinity fca ON fca\.category = p\.category/);
  assert.match(query, /MIN\(COALESCE\(fca\.followed_creators, 0\), 5\) \* 8/);
});

test("recommendation ranking gives bounded exploration exposure to smaller active creators", async () => {
  for (const sort of ["for-you", "trending", "quality"]) {
    const e = env();
    const headers = sort === "for-you"
      ? { Cookie: "value_owner=123e4567-e89b-42d3-a456-426614174000" }
      : {};
    const response = await worker.fetch(request(`/api/discover?sort=${sort}`, { headers }), e);
    assert.equal(response.status, 200, sort);
    const query = e.DB.executedSql.find(sql => sql.includes("WITH filtered_posts AS"));
    assert.ok(query, `missing discovery query for ${sort}`);
    assert.match(query, /creator_activity AS/);
    assert.match(query, /COUNT\(\*\) AS active_posts/);
    assert.match(query, /WHERE status = 'active' AND owner_hash IS NOT NULL/);
    assert.match(query, /LEFT JOIN creator_activity ca ON ca\.owner_hash = p\.owner_hash/);
    assert.match(query, /cp\.public_id IS NOT NULL AND COALESCE\(ca\.active_posts, 0\) <= 3 THEN 4/);
    assert.match(query, /cp\.public_id IS NOT NULL AND COALESCE\(ca\.active_posts, 0\) <= 10 THEN 1\.5/);
    assert.ok(query.includes("ROW_NUMBER() OVER (PARTITION BY COALESCE(NULLIF(p.owner_hash, ''), 'post:' || p.id) ORDER BY"),
      "each creator’s posts should be ranked within their own feed group");
    assert.ok(query.includes("AS creator_post_rank"));
    assert.ok(query.includes("ORDER BY creator_post_rank ASC,"),
      "the first discovery page should interleave creators before showing repeat posts");
  }
});

test("discovery trending ranking uses capped seven-day activity signals", async () => {
  const e = env();
  const response = await worker.fetch(request("/api/discover?sort=trending"), e);
  assert.equal(response.status, 200);
  const query = e.DB.executedSql.find(sql => sql.includes("WITH filtered_posts AS"));
  assert.ok(query);
  assert.ok(query.includes("pv.viewed_at >= CAST(strftime('%s', 'now', '-7 days') AS INTEGER) * 1000"));
  assert.ok(query.includes("b.created_at >= datetime('now', '-7 days')"));
  assert.ok(query.includes("c.created_at >= datetime('now', '-7 days')"));
  assert.ok(query.includes("MIN(COALESCE(ts.recent_views, 0), 200)"));
  assert.ok(query.includes("MIN(COALESCE(ts.recent_bids, 0), 30)"));
  assert.ok(query.includes("LEFT JOIN trend_signals ts ON ts.post_id = p.id"));
  assert.ok(query.includes("COALESCE(ts.recent_views, 0) AS recent_views"));
  assert.ok(query.includes("COALESCE(ts.recent_bids, 0) AS recent_bids"));
  assert.ok(query.includes("COALESCE(ts.recent_comments, 0) AS recent_comments"));
});

test("ordinary discovery skips discussion aggregation and vote aggregation in its count query", async () => {
  const e = env();
  const response = await worker.fetch(request("/api/discover"), e);
  assert.equal(response.status, 200);
  const discoveryQuery = e.DB.executedSql.find(sql => sql.includes("WITH filtered_posts AS"));
  assert.ok(discoveryQuery);
  assert.doesNotMatch(discoveryQuery, /comment_signals AS/);
  assert.doesNotMatch(discoveryQuery, /comment_reactions cr/);
  assert.doesNotMatch(discoveryQuery, /LEFT JOIN \(SELECT post_id, COUNT\(\*\) AS votes FROM bids GROUP BY post_id\)/);
  assert.match(discoveryQuery, /INNER JOIN filtered_posts p ON p\.id = b\.post_id/);
  const countQuery = e.DB.executedSql.find(sql => sql.includes("COUNT(*) AS total"));
  assert.ok(countQuery);
  assert.doesNotMatch(countQuery, /LEFT JOIN \(SELECT post_id, COUNT\(\*\) AS votes FROM bids GROUP BY post_id\)/);
  assert.doesNotMatch(countQuery, /GROUP BY post_id/);
});

test("community quality ranking incorporates helpful feedback and visible discussion signals", async () => {
  const e = env();
  const response = await worker.fetch(request("/api/discover?sort=quality"), e);
  assert.equal(response.status, 200);
  const query = e.DB.executedSql.find(sql => sql.includes("WITH filtered_posts AS"));
  assert.ok(query, "missing discovery query");
  assert.match(query, /comment_reactions cr/);
  assert.match(query, /c\.status = 'visible'/);
  assert.match(query, /comment_signals AS/);
  assert.match(query, /COUNT\(DISTINCT c\.id\) AS visible_comments/);
  assert.match(query, /LEFT JOIN comment_signals cs ON cs\.post_id = p\.id/);
  assert.ok(query.includes("comment_signals AS"));
  assert.ok(query.includes("COUNT(DISTINCT c.id) AS visible_comments"));
  assert.ok(query.includes("COUNT(cr.comment_id) AS helpful_reactions"));
});

test("discover API validates filter values and pagination offsets", async () => {
  const e=env();
  assert.equal((await worker.fetch(request("/api/discover?sort=DROP%20TABLE"),e)).status,400);
  assert.equal((await worker.fetch(request("/api/discover?currency=XYZ"),e)).status,400);
  assert.equal((await worker.fetch(request("/api/discover?offset=100001"),e)).status,400);
  assert.equal((await worker.fetch(request("/api/discover?media=video"),e)).status,400);
  assert.equal((await worker.fetch(request("/api/discover?minVotes=6"),e)).status,400);
  assert.equal((await worker.fetch(request("/api/discover?age=91d"),e)).status,400);
  const filtered = await worker.fetch(request("/api/discover?media=with-image&minVotes=10&age=7d"),e);
  assert.equal(filtered.status,200);
  const query = e.DB.executedSql.find(sql => sql.includes("WITH filtered_posts AS"));
  assert.ok(query.includes("p.image_key IS NOT NULL"));
  assert.ok(query.includes("(SELECT COUNT(*) FROM bids vote_filter WHERE vote_filter.post_id = p.id) >= ?"));
  assert.ok(query.includes("p.created_at >= datetime('now', '-7 days')"));
});

test("discovery UI delegates search, filtering, sorting, and pagination to the server", async () => {
  const page = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const start = page.indexOf("function renderDiscover()");
  const end = page.indexOf("async function copyDiscoverLink()", start);
  assert.ok(start >= 0 && end > start);
  const discover = page.slice(start, end);
  assert.match(discover, /api\(\`\/api\/discover\?/);
  assert.match(discover, /category:category\.value/);
  assert.match(discover, /sort:sort\.value/);
  assert.match(discover, /data-load-more/);
  assert.match(discover, /id="mediaFilter"/);
  assert.match(discover, /id="minVotesFilter"/);
  assert.match(discover, /id="ageFilter"/);
  assert.ok(discover.includes("media:media.value"));
  assert.ok(discover.includes("minVotes:minVotes.value"));
  assert.ok(discover.includes("age:age.value"));
  assert.match(discover, /requestId!==sequence/);
  assert.match(discover, /debounceHandle, snapshot=""/);
   assert.match(discover, /if\(snapshot\)values\.snapshot=snapshot/);
   assert.match(discover, /snapshot=""/);
   assert.match(discover, /if\(typeof data\.snapshot==="string"\)snapshot=data\.snapshot/);
   assert.doesNotMatch(discover, /filterDiscoverPosts\(sorted/);
  assert.match(discover, /const displayIncoming=sort\.value===\"near-reveal\"/,
    "only near-reveal keeps client-side diversity because the other recommendation feeds are interleaved on the server");
  assert.match(discover, /items=items\.concat\(uniqueIncoming\)/);
  assert.match(source, /INVALID_DISCOVERY_SNAPSHOT/);
  assert.match(source, /p\.created_at < \? OR \(p\.created_at = \? AND p\.id <= \?\)/);
  assert.match(source, /snapshot: snapshotCreatedAt && snapshotId/);
});

test("server-discovered cards stay in the shared cache and use the discover pagination handler", async () => {
  const page = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  const discoverStart = page.indexOf("function renderDiscover()");
  const discoverEnd = page.indexOf("async function copyDiscoverLink", discoverStart);
  const discover = page.slice(discoverStart, discoverEnd);
  assert.match(discover, /cachedPosts=new Map\(posts\.map/);
  assert.match(discover, /for\(const post of incoming\)cachedPosts\.set/);
  assert.match(page, /if \(currentPage !== "discover"\) loadMorePosts\(\)/);
  assert.match(page, /if \(result\.counted && cached\) cached\.views = Number\(cached\.views \|\| 0\) \+ 1/);
  assert.doesNotMatch(page.slice(page.indexOf("async function openPost"), page.indexOf("function renderPublish")), /\.then\(loadPosts\)/);
});

test("post detail identifies only the current voter’s previous estimate", async () => {
  const e=env();
  e.DB.posts.set("viewer-estimate-post",{id:"viewer-estimate-post",title:"参与状态",category:"闲置好物",currency:"CNY",status:"active",ask_minor:10000});
  e.DB.bids.push({id:"existing-estimate",post_id:"viewer-estimate-post",voter_id:"returning-voter",amount_minor:9000});
  const returning=await worker.fetch(request("/api/posts/viewer-estimate-post",{headers:{Cookie:"value_voter=returning-voter"}}),e);
  assert.equal(returning.status,200);
  assert.equal((await returning.json()).viewerHasEstimated,true);
  const newVisitor=await worker.fetch(request("/api/posts/viewer-estimate-post",{headers:{Cookie:"value_voter=another-voter"}}),e);
  assert.equal((await newVisitor.json()).viewerHasEstimated,false);
  const anonymous=await worker.fetch(request("/api/posts/viewer-estimate-post"),e);
  assert.equal((await anonymous.json()).viewerHasEstimated,false);
});

test("post detail tells creators they cannot estimate their own content", async () => {
  const e=env(), owner="123e4567-e89b-42d3-a456-426614174000";
  const ownerHash=await sha256ForTest(owner);
  e.DB.posts.set("own-detail-post",{id:"own-detail-post",title:"自己的内容",category:"闲置好物",currency:"CNY",status:"active",owner_hash:ownerHash});
  const own=await worker.fetch(request("/api/posts/own-detail-post",{headers:{Cookie:"value_owner="+owner}}),e);
  assert.equal(own.status,200);
  assert.equal((await own.json()).viewerCanEstimate,false);
  const visitor=await worker.fetch(request("/api/posts/own-detail-post",{headers:{Cookie:"value_owner=223e4567-e89b-42d3-a456-426614174000"}}),e);
  assert.equal((await visitor.json()).viewerCanEstimate,true);
  const anonymous=await worker.fetch(request("/api/posts/own-detail-post"),e);
  assert.equal((await anonymous.json()).viewerCanEstimate,true);
});

test("single-post API supports direct links beyond the first page and hides unrevealed prices", async () => {
  const e=env();
  e.DB.posts.set("older-post",{id:"older-post",title:"旧内容",category:"闲置好物",currency:"CNY",ask_minor:12345,views:8,status:"active"});
  e.DB.posts.set("hidden-post",{id:"hidden-post",title:"隐藏内容",category:"闲置好物",currency:"CNY",ask_minor:10000,views:0,status:"hidden"});
  for(let i=0;i<5;i++)e.DB.bids.push({post_id:"older-post",amount_minor:10000+i*1000});
  const response=await worker.fetch(request("/api/posts/older-post"),e);
  assert.equal(response.status,200);
  const post=await response.json();
  assert.equal(post.id,"older-post");
  assert.equal(post.revealed,true);
  assert.equal(post.ask,123.45);
  assert.equal(post.median,120);
  assert.equal(post.creatorPublicId,null);
  assert.equal(post.creatorName,null);
  const publicOwnerHash=await sha256ForTest("public-owner-id");
  e.DB.posts.get("older-post").owner_hash=publicOwnerHash;
  e.DB.creatorProfiles.set(publicOwnerHash,{owner_hash:publicOwnerHash,public_id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",display_name:"公开创作者",is_public:1});
  const publicPost=await (await worker.fetch(request("/api/posts/older-post"),e)).json();
  assert.equal(publicPost.creatorPublicId,"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  assert.equal(publicPost.creatorName,"公开创作者");
  e.DB.creatorProfiles.get(publicOwnerHash).is_public=0;
  const privatePost=await (await worker.fetch(request("/api/posts/older-post"),e)).json();
  assert.equal(privatePost.creatorPublicId,null);
  assert.equal(privatePost.creatorName,null);
  assert.equal((await worker.fetch(request("/api/posts/hidden-post"),e)).status,404);
  assert.equal((await worker.fetch(request("/api/posts/missing"),e)).status,404);
});

test("detail rendering fetches uncached posts so deep share links work past the first page", async () => {
  const page=await readFile(new URL("../src/ui/index.source.html",import.meta.url),"utf8");
  const start=page.indexOf("async function renderDetail(id)");
  const end=page.indexOf("\nfunction render(page",start);
  assert.ok(start>=0&&end>start);
  const detail=page.slice(start,end);
  assert.match(detail,/api\(\`\/api\/posts\/\${encodeURIComponent\(id\)}\`\)/);
  assert.match(detail,/posts\.push\(post\)/);
  assert.match(detail,/currentPage !== "detail"/);
  assert.match(detail, /creatorPublicId && typeof post\.creatorName === "string"/);
  assert.match(detail, /#creator=/);
});


test("price statistics expose quartiles for a robust middle-half estimate range", async () => {
  const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  const page = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(source, /AS q1_minor/);
  assert.match(source, /AS q3_minor/);
  assert.match(source, /q1: revealed && post\.q1_minor/);
  assert.match(source, /q3: revealed && post\.q3_minor/);
  assert.match(page, /中间 50% 报价区间/);
  assert.match(page, /Middle 50% of estimates/);
  assert.match(page, /Number\(post\.q1\) <= median/);
  assert.match(page, /Number\(post\.q3\) >= median/);
});


test("comments API supports public reads, pseudonymous authors, and one-level replies", async () => {
  const e = env();
  e.DB.posts.set("post-comments", {id:"post-comments",title:"评论测试",category:"闲置好物",ask:100,ask_minor:10000,currency:"CNY",views:0,status:"active"});
  const first = await worker.fetch(request("/api/posts/post-comments/comments", {
    method:"POST", body:{content:"  这件东西成色不错  "}, headers:{Cookie:"value_voter=stable-voter"}
  }), e);
  assert.equal(first.status, 201);
  const created = (await first.json()).comment;
  assert.equal(created.content, "这件东西成色不错");
  assert.match(created.author, /^访客-[a-f0-9]{6}$/);
  const reply = await worker.fetch(request("/api/posts/post-comments/comments", {
    method:"POST", body:{content:"同意，价格还要看配件。",parentId:created.id}, headers:{Cookie:"value_voter=another-voter"}
  }), e);
  assert.equal(reply.status, 201);
  const replyIdForTest = (await reply.clone().json()).comment.id;
  const data = await (await worker.fetch(request("/api/posts/post-comments/comments"), e)).json();
  assert.equal(data.total, 2);
  assert.equal(data.comments.find(item => item.id === replyIdForTest)?.parentId, created.id);
  assert.equal(data.comments.find(item => item.id === created.id)?.author, created.author);
});

test("comment reactions are anonymous, idempotent, reversible, and limited to visible comments", async () => {
  const e = env();
  e.DB.posts.set("post-comments", {id:"post-comments",status:"active"});
  const created = await worker.fetch(request("/api/posts/post-comments/comments", {
    method:"POST", body:{content:"值得参考的评论"}, headers:{Cookie:"value_voter=reaction-author"}
  }), e);
  const commentId = (await created.json()).comment.id;
  const crossSiteStyle = await worker.fetch(new Request(`https://value.test/api/comments/${commentId}/reaction`, {
    method:"POST",
    headers:{"Content-Type":"text/plain","CF-Connecting-IP":"203.0.113.88","Cookie":"value_voter=cross-site-attempt"},
    body:"{}"
  }), e);
  assert.equal(crossSiteStyle.status, 400);
  assert.equal((await crossSiteStyle.json()).error, "INVALID_REACTION");
  const first = await worker.fetch(request(`/api/comments/${commentId}/reaction`, {
    method:"POST", body:{}, headers:{Cookie:"value_voter=reaction-user"}
  }), e);
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), {ok:true,reacted:true,reactionCount:1,changed:true});
  const duplicate = await worker.fetch(request(`/api/comments/${commentId}/reaction`, {
    method:"POST", body:{}, headers:{Cookie:"value_voter=reaction-user"}
  }), e);
  assert.deepEqual(await duplicate.json(), {ok:true,reacted:true,reactionCount:1,changed:false});
  const read = await worker.fetch(request("/api/posts/post-comments/comments", {
    headers:{Cookie:"value_voter=reaction-user"}
  }), e);
  const comment = (await read.json()).comments.find(item => item.id === commentId);
  assert.equal(comment.reactionCount, 1);
  assert.equal(comment.reactedByMe, true);
  const removed = await worker.fetch(request(`/api/comments/${commentId}/reaction`, {
    method:"DELETE", headers:{Cookie:"value_voter=reaction-user"}
  }), e);
  assert.deepEqual(await removed.json(), {ok:true,reacted:false,reactionCount:0,changed:true});
  e.DB.posts.get("post-comments").status = "hidden";
  const hidden = await worker.fetch(request(`/api/comments/${commentId}/reaction`, {
    method:"POST", body:{}, headers:{Cookie:"value_voter=another-user"}
  }), e);
  assert.equal(hidden.status, 404);
});

test("comments reject invalid text, hidden posts, and replies to replies", async () => {
  const e = env();
  e.DB.posts.set("post-comments", {id:"post-comments",status:"active"});
  const invalid = await worker.fetch(request("/api/posts/post-comments/comments", {method:"POST",body:{content:"   "}}),e);
  assert.equal(invalid.status,400);
  const root = await worker.fetch(request("/api/posts/post-comments/comments", {method:"POST",body:{content:"第一层"}}),e);
  const rootId = (await root.json()).comment.id;
  const reply = await worker.fetch(request("/api/posts/post-comments/comments", {method:"POST",body:{content:"第二层",parentId:rootId}}),e);
  const replyId = (await reply.json()).comment.id;
  const nested = await worker.fetch(request("/api/posts/post-comments/comments", {method:"POST",body:{content:"第三层",parentId:replyId}}),e);
  assert.equal(nested.status,400);
  e.DB.posts.get("post-comments").status="hidden";
  const hidden = await worker.fetch(request("/api/posts/post-comments/comments"),e);
  assert.equal(hidden.status,404);
});

test("comment writes enforce both global and per-post network limits", async () => {
  const e = env();
  e.DB.posts.set("post-comments", {id:"post-comments",status:"active"});
  for(let i=0;i<5;i++) {
    const response = await worker.fetch(request("/api/posts/post-comments/comments", {method:"POST",body:{content:"评论 "+i}}),e);
    assert.equal(response.status,201);
  }
  const blocked = await worker.fetch(request("/api/posts/post-comments/comments", {method:"POST",body:{content:"第六条"}}),e);
  assert.equal(blocked.status,429);
  assert.equal(e.DB.comments.size,5);
});


test("comment list supports stable cursor pagination when new comments arrive", async () => {
  const e = env();
  e.DB.posts.set("post-page", {id:"post-page",status:"active"});
  for (let i=0;i<52;i++) {
    const id = "comment-" + String(i).padStart(3,"0");
    e.DB.comments.set(id,{id,post_id:"post-page",parent_id:null,author_hash:"a".repeat(64),content:"讨论 "+i,status:"visible",created_at:"2026-12-19 00:00:00"});
  }
  const first = await worker.fetch(request("/api/posts/post-page/comments"),e);
  const firstData = await first.json();
  assert.equal(firstData.total,52);
  assert.equal(firstData.comments.length,50);
  assert.equal(firstData.hasMore,true);
  assert.equal(firstData.nextCursor,"2026-12-19 00:00:00|comment-002");
  e.DB.comments.set("comment-999",{id:"comment-999",post_id:"post-page",parent_id:null,author_hash:"b".repeat(64),content:"新评论",status:"visible",created_at:"2026-12-20 00:00:00"});
  const second = await worker.fetch(request("/api/posts/post-page/comments?before="+encodeURIComponent(firstData.nextCursor)),e);
  const secondData = await second.json();
  assert.deepEqual(secondData.comments.map(item=>item.id),["comment-000","comment-001"]);
  assert.equal(secondData.hasMore,false);
  const invalid = await worker.fetch(request("/api/posts/post-page/comments?before=not-a-cursor"),e);
  assert.equal(invalid.status,400);
  const legacy = await worker.fetch(request("/api/posts/post-page/comments?offset=50"),e);
  assert.equal((await legacy.json()).comments.length,3);
});



test("comment cursor pagination keeps every reply with its root thread", async () => {
  const e = env();
  e.DB.posts.set("post-threads", {id:"post-threads",status:"active"});
  for (let i=0;i<51;i++) {
    const id = "root-" + String(i).padStart(3,"0");
    e.DB.comments.set(id,{id,post_id:"post-threads",parent_id:null,author_hash:"a".repeat(64),content:"主评论 "+i,status:"visible",created_at:"2026-12-19 00:00:00"});
    const replyId = "reply-" + String(i).padStart(3,"0");
    e.DB.comments.set(replyId,{id:replyId,post_id:"post-threads",parent_id:id,author_hash:"b".repeat(64),content:"回复 "+i,status:"visible",created_at:"2026-12-19 00:00:01"});
  }
  const first = await (await worker.fetch(request("/api/posts/post-threads/comments"),e)).json();
  assert.equal(first.comments.length,100);
  assert.equal(first.hasMore,true);
  const secondResponse = await worker.fetch(request("/api/posts/post-threads/comments?before="+encodeURIComponent(first.nextCursor)),e);
  const second = await secondResponse.json();
  assert.equal(secondResponse.status,200,JSON.stringify(second));
  assert.equal(second.comments.length,2);
  assert.deepEqual(second.comments.map(item=>item.id),["root-000","reply-000"]);
  assert.equal(second.comments[1].parentId,second.comments[0].id);
});

test("market overview aggregates only mature active same-currency posts and protects small buckets", async () => {
  const e=env();
  for(let p=0;p<3;p++){
    const id="market-"+p;
    e.DB.posts.set(id,{id,title:id,category:"闲置好物",currency:"CNY",status:"active",created_at:"2026-12-19 10:00:00"});
    for(let i=0;i<5;i++)e.DB.bids.push({id:id+"-bid-"+i,post_id:id,amount_minor:(100+p*20+i)*100,created_at:"2026-12-19 11:00:00"});
  }
  e.DB.posts.set("market-immature",{id:"market-immature",category:"闲置好物",currency:"CNY",status:"active",created_at:"2026-12-19 10:00:00"});
  for(let i=0;i<4;i++)e.DB.bids.push({id:"immature-"+i,post_id:"market-immature",amount_minor:15000+i*100,created_at:"2026-12-19 11:00:00"});
  e.DB.posts.set("market-hidden",{id:"market-hidden",category:"闲置好物",currency:"CNY",status:"hidden",created_at:"2026-12-19 10:00:00"});
  for(let i=0;i<10;i++)e.DB.bids.push({id:"hidden-"+i,post_id:"market-hidden",amount_minor:1,created_at:"2026-12-19 11:00:00"});
  e.DB.posts.set("market-usd",{id:"market-usd",category:"闲置好物",currency:"USD",status:"active",created_at:"2026-12-19 10:00:00"});
  for(let i=0;i<10;i++)e.DB.bids.push({id:"usd-"+i,post_id:"market-usd",amount_minor:1,created_at:"2026-12-19 11:00:00"});
  const response=await worker.fetch(request("/api/market/overview?currency=CNY&days=90"),e);
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.summary.maturePosts,3);
  assert.equal(data.summary.eligiblePosts,4);
  assert.equal(data.summary.matureCoveragePercent,75);
  assert.equal(data.methodology.postMaturityVotes,5);
  assert.equal(data.methodology.minimumMarketPosts,3);
  assert.equal(data.summary.quotes,15);
  assert.equal(data.categories.length,1);
  assert.equal(data.categories[0].posts,3);
  assert.equal(data.trends.length,1);
  assert.equal(data.trends[0].posts,3);
  assert.equal(data.minimumPostVotes,5);
  assert.equal(data.minimumBucketPosts,3);
  assert.equal((await worker.fetch(request("/api/market/overview?currency=BAD"),e)).status,400);
  assert.equal((await worker.fetch(request("/api/market/overview?currency=CNY&category=invalid"),e)).status,400);
});
test("market report discloses mature sample coverage in the UI and CSV export", async () => {
  const page = await readFile(new URL("../src/ui/index.source.html", import.meta.url), "utf8");
  assert.match(page, /summary\.matureCoveragePercent/);
  assert.match(page, /summary\.eligiblePosts/);
  assert.match(page, /成熟样本覆盖率\(%\)/);
  assert.match(page, /成熟样本覆盖率/);
});

test("market price metrics stay hidden until three mature products exist", async () => {
  const e=env();
  for(let p=0;p<2;p++){
    const id="market-small-"+p;
    e.DB.posts.set(id,{id,category:"闲置好物",currency:"CNY",status:"active",created_at:"2026-12-19 10:00:00"});
    for(let i=0;i<5;i++)e.DB.bids.push({id:id+"-"+i,post_id:id,amount_minor:10000+i*100,created_at:"2026-12-19 11:00:00"});
  }
  const response=await worker.fetch(request("/api/market/overview?currency=CNY&days=90"),e);
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.summary.maturePosts,2);
  assert.equal(data.summary.eligiblePosts,2);
  assert.equal(data.summary.matureCoveragePercent,100);
  assert.equal(data.summary.median,null);
  assert.equal(data.summary.average,null);
  assert.equal(data.categories.length,0);
  assert.equal(data.trends.length,0);
});
test("valuation history exposes only time buckets with at least five estimates", async () => {
  const e=env();
  e.DB.posts.set("history-post",{id:"history-post",status:"active",currency:"CNY"});
  for(let i=0;i<4;i++)e.DB.bids.push({id:"small-"+i,post_id:"history-post",amount_minor:10000+i*100,created_at:"2026-12-18 10:00:00"});
  for(let i=0;i<5;i++)e.DB.bids.push({id:"mature-"+i,post_id:"history-post",amount_minor:12000+i*100,created_at:"2026-12-19 10:00:00"});
  const response=await worker.fetch(request("/api/posts/history-post/history?days=90&granularity=day"),e);
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.revealed,true);
  assert.equal(data.buckets.length,1);
  assert.equal(data.buckets[0].votes,5);
  assert.equal(data.buckets[0].median,122);
  assert.equal(data.minimumBucketVotes,5);
  assert.equal((await worker.fetch(request("/api/posts/history-post/history?days=7"),e)).status,400);
  assert.equal((await worker.fetch(request("/api/posts/missing/history"),e)).status,404);
});

test("comparison API enforces two to four active same-category same-currency revealed posts", async () => {
  const e=env();
  for(const [id,currency,category] of [
    ["compare-a","CNY","闲置好物"],["compare-b","CNY","闲置好物"],
    ["compare-usd","USD","闲置好物"],["compare-other","CNY","技能服务"],
    ["compare-small","CNY","闲置好物"]
  ]) e.DB.posts.set(id,{id,title:id,category,currency,status:"active",created_at:"2026-12-19 10:00:00"});
  for(const id of ["compare-a","compare-b","compare-usd","compare-other"]) {
    for(let i=0;i<5;i++)e.DB.bids.push({id:id+"-"+i,post_id:id,amount_minor:10000+i*1000});
  }
  for(let i=0;i<2;i++)e.DB.bids.push({id:"small-"+i,post_id:"compare-small",amount_minor:10000});
  const good=await worker.fetch(request("/api/compare?ids=compare-a,compare-b"),e);
  assert.equal(good.status,200);
  const data=await good.json();
  assert.equal(data.count,2);
  assert.equal(data.currency,"CNY");
  assert.deepEqual(data.items.map(item=>item.id),["compare-a","compare-b"]);
  assert.equal((await worker.fetch(request("/api/compare?ids=compare-a,compare-usd"),e)).status,422);
  assert.equal((await worker.fetch(request("/api/compare?ids=compare-a,compare-other"),e)).status,422);
  assert.equal((await worker.fetch(request("/api/compare?ids=compare-a,compare-small"),e)).status,409);
  assert.equal((await worker.fetch(request("/api/compare?ids=compare-a"),e)).status,400);
  assert.equal((await worker.fetch(request("/api/compare?ids=compare-a,compare-b,compare-a"),e)).status,400);
});
test("valuation insights disclose only aggregates, hide small samples, and calculate robust statistics", async () => {
  const e = env();
  e.DB.posts.set("insight-post", {
    id:"insight-post", title:"估价报告测试", category:"闲置好物",
    currency:"CNY", status:"active"
  });
  const add = values => values.forEach((amount, i) => e.DB.bids.push({
    id:"insight-bid-"+i, post_id:"insight-post", amount_minor:amount
  }));
  add([10000, 11000, 12000, 13000]);
  const locked = await worker.fetch(request("/api/posts/insight-post/insights"), e);
  assert.equal(locked.status, 200);
  assert.deepEqual(await locked.json(), {revealed:false,votes:4,minimumVotes:5});

  add([14000, 15000, 16000, 17000, 18000, 1000000]);
  const response = await worker.fetch(request("/api/posts/insight-post/insights"), e);
  assert.equal(response.status, 200);
  const report = await response.json();
  assert.equal(report.revealed, true);
  assert.equal(report.votes, 10);
  assert.equal(report.currency, "CNY");
  assert.equal(report.median, 145);
  assert.equal(report.minimum, 100);
  assert.equal(report.maximum, 10000);
  assert.equal(report.trimmedMean, 145);
  assert.ok(Number.isFinite(report.trimmedMean));
  assert.ok(report.outlierCount >= 1);
  assert.ok(report.outlierRatio > 0);
  assert.equal(report.signalQuality.sampleSize, 10);
  // The IQR is narrow despite one extreme value; flag the outlier ratio
  // as developing rather than mislabeling the central spread as high.
  assert.equal(report.signalQuality.dispersion, "low");
  assert.equal(report.signalQuality.level, "developing");
  assert.ok(report.signalQuality.reasons.includes("outlier_share_high"));
  assert.equal(report.outlierRatio, 0.1, "a 10% outlier share should be surfaced as a quality warning");
  assert.equal(report.centralAgreement, "strong");
  assert.equal(report.medianTrimmedGapRatio, 0);
  assert.equal(report.peerEvidence.level, "unavailable");
  assert.equal(report.peerEvidence.sampleSize, 0);
  assert.equal(report.methodology, "median_iqr_trimmed_mean_agreement_v2");
  assert.equal("amounts" in report, false);
  assert.equal("visitorIds" in report, false);

  e.DB.posts.set("six-sample-post", {
    id:"six-sample-post", title:"六份报价测试", category:"闲置好物",
    currency:"CNY", status:"active"
  });
  [10000, 20000, 30000, 40000, 50000, 60000].forEach((amount, i) =>
    e.DB.bids.push({id:"six-sample-bid-"+i,post_id:"six-sample-post",amount_minor:amount})
  );
  const sixSampleResponse = await worker.fetch(request("/api/posts/six-sample-post/insights"), e);
  const sixSampleReport = await sixSampleResponse.json();
  assert.equal(sixSampleResponse.status,200);
  assert.equal(sixSampleReport.votes,6);
  assert.equal(sixSampleReport.trimmedMean,350,
    "with six samples, floor(10%) is zero, so neither tail should be removed");

  const missing = await worker.fetch(request("/api/posts/missing/insights"), e);
  assert.equal(missing.status, 404);
  const invalid = await worker.fetch(request("/api/posts/insight-post/insights?offset=-1"), e);
  assert.equal(invalid.status, 200, "the aggregate endpoint does not accept or need pagination");
});


test("valuation report benchmarks only active same-category same-currency posts with revealed samples", async () => {
  const e = env();
  e.DB.posts.set("target", {id:"target",title:"目标商品",owner_hash:"target-owner",category:"闲置好物",currency:"CNY",status:"active"});
  for (const [id,title,currency,category,status,values] of [
    ["peer-a","同类商品 A","CNY","闲置好物","active",[10000,11000,12000,13000,14000]],
    ["peer-b","同类商品 B","CNY","闲置好物","active",[20000,21000,22000,23000,24000]],
    ["peer-c","同类商品 C","CNY","闲置好物","active",[15000,16000,17000,18000,19000]],
    ["peer-small","样本不足","CNY","闲置好物","active",[10000,11000]],
    ["peer-usd","美元商品","USD","闲置好物","active",[10000,11000,12000,13000,14000]],
    ["peer-hidden","隐藏商品","CNY","闲置好物","hidden",[10000,11000,12000,13000,14000]],
    ["peer-other","其他分类","CNY","技能服务","active",[10000,11000,12000,13000,14000]]
  ]) {
    e.DB.posts.set(id,{id,title,owner_hash:"peer-owner-"+id,category,currency,status,created_at:"2026-12-19 10:00:00"});
    values.forEach((amount,i)=>e.DB.bids.push({id:id+"-bid-"+i,post_id:id,amount_minor:amount}));
  }
  [10000,11000,12000,13000,14000].forEach((amount,i)=>e.DB.bids.push({id:"target-bid-"+i,post_id:"target",amount_minor:amount}));
  const response=await worker.fetch(request("/api/posts/target/insights"),e);
  assert.equal(response.status,200);
  const report=await response.json();
  assert.equal(report.peerCount,3);
  assert.equal(report.peerMedian,170);
  assert.deepEqual(report.marketContext,{level:"supporting",windowDays:90,maturePosts:3,quotes:15,median:170});
  assert.deepEqual(report.comparables.map(item=>item.id),["peer-c","peer-b","peer-a"]);
  assert.ok(report.comparables.every(item=>item.votes>=5));
});



test("valuation peer selection filters for mature samples before applying the recent-post limit", async () => {
  const e = env();
  e.DB.posts.set("mature-target", {id:"mature-target",title:"目标",owner_hash:"target-owner",category:"闲置好物",currency:"CNY",status:"active"});
  for (let i=0;i<60;i++) {
    const id="immature-newer-"+i;
    e.DB.posts.set(id,{id,title:id,owner_hash:"other-"+i,category:"闲置好物",currency:"CNY",status:"active",created_at:"2026-12-20 "+String(i%24).padStart(2,"0")+":00:00"});
    e.DB.bids.push({id:id+"-bid",post_id:id,amount_minor:10000+i});
  }
  e.DB.posts.set("mature-older",{id:"mature-older",title:"较早但有效的同类作品",owner_hash:"other-mature",category:"闲置好物",currency:"CNY",status:"active",created_at:"2026-12-10 10:00:00"});
  for(let i=0;i<5;i++) e.DB.bids.push({id:"mature-older-"+i,post_id:"mature-older",amount_minor:15000+i*100});
  for(let i=0;i<5;i++) e.DB.bids.push({id:"mature-target-"+i,post_id:"mature-target",amount_minor:12000+i*100});

  const response=await worker.fetch(request("/api/posts/mature-target/insights"),e);
  assert.equal(response.status,200);
  const report=await response.json();
  assert.deepEqual(report.comparables.map(item=>item.id),["mature-older"]);
  assert.equal(report.peerCount,1);
  assert.equal(report.peerMedian,152);
  const query=e.DB.executedSql.find(sql=>sql.includes("valuation-comparables-v1"));
  assert.ok(query.includes("SELECT COUNT(*) FROM bids eligible_bids"));
  assert.ok(query.includes("eligible_bids.post_id = p.id"));
});

test("valuation peer benchmarks include legacy CNY posts with null currency", async () => {
  const e = env();
  e.DB.posts.set("legacy-target", {id:"legacy-target",title:"目标",owner_hash:"creator-a",category:"闲置好物",currency:null,status:"active"});
  e.DB.posts.set("legacy-peer", {id:"legacy-peer",title:"旧版同类内容",owner_hash:"creator-b",category:"闲置好物",currency:null,status:"active",created_at:"2026-12-18 10:00:00"});
  for (let i=0;i<5;i++) e.DB.bids.push({id:"legacy-bid-"+i,post_id:"legacy-peer",amount_minor:8800+i*100});
  for (let i=0;i<5;i++) e.DB.bids.push({id:"legacy-target-bid-"+i,post_id:"legacy-target",amount_minor:10000+i*100});
  const response=await worker.fetch(request("/api/posts/legacy-target/insights"),e);
  assert.equal(response.status,200);
  const report=await response.json();
  assert.deepEqual(report.comparables.map(item=>item.id),["legacy-peer"]);
  assert.equal(report.peerMedian,90);
});

test("valuation peer benchmarks exclude the current creator's own posts", async () => {
  const e = env();
  e.DB.posts.set("target-own", {id:"target-own",title:"目标",owner_hash:"creator-a",category:"闲置好物",currency:"CNY",status:"active"});
  for (const [id,ownerHash,amount] of [["own-peer","creator-a",9000],["public-peer","creator-b",15000]]) {
    e.DB.posts.set(id,{id,title:id,owner_hash:ownerHash,category:"闲置好物",currency:"CNY",status:"active",created_at:"2026-12-19 10:00:00"});
    for (let i=0;i<5;i++) e.DB.bids.push({id:id+"-"+i,post_id:id,amount_minor:amount+i*100});
  }
  for (let i=0;i<5;i++) e.DB.bids.push({id:"target-own-"+i,post_id:"target-own",amount_minor:12000+i*100});
  const response=await worker.fetch(request("/api/posts/target-own/insights"),e);
  assert.equal(response.status,200);
  const report=await response.json();
  assert.deepEqual(report.comparables.map(item=>item.id),["public-peer"]);
  assert.equal(report.peerMedian,152);
});

test("creator public profiles expose only opted-in active content and no identity secrets",async()=>{
 const e=env(),owner="11111111-1111-4111-8111-111111111111",hash=await sha256ForTest(owner);
 e.DB.posts.set("public-post",{id:"public-post",owner_hash:hash,status:"active",title:"公开作品",category:"闲置好物",views:12});
 e.DB.posts.set("paused-post",{id:"paused-post",owner_hash:hash,status:"closed",title:"暂停作品",category:"闲置好物",views:99});
 const headers={Cookie:"value_owner="+owner};
 const saved=await (await worker.fetch(request("/api/me/profile",{method:"PUT",headers,body:{displayName:"价格观察员",bio:"分享真实估价经验",isPublic:true}}),e)).json();
 const response=await worker.fetch(request("/api/creators/"+saved.profile.publicId),e);assert.equal(response.status,200);
 const result=await response.json();assert.equal(result.posts.length,1);assert.equal(result.posts[0].id,"public-post");
 assert.equal("owner_hash" in result.profile,false);assert.equal("owner_hash" in result,false);
 await worker.fetch(request("/api/me/profile",{method:"PUT",headers,body:{displayName:"价格观察员",bio:"",isPublic:false}}),e);
 assert.equal((await worker.fetch(request("/api/creators/"+saved.profile.publicId),e)).status,404);
});
test("public creator profiles expose viewer-specific follow state and current follower totals",async()=>{
 const e=env(),owner="11111111-1111-4111-8111-111111111111",follower="223e4567-e89b-42d3-a456-426614174000";
 const ownerHash=await sha256ForTest(owner),headers={Cookie:"value_owner="+follower};
 const saved=await (await worker.fetch(request("/api/me/profile",{method:"PUT",headers:{Cookie:"value_owner="+owner},body:{displayName:"主页状态测试",bio:"",isPublic:true}}),e)).json();
 const publicId=saved.profile.publicId;
 const anonymous=await (await worker.fetch(request("/api/creators/"+publicId),e)).json();
 assert.deepEqual(anonymous.viewer,{isOwn:false,isFollowing:false});
 assert.equal(anonymous.stats.followers,0);
 const follow=await worker.fetch(request("/api/me/following",{method:"PUT",headers,body:{publicId,following:true}}),e);
 assert.equal(follow.status,200);
 const followed=await (await worker.fetch(request("/api/creators/"+publicId,{headers}),e)).json();
 assert.deepEqual(followed.viewer,{isOwn:false,isFollowing:true});
 assert.equal(followed.stats.followers,1);
 const own=await (await worker.fetch(request("/api/creators/"+publicId,{headers:{Cookie:"value_owner="+owner}}),e)).json();
 assert.deepEqual(own.viewer,{isOwn:true,isFollowing:false});
 assert.equal(own.stats.followers,1);
 const remove=await worker.fetch(request("/api/me/following",{method:"PUT",headers,body:{publicId,following:false}}),e);
 assert.equal((await remove.json()).followerCount,0);
 const refreshed=await (await worker.fetch(request("/api/creators/"+publicId,{headers}),e)).json();
 assert.equal(refreshed.viewer.isFollowing,false);
 assert.equal(refreshed.stats.followers,0);
});
test("creator follows are private per anonymous owner, idempotent, and only target public creators",async()=>{
 const e=env();
 const owner="123e4567-e89b-42d3-a456-426614174000";
 const follower="223e4567-e89b-42d3-a456-426614174000";
 const hash=await sha256ForTest(owner);
 const targetHash=await sha256ForTest("323e4567-e89b-42d3-a456-426614174000");
 e.DB.creatorProfiles.set(targetHash,{owner_hash:targetHash,public_id:"423e4567-e89b-42d3-a456-426614174000",display_name:"公开创作者",bio:"",is_public:1});
 e.DB.creatorProfiles.set(hash,{owner_hash:hash,public_id:"523e4567-e89b-42d3-a456-426614174000",display_name:"本人",bio:"",is_public:1});
 const target="423e4567-e89b-42d3-a456-426614174000";
 const self=await worker.fetch(request("/api/me/following",{method:"PUT",headers:{Cookie:"value_owner="+owner},body:{publicId:"523e4567-e89b-42d3-a456-426614174000",following:true}}),e);
 assert.equal(self.status,409);
 const follow=await worker.fetch(request("/api/me/following",{method:"PUT",headers:{Cookie:"value_owner="+owner},body:{publicId:target,following:true}}),e);
 assert.equal(follow.status,200);assert.equal((await follow.json()).followerCount,1);
 assert.equal(e.DB.notifications.size,1,"a newly created follow emits exactly one notification");
 const notice=[...e.DB.notifications.values()][0];
 assert.equal(notice.owner_hash,targetHash,"the notification belongs to the followed creator");
 assert.equal(notice.type,"new_follower");
 await worker.fetch(request("/api/me/following",{method:"PUT",headers:{Cookie:"value_owner="+owner},body:{publicId:target,following:true}}),e);
 assert.equal(e.DB.notifications.size,1,"repeated follow is idempotent and must not duplicate notifications");
 const list=await worker.fetch(request("/api/me/following",{headers:{Cookie:"value_owner="+owner}}),e);
 assert.equal((await list.json()).following.length,1);
 const isolated=await worker.fetch(request("/api/me/following",{headers:{Cookie:"value_owner="+follower}}),e);
 assert.equal((await isolated.json()).following.length,0);
 const remove=await worker.fetch(request("/api/me/following",{method:"PUT",headers:{Cookie:"value_owner="+owner},body:{publicId:target,following:false}}),e);
 assert.equal((await remove.json()).followerCount,0);
 e.DB.creatorProfiles.get(targetHash).is_public=0;
 const hidden=await worker.fetch(request("/api/me/following",{method:"PUT",headers:{Cookie:"value_owner="+owner},body:{publicId:target,following:true}}),e);
 assert.equal(hidden.status,404);
});
test("creator follow mute is private, reversible, and removes only muted creators from feed",async()=>{
 const e=env(),owner="123e4567-e89b-42d3-a456-426614174000",followerHash=await sha256ForTest(owner);
 const targetHash=await sha256ForTest("323e4567-e89b-42d3-a456-426614174000");
 const target="423e4567-e89b-42d3-a456-426614174000";
 e.DB.creatorProfiles.set(targetHash,{owner_hash:targetHash,public_id:target,display_name:"关注对象",bio:"",is_public:1});
 e.DB.creatorFollows.set(followerHash+":"+target,{follower_hash:followerHash,creator_public_id:target,created_at:"2026-12-20 00:00:00",muted_at:null});
 e.DB.posts.set("muted-feed-item",{id:"muted-feed-item",owner_hash:targetHash,title:"关注动态",category:"闲置好物",status:"active",created_at:"2026-12-21 10:00:00",currency:"CNY",views:1});
 const headers={Cookie:"value_owner="+owner};
 const mute=await worker.fetch(request("/api/me/following/"+target+"/mute",{method:"POST",headers,body:{muted:true}}),e);
 assert.equal(mute.status,200);assert.equal((await mute.json()).muted,true);
 assert.ok(e.DB.creatorFollows.get(followerHash+":"+target).muted_at);
 const list=await worker.fetch(request("/api/me/following",{headers}),e);
 assert.equal((await list.json()).following[0].isMuted,true);
 const feed=await worker.fetch(request("/api/me/feed", {headers}),e);
 assert.equal(feed.status,200);assert.equal((await feed.json()).posts.length,0,"muted creator content is excluded from the feed");
 assert.ok(e.DB.executedSql.some(sql=>sql.includes("f.muted_at IS NULL")));
 const unmute=await worker.fetch(request("/api/me/following/"+target+"/mute",{method:"POST",headers,body:{muted:false}}),e);
 assert.equal(unmute.status,200);assert.equal((await unmute.json()).muted,false);
 assert.equal(e.DB.creatorFollows.get(followerHash+":"+target).muted_at,null);
 const restoredFeed=await worker.fetch(request("/api/me/feed",{headers}),e);assert.equal((await restoredFeed.json()).posts.length,1,"unmuting restores creator content to the feed");
 const invalid=await worker.fetch(request("/api/me/following/"+target+"/mute",{method:"POST",headers,body:{muted:"yes"}}),e);
 assert.equal(invalid.status,400);
 const other=await worker.fetch(request("/api/me/following/"+target+"/mute",{method:"POST",headers:{Cookie:"value_owner=223e4567-e89b-42d3-a456-426614174000"},body:{muted:true}}),e);
 assert.equal(other.status,404);
});
test("creator feed contains only followed public creators active posts and withholds small samples",async()=>{
 const e=env(),owner="123e4567-e89b-42d3-a456-426614174000",followerHash=await sha256ForTest(owner);
 const targetHash=await sha256ForTest("323e4567-e89b-42d3-a456-426614174000"),hiddenHash=await sha256ForTest("523e4567-e89b-42d3-a456-426614174000");
 const targetId="423e4567-e89b-42d3-a456-426614174000";
 e.DB.creatorProfiles.set(targetHash,{owner_hash:targetHash,public_id:targetId,display_name:"关注对象",bio:"",is_public:1});
 e.DB.creatorProfiles.set(hiddenHash,{owner_hash:hiddenHash,public_id:"623e4567-e89b-42d3-a456-426614174000",display_name:"私密对象",bio:"",is_public:0});
 e.DB.creatorFollows.set(followerHash+":"+targetId,{follower_hash:followerHash,creator_public_id:targetId});
 e.DB.posts.set("feed-active",{id:"feed-active",owner_hash:targetHash,title:"公开新内容",category:"闲置好物",status:"active",created_at:"2026-12-20 10:00:00",currency:"CNY",views:4,ask_minor:90000});
 e.DB.posts.set("feed-hidden",{id:"feed-hidden",owner_hash:targetHash,title:"暂停内容",category:"闲置好物",status:"closed",created_at:"2026-12-20 11:00:00"});
 e.DB.posts.set("not-followed",{id:"not-followed",owner_hash:hiddenHash,title:"未关注内容",category:"闲置好物",status:"active",created_at:"2026-12-20 12:00:00"});
 const response=await worker.fetch(request("/api/me/feed",{headers:{Cookie:"value_owner="+owner}}),e);assert.equal(response.status,200);
 const body=await response.json();assert.equal(body.posts.length,1);assert.equal(body.posts[0].id,"feed-active");
 assert.equal(body.posts[0].creatorName,"关注对象");assert.equal(body.posts[0].revealed,false);assert.equal(body.posts[0].ask,null);assert.equal(body.posts[0].average,null);
});
test("creator feed cursor pagination is stable when many posts share the same timestamp",async()=>{
 const e=env(),owner="123e4567-e89b-42d3-a456-426614174000",followerHash=await sha256ForTest(owner);
 const targetHash=await sha256ForTest("323e4567-e89b-42d3-a456-426614174000");
 const targetId="423e4567-e89b-42d3-a456-426614174000";
 e.DB.creatorProfiles.set(targetHash,{owner_hash:targetHash,public_id:targetId,display_name:"高频创作者",bio:"",is_public:1});
 e.DB.creatorFollows.set(followerHash+":"+targetId,{follower_hash:followerHash,creator_public_id:targetId,created_at:"2026-12-20 00:00:00",muted_at:null});
 for(let index=0;index<32;index++){
  const id="feed-page-"+String(index).padStart(2,"0");
  e.DB.posts.set(id,{id,owner_hash:targetHash,title:"分页内容 "+index,category:"闲置好物",status:"active",created_at:"2026-12-21 10:00:00",currency:"CNY",views:index});
 }
 const headers={Cookie:"value_owner="+owner};
 const first=await worker.fetch(request("/api/me/feed", {headers}),e);
 assert.equal(first.status,200);
 const firstPage=await first.json();
 assert.equal(firstPage.posts.length,30);
 assert.equal(firstPage.hasMore,true);
 assert.ok(firstPage.nextCursor);
 const second=await worker.fetch(request("/api/me/feed?cursor="+encodeURIComponent(firstPage.nextCursor),{headers}),e);
 assert.equal(second.status,200);
 const secondPage=await second.json();
 assert.equal(secondPage.posts.length,2);
 assert.equal(secondPage.hasMore,false);
 assert.equal(secondPage.nextCursor,null);
 const combined=[...firstPage.posts,...secondPage.posts].map(post=>post.id);
 assert.equal(new Set(combined).size,32,"cursor pages must not repeat posts");
 assert.deepEqual(combined,Array.from({length:32},(_,index)=>"feed-page-"+String(31-index).padStart(2,"0")));
});
test("creator feed requires identity and validates pagination",async()=>{
 const e=env();assert.equal((await worker.fetch(request("/api/me/feed"),e)).status,401);
 const owner="123e4567-e89b-42d3-a456-426614174000";
 assert.equal((await worker.fetch(request("/api/me/feed?offset=-1",{headers:{Cookie:"value_owner="+owner}}),e)).status,400);
 assert.equal((await worker.fetch(request("/api/me/feed?cursor=not-a-valid-cursor",{headers:{Cookie:"value_owner="+owner}}),e)).status,400);
 assert.equal((await worker.fetch(request("/api/me/feed?cursor=2026-12-20%2010%3A00%3A00%7Cbad",{headers:{Cookie:"value_owner="+owner}}),e)).status,400);
});

test("creator following requires a valid anonymous owner and validates payload",async()=>{
 const e=env();
 assert.equal((await worker.fetch(request("/api/me/following"),e)).status,401);
 const owner="123e4567-e89b-42d3-a456-426614174000";
 const bad=await worker.fetch(request("/api/me/following",{method:"PUT",headers:{Cookie:"value_owner="+owner},body:{publicId:"bad",following:true}}),e);
 assert.equal(bad.status,400);
});

test("media upload requires creator identity and an available R2 binding",async()=>{
 const e=env();
 const unavailable=await worker.fetch(new Request("https://example.com/api/media",{method:"POST",body:new Uint8Array([0xff,0xd8,0xff])}),e);
 assert.equal(unavailable.status,503);
});
test("media upload validates declared content length and rejects oversized requests early", async () => {
  const e = env({MEDIA:{async put(){throw new Error("invalid declared size must not be stored");}}});
  const owner = "value_owner=11111111-1111-4111-8111-111111111111";
  const invalid = await worker.fetch(new Request("https://example.com/api/media", {
    method: "POST",
    headers: {"Content-Type":"image/jpeg","Content-Length":"four",Cookie:owner},
    body: new Uint8Array([0xff,0xd8,0xff,0x00])
  }), e);
  assert.equal(invalid.status, 413);
  const oversized = await worker.fetch(new Request("https://example.com/api/media", {
    method: "POST",
    headers: {"Content-Type":"image/jpeg","Content-Length":String(5 * 1024 * 1024 + 1),Cookie:owner}
  }), e);
  assert.equal(oversized.status, 413);
});

test("media upload validates image signatures and records creator ownership metadata",async()=>{
 const stored=new Map();
 const e=env({MEDIA:{async put(key,value,options){stored.set(key,{value,options});},async get(key){const item=stored.get(key);return item?{customMetadata:item.options.customMetadata,httpMetadata:item.options.httpMetadata,body:new Response(item.value).body}:null;}}});
 const headers={"Content-Type":"image/jpeg"};
 const bad=await worker.fetch(new Request("https://example.com/api/media",{method:"POST",headers,body:new Uint8Array([1,2,3])}),e);
 assert.equal(bad.status,415);
 const good=await worker.fetch(new Request("https://example.com/api/media",{method:"POST",headers,body:new Uint8Array([0xff,0xd8,0xff,0x00])}),e);
 assert.equal(good.status,201);
 const result=await good.json();assert.match(result.key,/^[0-9a-f]{12}\/[0-9a-f-]{36}\.jpg$/);
 assert.match(good.headers.get("set-cookie") || "",/value_owner=/);
 const object=stored.get(result.key);assert.equal(object.options.httpMetadata.contentType,"image/jpeg");
 const cookie=good.headers.get("set-cookie").match(/value_owner=([^;]+)/)[1];
 assert.equal(object.options.customMetadata.ownerHash,await sha256ForTest(cookie));
 const served=await worker.fetch(new Request("https://example.com/media/"+result.key),e);
 assert.equal(served.status,200);
 assert.equal(served.headers.get("content-type"),"image/jpeg");
 assert.equal(served.headers.get("x-content-type-options"),"nosniff");
 assert.match(served.headers.get("cache-control") || "",/immutable/);
 assert.deepEqual(new Uint8Array(await served.arrayBuffer()),new Uint8Array([0xff,0xd8,0xff,0x00]));
 const missing=await worker.fetch(new Request("https://example.com/media/aaaaaaaaaaaa/11111111-1111-4111-8111-111111111111.jpg"),e);
 assert.equal(missing.status,404);
});
test("media deletion requires owner identity and never reveals another creator's media", async () => {
  const owner = "123e4567-e89b-42d3-a456-426614174000";
  const other = "223e4567-e89b-42d3-a456-426614174000";
  const ownerHash = await sha256ForTest(owner);
  const key = ownerHash.slice(0,12) + "/123e4567-e89b-42d3-a456-426614174099.jpg";
  const stored = new Map([[key,{customMetadata:{ownerHash},httpMetadata:{contentType:"image/jpeg"},body:new Response(new Uint8Array([0xff,0xd8,0xff])).body}]]);
  const e = env({MEDIA:{async get(k){return stored.get(k)||null;},async delete(k){stored.delete(k);}}});
  const missing = await worker.fetch(new Request("https://example.com/api/media/"+key,{method:"DELETE"}),e);
  assert.equal(missing.status,401);
  const otherOwnerResponse = await worker.fetch(new Request("https://example.com/api/media/"+key,{method:"DELETE",headers:{Cookie:"value_owner="+other}}),e);
  assert.equal(otherOwnerResponse.status,404);
  assert.equal(stored.has(key),true);
});

test("media deletion refuses assets still referenced by posts and removes unreferenced owner assets", async () => {
  const owner = "123e4567-e89b-42d3-a456-426614174000";
  const ownerHash = await sha256ForTest(owner);
  const key = ownerHash.slice(0,12) + "/123e4567-e89b-42d3-a456-426614174099.jpg";
  const stored = new Map([[key,{customMetadata:{ownerHash},httpMetadata:{contentType:"image/jpeg"},body:new Response(new Uint8Array([0xff,0xd8,0xff])).body}]]);
  const e = env({MEDIA:{async get(k){return stored.get(k)||null;},async delete(k){stored.delete(k);}}});
  const cookie = {Cookie:"value_owner="+owner};
  e.DB.posts.set("media-linked",{id:"media-linked",image_key:key,status:"active"});
  const blocked = await worker.fetch(new Request("https://example.com/api/media/"+key,{method:"DELETE",headers:cookie}),e);
  assert.equal(blocked.status,409);
  assert.equal((await blocked.json()).error,"MEDIA_IN_USE");
  e.DB.posts.delete("media-linked");
  e.DB.postMedia.set(`${key}:gallery-linked`,{media_key:key,post_id:"gallery-linked"});
  const galleryBlocked = await worker.fetch(new Request("https://example.com/api/media/"+key,{method:"DELETE",headers:cookie}),e);
  assert.equal(galleryBlocked.status,409);
  e.DB.postMedia.delete(`${key}:gallery-linked`);
  const removed = await worker.fetch(new Request("https://example.com/api/media/"+key,{method:"DELETE",headers:cookie}),e);
  assert.equal(removed.status,200);
  assert.equal(stored.has(key),false);
});

test("media upload cancels oversized streaming bodies before buffering the full payload", async () => {
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(1024 * 1024));
    },
    cancel() {
      cancelled = true;
    }
  });
  const response = await worker.fetch(new Request("https://example.com/api/media", {
    method: "POST",
    headers: {
      "Content-Type": "image/jpeg",
      Cookie: "value_owner=11111111-1111-4111-8111-111111111111"
    },
    body,
    duplex: "half"
  }), env({MEDIA:{async put(){throw new Error("oversized upload must not be stored");}}}));
  assert.equal(response.status, 413);
  assert.equal((await response.json()).error, "MEDIA_TOO_LARGE");
  assert.equal(cancelled, true);
});

test("creator profile rejects missing identity and invalid fields",async()=>{
 const e=env();assert.equal((await worker.fetch(request("/api/me/profile"),e)).status,401);
 const headers={Cookie:"value_owner=11111111-1111-4111-8111-111111111111"};
 assert.equal((await worker.fetch(request("/api/me/profile",{method:"PUT",headers,body:{displayName:"",bio:"x".repeat(161),isPublic:"yes"}}),e)).status,400);
});

test("creator workspace refuses requests without the anonymous device credential", async () => {
  const e = env();
  const response = await worker.fetch(request("/api/me/posts"), e);
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, "CREATOR_IDENTITY_REQUIRED");
});


test("creator can pause and reopen only their own active or closed posts", async () => {
  const e = env();
  const owner = "123e4567-e89b-42d3-a456-426614174001";
  const ownerHash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(owner));
  const hash = [...new Uint8Array(ownerHash)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  e.DB.posts.set("owned-post", {id:"owned-post",owner_hash:hash,status:"active",title:"我的内容",views:0});
  e.DB.posts.set("other-post", {id:"other-post",owner_hash:"f".repeat(64),status:"active"});
  const headers = {Cookie:"value_owner="+owner};
  const pause = await worker.fetch(request("/api/me/posts/owned-post/status",{method:"POST",body:{status:"closed"},headers}),e);
  assert.equal(pause.status,200);
  assert.equal(e.DB.posts.get("owned-post").status,"closed");
  const reopen = await worker.fetch(request("/api/me/posts/owned-post/status",{method:"POST",body:{status:"active"},headers}),e);
  assert.equal(reopen.status,200);
  assert.equal(e.DB.posts.get("owned-post").status,"active");
  const forbidden = await worker.fetch(request("/api/me/posts/other-post/status",{method:"POST",body:{status:"closed"},headers}),e);
  assert.equal(forbidden.status,404);
  assert.equal(e.DB.posts.get("other-post").status,"active");
  const invalid = await worker.fetch(request("/api/me/posts/owned-post/status",{method:"POST",body:{status:"hidden"},headers}),e);
  assert.equal(invalid.status,400);
});

test("creator status changes require a valid anonymous owner credential", async () => {
  const e = env();
  const response = await worker.fetch(request("/api/me/posts/owned-post/status",{method:"POST",body:{status:"closed"}}),e);
  assert.equal(response.status,401);
});


test("creator workspace lists only owned posts and withholds small-sample medians", async () => {
  const e = env();
  const owner = "123e4567-e89b-42d3-a456-426614174002";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(owner));
  const ownerHash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  e.DB.posts.set("owned-five", {id:"owned-five",owner_hash:ownerHash,title:"五份报价",category:"闲置好物",currency:"CNY",status:"active",views:12,created_at:"2026-12-18"});
  e.DB.posts.set("owned-four", {id:"owned-four",owner_hash:ownerHash,title:"四份报价",category:"数码",currency:"CNY",status:"closed",views:3,created_at:"2026-12-17"});
  e.DB.posts.set("not-owned", {id:"not-owned",owner_hash:"0".repeat(64),title:"其他设备",status:"active",views:999});
  for (let i=0;i<5;i++) e.DB.bids.push({post_id:"owned-five",amount_minor:(100+i*10)*100});
  for (let i=0;i<4;i++) e.DB.bids.push({post_id:"owned-four",amount_minor:(50+i*10)*100});
  const response = await worker.fetch(request("/api/me/posts",{headers:{Cookie:"value_owner="+owner}}),e);
  assert.equal(response.status,200);
  const body = await response.json();
  assert.equal(body.count,2);
  assert.equal(body.totalCount,2);
  assert.equal(body.hasMore,false);
  assert.equal(body.nextOffset,2);
  assert.equal(body.totals.posts,2);
  assert.equal(body.totals.views,15);
  const invalidPage = await worker.fetch(request("/api/me/posts?limit=101",{headers:{Cookie:"value_owner="+owner}}),e);
  assert.equal(invalidPage.status,400);
  assert.equal(body.totals.estimates,9);
  assert.equal(body.items.find(item=>item.id==="owned-five").median,120);
  assert.equal(body.items.find(item=>item.id==="owned-four").median,null);
  assert.equal(body.items.some(item=>item.id==="not-owned"),false);
  const firstPageResponse = await worker.fetch(request("/api/me/posts?limit=1&offset=0",{headers:{Cookie:"value_owner="+owner}}),e);
  assert.equal(firstPageResponse.status,200);
  const firstPage = await firstPageResponse.json();
  assert.equal(firstPage.count,1);
  assert.equal(firstPage.totalCount,2);
  assert.equal(firstPage.hasMore,true);
  assert.equal(firstPage.nextOffset,1);
  const secondPageResponse = await worker.fetch(request("/api/me/posts?limit=1&offset=1",{headers:{Cookie:"value_owner="+owner}}),e);
  const secondPage = await secondPageResponse.json();
  assert.equal(secondPage.count,1);
  assert.equal(secondPage.hasMore,false);
  assert.notEqual(firstPage.items[0].id,secondPage.items[0].id);
});


test("comment authors can soft-delete only their own visible comments on active posts", async () => {
  const e = env();
  const owner = "comment-author-device-token-123456";
  const other = "another-comment-device-token-654321";
  const hash = async value => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))]
    .map(byte => byte.toString(16).padStart(2, "0")).join("");
  e.DB.posts.set("comment-post", {id:"comment-post",status:"active"});
  e.DB.comments.set("mine", {id:"mine",post_id:"comment-post",author_hash:await hash(owner),content:"我的评论",status:"visible"});
  e.DB.comments.set("theirs", {id:"theirs",post_id:"comment-post",author_hash:await hash(other),content:"别人的评论",status:"visible"});
  const noIdentity = await worker.fetch(request("/api/comments/mine",{method:"DELETE"}),e);
  assert.equal(noIdentity.status,401);
  const notOwner = await worker.fetch(request("/api/comments/theirs",{method:"DELETE",headers:{Cookie:"value_voter="+owner}}),e);
  assert.equal(notOwner.status,404);
  assert.equal(e.DB.comments.get("theirs").status,"visible");
  const deleted = await worker.fetch(request("/api/comments/mine",{method:"DELETE",headers:{Cookie:"value_voter="+owner}}),e);
  assert.equal(deleted.status,200);
  assert.equal((await deleted.json()).deleted,true);
  assert.equal(e.DB.comments.get("mine").status,"hidden");
  const repeated = await worker.fetch(request("/api/comments/mine",{method:"DELETE",headers:{Cookie:"value_voter="+owner}}),e);
  assert.equal(repeated.status,404);
});


test("comment reports are private, deduplicated, reviewable and can hide only the reported comment", async () => {
  const admin = "a".repeat(40);
  const e = env({ADMIN_TOKEN:admin});
  e.DB.posts.set("post-comment-report",{id:"post-comment-report",title:"测试帖子",status:"active"});
  e.DB.comments.set("reported-comment",{id:"reported-comment",post_id:"post-comment-report",author_hash:"author",content:"违规评论",status:"visible"});
  const report = await worker.fetch(request("/api/comments/reported-comment/reports",{
    method:"POST",body:{reason:"骚扰辱骂",details:"请审核"}
  }),e);
  assert.equal(report.status,201);
  const cookie = report.headers.get("Set-Cookie");
  assert.match(cookie,/value_reporter=/);
  const commentList = await worker.fetch(request("/api/posts/post-comment-report/comments",{
    headers:{Cookie:cookie.split(";")[0]}
  }),e);
  assert.equal(commentList.status,200);
  const commentListBody = await commentList.json();
  assert.equal(commentListBody.comments.find(item=>item.id==="reported-comment").reportedByMe,true);
  const anonymousList = await worker.fetch(request("/api/posts/post-comment-report/comments"),e);
  assert.equal((await anonymousList.json()).comments.find(item=>item.id==="reported-comment").reportedByMe,false);
  const duplicate = await worker.fetch(request("/api/comments/reported-comment/reports",{
    method:"POST",body:{reason:"骚扰辱骂"},headers:{Cookie:cookie.split(";")[0]}
  }),e);
  assert.equal(duplicate.status,409);
  const unauthorized = await worker.fetch(request("/api/admin/comment-reports"),e);
  assert.equal(unauthorized.status,401);
  const queue = await worker.fetch(request("/api/admin/comment-reports?limit=10",{
    headers:{Authorization:"Bearer "+admin}
  }),e);
  assert.equal(queue.status,200);
  const rows = await queue.json();
  assert.equal(rows.reports.length,1);
  assert.equal(rows.reports[0].comment_id,"reported-comment");
  const reportId = rows.reports[0].id;
  const action = await worker.fetch(request("/api/admin/comment-reports/"+reportId+"/action",{
    method:"POST",body:{action:"actioned"},headers:{Authorization:"Bearer "+admin}
  }),e);
  assert.equal(action.status,200);
  assert.equal((await action.json()).commentHidden,true);
  assert.equal(e.DB.comments.get("reported-comment").status,"hidden");
  assert.equal(e.DB.posts.get("post-comment-report").status,"active");
  const repeated = await worker.fetch(request("/api/admin/comment-reports/"+reportId+"/action",{
    method:"POST",body:{action:"dismissed"},headers:{Authorization:"Bearer "+admin}
  }),e);
  assert.equal(repeated.status,409);
});


test("creator media library lists only owned assets and marks attached images", async () => {
  const owner = "123e4567-e89b-42d3-a456-426614174000";
  const ownerHash = await sha256ForTest(owner);
  const prefix = ownerHash.slice(0,12) + "/";
  const usedKey = prefix + "123e4567-e89b-42d3-a456-426614174099.jpg";
  const freeKey = prefix + "223e4567-e89b-42d3-a456-426614174099.webp";
  const foreignKey = prefix + "323e4567-e89b-42d3-a456-426614174099.png";
  const freshKey = prefix + "423e4567-e89b-42d3-a456-426614174099.gif";
  const pendingKey = prefix + "523e4567-e89b-42d3-a456-426614174099.png";
  let listOptions;
  const e = env({MEDIA:{
    async list(options) {
      listOptions = options;
      return {
        objects:[
          {key:usedKey,size:1200,uploaded:"2026-12-20T00:00:00.000Z",customMetadata:{ownerHash},httpMetadata:{contentType:"image/jpeg"}},
          {key:freeKey,size:2400,uploaded:"2026-12-19T00:00:00.000Z",customMetadata:{ownerHash},httpMetadata:{contentType:"image/webp"}},
          {key:freshKey,size:800,uploaded:new Date(Date.now()-2*3600000).toISOString(),customMetadata:{ownerHash},httpMetadata:{contentType:"image/gif"}},
          {key:pendingKey,size:900,uploaded:new Date(Date.now()-2*3600000).toISOString(),customMetadata:{ownerHash},httpMetadata:{contentType:"image/png"}},
          {key:foreignKey,size:999,customMetadata:{ownerHash:"f".repeat(64)},httpMetadata:{contentType:"image/png"}}
        ],
        truncated:true,cursor:"next-page-token"
      };
    }
  }});
  e.DB.posts.set("media-owner-post",{id:"media-owner-post",image_key:usedKey});
  e.DB.mediaDeletions.set(pendingKey,{media_key:pendingKey,owner_hash:ownerHash});
  const response = await worker.fetch(new Request("https://value.test/api/me/media?limit=25", {
    headers:{Cookie:"value_owner="+owner,"CF-Connecting-IP":"203.0.113.10"}
  }),e);
  assert.equal(response.status,200);
  const body = await response.json();
  assert.deepEqual(body.items.map(item=>item.key),[usedKey,freeKey,freshKey,pendingKey]);
  assert.equal(body.items[0].referenced,true);
  assert.equal(body.items[0].cleanupEligible,false);
  assert.equal(body.items[1].referenced,false);
  assert.equal(body.items[1].cleanupEligible,true,"old unreferenced uploads are eligible for deliberate cleanup");
  assert.equal(body.items[1].orphanAgeHours >= 24,true);
  assert.equal(body.items[2].referenced,false);
  assert.equal(body.items[2].cleanupEligible,false,"recent uploads receive a 24-hour safety window");
  assert.equal(body.items[2].orphanAgeHours < 24,true);
  assert.equal(body.items[3].referenced,false);
  assert.equal(body.items[3].deletionPending,true,"failed R2 deletes remain visible as retryable tombstones");
  assert.equal(body.items[3].cleanupEligible,false,"pending deletion must be distinct from ordinary cleanup eligibility");
  assert.equal(body.items[0].size,1200);
  assert.equal(body.items[0].contentType,"image/jpeg");
  assert.equal(body.nextCursor,"next-page-token");
  assert.equal(listOptions.prefix,prefix);
  assert.equal(listOptions.limit,25);
  assert.deepEqual(listOptions.include,["customMetadata","httpMetadata"]);
});

test("creator media library requires identity, storage, and bounded pagination", async () => {
  const unauthorized = await worker.fetch(new Request("https://value.test/api/me/media"),env());
  assert.equal(unauthorized.status,401);
  const owner = "123e4567-e89b-42d3-a456-426614174000";
  const noStorage = await worker.fetch(new Request("https://value.test/api/me/media", {
    headers:{Cookie:"value_owner="+owner}
  }),env());
  assert.equal(noStorage.status,503);
  const e = env({MEDIA:{async list(){return {objects:[],truncated:false};}}});
  const invalid = await worker.fetch(new Request("https://value.test/api/me/media?limit=1000", {
    headers:{Cookie:"value_owner="+owner}
  }),e);
  assert.equal(invalid.status,400);
});


test("creator feed supports stable keyset cursors and rejects malformed cursors",async()=>{
 const e=env(),owner="123e4567-e89b-42d3-a456-426614174000";
 const headers={Cookie:"value_owner="+owner};
 const invalid=await worker.fetch(request("/api/me/feed?cursor=not-a-cursor",{headers}),e);
 assert.equal(invalid.status,400);
 assert.equal((await invalid.json()).error,"INVALID_FEED_CURSOR");
 const valid=await worker.fetch(request("/api/me/feed?cursor="+encodeURIComponent("2026-12-20 10:00:00|feed-active"),{headers}),e);
 assert.equal(valid.status,200);
 const body=await valid.json();
 assert.equal(body.limit,30);
 assert.equal(body.nextCursor,null);
 assert.match(source,/LIMIT 31 OFFSET \?/);
 assert.match(source,/p\.created_at < \?/);
 assert.match(source,/INVALID_FEED_CURSOR/);
});


test("creator feed keyset pagination returns each followed post once across new pages",async()=>{
 const e=env(),owner="123e4567-e89b-42d3-a456-426614174000";
 const ownerHash=await sha256ForTest(owner),targetHash=await sha256ForTest("323e4567-e89b-42d3-a456-426614174000");
 const targetId="423e4567-e89b-42d3-a456-426614174000";
 e.DB.creatorProfiles.set(targetHash,{owner_hash:targetHash,public_id:targetId,display_name:"关注对象",bio:"",is_public:1});
 e.DB.creatorFollows.set(ownerHash+":"+targetId,{follower_hash:ownerHash,creator_public_id:targetId});
 for(let n=0;n<32;n++){
  const minute=String(n).padStart(2,"0");
  e.DB.posts.set("feed-"+minute,{id:"feed-"+minute,owner_hash:targetHash,title:"内容 "+minute,category:"闲置好物",status:"active",created_at:"2026-12-20 10:"+minute+":00",currency:"CNY",views:1});
 }
 const headers={Cookie:"value_owner="+owner};
 const first=await worker.fetch(request("/api/me/feed",{headers}),e);
 const firstBody=await first.json();
 assert.equal(firstBody.posts.length,30);
 assert.equal(firstBody.hasMore,true);
 assert.equal(firstBody.posts[0].id,"feed-31");
 assert.equal(firstBody.posts[29].id,"feed-02");
 assert.equal(firstBody.nextCursor,"2026-12-20 10:02:00|feed-02");
 const second=await worker.fetch(request("/api/me/feed?cursor="+encodeURIComponent(firstBody.nextCursor),{headers}),e);
 const secondBody=await second.json();
 assert.deepEqual(secondBody.posts.map(post=>post.id),["feed-01","feed-00"]);
 assert.equal(secondBody.hasMore,false);
 assert.equal(secondBody.nextCursor,null);
});



test("discovery pagination keeps a first-page snapshot when newer posts arrive", async () => {
  const e=env();
  for(let index=0;index<102;index++){
    const id="snapshot-post-"+String(index).padStart(3,"0");
    e.DB.posts.set(id,{id,title:"快照测试 "+index,category:"闲置好物",currency:"CNY",ask_minor:10000,views:0,status:"active",created_at:"2026-12-21 00:"+String(Math.floor(index/60)).padStart(2,"0")+":"+String(index%60).padStart(2,"0")});
  }
  const firstResponse=await worker.fetch(request("/api/discover?sort=newest"),e);
  assert.equal(firstResponse.status,200);
  const first=await firstResponse.json();
  assert.equal(first.posts.length,100);
  assert.equal(first.hasMore,true);
  assert.match(first.snapshot,/^2026-12-21 00:01:41\|snapshot-post-101$/);

  const id="snapshot-post-newer";
  e.DB.posts.set(id,{id,title:"后来发布",category:"闲置好物",currency:"CNY",ask_minor:10000,views:0,status:"active",created_at:"2026-12-22 00:00:00"});
  const secondResponse=await worker.fetch(request("/api/discover?sort=newest&offset=100&snapshot="+encodeURIComponent(first.snapshot)),e);
  assert.equal(secondResponse.status,200);
  const second=await secondResponse.json();
  assert.deepEqual(second.posts.map(post=>post.id),["snapshot-post-001","snapshot-post-000"]);
  assert.equal(second.hasMore,false);
  assert.equal(second.total,102);

  const invalid=await worker.fetch(request("/api/discover?snapshot=malformed"),e);
  assert.equal(invalid.status,400);
  assert.equal((await invalid.json()).error,"INVALID_DISCOVERY_SNAPSHOT");
});

test("discovery recommendations expose only public creator profiles and viewer-safe follow flags", () => {
  assert.match(source, /LEFT JOIN creator_profiles cp ON cp\.owner_hash = p\.owner_hash AND cp\.is_public = 1/);
  assert.match(source, /CASE WHEN \? <> '' AND cp\.owner_hash = \? THEN 1 ELSE 0 END AS creator_is_own/);
  assert.match(source, /cf\.follower_hash = \? AND cf\.creator_public_id = cp\.public_id/);
  assert.match(source, /canFollow: Boolean\(viewerHash\)/);
});


test("concurrent new comments cannot create duplicate unread notifications for the same post", () => {
  assert.match(source, /INSERT OR IGNORE INTO creator_notifications \(id, owner_hash, type, post_id, comment_id, message\)/);
  assert.match(source, /WHERE NOT EXISTS \([\s\S]*?type = 'new_comment'[\s\S]*?read_at IS NULL/);
  assert.match(source, /await env\.DB\.batch\(\[[\s\S]*?commentInsert[\s\S]*?INSERT OR IGNORE INTO creator_notifications/);
});

test("hiding comments atomically resolves their unread creator notifications", () => {
  assert.match(source, /UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE owner_hash = \? AND comment_id = \? AND type = 'new_comment' AND read_at IS NULL/);
  assert.match(source, /c\.status = 'hidden' AND p\.owner_hash = \?/);
  assert.match(source, /const results = statements\.length \? await env\.DB\.batch\(statements\) : \[\]/);
  assert.match(source, /const results = await env\.DB\.batch\(statements\)/);
  assert.match(source, /index \* \(action === "hide" \? 2 : 1\)/);
});

test("creator replies are owner-scoped, rate-limited, and only exposed on public comment threads", () => {
  assert.match(source, /creatorCommentReplyMatch = url\.pathname\.match\(\/\^\\\/api\\\/me\\\/comments\\\/\(\[\^\/\]\+\)\\\/reply\$\/\)/);
  assert.match(source, /p\.owner_hash = \?/);
  assert.match(source, /creator-comment-reply/);
  assert.match(source, /COMMENT_NOT_VISIBLE/);
  assert.match(source, /LEFT JOIN creator_profiles cp ON cp\.owner_hash = \? AND cp\.is_public = 1/);
  assert.match(source, /creatorReplyAuthor/);
  assert.match(source, /WHERE NOT EXISTS \([\s\S]*?type = 'new_comment'[\s\S]*?read_at IS NULL[\s\S]*?datetime\('now', '-24 hours'\)/);
});


test("creator notification endpoints enforce creator ownership, bounded pagination, and read-all updates", () => {
  assert.match(source, /url\.pathname === "\/api\/me\/notifications"/);
  assert.match(source, /creator-notifications-read/);
  assert.match(source, /creator-notifications-write/);
  assert.match(source, /INVALID_NOTIFICATION_PAGE/);
  assert.match(source, /UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP WHERE owner_hash = \? AND read_at IS NULL/);
  assert.match(source, /creator_notifications \(id, owner_hash, type, post_id, comment_id, message\)/);
  assert.match(source, /new_follower/);
  assert.match(source, /new_reveal/);
  assert.match(source, /INSERT OR IGNORE INTO creator_notifications/);
  assert.match(source, /SELECT COUNT\(\*\) FROM bids WHERE post_id = \?/);
  assert.match(source, /statements\.push\(env\.DB\.prepare\(/);
  assert.ok(source.includes("batchResults = await env.DB.batch(statements)"));
  assert.match(source, /const votes = Number\(result\.votes \|\| 0\)/);
  assert.match(source, /你的内容已达到 5 份有效估价/);
  assert.doesNotMatch(source, /Unable to create valuation reveal notification/);
});

test("global unread notification count is a lightweight owner-scoped endpoint", () => {
  assert.match(source, /url\.pathname === "\/api\/me\/notifications\/unread-count"/);
  assert.match(source, /creator-notifications-count/);
  assert.match(source, /SELECT COUNT\(\*\) AS total FROM creator_notifications WHERE owner_hash = \? AND read_at IS NULL/);
  assert.match(source, /unreadCount: Math\.max\(0, Number\(unread\?\.total \|\| 0\)\)/);
});
test("global unread notification count is authenticated, private per owner, and exposes no notification content", async () => {
  const e=env();
  const ownerA="11111111-1111-4111-8111-111111111111";
  const ownerB="22222222-2222-4222-8222-222222222222";
  const hashA=await sha256ForTest(ownerA), hashB=await sha256ForTest(ownerB);
  e.DB.notifications.set("a-unread-1",{owner_hash:hashA,read_at:null,message:"private A1"});
  e.DB.notifications.set("a-unread-2",{owner_hash:hashA,read_at:null,message:"private A2"});
  e.DB.notifications.set("a-read",{owner_hash:hashA,read_at:"2026-12-20 10:00:00",message:"already read"});
  e.DB.notifications.set("b-unread",{owner_hash:hashB,read_at:null,message:"private B"});
  const anonymous=await worker.fetch(request("/api/me/notifications/unread-count"),e);
  assert.equal(anonymous.status,401);
  const responseA=await worker.fetch(request("/api/me/notifications/unread-count",{headers:{Cookie:"value_owner="+ownerA}}),e);
  assert.equal(responseA.status,200);
  const bodyA=await responseA.json();
  assert.deepEqual(bodyA,{unreadCount:2});
  const responseB=await worker.fetch(request("/api/me/notifications/unread-count",{headers:{Cookie:"value_owner="+ownerB}}),e);
  assert.equal(responseB.status,200);
  assert.deepEqual(await responseB.json(),{unreadCount:1});
});

test("bulk notification updates are authenticated, bounded, owner-scoped, and idempotent", async () => {
  const e = env();
  const ownerA = "11111111-1111-4111-8111-111111111111";
  const ownerB = "22222222-2222-4222-8222-222222222222";
  const hashA = await sha256ForTest(ownerA), hashB = await sha256ForTest(ownerB);
  e.DB.notifications.set("a-1", {id:"a-1",owner_hash:hashA,read_at:null});
  e.DB.notifications.set("a-2", {id:"a-2",owner_hash:hashA,read_at:"2026-12-20 10:00:00"});
  e.DB.notifications.set("b-1", {id:"b-1",owner_hash:hashB,read_at:null});
  const anonymous = await worker.fetch(request("/api/me/notifications/bulk",{method:"POST",body:{action:"read",ids:["a-1"]}}),e);
  assert.equal(anonymous.status,401);
  const invalid = await worker.fetch(request("/api/me/notifications/bulk",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{action:"delete",ids:["a-1"]}}),e);
  assert.equal(invalid.status,400);
  const tooMany = await worker.fetch(request("/api/me/notifications/bulk",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{action:"read",ids:Array.from({length:11},(_,i)=>"id-"+i)}}),e);
  assert.equal(tooMany.status,400);
  const read = await worker.fetch(request("/api/me/notifications/bulk",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{action:"read",ids:["a-1","b-1"]}}),e);
  assert.equal(read.status,200);
  assert.deepEqual(await read.json(),{ok:true,action:"read",requested:2,updated:1,unreadCount:0});
  assert.equal(e.DB.notifications.get("a-1").read_at !== null,true);
  assert.equal(e.DB.notifications.get("b-1").read_at,null,"another creator's notification must not change");
  const unread = await worker.fetch(request("/api/me/notifications/bulk",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{action:"unread",ids:["a-1","a-2"]}}),e);
  assert.equal(unread.status,200);
  assert.deepEqual(await unread.json(),{ok:true,action:"unread",requested:2,updated:2,unreadCount:2});
  const repeat = await worker.fetch(request("/api/me/notifications/bulk",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{action:"unread",ids:["a-1","a-2"]}}),e);
  assert.equal(repeat.status,200);
  assert.deepEqual(await repeat.json(),{ok:true,action:"unread",requested:2,updated:0,unreadCount:2});
  assert.equal(e.DB.notifications.get("b-1").read_at,null);
});

test("creator notification read writes are owner-scoped, idempotent, and update unread counts", async () => {
  const e=env();
  const ownerA="11111111-1111-4111-8111-111111111111";
  const ownerB="22222222-2222-4222-8222-222222222222";
  const hashA=await sha256ForTest(ownerA),hashB=await sha256ForTest(ownerB);
  e.DB.notifications.set("a-1",{id:"a-1",owner_hash:hashA,read_at:null,message:"private A"});
  e.DB.notifications.set("a-2",{id:"a-2",owner_hash:hashA,read_at:null,message:"private A2"});
  e.DB.notifications.set("b-1",{id:"b-1",owner_hash:hashB,read_at:null,message:"private B"});
  const forbidden=await worker.fetch(request("/api/me/notifications/b-1/read",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{}}),e);
  assert.equal(forbidden.status,404,"a creator must not mark another creator's notification as read");
  assert.equal(e.DB.notifications.get("b-1").read_at,null);
  const first=await worker.fetch(request("/api/me/notifications/a-1/read",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{}}),e);
  assert.equal(first.status,200);
  assert.equal((await first.json()).unreadCount,1);
  const repeat=await worker.fetch(request("/api/me/notifications/a-1/read",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{}}),e);
  assert.equal(repeat.status,200);
  assert.equal((await repeat.json()).alreadyRead,true);
  const readAll=await worker.fetch(request("/api/me/notifications/read-all",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{}}),e);
  assert.equal(readAll.status,200);
  assert.equal((await readAll.json()).markedRead,1);
  assert.equal([...e.DB.notifications.values()].filter(row=>row.owner_hash===hashA&&row.read_at==null).length,0);
  assert.equal(e.DB.notifications.get("b-1").read_at,null,"read-all must not affect other creators");
});

test("creators can restore only their own notification to unread", async () => {
  const e=env();
  const ownerA="11111111-1111-4111-8111-111111111111";
  const ownerB="22222222-2222-4222-8222-222222222222";
  const hashA=await sha256ForTest(ownerA),hashB=await sha256ForTest(ownerB);
  const noticeId = "b7812e60-7717-4d22-8673-8adca471adc0";
  const unreadPath = "/api/me/notifications/" + noticeId + "/unread";
  e.DB.notifications.set(noticeId,{id:noticeId,owner_hash:hashA,read_at:"2026-12-20 10:00:00"});
  e.DB.notifications.set("b-read",{id:"b-read",owner_hash:hashB,read_at:"2026-12-20 10:00:00"});
  const anonymous=await worker.fetch(request(unreadPath,{method:"POST",body:{}}),e);
  assert.equal(anonymous.status,401);
  const response=await worker.fetch(request(unreadPath,{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{}}),e);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{ok:true,alreadyUnread:false,unreadCount:1});
  assert.equal(e.DB.notifications.get(noticeId).read_at,null);
  assert.notEqual(e.DB.notifications.get("b-read").read_at,null,"another creator's notification must remain read");
  const repeated=await worker.fetch(request(unreadPath,{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{}}),e);
  assert.equal(repeated.status,200);
  assert.equal((await repeated.json()).alreadyUnread,true);
  const forbidden=await worker.fetch(request("/api/me/notifications/b-read/unread",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{}}),e);
  assert.equal(forbidden.status,404);
});

test("creators can clear only their own read notifications while unread notifications remain", async () => {
  const e=env();
  const ownerA="11111111-1111-4111-8111-111111111111";
  const ownerB="22222222-2222-4222-8222-222222222222";
  const hashA=await sha256ForTest(ownerA),hashB=await sha256ForTest(ownerB);
  e.DB.notifications.set("a-read",{id:"a-read",owner_hash:hashA,read_at:"2026-12-20 10:00:00"});
  e.DB.notifications.set("a-unread",{id:"a-unread",owner_hash:hashA,read_at:null});
  e.DB.notifications.set("b-read",{id:"b-read",owner_hash:hashB,read_at:"2026-12-20 10:00:00"});
  const anonymous=await worker.fetch(request("/api/me/notifications/clear-read",{method:"POST",body:{}}),e);
  assert.equal(anonymous.status,401);
  const response=await worker.fetch(request("/api/me/notifications/clear-read",{method:"POST",headers:{Cookie:"value_owner="+ownerA},body:{}}),e);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{ok:true,deleted:1});
  assert.equal(e.DB.notifications.has("a-read"),false);
  assert.equal(e.DB.notifications.has("a-unread"),true,"unread notifications must be retained");
  assert.equal(e.DB.notifications.has("b-read"),true,"another creator's notifications must be retained");
});

test("creator notifications support owner-scoped single-item read updates", () => {
  assert.match(source, /notificationReadMatch = url\.pathname\.match/);
  assert.match(source, /creator-notifications-write/);
  assert.match(source, /WHERE id = \? AND owner_hash = \?/);
  assert.match(source, /NOTIFICATION_NOT_FOUND/);
  assert.match(source, /unreadCount: Number\(unread\?\.total \|\| 0\)/);
});


test("creator notification list validates status filters and scopes read state", () => {
  assert.match(source, /const status = url\.searchParams\.get\("status"\) \|\| "all"/);
  assert.match(source, /\["all", "unread", "read"\]\.includes\(status\)/);
  assert.match(source, /n\.read_at IS NULL/);
  assert.match(source, /n\.read_at IS NOT NULL/);
});


test("public creator profile supports validated keyset pagination and aggregate totals", () => {
 assert.match(source, /INVALID_CREATOR_CURSOR/);
 assert.match(source, /p\.created_at < \?/);
 assert.match(source, /LIMIT 31/);
 assert.match(source, /nextCursor/);
});


test("public creator portfolio keyset pagination returns stable non-overlapping pages and full totals", async () => {
  const e=env(), owner="11111111-1111-4111-8111-111111111111", ownerHash=await sha256ForTest(owner);
  const publicId="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  e.DB.creatorProfiles.set(ownerHash,{owner_hash:ownerHash,public_id:publicId,display_name:"分页创作者",bio:"",is_public:1});
  for(let i=0;i<32;i++){
    const n=String(i).padStart(12,"0");
    const id="bbbbbbbb-bbbb-4bbb-8bbb-"+n;
    e.DB.posts.set(id,{id,owner_hash:ownerHash,status:"active",title:"作品 "+i,category:i%2?"数码":"闲置好物",views:i+1,created_at:"2026-12-20 10:"+String(i).padStart(2,"0")+":00"});
  }
  const firstResponse=await worker.fetch(request("/api/creators/"+publicId),e);
  assert.equal(firstResponse.status,200);
  const first=await firstResponse.json();
  assert.equal(first.posts.length,30);
  assert.equal(first.hasMore,true);
  assert.equal(first.stats.publicPosts,32);
  assert.equal(first.stats.views,528);
  const secondResponse=await worker.fetch(request("/api/creators/"+publicId+"?cursor="+encodeURIComponent(first.nextCursor)),e);
  assert.equal(secondResponse.status,200);
  const second=await secondResponse.json();
  assert.equal(second.posts.length,2);
  assert.equal(second.hasMore,false);
  assert.equal(second.nextCursor,null);
  assert.equal(new Set([...first.posts,...second.posts].map(post=>post.id)).size,32);
  assert.deepEqual(second.posts.map(post=>post.id),["bbbbbbbb-bbbb-4bbb-8bbb-000000000001","bbbbbbbb-bbbb-4bbb-8bbb-000000000000"]);
});

test("deleting a creator post atomically resolves only its unread comment notifications", async () => {
  const e=env(), owner="123e4567-e89b-42d3-a456-426614174003", ownerHash=await sha256ForTest(owner);
  e.DB.posts.set("delete-notify",{id:"delete-notify",owner_hash:ownerHash,status:"active"});
  e.DB.notifications.set("comment-unread",{id:"comment-unread",owner_hash:ownerHash,type:"new_comment",post_id:"delete-notify",read_at:null});
  e.DB.notifications.set("comment-read",{id:"comment-read",owner_hash:ownerHash,type:"new_comment",post_id:"delete-notify",read_at:"2026-12-22 10:00:00"});
  e.DB.notifications.set("follower-unread",{id:"follower-unread",owner_hash:ownerHash,type:"new_follower",post_id:null,read_at:null});
  e.DB.notifications.set("other-owner",{id:"other-owner",owner_hash:"f".repeat(64),type:"new_comment",post_id:"delete-notify",read_at:null});
  const response=await worker.fetch(request("/api/me/posts/delete-notify",{method:"DELETE",headers:{Cookie:"value_owner="+owner}}),e);
  assert.equal(response.status,200);
  assert.equal(e.DB.posts.get("delete-notify").status,"deleted");
  assert.ok(e.DB.notifications.get("comment-unread").read_at);
  assert.equal(e.DB.notifications.get("comment-read").read_at,"2026-12-22 10:00:00");
  assert.equal(e.DB.notifications.get("follower-unread").read_at,null);
  assert.equal(e.DB.notifications.get("other-owner").read_at,null);
});

test("bulk post deletion resolves comment notifications only for successfully deleted owned posts", async () => {
  const e=env(), owner="123e4567-e89b-42d3-a456-426614174004", ownerHash=await sha256ForTest(owner);
  e.DB.posts.set("bulk-delete-a",{id:"bulk-delete-a",owner_hash:ownerHash,status:"active"});
  e.DB.posts.set("bulk-delete-b",{id:"bulk-delete-b",owner_hash:"f".repeat(64),status:"active"});
  e.DB.notifications.set("bulk-comment-a",{id:"bulk-comment-a",owner_hash:ownerHash,type:"new_comment",post_id:"bulk-delete-a",read_at:null});
  e.DB.notifications.set("bulk-comment-b",{id:"bulk-comment-b",owner_hash:"f".repeat(64),type:"new_comment",post_id:"bulk-delete-b",read_at:null});
  const response=await worker.fetch(request("/api/me/posts/bulk",{method:"POST",headers:{Cookie:"value_owner="+owner},body:{action:"delete",ids:["bulk-delete-a","bulk-delete-b"]}}),e);
  assert.equal(response.status,200);
  const body=await response.json();
  assert.equal(body.changed,1);
  assert.equal(e.DB.posts.get("bulk-delete-a").status,"deleted");
  assert.equal(e.DB.posts.get("bulk-delete-b").status,"active");
  assert.ok(e.DB.notifications.get("bulk-comment-a").read_at);
  assert.equal(e.DB.notifications.get("bulk-comment-b").read_at,null);
});

test("platform post hiding resolves unread comment notifications in the same moderation batch", () => {
  assert.match(source, /UPDATE posts SET status = 'hidden', creator_paused = 0 WHERE id = \? AND changes\(\) = 1/);
  assert.ok(source.includes("UPDATE creator_notifications SET read_at = CURRENT_TIMESTAMP"));
  assert.ok(source.includes("type = 'new_comment' AND read_at IS NULL AND changes() = 1"));
  assert.ok(source.includes("p.status = 'hidden'"));
});

test("creator can restore only their own soft-deleted posts into a paused state", async () => {
  const e = env();
  const owner = "123e4567-e89b-42d3-a456-426614174003";
  const ownerHash = await sha256ForTest(owner);
  e.DB.posts.set("deleted-mine", {id:"deleted-mine",owner_hash:ownerHash,status:"deleted",title:"可恢复内容"});
  e.DB.posts.set("deleted-other", {id:"deleted-other",owner_hash:"f".repeat(64),status:"deleted",title:"他人的内容"});
  const headers = {Cookie:"value_owner="+owner};
  const noIdentity = await worker.fetch(request("/api/me/posts/deleted-mine/restore",{method:"POST"}),e);
  assert.equal(noIdentity.status,401);
  const forbidden = await worker.fetch(request("/api/me/posts/deleted-other/restore",{method:"POST",headers}),e);
  assert.equal(forbidden.status,404);
  assert.equal(e.DB.posts.get("deleted-other").status,"deleted");
  const restored = await worker.fetch(request("/api/me/posts/deleted-mine/restore",{method:"POST",headers}),e);
  assert.equal(restored.status,200);
  assert.deepEqual(await restored.json(),{ok:true,id:"deleted-mine",status:"closed",restored:true});
  assert.equal(e.DB.posts.get("deleted-mine").status,"closed");
  const repeated = await worker.fetch(request("/api/me/posts/deleted-mine/restore",{method:"POST",headers}),e);
  assert.equal(repeated.status,404);
});

test("creator bulk restore restores only owned deleted posts into paused state", async () => {
  const e = env();
  const owner = "123e4567-e89b-42d3-a456-426614174004";
  const ownerHash = await sha256ForTest(owner);
  e.DB.posts.set("restore-a",{id:"restore-a",owner_hash:ownerHash,status:"deleted"});
  e.DB.posts.set("restore-b",{id:"restore-b",owner_hash:ownerHash,status:"deleted"});
  e.DB.posts.set("restore-active",{id:"restore-active",owner_hash:ownerHash,status:"active"});
  e.DB.posts.set("restore-other",{id:"restore-other",owner_hash:"e".repeat(64),status:"deleted"});
  const headers={Cookie:"value_owner="+owner};
  const restored=await worker.fetch(request("/api/me/posts/bulk",{method:"POST",headers,body:{action:"restore",ids:["restore-a","restore-b","restore-active","restore-other","restore-a"]}}),e);
  assert.equal(restored.status,200);
  assert.deepEqual(await restored.json(),{
    ok:true,action:"restore",status:"closed",requested:4,changed:2,skipped:2,
    outcomes:[
      {id:"restore-a",status:"updated"},
      {id:"restore-b",status:"updated"},
      {id:"restore-active",status:"skipped"},
      {id:"restore-other",status:"skipped"}
    ]
  });
  assert.equal(e.DB.posts.get("restore-a").status,"closed");
  assert.equal(e.DB.posts.get("restore-b").status,"closed");
  assert.equal(e.DB.posts.get("restore-active").status,"active");
  assert.equal(e.DB.posts.get("restore-other").status,"deleted");
});

test("creator bulk restore validates action, identity, and selection limits", async () => {
  const e=env(), owner="123e4567-e89b-42d3-a456-426614174005", headers={Cookie:"value_owner="+owner};
  assert.equal((await worker.fetch(request("/api/me/posts/bulk",{method:"POST",body:{action:"restore",ids:["deleted-a"]}}),e)).status,401);
  assert.equal((await worker.fetch(request("/api/me/posts/bulk",{method:"POST",headers,body:{action:"restore",ids:[]}}),e)).status,400);
  assert.equal((await worker.fetch(request("/api/me/posts/bulk",{method:"POST",headers,body:{action:"restore",ids:Array.from({length:51},(_,i)=>"deleted-"+i)}}),e)).status,400);
  assert.equal((await worker.fetch(request("/api/me/posts/bulk",{method:"POST",headers,body:{action:"unknown",ids:["deleted-a"]}}),e)).status,400);
});

test("creator bulk comment moderation enforces ownership and reports per-item outcomes", async () => {
  const e = env();
  const owner = "123e4567-e89b-42d3-a456-426614174000";
  const ownerHash = await sha256ForTest(owner);
  e.DB.posts.set("comment-post-owned", {id:"comment-post-owned",owner_hash:ownerHash,status:"active"});
  e.DB.posts.set("comment-post-other", {id:"comment-post-other",owner_hash:"f".repeat(64),status:"active"});
  e.DB.comments.set("comment-visible", {id:"comment-visible",post_id:"comment-post-owned",status:"visible",content:"hello"});
  e.DB.comments.set("comment-hidden", {id:"comment-hidden",post_id:"comment-post-owned",status:"hidden",content:"hidden"});
  e.DB.comments.set("comment-foreign", {id:"comment-foreign",post_id:"comment-post-other",status:"visible",content:"private"});
  const headers = {Cookie:"value_owner="+owner};

  const noIdentity = await worker.fetch(request("/api/me/comments/bulk",{method:"POST",body:{action:"hide",ids:["comment-visible"]}}),e);
  assert.equal(noIdentity.status,401);

  const response = await worker.fetch(request("/api/me/comments/bulk",{
    method:"POST",headers,body:{action:"hide",ids:["comment-visible","comment-hidden","comment-foreign","comment-missing"]}
  }),e);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{
    ok:true,action:"hide",updated:1,
    outcomes:[
      {id:"comment-visible",status:"updated"},
      {id:"comment-hidden",status:"conflict"},
      {id:"comment-foreign",status:"not_found"},
      {id:"comment-missing",status:"not_found"}
    ]
  });
  assert.equal(e.DB.comments.get("comment-visible").status,"hidden");
  assert.equal(e.DB.comments.get("comment-hidden").status,"hidden");
  assert.equal(e.DB.comments.get("comment-foreign").status,"visible");

  const restored = await worker.fetch(request("/api/me/comments/bulk",{
    method:"POST",headers,body:{action:"restore",ids:["comment-visible"]}
  }),e);
  assert.equal(restored.status,200);
  assert.deepEqual(await restored.json(),{
    ok:true,action:"restore",updated:1,outcomes:[{id:"comment-visible",status:"updated"}]
  });
  assert.equal(e.DB.comments.get("comment-visible").status,"visible");
});

test("creator bulk comment moderation rejects invalid payloads and oversized batches", async () => {
  const e = env();
  const owner = "123e4567-e89b-42d3-a456-426614174001";
  const headers = {Cookie:"value_owner="+owner};
  assert.equal((await worker.fetch(request("/api/me/comments/bulk",{method:"POST",headers,body:{action:"hide",ids:[]}}),e)).status,400);
  assert.equal((await worker.fetch(request("/api/me/comments/bulk",{method:"POST",headers,body:{action:"delete",ids:["comment-1"]}}),e)).status,400);
  assert.equal((await worker.fetch(request("/api/me/comments/bulk",{method:"POST",headers,body:{action:"hide",ids:Array.from({length:11},(_,i)=>"comment-"+i)}}),e)).status,400);
});

test("creator follow suggestions require identity, exclude own and followed profiles, and return active public creators", async () => {
  const e=env(), owner="123e4567-e89b-42d3-a456-426614174000", ownerHash=await sha256ForTest(owner);
  const followedOwner="223e4567-e89b-42d3-a456-426614174000", followedHash=await sha256ForTest(followedOwner);
  const suggestedOwner="323e4567-e89b-42d3-a456-426614174000", suggestedHash=await sha256ForTest(suggestedOwner);
  const ownId="423e4567-e89b-42d3-a456-426614174000", followedId="523e4567-e89b-42d3-a456-426614174000", suggestedId="623e4567-e89b-42d3-a456-426614174000";
  e.DB.creatorProfiles.set(ownerHash,{owner_hash:ownerHash,public_id:ownId,display_name:"自己",bio:"",is_public:1});
  e.DB.creatorProfiles.set(followedHash,{owner_hash:followedHash,public_id:followedId,display_name:"已关注",bio:"",is_public:1});
  e.DB.creatorProfiles.set(suggestedHash,{owner_hash:suggestedHash,public_id:suggestedId,display_name:"新发现",bio:"分享好物",is_public:1});
  e.DB.creatorFollows.set(ownerHash+":"+followedId,{follower_hash:ownerHash,creator_public_id:followedId});
  e.DB.posts.set("suggestion-active",{id:"suggestion-active",owner_hash:suggestedHash,status:"active",title:"新分享",category:"闲置好物",views:4,created_at:"2026-12-20 10:00:00"});
  e.DB.posts.set("suggestion-closed",{id:"suggestion-closed",owner_hash:suggestedHash,status:"closed",title:"旧分享",category:"技能服务",created_at:"2026-12-20 09:00:00"});
  const unauthorized=await worker.fetch(request("/api/me/follow-suggestions"),e);
  assert.equal(unauthorized.status,401);
  const response=await worker.fetch(request("/api/me/follow-suggestions",{headers:{Cookie:"value_owner="+owner}}),e);
  assert.equal(response.status,200);
  const body=await response.json();
  assert.deepEqual(body.suggestions.map(item=>item.publicId),[suggestedId]);
  assert.equal(body.suggestions[0].activePosts,1);
  assert.equal(body.suggestions[0].topCategory,"闲置好物");
  assert.equal(body.suggestions[0].latestPostAt,"2026-12-20 10:00:00");
  assert.doesNotMatch(JSON.stringify(body),/owner_hash|follower_hash/);

  // A dense single category must not crowd every slot when other categories
  // have similarly fresh public creators available.
  const categories=["闲置好物","技能服务","奇怪需求"];
  for(let i=0;i<12;i++){
    const creatorOwner="723e4567-e89b-42d3-a456-"+String(i+1).padStart(12,"0");
    const creatorHash=await sha256ForTest(creatorOwner);
    const publicId="823e4567-e89b-42d3-a456-"+String(i+1).padStart(12,"0");
    const category=categories[i%categories.length];
    e.DB.creatorProfiles.set(creatorHash,{owner_hash:creatorHash,public_id:publicId,display_name:"推荐"+i,bio:"",is_public:1});
    e.DB.posts.set("suggestion-diverse-"+i,{id:"suggestion-diverse-"+i,owner_hash:creatorHash,status:"active",category,created_at:"2026-12-20 11:"+String(59-i).padStart(2,"0")+":00"});
  }
  const diverseResponse=await worker.fetch(request("/api/me/follow-suggestions",{headers:{Cookie:"value_owner="+owner}}),e);
  const diverseBody=await diverseResponse.json();
  assert.equal(diverseBody.suggestions.length,13);
  assert.equal(new Set(diverseBody.suggestions.slice(0,3).map(item=>item.topCategory)).size,3);
  const counts=diverseBody.suggestions.reduce((map,item)=>map.set(item.topCategory,(map.get(item.topCategory)||0)+1),new Map());
  assert.ok(Math.max(...counts.values())<=5);
});

test("anonymous estimate submissions issue a durable voter cookie and preserve duplicate protection", async () => {
  const e = env();
  const created = await worker.fetch(managedPostRequest({
    method: "POST",
    body: { title: "匿名身份连续性", ask: 1200, category: "闲置好物" }
  }), e);
  assert.equal(created.status, 201);
  const post = await created.json();

  const first = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
    method: "POST",
    body: { amount: 880 }
  }), e);
  assert.equal(first.status, 201);
  const firstCookie = first.headers.get("set-cookie") || "";
  assert.match(firstCookie, /value_voter=[^;]+/);
  assert.match(firstCookie, /Max-Age=31536000/);
  assert.match(firstCookie, /HttpOnly/);
  assert.match(firstCookie, /Secure/);
  assert.match(firstCookie, /SameSite=Lax/);
  const voterId = firstCookie.match(/value_voter=([^;]+)/)?.[1];
  assert.ok(voterId, "the server must issue an identity cookie to a first-time anonymous voter");

  const duplicate = await worker.fetch(request(`/api/posts/${post.id}/bids`, {
    method: "POST",
    body: { amount: 990 },
    headers: { Cookie: `value_voter=${voterId}` }
  }), e);
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).error, "ALREADY_BID");
  assert.match(duplicate.headers.get("set-cookie") || "", /value_voter=/);
  assert.equal(e.DB.bids.filter(bid => bid.post_id === post.id).length, 1);
});
