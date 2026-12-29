import fs from 'node:fs'
const gallery=[
 ['neon','Neon lettering','MOTEL','HOTEL','Change the name on a neon sign','The new H needs a glow, but the words above and below it should stay sharp. Here the replacement follows the tilt of the sign. Compare the smooth new strokes with the uneven bends in the original glass tubes.','/edit-text-in-image','Edit a word in a photo'],
 ['brick','Textured background','ETC.','ART','Replace painted letters on brick','The mortar lines give away a rough repair. This example uses a manually adjusted box, detailed background repair and a −18° text angle. Follow one brick joint across the A to see how the fill blends into the wall.','/remove-text-from-image','Remove old lettering'],
 ['paper','Handwriting','Lettering','Flourish','Edit handwriting on shaded paper','Include the loops above and below the word when you mark the ink. Check the soft shadow next to the ink bottle after repair. The new script follows the slope of the writing, with simpler strokes than the original calligraphy.','/how-to-edit-text-in-image','Learn to refine a selection'],
 ['stage','Event listings','POETRY SLAM','OPEN STAGE','Update one line on a marquee','The venue and the first show stay the same. Only the last line changes. When letters from two rows share a box, draw your own selection around the lower row and check the space above each capital.','/edit-text-in-poster','Change an event listing'],
 ['lantern','Vertical type','献燈魚力','献燈鮮魚','Fit Japanese text on a lantern','Look at the middle lantern. This edit uses a manual line break between characters to keep the writing in a single column. The weight and spacing change slightly. Check the red marks on each side before you export.','/replace-text-in-image','Replace a line of text'],
 ['arabic','Right-to-left text','Caffè Bistro','قهوة وحلوى','Set Arabic lettering on a café sign','We entered the Arabic words for “coffee and sweets” by hand. The gold border leaves little room on either side, so the new line sits in the center of the oval. Compare the spacing at both ends and check that the letters connect.','/translate-text-in-image','Place your own translation']
]
const demo=['bakery','Hand-painted sign','Scones','Muffins']
const all=[demo,...gallery]
const sizes={bakery:[624,399],neon:[1080,675],brick:[624,390],paper:[672,420],stage:[600,228],lantern:[560,350],arabic:[512,320]}
function comparison([key,kind,from,to],hero=false){
 const [w,h]=sizes[key]
 const img=(suffix,text)=>`<img width="${w}" height="${h}" ${hero?'fetchpriority="high"':'loading="lazy"'} decoding="async" src="/assets/${key}-${suffix}.webp" alt="${kind} ${suffix} editing, reading ${text}">`
 return `<figure class="photo-demo" data-photo="${key}"><div class="real-photo">${img('after',to)}${img('before',from)}</div>
 <figcaption><button type="button" data-pos="100" aria-label="Show original, ${from}"><bdi>${from}</bdi></button><span aria-hidden="true">→</span><button type="button" data-pos="0" aria-label="Show edit, ${to}"><bdi>${to}</bdi></button><button class="split-view" type="button" data-pos="50" aria-label="Compare ${from} and ${to}">Compare</button></figcaption></figure>`
}
const story=`<section class="showcase blockpad" id="examples">
<div class="eyebrow">Before &amp; after</div>
<h2>Real photos, <em>edited text</em></h2>
<p class="example-intro">Drag across each photo or choose a word below it. These are cropped exports from Photo Text Editor. Some examples use manual selections, font adjustments or line breaks.</p>
<div class="results-grid">${gallery.map(g=>`<article>${comparison(g)}<h3>${g[4]}</h3><p>${g[5]}</p><a class="textlink" href="${g[6]}">${g[7]} <span aria-hidden="true">↗</span></a></article>`).join('')}</div></section>`
const help=`<section class="blockpad field-guide"><div class="eyebrow">Editing guide</div>
<h2>How to match the <em>original text</em></h2>
<div class="guide-grid"><article><h3>Start with the shape of the letters</h3>
<p>Compare an uppercase R, a lowercase a or a number in the old and new words. Straight strokes, round counters and the shape of the ends can help you choose between two similar fonts. In Type &amp; position, adjust the weight before you change the size.</p>
<p>For a longer replacement, keep the original height and reduce letter spacing a little. If that makes letters touch, try a line break. On a button or a price tag, leave a visible gap at both ends.</p></article>
<article><h3>Remove the old text cleanly</h3>
<p>Open Selection &amp; mask. The blue overlay should cover the ink, including dots, accents and the edge of any shadow. Use the brush for missed strokes and the eraser to protect the edge of a button or a nearby illustration.</p>
<p>After generating, choose Background to inspect the repair without the new lettering. Check straight lines, gradients and texture. If a letter is still visible, choose Edit again and expand the mask by a pixel or two.</p></article>
<article><h3>Choose a repair for the surface</h3>
<p>Start with Quick for solid backgrounds, app screenshots and simple graphics. For stone, wood or a photograph with uneven light, try the detailed LaMa option on a desktop. The first use downloads a large model. Your image stays in the browser.</p>
<p>Repair estimates the missing pixels. If the text covers a face or an important part of the artwork, a clean copy of the original design will give you more control.</p></article></div>
<a class="textlink" href="/how-to-edit-text-in-image">Read the full editing tutorial <span aria-hidden="true">→</span></a></section>`
const questions=[
 ['How can I change text in a screenshot without covering an icon?','Choose Manual select and draw a box around the label. Zoom in and look at the blue mask before generating. If it touches the icon, use the eraser on that edge. Download a PNG to keep small interface text sharp.'],
 ['Can I remove text without adding anything new?','Yes. Select a line and choose Remove text in this area. Repeat for any other unwanted lines, then generate. Leaving the replacement field empty by itself keeps the original line.'],
 ['Can I replace English text with a different language?','Yes. Type or paste your own translation. Use a font that contains the characters you need, then check accents, line breaks and reading direction. Text recognition helps you select the original wording. It does not translate it.'],
 ['Which picture formats and file sizes work?','Open one JPG, PNG or WebP image up to 8 MB and 12 megapixels, with neither side over 8,192 pixels. The editor exports PNG or JPG at the original pixel dimensions.'],
 ['How do I edit a picture on my phone?','Tap Upload image and choose a photo. Tap a highlighted line to edit it. If the lettering is small, zoom in and draw a selection around it. Use the comparison handle to check the result, then download the image.']
]
export function home(html,put){
 for(const [key] of all)for(const side of ['before','after']){
  const file=key+'-'+side+'.webp'
  put('assets/'+file,fs.readFileSync('examples/'+file))
 }
 put('assets/home.css',fs.readFileSync('src/home.css'))
 const idle=`<div id="idle"><div class="demo-top"><h2>See a real edit</h2><span>Drag to compare</span></div>${comparison(demo,true)}</div>`
 const samples=`<div class="quick-samples"><span>Try a sample</span>${[[0,'Poster'],[4,'Screenshot'],[2,'Menu']].map(([i,name])=>`<button type="button" ${i===0?'id="try"':'data-sample'} data-scene="${i}" aria-label="Edit a sample ${name.toLowerCase()}"><img src="/assets/input-${i}.png" alt=""><span>${name}</span></button>`).join('')}</div>`
 const icon=html.match(/<details><summary>[^<]*(<svg.*?<\/svg>)/)?.[1]||'<span>＋</span>'
 const extras=questions.map(([q,a])=>`<details><summary>${q}${icon}</summary><p>${a}</p></details>`).join('')
 const next=html.replace('</head>','<link rel="stylesheet" href="/assets/home.css"></head>')
 .replace('<body class="">','<body class="home-page">')
 .replace('Change the words in a photo without rebuilding the design.','Edit, replace or remove text in a photo. Match the lettering and download for free.')
 .replace(/<div id="idle">[\s\S]*?(?=<div id="controls")/,idle)
 .replace(/<button id="try"[\s\S]*?<\/button>/,samples)
 .replace('JPG, PNG or WebP','JPG, PNG or WebP · Up to 8 MB')
 .replace(/<section class="example rowblock" id="examples">[\s\S]*?<\/section>/,story)
 .replace('<section class="faq rowblock" id="faq">',help+'<section class="faq rowblock" id="faq">')
 .replace('<div><details><summary>Can I edit words','<div>'+extras+'<details><summary>Can I edit words')
 .replace('Choose a photo and confirm the upload.','Choose a photo, then pick the language of the text or select a region manually.')
 .replace('Check your selection before you select Generate.','Check the edges of each selection, then select Generate.')
 .replace('What needs <em>changing?</em>','Where do you want to <em>edit text?</em>')
 if(!next.includes('home-page')||!next.includes(questions[0][0])||!next.includes('quick-samples')||!next.includes('data-photo="bakery"'))throw Error('Home template changed')
 return next
}
