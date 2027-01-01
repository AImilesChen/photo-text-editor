import editing from './guides-1.mjs'
import designs from './guides-2.mjs'
import lettering from './guides-3.mjs'
import formats from './guides-4.mjs'
import {searchCopy} from './search-copy.mjs'

const guides={...editing,...designs,...lettering,...formats}

// Reuse the same instructions wherever the underlying control behaves the same way.
const lessons={
 scan:['Check the scan against the picture',
  'A scan can read a word correctly and still miss its last stroke. Follow the highlight from the first letter to the last one. Look above the line for dots and below it for long tails. Check that a second word has not slipped into the selection.',
  'If the detected box misses part of a word, use Manual select and draw the area from the outside in. Read the original directly from the pixels. Watch for lookalikes such as a capital I, a lowercase l and the number one.'],
 bounds:['Decide which pixels can change',
  'The selection sets the limits of the work. The mask identifies the marks inside those limits that need repair. If two lines sit close together, open Advanced settings and look at Selection & mask. The colored overlay should stop before the neighboring letters.',
  'Follow an outer edge all the way around. Use the brush to include an overlooked stroke and the eraser to protect an unrelated mark. Protect artwork inside rounded letters too.'],
 weight:['Compare height before width',
  'Cover the ends of the word and study the middle. To match the original style, compare a flat capital with a nearby capital, or compare the bodies of two lowercase letters. A tall accent or a long tail can exaggerate the height of a selection.',
  'Adjust Size first. If it’s tucked away, open Type & position under Advanced settings. Then look at the thickness of an upright stroke and adjust Weight if necessary. Inspect the small opening in an e or an a. If it closes up, try a lighter weight.'],
 compare:['Look at both sides of the edit',
  'Open a result and choose Compare. Move the divider slowly over the area you changed. The easiest defects to miss are often a few pixels outside the word. Watch a nearby corner, rule or spot of color while the divider passes over it.',
  'Now switch to After and view the whole picture. If something still catches your eye, use Edit again and adjust a single setting.'],
 tracking:['Use spacing to balance a line',
  'Take a look at the gaps between the letters in the original. Wide spacing in a short heading can be a deliberate part of the design. If the new line has more characters, try narrowing those gaps a little while preserving the height of the letters.',
  'Adjust Spacing in small steps. If you don’t see it, open Type & position under Advanced settings. Watch the closest pair of letters as you go. Stop when their strokes begin to touch. Try a line break if needed.'],
 removal:['Check for faint outlines',
  'After removal, the area around the letters can still show a pale shadow or a dark outline. Drag the divider over the old text and look at the ends of each stroke. Check the new background at normal size as well as close up.',
  'Choose Edit again if an outline remains. Open Selection & mask in Advanced settings and brush over the missing edge. Keep the mask away from nearby details, then choose Remove Text to preview the repair again.'],
 layers:['Inspect the repair on its own',
  'A thin shadow, a glow or a second outline may extend beyond the obvious shapes. If a ghost of the old word remains, open the result and choose Background. Check whether the mark is present even with the new lettering out of the way.',
  'Go back to the selection to correct missing edges. Include the faint outlines in the mask and protect details that belong to the picture. A clean repair suggests a spacing or weight issue instead.'],
 texture:['Follow the texture through the repair',
  'Pick a small piece of untouched background beside the letters. Notice the direction of the grain, the size of a repeating pattern and any gradual change in light. Those details provide a reference for deciding whether the repaired surface looks continuous.',
  'Look at the result from a distance first. A repeated patch often stands out more in a small preview. Then zoom in and check individual edges. If a unique drawing or a fine pattern disappears under a letter, you may need a clean copy of the artwork to restore it accurately.'],
 script:['Check the joins between letters',
  'Look closely at the point where one character leads into the next. For connected lettering, include the complete group in the selection. Cutting through a connecting stroke can leave a small hook at the beginning or end of the replacement.',
  'Try the final wording with a font that supports all its characters. Check common pairs, accents and punctuation at a large scale. Then read the word again at its intended size. Two letters that seem separate while magnified can blend into a different character when the picture is small.']
}
const answers={
 local:['How do I keep recognition on my device?',
  'To scan locally in Photo Text Editor, choose Keep images local before upload if the Google Cloud Vision notice appears. Check the scan and draw a manual box for missed words.'],
 input:['Which file should I use to ~?',
  'Choose a JPG, PNG or WebP file up to 8 MB. If you have a preview and a larger attachment, check the smallest letter in both and choose the clearer file.'],
 credits:['What can I preview for free?',
  'Photo Text Editor lets you preview the result for free. Sign in to download. A free account starts with three trial credits. One credit unlocks up to four versions of the same edit without a watermark. You can also choose a watermarked download.'],
 restore:['How do I undo a finished edit?',
  'Use Edit again to refine the current work. To start from scratch, reopen the original file. Save the result under a different name so you always have a clean starting point.'],
 zoom:['Does zoom affect the download?',
  'No. On a small screen, zoom in to place the selection accurately. Preview zoom leaves the pixel dimensions of the download unchanged.']
}

