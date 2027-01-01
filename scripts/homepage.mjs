import fs from 'node:fs'
const art=["surf","sale","pasta","soda","button","maison","vinyl","sierra","jazz","breakfast","chart","ticket","soap","place-card","sailboat","tea"]
const icon=d=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="${d}"/></svg>`
const arrow=icon('M4 12h16m-7 -7 7 7-7 7')
const topics=[
 ['Creative type','Surf Club','Surf Camp',48,'Keep the cream outline, red lettering and navy drop shadow on a vintage surf poster.','M4 5h16M4 5v4m16-4v4M12 5v14m-4 0h8'],
 ['Posters','50% OFF','70% OFF',48,'Change the discount without moving the date, the sale sticker or the edge of the poster.','M4 4h16v16H4zM4 16l5-6 4 4 3-4 4 5M15 7h1'],
 ['Handwriting','basil','thyme',46,'A recipe card with a different herb, the same slant and the original pen underline.','M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4M4 16l4 4'],
 ['Packaging','LEMON','PEACH',28,'Follow the angle of a can and keep the highlights visible across the new flavor name.','M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4l9 5'],
 ['Screenshots','Get started','Start editing',27,'Update a button label and keep the spacing, corner radius and cursor intact.','M8 18H4V4h16v12M9 10l5 12 2-5 5-2z'],
 ['Languages','OPEN','OUVERT',30,'Set a French translation on the same sign, with room for two extra letters.','M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M2 12h20M12 2q-9 10 0 20M12 2q9 10 0 20']
]
const gallery=`<section id="examples" class="pv-demo pv-block"><div class="pv-intro"><h2>Same style. <em>New words.</em></h2>
<p>Try Photo Text Editor online with six examples. Drag the slider across a shared letter to compare its shape, outline and shadow.</p></div>
<div class="pv-tabs" role="group" aria-label="Choose a design example">${topics.map(([n,before,after,pos,note,d],i)=>`<button data-case="${i}" data-before="${before}" data-after="${after}" data-pos="${pos}" data-note="${note}" data-name="${art[i]}" aria-pressed="${!i}">${icon(d)}${n}</button>`).join('')}</div>
<div id="pv-fig">
<div id="pv-stage"><div class="pv-cut"><img alt="Surf Camp in vintage lettering" id="pv-new" loading="lazy" decoding="async" width="1800" height="1013" src="/assets/home/surf-after.webp"></div><div class="pv-cut" id="pv-old-wrap"><img alt="Surf Club in vintage lettering" id="pv-old" loading="lazy" decoding="async" width="1800" height="1013" src="/assets/home/surf-before.webp"></div>
<span class="pv-flag pv-left">Before</span><span class="pv-flag pv-right">After</span>
<div class="pv-bar"><span>${icon('M9 7l-5 5 5 5m6-10 5 5-5 5')}</span></div>
<input type="range" aria-label="Reveal original lettering" min="0" max="100" value="48" id="pv-drag">
<button id="pv-zoom" aria-label="Enlarge lettering" aria-pressed="false">${icon('M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14m5 12 6 6M7 10h6m-3-3v6')}</button></div>
<div class="pv-caption"><div class="pv-change"><button id="pv-a" title="Show original">Surf Club</button>${arrow}<button id="pv-b" title="Show replacement">Surf Camp</button></div><button class="pv-both">${icon('M12 2v20M9 5H3v14h6m6 0h6V5h-6')}Compare</button><button class="pv-load" data-sample data-artwork="surf">Try this example ${icon('M5 19 19 5M6 5h13v13')}</button></div>
<p id="pv-note" aria-live="polite">${topics[0][4]}</p><p class="pv-disclosure">All comparisons on this page are design illustrations. Actual edits depend on the source image and settings.</p></div></section>`
const faq=[
 ['How do I edit existing text in a photo without the design file?','Open the image in Photo Text Editor and select the words you want to replace. If a line is missing, use Manual select to draw a box around it. Enter your wording, check the size and alignment, then choose Add and Generate image to preview the change.'],
 ['How does Photo Text Editor repair the background?','It uses nearby colors and textures to fill the gaps left by the letters. Flat colors and gentle gradients are easiest to repair. Check patterns, lines and textured surfaces at full size. If the old text covered a detailed illustration, some detail may be hard to recover.'],
 ['How do I match the original font in Photo Text Editor?','Start with the <a href="/match-font-in-image">image font finder</a> in Photo Text Editor and compare similar letters in both words. Look at the stroke thickness, the height of the lowercase letters and the shape of the ends. In Advanced settings, open Type &amp; position, choose a similar font and adjust its weight, spacing and angle. The exact typeface may be unavailable.'],
 ['Which files can I open in Photo Text Editor?','Open one JPG, PNG or WebP at a time, up to 8 MB and 12 megapixels. Neither side can exceed 8,192 pixels. Download as PNG or JPG.'],
 ['How do I edit text in a screenshot?','Open the clearest copy in the <a href="/edit-text-in-screenshot">screenshot text editor</a>. Zoom in and select only the text, leaving a gap around icons, dividers and button borders. Use a PNG export to preserve sharp edges on small letters and interface elements.'],
 ['Can I remove unwanted text from a photo?','For a single edit in Photo Text Editor, select the line, choose Erase, then Add. To clear several lines at once, open the <a href="/remove-text-from-image">image text remover</a> and select each one. Choose Remove Text and drag the divider to check for faint outlines.'],
 ['Can I edit handwriting or decorative lettering?','You can select these areas manually and try a similar script or display font. Curved lettering, hand-drawn strokes and decorative effects can be difficult to match. Check the result closely, especially where adjacent letters connect.'],
 ['Can I replace text in an image in several places at once?','Yes. For identical lines, use the <a href="/replace-text-in-image">image text replacer</a>. For different changes, select the first area and enter the new text. Choose Add, then select the next label, line or date. Repeat for each change before generating the image. Keep the selections from overlapping so you can adjust the size, color and alignment of each one independently.'],
 ['Can I change the language on a sign or menu?','Enter your own translation in New text. Pick a typeface that supports the characters you need and check the reading direction, accents and line breaks. Photo Text Editor can recognize the original words. You supply the translation.'],
 ['Can I use Photo Text Editor for free?','Yes. Guests can edit and preview. Sign in to download. Each account gets 3 free credits. One credit unlocks up to four versions of the same edit without a watermark. Downloads with a watermark remain free.'],
 ['Does Photo Text Editor upload my pictures?','Photo Text Editor makes the edits in your browser. When signed in, check the upload notice. If cloud scanning is active, we send an image copy to Google Cloud Vision for text recognition. Choose Keep images local before uploading to stay on your device. Your browser may still download fonts and language files.'],
 ['Can I use Photo Text Editor on my phone?','Yes. Tap Upload image, pick a photo and zoom in on small words. Tap a line or draw a selection. Check the preview before downloading.'],
 ['Why does a shorter replacement look smaller?','Lowercase letters can look smaller than capitals at the same font size. Compare a shared letter or the height of the main strokes. In Advanced settings, adjust Size before changing the spacing. A shorter name can leave more room on both sides and still look right.'],
 ['How do I change text over stripes or a detailed pattern?','Start with one word. In Selection &amp; mask, try Detected strokes and use Eraser to protect the spaces between letters. Generate a preview and follow a stripe across the repaired area. If it breaks, adjust the mask at that point. Fine patterns can be difficult to reconstruct.'],
 ['Can I correct a word that was read in the wrong language?','Open Advanced settings in Photo Text Editor and choose Read this area in another language. Select the language of the original text, then choose Read area. Check the suggestion before applying it, especially for names, prices and dates. You can also correct the original text yourself.'],
 ['Can I return to an edit later?','Sign in and choose Save on this device on the results page. Photo Text Editor can keep saved edits in this browser for up to 7 days. Open History on the same device and browser to find them. Download a copy if you need to keep it longer.']
]
const end=`<section class="faq rowblock" id="faq"><div><h2>Frequently asked <em>questions</em></h2></div><div>${faq.map(([q,a])=>`<details><summary>${q}${icon('M5 12h14M12 5v14')}</summary><p>${a}</p></details>`).join('')}</div></section><section id="pv-end"><h2>Try <em>Photo Text Editor</em></h2><button class="btn primary upload">${icon('M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6')}Upload image</button><span id="trial-note">3 free credits on sign-up · No credit card required</span></section>`

const lines=[
 ['Disco','Groove',24],['Sunset','Golden',78],['Sat 18 · East Hall','Fri 24 · Riverside',18],['Good morning','Buenos días',14],
 ['Page views','New visitors',30],['30% OFF','40% OFF',52],['Mint','Sage',73],['Emma','Luna',25],['Bay Tour','No caption',51],['Tea','Thé',29]
]
const features=[
 ['Font matching','Match the original <em>lettering.</em>',
 'On this record sleeve, the word “Disco” has a yellow face, a pink edge and a deep shadow. Drag across “Groove” and look at the curve of the lowercase o. The two words share that letter, so it’s a useful place to judge the match.',
 'To replace text in an image with Photo Text Editor, start with the letter shapes. For a shorter word, keep the original letter height and let the margins grow. Stretching five letters to fill the space of eight can distort the curves. Adjust the weight until the thickest strokes look alike, then set the size, spacing and angle. Check the outline and shadow last. Layered effects like these can take several adjustments, and the exact typeface may be unavailable.',
 'Replace text in an image','replace-text-in-image'],
 ['Background repair','Change the words, <em>keep the scenery.</em>',
 'Look through the space between the letters on the trail poster. The edge of the sun meets a mountain ridge behind the title. A solid rectangle over the old word would cut through both shapes. Photo Text Editor uses nearby pixels to estimate what belongs in the gap.',
 'Zoom in and mark the full width of the old strokes, including their outline. Under Advanced settings, open Selection &amp; mask. Use Eraser to keep the nearby subtitle out of the repair. After generating, choose Background and follow the ridge across the edited area. If part of the old word remains, adjust the mask around that spot before changing the font. Detailed scenery can still show signs of repair.',
 'Remove text from an image','remove-text-from-image'],
 ['Multiple text areas','Update a date <em>and a venue.</em>',
 'The jazz concert moved from East Hall to Riverside. The date is set in bold red capitals, while the venue and time share a smaller blue line. Selecting the whole block would make it difficult to keep those two styles.',
 'Select the date in Photo Text Editor. Enter the new day and month, choose Add, then select the venue and time. Add that change too. Leave a narrow gap between the selections. You can now center the longer venue name without shifting the date or the headline. Compare both lines at the size people will see on their phones.',
 'Edit text on a poster','edit-text-in-poster'],
 ['Multilingual editing','Give your translation <em>room to fit.</em>',
 'A breakfast sign reads “Good morning” in English and “Buenos días” in Spanish. Slide across the top of the letters to see the accent over the í. A text box that fits the English line exactly might leave too little space for it.',
 'Paste your translation into the New text field in Photo Text Editor. Choose a font that includes every character. If a square appears in place of a letter, try another font before adjusting the spacing. Check the top and bottom of the line before reducing the size. For Arabic, inspect joined letters and punctuation. For Japanese, look at where each line breaks. Leave a little space between the longest line and the frame.',
 'Place a translation in an image','translate-text-in-image']
]
const scenes=[
 ['Edit text in a screenshot','A dashboard mockup is ready for a new report. Only the chart title needs to change. Crop the selection to the heading so the bars, legend and window controls stay outside it.',
 'For small labels, paste the original screenshot directly into Photo Text Editor. Sending it through a chat app first can soften the type. Align the replacement with the center of the chart, then compare the space above and below the new label. A PNG download keeps small interface text crisp in a help article.','edit-text-in-screenshot'],
 ['Change a sale poster','When the sale goes from 30% to 40%, the first digit is the only change. If the numbers have a fixed width, try selecting just that digit and leave the percent sign in place.',
 'If the number feels crowded, select the whole discount. Match the ticket’s angle and check the gap between the zero and the percent sign.','edit-text-in-poster'],
 ['Revise a product label','Mint and Sage both have four letters, but a capital M takes up more space than an S. Compare the margins on this soap label.',
 'In Photo Text Editor, tilt the word until its baseline runs parallel to the rules. Keep the name centered between them. If it looks too narrow, increase the spacing slightly. A physical package can bend or reflect light, so always inspect those areas before using the result in a product listing.','edit-text-in-image'],
 ['Personalize a place card','Use Photo Text Editor to personalize a finished place card while keeping the table number and floral border. A script capital often begins well to the left of the other letters. Include its entire flourish in the selection.',
 'For a name like Luna, check the long stroke of the L against the line below. Compare the thickness of the pen marks before adjusting the slant. Handwriting varies, so a script font gives an approximation.','replace-text-in-image'],
 ['Erase a caption from artwork','Reuse your own travel illustration without the “Bay Tour” caption. Select the words, choose Erase, then Add. Generate the image to see the repaired area. Drag across the sun to inspect the circular edge that continues behind the lettering.',
 'Check the pale sky for faint outlines and the boat for missing detail. If a line of the sail disappears, tighten that part of the selection. Photo Text Editor estimates the covered pixels, so a clean source file is valuable for intricate artwork.','remove-text-from-image'],
 ['Localize a storefront sign','Turn “Tea” into “Thé” for a French storefront mockup. The replacement has the same number of letters, yet the accent changes how much vertical space the word needs.',
 'Enter the translated word with the accent included. Match the capital height first and keep the two flowers equally far from the lettering. If the accent is clipped, give the box a little more height and check the result at full size.','translate-text-in-image']
]
const advice=[
 ['Photo Text Editor missed a word','Low contrast, curved lettering and reflections can make a word hard to detect. Zoom in until you can distinguish the edge of the ink from the background. Choose Manual select and draw a box around one line. Include dots, accents and the ends of long strokes.',
 'If the box also catches a neighboring word, look at the selection mask. Brush in missed strokes and erase any part covering a nearby icon. When a heading has two colors or typefaces, make a separate area for each style. Check the original spelling before typing your replacement.'],
 ['The replacement looks too wide','Start by checking alignment. A left-aligned menu item should keep its starting point, while a centered invitation title needs an even margin on both sides. If the new phrase crosses a border, see whether there is unused space at the other end of the selection.',
 'For a small difference, open Advanced settings in Photo Text Editor. Under Type &amp; position, reduce the gap between letters and check that they still read separately. If the new sentence is much longer, use a natural line break or a shorter phrase. Reducing the font size works best when the line can remain close in height to the words around it.'],
 ['There is a faint outline behind the text','Switch to Background view. If the gray edge remains after the new text disappears, check the old lettering for rounded strokes or thin shadows that extend beyond your selection.',
 'Return to the selection and include just the missed edge. For a repeating pattern, follow one stripe or seam from outside the box into the repaired area. On detailed surfaces, a smaller adjustment can protect more of the surrounding texture.'],
 ['The downloaded image looks soft','Photo Text Editor exports the original pixel dimensions. Compare both files at the same zoom level. Enlarging a small image can soften every edge. Start with the largest original you have.',
 'Choose PNG for text on a flat background, small diagrams and app screens. JPG is useful when a photograph needs a smaller file. Check the exported image at its intended size, particularly on fine white lettering over a dark area. Keep a copy of the original so you can start a new version without recompressing an earlier edit.']
]
const steps=[
 ['Upload your image','Choose a JPG, PNG or WebP from your device. On a computer you can also drag an image onto the canvas or paste a screenshot from the clipboard. For the sample, find the day just above the opening hours.'],
 ['Select and replace text','Select the line that Photo Text Editor detected, or use Manual select to draw around the letters. Check the original wording, enter your replacement and choose Add. If the opening hours have also changed, select that line separately so you can keep its smaller type.'],
 ['Compare and download','Choose Generate image, open a result and move the slider across the edited words. Look at the background, the baseline and the space between letters. If the text touches the edges, choose Edit again and adjust its fit. Sign in to download a PNG for crisp lettering or a JPG for a smaller file.']
]
function content(){
const split=i=>{
 const [a,b,v]=lines[i]
 return `<figure class="pv-pair" data-pair="${i}">
 <div class="pv-frame" style="--split:${v}%">
 <img loading="lazy" decoding="async" width="1000" height="${i<4?720:560}" src="/assets/home/${art[i+6]}-after.webp" alt="After editing, ${b}"><img loading="lazy" decoding="async" width="1000" height="${i<4?720:560}" src="/assets/home/${art[i+6]}-before.webp" alt="Before editing, ${a}">
 <div class="pv-divider"><span>${icon('M9 7l-5 5 5 5m6-10 5 5-5 5')}</span></div>
 <input type="range" min="0" max="100" value="${v}" aria-label="Compare ${a} to ${b}">
 </div><figcaption><button data-side="100" aria-label="Show before, ${a}"><small>Before</small>${a}</button><button data-side="${v}" aria-label="Restore split view" title="Compare">${icon('M12 2v20M9 5H3v14h6m6 0h6V5h-6')}</button><button data-side="0" aria-label="Show after, ${b}"><small>After</small>${b}</button></figcaption></figure>`
}
const heading=(title,text)=>`<div class="pv-intro"><h2>${title}</h2>${text?`<p>${text}</p>`:''}</div>`
const link=(u,title)=>`<a class="pv-go" href="/${u}">${title} ${arrow}</a>`
const paras=(...text)=>text.map(s=>`<p>${s}</p>`).join('')
return `<section class="pv-block" id="features">${features.map(([tag,h,p,q,l,u],i)=>`<article class="pv-row">${split(i)}<div class="pv-copy"><div class="eyebrow">${tag}</div><h2>${h}</h2>${paras(p,q)}${link(u,l)}</div></article>`).join('')}</section>
<section id="how-it-works" class="pv-block">${heading('How to use <em>Photo Text Editor</em>','To change text in a photo without the original design file, start with a clear JPG or PNG. Try changing Saturday to Sunday on the night market poster.')}
<div class="pv-grid">${steps.map(([t,p],i)=>`<article><figure><img loading="lazy" decoding="async" width="${i?736:896}" height="${i?414:504}" src="/assets/home/step-${i+1}.png" alt="${t} in Photo Text Editor"></figure><h3><span>${i+1}</span>${t}</h3><p>${p}</p></article>`).join('')}</div></section>
<section class="pv-block" id="pv-uses">${heading('What can you edit with <em>Photo Text Editor?</em>','Drag across a design or tap the words below it to see each version in full.')}
<div class="pv-grid">${scenes.map(([h,p,q,u],i)=>`<article>${split(i+4)}<h3><a href="/${u}">${h} ${icon('M5 19 19 5M6 5h13v13')}</a></h3>${paras(p,q)}</article>`).join('')}</div>
<div class="tool-links"><a href="/replace-text-in-image">Replace multiple words</a><a href="/remove-text-from-image">Remove text</a><a href="/translate-text-in-image">Add your translation</a></div></section>
<section class="pv-block" id="pv-advice">${heading('How to fix <em>photo text edits</em>','A finished photo stores letters as pixels. Look at the original, the repaired background and the replacement separately to find what needs adjusting.')}
<div class="pv-advice-list">${advice.map(([h,p,q],i)=>`<article><h3>${icon(['M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M8 12h8','M2 6v12m20 0V6M5 12h14M8 9l-3 3 3 3m8-6 3 3-3 3','M3 17l12-13 6 6-10 11H7zM9 11l6 6m-5 4h11','M3 3h18v18H3zM6 17l6-7 6 7M8 7h1'][i])}${h}</h3>${paras(p,q)}</article>`).join('')}</div>
${link('how-to-edit-text-in-image','Read the full photo text editing guide')}</section>`
}


const uploadArt=`<span class="upload-tiles" aria-hidden="true">
 <img class="print left" alt="" src="/assets/input-0.png">
 <img class="print right" alt="" src="/assets/home/surf-before.webp">
 <span class="type"><svg width="84" height="84" viewBox="0 0 84 84" fill="none">
  <rect x="12" y="12" width="60" height="60" stroke="#6487fa" stroke-width="1.5" fill="#eff4ff"/>
  <path d="M24 23h36v12h-3c-1-7-3-9-10-9v28c0 4 2 5 7 5v3H30v-3c5 0 7-1 7-5V26c-7 0-9 2-10 9h-3Z" fill="#244bec"/>
  <path d="M9 9h6v6H9zM69 9h6v6h-6zM9 69h6v6H9zM69 69h6v6h-6z" stroke="#244bec" stroke-width="1.7" fill="white"/>
 </svg></span>
 <svg class="cursor" width="36" height="40" viewBox="0 0 36 40" fill="#101e40" stroke="white" stroke-width="2.5" stroke-linejoin="round"><path d="M4 3 32 21 20 23 14 35Z"/></svg>
 <svg class="shine" width="28" height="28" viewBox="0 0 28 28" fill="#4872ff"><path d="M11 6Q12 16 22 17Q12 18 11 28Q10 18 0 17Q10 16 11 6M22 0Q23 5 28 6Q23 7 22 12Q21 7 16 6Q21 5 22 0"/></svg>
