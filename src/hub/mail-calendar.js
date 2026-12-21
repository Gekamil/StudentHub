import { parseICS } from './dates.js'

export function calendarEvent(event) {
  if (!event.ics) return event
  const rows = parseICS(event.ics)
  if (rows.length!==1 || rows[0].s==null) return null
  const {day,s,e} = rows[0]
  return {id:event.id,t:event.t,day,s,e}
}

const title = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase()
export function alreadyScheduled(items,event) {
  return items.some(x=>x.id===event.id || (
    x.ty==='ev' && x.day===event.day && x.s!=null &&
    Math.round(x.s*60)===Math.round(event.s*60) &&
    title(x.t)===title(event.t) &&
    !(String(x.id).startsWith('gi') && event.id.startsWith('gi') && x.cal==='cGmail')
  ))
}