const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function expandGuide(html,path,tools){
 const guide=guides[path.slice(1)]
 if(!guide)throw Error('Missing guide '+path)
 const {phrase,title,sections,notes,questions,faq,links}=guide
 const action=escape(phrase[0].toUpperCase()+phrase.slice(1))
 const render=s=>escape(s.replaceAll('~',phrase))
 const item=([heading,...paragraphs])=>`<div><h3>${render(heading)}</h3>${paragraphs.map(p=>'<p>'+render(p)+'</p>').join('')}</div>`
 const profile=searchCopy[path]
 const scenarioKey=questions.includes('restore')?'restore':'zoom'
 const common=questions.map(key=>{
  if(key==='input'&&profile.question)return [profile.question,profile.answer]
  if(key===scenarioKey&&profile.scenario)return profile.scenario
  if(key==='credits')return [path==='/fix-text-in-ai-image'?'Can I fix AI text for free?':`Can I use the ${profile.term} for free?`,answers.credits[1]]
  return answers[key]
 })
 const more=[...faq,...common].map(([q,a])=>`<details><summary>${render(q)}<span aria-hidden="true">＋</span></summary><p>${render(a)}</p></details>`).join('')
 const related=links.map(slug=>{
  const t=tools.find(t=>t.path==='/'+slug)
  return `<a href="${t.path}"><strong>${escape(t.name)} <span aria-hidden="true">↗</span></strong>${escape(t.summary)}</a>`
 }).join('')
 const controls=notes.map((key,i)=>{
  const [heading,intro,steps]=lessons[key]
  const example=i===0?profile.checks?.[0]:i===notes.length-1?profile.checks?.[1]:null
  return item([heading,example||intro,steps])
 }).join('')
 const body=`<div class="td-reading">
  <section><h2>${escape(title)}</h2>${sections.map(item).join('')}</section>
  <section><h2>How to ${phrase} with more control</h2><div class="td-notes">${controls}</div></section>
 </div>`
 const end=`<section class="td-related"><h2>Related tools</h2><div>${related}</div></section>
 <div class="cta"><a class="btn primary" href="#editor">${action} ↑</a><a class="textlink" href="/how-to-edit-text-in-image">Read the full editing guide →</a><a class="textlink" href="/tools">All tools →</a></div>`
 const result=html
  .replace(/(<section class="rowblock article"><div><div class="eyebrow">)[^<]*/,(_,start)=>start+`Example · ${action}`)
  .replace('Choose Add another area for the collection name.', 'Choose Add, then select the collection name.')
  .replace('Choose Add another area for the date before you generate.', 'Choose Add, then select the date before you generate.')
  .replaceAll('Select Generate.', 'Choose Add, then Generate image.')
  .replace('select Generate.', 'choose Add, then Generate image.')
  .replace('Enter the new label and generate.', 'Enter the new label, choose Add and then Generate image.')
  .replace('Review both changes. Select Generate once,','Choose Add for the second line. Review both changes and select Generate image once,')
  .replace(/(<section class="faq rowblock" id="faq">[\s\S]*?)(<\/div><\/section>)/,(_,start,close)=>body+start+more+close)
  .replace(/<div class="cta">[\s\S]*?(?=<\/main>)/,()=>end)
 if(!result.includes(body)||!result.includes(end))throw Error('Missing sections on '+path)
 return result
}
