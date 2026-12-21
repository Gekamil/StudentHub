import test from 'node:test'
import assert from 'node:assert/strict'
import { waitForPairing,connected,waProblem,briefingMessage,newChatTasks } from './whatsapp.js'

test('espera al código sin solicitarlo dos veces',async()=>{
  const ready={status:'pairing_code_ready',pairingCode:'ABCD-1234'}
  let calls=0
  const result=await waitForPairing({status:'connecting'},async()=>++calls===3?ready:{status:'connecting'},async()=>{})
  assert.equal(calls,3)
  assert.deepEqual(result,ready)
  assert.equal(connected(await waitForPairing({status:'connected'},()=>assert.fail())),true)
})
test('un fallo de red o un rechazo no confirman el vínculo ni el envío',async()=>{
  for (const st of [{http:401},{http:403},{http:503},{status:'unavailable'},null]){
    assert.ok(waProblem(st))
    assert.ok(!connected(st))
  }
  assert.doesNotMatch(briefingMessage({success:false,error:'fallo'}),/Resumen enviado/)
  assert.match(briefingMessage({success:true,reason:'Sin tareas para hoy'}),/No hay tareas/)
  assert.match(briefingMessage({success:true,sentTo:'test'}),/Resumen enviado/)
})
test('solo incorpora las tareas recientes del chat una vez',()=>{
  const t={id:1,title:'Estudiar',source:'whatsapp_text_baileys',updatedAt:10,date:'2030-03-03'}
  assert.deepEqual(newChatTasks([t,t,{...t,id:2,source:'web'},{...t,id:3,updatedAt:4},{...t,id:4},{...t,id:5}], [{id:'4'}],new Set(['5']),5),[t])
})
