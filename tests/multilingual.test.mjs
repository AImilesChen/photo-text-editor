import test from 'node:test'
import assert from 'node:assert/strict'
import {rankReadings} from '../src/read-line.mjs'
import {matchFont} from '../src/font-match.mjs'
test('reading suggestions respect language and graphemes',()=>{
 const read=(text,confidence=90)=>({text,confidence})
 assert.deepEqual(rankReadings([read('abc'),read('  \u200fمرحبا  42  ')],'ara').map(r=>r.text),['مرحبا 42'])
 assert.equal(rankReadings([read('사천'),read('사천')],'kor')[0].count,2)
 assert.equal(rankReadings([read('食 事\n処')],'jpn')[0].text,'食事処')
 const rows=rankReadings([read('Café',82),read('Cafe\u0301',83),read('Cafe',87)],'fra')
 assert.equal(rows[0].text,'Café')
 assert.equal(rows[0].count,2)
})
test('font choices preserve the script and provide alternatives',()=>{
 for(const [text,font] of [['食べ物','Yu Gothic'],['카페','Malgun Gothic'],['مرحبا','Amiri']]){
  const fonts=matchFont({text})
  assert.equal(fonts[0].font,font)
  assert.ok(fonts.length>1)
 }
 assert.equal(matchFont({text:'handwriting',script:true})[0].font,'Great Vibes')
})
