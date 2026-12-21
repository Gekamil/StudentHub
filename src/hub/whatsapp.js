export const connected = st => st?.status === 'connected' || st?.status === 'open' || st?.connected === true

export function waProblem(st) {
  if (st?.http === 401) return 'Inicia sesión de nuevo para usar WhatsApp.'
  if (st?.http === 403) return 'WhatsApp está reservado a la cuenta autorizada en Render. Comprueba el correo verificado y WA_OWNER_EMAIL.'
  if (st?.http === 503) return 'WhatsApp no está configurado o el servidor está arrancando.'
  if (!st || st.http || st.status === 'unavailable') return 'No se pudo consultar WhatsApp. Comprueba la conexión e inténtalo de nuevo.'
  if (st.error) return 'WhatsApp no pudo completar la conexión. Comprueba el número y vuelve a intentarlo.'
  return ''
}

export async function waitForPairing(initial, status, sleep = ms => new Promise(resolve=>setTimeout(resolve,ms))) {
  let st = initial
  for (let n=0; n<25 && st?.status==='connecting' && !st.pairingCode && !st.error; n++) {
    await sleep(1200)
    st = await status()
  }
  return st
}

export function briefingMessage(result) {
  if (result?.success && result.sentTo) return 'Resumen enviado a tu WhatsApp'
  if (result?.success && result.reason==='Sin tareas para hoy') return 'No hay tareas para hoy en el servidor de WhatsApp'
  return waProblem(result) || 'No se envió el resumen. Comprueba la vinculación.'
}

export function newChatTasks(rows, items, seen, since) {
  const known = new Set(items.map(x=>String(x.id)))
  return rows.filter(t=>{
    if (!t || !/^whatsapp(?:_text_baileys|_audio_whisper)?$/.test(t.source) ||
        !Number.isSafeInteger(t.id) || !(t.updatedAt>=since) || t._deleted ||
        !/^\d{4}-\d{2}-\d{2}$/.test(t.date) || typeof t.title!=='string' ||
        seen.has(String(t.id)) || known.has(String(t.id))) return false
    known.add(String(t.id))
    return true
  })
}
