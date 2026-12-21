import { invitation } from '../server/mail-invite.js'
import crypto from 'node:crypto'
import { verifyIdToken } from '../server/id-token.js'
import { mailEvent } from '../server/mail-event.js'

const origin = 'https://studenthub-design.vercel.app'
const redirect_uri = origin + '/api/gmail'
const scope = 'https://www.googleapis.com/auth/gmail.readonly'
const client_id = process.env.GMAIL_CLIENT_ID?.trim()
const client_secret = process.env.GMAIL_CLIENT_SECRET?.trim()

function seal(data) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([cipher.update(JSON.stringify(data)),cipher.final()])
  return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64url')
}
function key() {
  return crypto.createHash('sha256').update('studenthub-gmail:'+client_secret).digest()
}
function open(value) {
  try {
    const b = Buffer.from(value,'base64url')
    const cipher = crypto.createDecipheriv('aes-256-gcm',key(),b.subarray(0,12),{authTagLength:16})
    cipher.setAuthTag(b.subarray(12,28))
    return JSON.parse(Buffer.concat([cipher.update(b.subarray(28)),cipher.final()]))
  } catch { return null }
}
const cookie = (name,value,age) => '__Host-sh-'+name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age
const token = async params => (await fetch('https://oauth2.googleapis.com/token',{
  method:'POST', body:new URLSearchParams({client_id,client_secret,...params}), signal:AbortSignal.timeout(10000)
})).json()

async function scan(access) {
  const get = async path => {
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages'+path,{
      headers:{Authorization:'Bearer '+access}, signal:AbortSignal.timeout(8000)
    })
    if (!res.ok) throw new Error('gmail')
    return res.json()
  }
  const q = 'in:inbox newer_than:7d -in:spam -in:trash -category:promotions -category:social -category:forums -from:me {subject:examen subject:parcial subject:tutoría subject:entrega subject:reunión subject:entrevista subject:cita subject:reserva subject:exam subject:meeting subject:deadline subject:appointment subject:booking subject:interview subject:"fecha límite"}'
  const list = async query => (await get('?'+new URLSearchParams({q:query,maxResults:'20',includeSpamTrash:'false'}))).messages || []
  const [invites,normal] = await Promise.all([list(q.split('{')[0]+'filename:ics'),list(q)])
  const ids = new Set(invites.map(m=>m.id))
  const messages = [...invites,...normal.filter(m=>!ids.has(m.id))].slice(0,20)
  const events = []
  const query = 'format=full&fields=snippet,payload(headers),labelIds,sizeEstimate'
  for (let i=0;i<messages.length;i+=5) {
    await Promise.all(messages.slice(i,i+5).map(async ({id}) => {
      const msg = await get('/'+encodeURIComponent(id)+'?' + query)
      if (!msg.labelIds?.includes('INBOX') || msg.labelIds.some(x=>['SPAM','TRASH','CATEGORY_PROMOTIONS','CATEGORY_SOCIAL','CATEGORY_FORUMS'].includes(x))) return
      const subject = msg.payload?.headers?.find(h=>h.name.toLowerCase()==='subject')?.value || ''
      if (ids.has(id)) {
        if (!(msg.sizeEstimate<=1048576)) return
        const path = '/'+encodeURIComponent(id)
        const full = await get(path+'?format=full&fields=payload')
        const invite = await invitation(full.payload,subject,msg.snippet || '',async aid=>{
          const file = await get(path+'/attachments/'+encodeURIComponent(aid))
          return file.data
        })
        if (invite) events.push(invite)
        return
      }
      const event = mailEvent(subject,msg.snippet || '')
      if (event) events.push({...event,id:'gm'+crypto.createHash('sha256').update(id).digest('hex').slice(0,24)})
    }))
  }
  return events
}

export function makeGmailHandler(verify) {
 return async function gmail(req,res) {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  if (!client_id || !client_secret) return res.status(503).json({error:'config'})
  const read = name => open(req.cookies?.['__Host-sh-'+name])
  if (req.method==='GET') {
    const state = read('oauth')
    const done = value => res.redirect(303,'/?gmail='+value)
    if (!state?.nonce || state.nonce!==req.query.state || state.until<Date.now() || !req.query.code) return done('error')
    res.setHeader('Set-Cookie',cookie('oauth','',0))
    try {
      const g = await token({grant_type:'authorization_code',code:req.query.code,redirect_uri})
      if (!g.refresh_token || !g.scope?.split(' ').includes(scope)) return done('error')
      res.setHeader('Set-Cookie',[cookie('oauth','',0),cookie('gmail',seal({uid:state.uid,refresh:g.refresh_token}),2592000)])
      return done('ok')
    } catch { return done('error') }
  }
  if (req.method!=='POST' || req.headers.origin!==origin) return res.status(403).end()
  const user = await verify((req.headers.authorization||'').replace(/^Bearer /,''))
  if (!user?.sub) return res.status(401).end()
  const op = req.body?.op
  if (op==='start') {
    const nonce = crypto.randomUUID()
    res.setHeader('Set-Cookie',cookie('oauth',seal({uid:user.sub,nonce,until:Date.now()+600000}),600))
    return res.json({url:'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({
      client_id,redirect_uri,response_type:'code',scope,access_type:'offline',prompt:'consent select_account',state:nonce
    })})
  }
  const session = read('gmail')
  const on = session?.uid===user.sub && !!session.refresh
  if (!on || op==='status') return res.json({on})
  if (op==='stop') {
    res.setHeader('Set-Cookie',cookie('gmail','',0))
    return res.json({on:false})
  }
  if (op!=='scan') return res.status(400).end()
  try {
    const g = await token({grant_type:'refresh_token',refresh_token:session.refresh})
    if (g.error==='invalid_grant') {
      res.setHeader('Set-Cookie',cookie('gmail','',0))
      return res.json({on:false})
    }
    if (!g.access_token) throw new Error('google')
    return res.json({on:true,events:await scan(g.access_token)})
  } catch { return res.status(502).json({error:'google'}) }
}

}
export default makeGmailHandler(verifyIdToken)
