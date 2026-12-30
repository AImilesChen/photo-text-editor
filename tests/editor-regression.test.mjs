// Runs in the normal node --test suite after a public build. Fixtures
// intercept requests in the browser so neither OCR credentials nor an
// external service are required.
import test from 'node:test'
import fs from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const run=promisify(execFile)
const skip=fs.existsSync('.release/web/assets/app.mjs')?false:'Run npm run build:public before browser checks'
test('built editor recovers missed labels and estimates the known fonts and sizes',{skip},async t=>{
 for(const seed of [17,83,129]){
  await t.test('layout '+seed,async()=>{
   await run(process.execPath,['tests/browser-general.mjs'],{
    env:{...process.env,LAYOUT_SEED:String(seed)},timeout:120000
   })
  })
 }
})

test('connected script titles stay selectable next to small captions',{skip},async()=>{
 await run(process.execPath,['tests/browser-place-card.mjs'],{timeout:120000})
})

test('replacing a crowded headline leaves the line above intact in all results',{skip},async()=>{
 await run(process.execPath,['tests/browser-adjacent.mjs'],{timeout:150000})
})
