// Read APIs only. The caller must open a native read-only SQLite connection.
export function nativeDb(conn){
 const wrap=(sql,args=[])=>({bind:(...a)=>wrap(sql,a),first:()=>conn.prepare(sql).get(...args)??null,all:()=>({results:conn.prepare(sql).all(...args)})});
 return {prepare:sql=>wrap(sql)};
}
