import { authReady, idToken } from './firebase'
export const RENDER_BACKEND_URL = 'https://freestudentapphub.onrender.com'

export function getApiBase() {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, '')
  }
  if (typeof window !== 'undefined') {
    const origin = window.location.origin || ''
    const proto = window.location.protocol || ''
    const host = window.location.hostname || ''

    // Si ya estamos navegando en la web alojada en Render, usar endpoints relativos
    if (origin.includes('onrender.com')) {
      return ''
    }

    // Si estamos en la app móvil (.apk en Capacitor/Android), app de escritorio (.exe en Electron),
    // o cualquier entorno fuera del host de Render (Vercel, localhost, file://, capacitor://)
    if (
      proto === 'file:' ||
      proto === 'capacitor:' ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      origin.includes('vercel.app')
    ) {
      return RENDER_BACKEND_URL
    }
  }
  return RENDER_BACKEND_URL
}

export const API_BASE = getApiBase()
// WhatsApp solo responde a su dueño: cada llamada lleva la sesión
const call = async (path, o = {}) => fetch(API_BASE + path, { ...o, headers: { ...o.headers, Authorization: `Bearer ${(await idToken()) || ''}` } })

async function waRequest(action, options = {}) {
  try {
    await authReady()
    if (!await idToken()) return {http:401}
    const res = await call('/api/baileys/'+action, {...options,cache:'no-store',signal:AbortSignal.timeout(60000)})
    if (!res.ok) return {http:res.status}
    return await res.json()
  } catch { return {status:'unavailable'} }
}

export const getBaileysStatus = () => waRequest('status')

export async function requestBaileysConnect(phoneNumber = null, forceRefresh = false) {
  try {
    const res = await call(`/api/baileys/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber, forceRefresh }),
    })
    if (res.ok) {
      return await res.json()
    }
  } catch (e) {}
  return { status: 'connecting', qrCode: null, pairingCode: null }
}

export const requestBaileysPairingCode = (phoneNumber, forceRefresh=false) => waRequest('pairing-code',{
  method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({phoneNumber,forceRefresh})
})
export const requestBaileysDisconnect = () => waRequest('disconnect',{method:'POST'})

export async function getBaileysRecentTasks() {
  try {
    const res = await call(`/api/baileys/recent-tasks`)
    if (res.ok) {
      return await res.json()
    }
  } catch (e) {}
  return []
}

export async function sendBaileysMessage({ to, text }) {
  try {
    const res = await call(`/api/baileys/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, text }),
    })
    return await res.json()
  } catch (e) {
    return { success: false, error: e.message }
  }
}

export async function syncBaileysTasks(tasks, options = {}) {
  try {
    const res = await call(`/api/baileys/sync-tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tasks,
        replace: Boolean(options?.replace),
        deletedIds: Array.isArray(options?.deletedIds) ? options.deletedIds : [],
      }),
    })
    return await res.json()
  } catch (e) {
    return { success: false, error: e.message }
  }
}

export async function testBaileysChat(text) {
  try {
    const res = await call(`/api/baileys/chat-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
    return await res.json()
  } catch (e) {
    return { reply: `Error: ${e.message}`, isNewTask: false, newTasks: [] }
  }
}

export const triggerMidnightBriefing = () => waRequest('trigger-midnight-briefing',{method:'POST'})

export async function deleteBaileysTask(id) {
  try {
    const res = await call(`/api/baileys/delete-task`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    return await res.json()
  } catch (e) {
    return { success: false, error: e.message }
  }
}

// Suscribirse a actualizaciones en tiempo real instantáneas (<50ms) vía Server-Sent Events
export function subscribeToBaileysLiveUpdates(onTasksUpdated, onStatusUpdated) {
  if (typeof window === 'undefined' || typeof window.EventSource === 'undefined') {
    return () => {}
  }

  let es = null
  let reconnectTimeout = null
  let isClosed = false

  function connect() {
    if (isClosed) return
    try {
      const url = `${API_BASE}/api/baileys/events-stream`
      es = new EventSource(url)

      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          if (data.type === 'tasks_updated' && Array.isArray(data.tasks)) {
            if (typeof onTasksUpdated === 'function') {
              onTasksUpdated(data.tasks, data.deletedIds || [])
            }
          } else if (data.type === 'status_updated' && data.status) {
            if (typeof onStatusUpdated === 'function') {
              onStatusUpdated(data.status)
            }
          }
        } catch (e) {}
      }

      es.onerror = () => {
        if (es) {
          try {
            es.close()
          } catch (e) {}
          es = null
        }
        if (!isClosed) {
          reconnectTimeout = setTimeout(connect, 3000)
        }
      }
    } catch (err) {
      if (!isClosed) {
        reconnectTimeout = setTimeout(connect, 3000)
      }
    }
  }

  connect()

  return () => {
    isClosed = true
    if (reconnectTimeout) clearTimeout(reconnectTimeout)
    if (es) {
      try {
        es.close()
      } catch (e) {}
    }
  }
}

export async function syncBaileysCalendars(calendars) {
  try {
    const res = await call(`/api/baileys/sync-calendars`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ calendars }),
    })
    return await res.json()
  } catch (e) {
    return { success: false, error: e.message }
  }
}

export async function getBaileysBotSettings() {
  try {
    const res = await call(`/api/baileys/bot-settings`)
    if (res.ok) {
      return await res.json()
    }
  } catch (e) {}
  return null
}

export async function saveBaileysBotSettings(settings) {
  try {
    const res = await call(`/api/baileys/bot-settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    })
    return await res.json()
  } catch (e) {
    return { success: false, error: e.message }
  }
}



