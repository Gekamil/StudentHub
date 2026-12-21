import test from 'node:test'
import assert from 'node:assert/strict'

test('Gmail: autorización, vínculo por usuario, lectura filtrada y desconexión sin red',async t=>{
  process.env.GMAIL_CLIENT_ID='test'
  process.env.GMAIL_CLIENT_SECRET='fixture'
  const { makeGmailHandler }=await import('../api/gmail.js')
  const handler=makeGmailHandler(async id=>id?{sub:id}:null)
  const cookies={}
  const run=async (op,id='a',query=null)=>{
    const req={method:query?'GET':'POST',cookies,query,headers:{origin:'https://studenthub-design.vercel.app',authorization:'Bearer '+id},body:{op}}
    const res={
      setHeader(k,v){
        if(k==='Set-Cookie')for(const c of [v].flat()){
          const [name,value]=c.split(';')[0].split('=')
          cookies[name]=value
        }
      },
      status(n){this.code=n;return this},end(){return this.code},json(o){return o},redirect(n,url){return url}
    }
    return handler(req,res)
  }
  const scope='https://www.googleapis.com/auth/gmail.readonly'
  t.mock.method(globalThis,'fetch',async url=>{
    const u=new URL(url)
    if(u.hostname==='oauth2.googleapis.com')return Response.json({scope,refresh_token:'mock',access_token:'mock'})
    assert.equal(u.hostname,'gmail.googleapis.com')
    if(u.searchParams.has('q'))return Response.json({messages:u.searchParams.get('q').includes('filename:ics')?[]:[{id:'one'},{id:'spam'}]})
    return Response.json({labelIds:u.pathname.endsWith('spam')?['INBOX','SPAM']:['INBOX'],payload:{headers:[{name:'Subject',value:'Examen privado'}]},snippet:'03/02/2030 11:00'})
  })
  assert.equal(await run('start',''),401)
  const {url}=await run('start')
  const state=new URL(url).searchParams.get('state')
  assert.equal(await run(null,'a',{state:'invalid',code:'test'}),'/?gmail=error')
  assert.equal(await run(null,'a',{state,code:'test'}),'/?gmail=ok')
  assert.deepEqual(await run('scan','b'),{on:false})
  const {events}=await run('scan')
  assert.equal(events.length,1)
  assert.equal(events[0].t,'Examen')
  assert.equal(events[0].day,'2030-02-03')
  assert.doesNotMatch(JSON.stringify(events),/privado/)
  await run('stop')
  assert.deepEqual(await run('status'),{on:false})
})