</span>`
const thumbs=[['night market poster','input-0.png'],['surf poster','surf'],['place card','place-card'],['record cover','vinyl']]
const sampleBar=`<div class="demo-bar"><span>Try a sample</span>`+thumbs.map(([label,art],i)=>
 `<button ${i?'data-sample data-artwork="'+art+'"':'id="try" data-scene="0"'} aria-label="Try the ${label}" title="Try the ${label}"><img alt="" src="/assets/${i?'home/'+art+'-before.webp':art}"></button>`).join('')+'</div>'
function uploadSurface(html){
 const surface=html.replace('<section id="editor"','<section id="editor" data-front')
  .replace(/<button id="try"[\s\S]*?<\/button>/,sampleBar)
  .replace(/<button class="zone upload">[\s\S]*?(<span class="btn primary">[\s\S]*?<\/span>)[\s\S]*?<\/button>/,
   (_,cta)=>`<button class="zone upload" aria-label="Upload image">${uploadArt}${cta}<span class="gesture">Drag &amp; drop or paste an image</span><span class="formats">JPG, PNG, WebP &nbsp;·&nbsp; Up to 8 MB</span></button>`)
  .replace(/<div class="strip">[\s\S]*?<\/div>/,'')
  .replace('Change the words in a photo without rebuilding the design.','Change the text in a photo and keep the original style.')
 if(!surface.includes(sampleBar)||!surface.includes(uploadArt))throw Error('Unexpected upload template')
 return surface
}

export function home(html,put){
 const start=html.indexOf('<section class="example rowblock" id="examples">')
 const endOfMain=html.indexOf('</main>',start)
 if(start<0||endOfMain<start||!html.slice(0,start).includes('id="idle"'))throw Error('Unexpected home editor template')
 const publish=(file,src)=>put('assets/'+file,fs.readFileSync(src))
 for(const name of art)for(const side of ['before','after']){
  const file='home/'+name+'-'+side+'.webp'
  publish(file,'examples/'+file)
 }
 for(const i of [1,2,3])publish('home/step-'+i+'.png','examples/home/step-'+i+'.png')
 for(const file of ['home.css','home.mjs'])publish(file,'src/'+file)
 // Keep the editor markup and account controls shared with the other tools.
 const prefix=uploadSurface(html.slice(0,start)).replace('</head>','<link rel="stylesheet" href="/assets/home.css"><script type="module" src="/assets/home.mjs"></script></head>')
 return prefix+'<div id="pv">'+gallery+content()+end+'</div>'+html.slice(endOfMain)
}
