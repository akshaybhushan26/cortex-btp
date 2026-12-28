import {PGlite} from '@electric-sql/pglite'
import {vector} from '@electric-sql/pglite-pgvector'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite({extensions:{vector}})
try{
 await db.exec(`create role authenticated; create role anon; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub')::uuid$$;`)
 for(const f of ['001_projects.sql','002_vectors.sql'])await db.exec(readFileSync(new URL('migrations/'+f,import.meta.url),'utf8'))
 const owner=crypto.randomUUID(),id=crypto.randomUUID(),date=new Date().toISOString()
 const item={id:crypto.randomUUID(),category:'decision',subject:'classifier',value:'SVM',status:'confirmed',created:date,updated:date,vector:[1,0]}
 const p={name:'Synthetic',sessions:[],id,revision:1,memories:[item]}
 await db.query('insert into auth.users values ($1)',[owner])
 await db.query('insert into projects(id,owner_id,revision,payload) values ($1,$2,1,$3)',[id,owner,p])
 const {rows}=await db.query("select embedding <=> '[1,0]'::vector as distance from memories where search @@ plainto_tsquery('simple','classifier')")
 assert.equal(rows[0].distance,0)
 p.memories.push({...item,id:crypto.randomUUID()})
 await assert.rejects(db.query('update projects set payload=$1',[p]),{code:'23505'})
 assert.equal((await db.query('select * from memories')).rows.length,1)
 console.log('Postgres WASM migrations, vector, full text and duplicate rollback passed')
}finally{await db.close()}
