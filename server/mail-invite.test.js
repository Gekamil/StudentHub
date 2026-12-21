import test from 'node:test'
import assert from 'node:assert/strict'
import { invitation } from './mail-invite.js'
import { calendarEvent, alreadyScheduled } from '../src/hub/mail-calendar.js'

const raw = ['BEGIN:VCALENDAR','METHOD:REQUEST','BEGIN:VEVENT','UID:private@example.com','SUMMARY:Tutoría de Paula','DTSTART:20300303T101500','DTEND:20300303T114500','DESCRIPTION:privado','END:VEVENT','END:VCALENDAR'].join('\r\n')
const part = text => ({mimeType:'text/calendar',body:{size:Buffer.byteLength(text),data:Buffer.from(text).toString('base64url')}})
const parse = text => invitation(part(text),'Invitación','')

test('extrae horas locales y categoría sin detalles personales',async()=>{
  const a = await parse(raw)
  assert.doesNotMatch(JSON.stringify(a),/private|Paula|privado/)
  assert.deepEqual(calendarEvent(a),{id:a.id,t:'Tutoría',day:'2030-03-03',s:10.25,e:11.75})
  const b = await invitation({mimeType:'multipart/mixed',parts:[{filename:'invite.ics',body:{attachmentId:'abc',size:raw.length}}]},'Invitación','',async id=>{
    assert.equal(id,'abc')
    return part(raw).body.data
  })
  assert.deepEqual(b,a)
})
test('descarta cambios ambiguos, adjuntos grandes y spam',async()=>{
  for (const change of ['STATUS:CANCELLED','RRULE:FREQ=DAILY','RECURRENCE-ID:20300303T101500','BEGIN:VEVENT'])
    assert.equal(await parse(raw.replace('DESCRIPTION:privado',change)),null)
  for (const value of [raw.replace('REQUEST','CANCEL'),raw.replace('Tutoría','Oferta de examen'),raw.replace('114500','090000'),raw.replace('20300303','20300231')])
    assert.equal(await parse(value),null)
  assert.equal(await invitation({filename:'invite.ics',body:{size:65537,attachmentId:'abc'}},'Tutoría',''),null)
})
test('ignora reenvíos y eventos equivalentes pero admite tareas y dos invitaciones distintas',async()=>{
  const a = calendarEvent(await parse(raw))
  const existing = {...a,ty:'ev',cal:'cGmail'}
  assert.ok(alreadyScheduled([existing],a))
  assert.ok(!alreadyScheduled([existing],calendarEvent(await parse(raw.replace('private','other')))))
  const manual = {...existing,id:'manual',t:'  TUTORIA '}
  assert.ok(alreadyScheduled([manual],a))
  assert.ok(!alreadyScheduled([{...manual,ty:'task'}],a))
  assert.ok(!alreadyScheduled([{...manual,s:11}],a))
})
