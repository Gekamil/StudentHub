import test from 'node:test'
import assert from 'node:assert/strict'
import { mailEvent } from './mail-event.js'

test('extrae solo el evento sin datos del correo', () => {
  assert.deepEqual(mailEvent('Tutoría con Ana', 'El 3 de enero de 2027 a las 09:30'), {t:'Tutoría',day:'2027-01-03',s:9.5,e:10.5})
  assert.equal(mailEvent('Examen final', '03/02/2027 10:00').day,'2027-02-03')
})
test('descarta ruido y ambigüedades', () => {
  for (const title of ['Oferta de examen','Reunión cancelada','Re: Examen','Newsletter','Reserva ahora','¿Reunión?'])
    assert.equal(mailEvent(title,'2027-03-01 10:00'),null)
  for (const body of ['mañana 10:00','31/02/2027 12:00','01/02/2027','01/02/2027 12:00 o 15:00','01/02/2027 12:00 UTC','01/02/2027 o 02/02/2027 12:00'])
    assert.equal(mailEvent('Examen',body),null)
})
