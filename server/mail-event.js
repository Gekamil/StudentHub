// Solo se guardan etiquetas conocidas. El asunto y el fragmento nunca salen de la función.
const months = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ')
const datePattern = /\b(?:(20\d\d)-(\d\d)-(\d\d)|(\d{1,2})[/. -](\d{1,2})[/. -](20\d\d)|(\d{1,2}) de ([a-z]+) de (20\d\d))\b/g

export function mailLabel(subject, snippet) {
  const clean = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g,' ')
  const title = clean(subject)
  const text = title + ' ' + clean(snippet)
  if (/^(re|fw|fwd|rv):|cancel|aplaz|anulad|pospuest|suspend|reprogram|cambio|oferta|descuento|promoc|newsletter|unsubscribe|darte de baja|inscrib|registrate|publicidad|recordatorio de pago|invitation declined|reserva ahora|[?¿]/.test(text)) return null
  const label = [
    [/\b(examen|parcial|exam)\b/, 'Examen'],
    [/\btutoria\b/, 'Tutoría'],
    [/\b(entrega de|fecha limite|deadline)\b/, 'Entrega'],
    [/\b(reunion|meeting)\b/, 'Reunión'],
    [/\b(entrevista|interview)\b/, 'Entrevista'],
    [/\b(cita confirmada|confirmacion de cita|recordatorio de cita|appointment confirmed)\b/, 'Cita'],
    [/\b(reserva confirmada|confirmacion de reserva|booking confirmed)\b/, 'Reserva']
  ].find(([re]) => re.test(title))
  return label?.[1] || null
}

export function mailEvent(subject, snippet) {
  const title = mailLabel(subject, snippet)
  const text = (subject+' '+snippet).toLowerCase().replace(/\s+/g,' ')
  if (!title || /\b(utc|gmt|cet|cest|est|pst|am|pm)\b/.test(text)) return null
  const dates = new Set()
  for (const m of text.matchAll(datePattern)) {
    const y = +(m[1] || m[6] || m[9]), month = +(m[2] || m[5] || months.indexOf(m[8])+1), d = +(m[3] || m[4] || m[7])
    const date = new Date(Date.UTC(y, month-1, d))
    if (!month || date.getUTCDate() !== d || date.getUTCMonth() !== month-1) return null
    dates.add(date.toISOString().slice(0,10))
  }
  const times = new Set([...text.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)].map(m => +m[1]+m[2]/60))
  if (dates.size !== 1 || times.size !== 1) return null
  const [s] = times
  return { t: title, day: [...dates][0], s, e: Math.min(24,s+1) }
}
