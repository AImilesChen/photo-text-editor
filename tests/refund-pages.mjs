import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const root='.release/web/'
const read=file=>readFileSync(root+file,'utf8')
const pages=readdirSync(root).filter(f=>f.endsWith('.html')&&f!=='admin.html')
assert.ok(!read('sitemap.xml').includes('/admin'))
assert.ok(read('admin.html').includes('noindex'))
for(const path of ['index','terms-of-service','account','history','pricing','privacy-policy','refund-policy']){
 assert.ok(pages.includes(path+'.html'),path)
}
for(const file of pages){
 const footer=read(file).match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0]||''
 for(const path of ['refund-policy','refund-policy#cancel','terms-of-service','privacy-policy']){
  assert.ok(footer.includes('href="/'+path+'"'),file+' footer '+path)
 }
}
const policy=read('refund-policy.html')
const url='https://phototexteditor.net/refund-policy'
assert.equal(read('sitemap.xml').split('<loc>'+url+'</loc>').length,2)
assert.match(policy,/<link rel="canonical" href="https:\/\/phototexteditor\.net\/refund-policy"/)
for(const id of ['request','eligibility','cancel','errors','withdraw','credit-adjustment','contact']){
 assert.equal(policy.split('<section id="'+id+'"').length,2,id)
 assert.ok(policy.includes('href="#'+id+'"'),id)
}
assert.equal(policy.split('class="policy-action" href="/account#billing"').length-1,2)
assert.ok(policy.includes('mailto:support@phototexteditor.net'))
for(const file of ['pricing','terms-of-service','privacy-policy']){
 assert.ok(read(file+'.html').split('<footer')[0].includes('href="/refund-policy"'),file)
}
for(const [file,id] of [['terms-of-service','payments'],['privacy-policy','requests-billing'],['privacy-policy','images']]){
 assert.ok(read(file+'.html').includes('id="'+id+'"'),id)
}
console.log('Verified refund links across '+pages.length+' pages, cross-links, navigation and sitemap.')
