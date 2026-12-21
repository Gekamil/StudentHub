import { mailLabel } from './mail-event.js'
import { createHash } from 'node:crypto'

const limit = 65536
function parts(part, depth=0) {
  if (!part || depth>4) return []
  if (/^text\/calendar$/i.test(part.mimeType) || /\.ics$/i.test(part.filename)) return [part]
  if (!/^multipart\//i.test(part.mimeType)) return []
  return (part.parts || []).flatMap(p=>parts(p,depth+1))
}

// undefined permite analizar texto normal. Una invitación rechazada nunca pasa al filtro de texto.
export async function invitation(payload, subject, snippet, download) {
  const candidates = parts(payload)
  if (!candidates.length) return undefined
  if (candidates.length !== 1) return null
  const body = candidates[0].body
  if (!body || !(body.size>0 && body.size<=limit)) return null
  const encoded = body.data || (body.attachmentId && await download(body.attachmentId))
  if (!encoded || encoded.length>88000) return null
  const raw = Buffer.from(encoded,'base64url').toString('utf8').replace(/\r?\n[ \t]/g,'')
  const lines = raw.split(/\r?\n/)
  if (lines.filter(l=>/^BEGIN:VEVENT$/i.test(l)).length!==1 ||
      lines.some(l=>/^(RRULE|RDATE|RECURRENCE-ID|EXDATE|DURATION)[:;]|^METHOD:(?!REQUEST$|PUBLISH$)|^STATUS:(?!CONFIRMED$)/i.test(l))) return null
  const start = lines.indexOf('BEGIN:VEVENT'), end = lines.indexOf('END:VEVENT')
  if (start<0 || end<=start) return null
  const event = lines.slice(start+1,end)
  const one = name => {
    const all = event.filter(l=>l.startsWith(name+':') || l.startsWith(name+';'))
    return all.length===1 ? all[0] : ''
  }
  const uid = one('UID').slice(4).trim()
  const summary = one('SUMMARY').split(':').slice(1).join(':')
  const t = mailLabel(subject+' '+summary,snippet)
  if (!uid || !t) return null
  const dates = [one('DTSTART'),one('DTEND')]
  for (const line of dates) {
    const m = /^DT(?:START|END)(?:;TZID=([\w+/-]+))?:(20\d\d)(\d\d)(\d\d)T([01]\d|2[0-3])[0-5]\d[0-5]\d(Z?)$/.exec(line)
    if (!m || (m[1] && m[6])) return null
    if (m[1]) {
      try { new Intl.DateTimeFormat('en',{timeZone:m[1]}) } catch { return null }
    }
    const d = new Date(Date.UTC(+m[2],+m[3]-1,+m[4]))
    if (d.getUTCDate()!==+m[4] || d.getUTCMonth()!==+m[3]-1) return null
  }
  const [a,b] = dates.map(l=>l.slice(l.indexOf(':')+1))
  if (b<=a || a.endsWith('Z')!==b.endsWith('Z') || dates[0].slice(7).split(':')[0]!==dates[1].slice(5).split(':')[0]) return null
  const id = 'gi'+createHash('sha256').update(uid).digest('hex').slice(0,24)
  return {id,t,ics:['BEGIN:VEVENT',...dates,'END:VEVENT'].join('\r\n')}
}
