import { idToken } from '../services/firebase'

export const gmailWeb = location.origin === 'https://studenthub-design.vercel.app'
let current
export const gmailSettings = () => current?.settings()

async function request(op) {
  const res = await fetch('/api/gmail', {
    method:'POST', headers:{'Content-Type':'application/json',Authorization:'Bearer '+await idToken()},
    body:JSON.stringify({op})
  })
  if (!res.ok) throw new Error(res.status===503 ? 'Falta configurar Gmail en el servidor' : 'No se pudo consultar Gmail')
  return res.json()
}

export function startGmail(user, add, say) {
  if (!gmailWeb || user.uid==='guest') return () => {}
  const flag = 'gmail:'+user.uid
  let last = 0, busy = false, generation = 0
  const live = () => current===session
  async function scan() {
    if (Date.now()-last<890000 || !live() || busy || document.hidden || !localStorage.getItem(flag)) return
    const version = generation
    last = Date.now()
    busy = true
    try {
      const result = await request('scan')
      if (!live() || generation!==version) return
      if (!result.on) { localStorage.removeItem(flag); return }
      add(result.events)
    } catch { /* reintentar en la siguiente revisión */ }
    finally { busy = false }
  }
  async function settings() {
    try {
      const {on} = await request('status')
      if (!live()) return
      if (on) {
        if (!confirm('Gmail conectado. Se revisan los últimos 7 días cada 15 minutos con la web abierta. ¿Desconectar este navegador? Los eventos se conservarán.')) return
        generation++
        localStorage.removeItem(flag)
        await request('stop')
        if (live()) say('Gmail desconectado en este navegador')
      } else {
        if (!confirm('Google solicitará acceso de lectura a tu correo. StudentHub procesará en su servidor asuntos, fragmentos y, para detectar invitaciones .ics, el contenido MIME de mensajes de hasta 1 MiB de hasta 20 correos recientes por revisión. Guardará solo el tipo, fecha y hora en un calendario privado sincronizado. Sin invitación se usará la hora local y una duración de una hora. ¿Conectar Gmail?')) return
        const {url} = await request('start')
        if (live()) location.assign(url)
      }
    } catch (e) { if (live()) say(e.message==='Falta configurar Gmail en el servidor' ? e.message : 'No se pudo consultar Gmail') }
  }
  const session = {settings}
  current = session
  const back = new URLSearchParams(location.search).get('gmail')
  if (back) {
    history.replaceState(history.state,'',location.pathname+location.hash)
    if (back==='ok') localStorage.setItem(flag,'1')
    else say('No se pudo conectar Gmail')
  }
  const first = setTimeout(scan,10000)
  const timer = setInterval(scan,60000)
  document.addEventListener('visibilitychange',scan)
  return Object.assign(() => {
    if (live()) current = null
    clearTimeout(first)
    clearInterval(timer)
    document.removeEventListener('visibilitychange',scan)
  },{scan})
}
