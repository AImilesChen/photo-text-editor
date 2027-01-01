// View boxes refer to the original 1200 × 750 lesson images.
const picture=file=>`<image href="${file}" width="1200" height="750"/>`
const crop=(file,view,label,marks='')=>`<svg viewBox="${view}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid slice">${picture(file)}${marks}</svg>`

const removal=[
 crop('/assets/lessons/14-before.webp','196 269 808 288','The selection around Rose stops below the flower and above the package weight.',`
 <rect x="453" y="362" width="293" height="110" fill="#2755ff" fill-opacity=".11" stroke="#234eed" stroke-width="4"/>
 ${[453,746].flatMap(x=>[362,472].map(y=>`<rect x="${x-7}" y="${y-7}" width="14" height="14" rx="2" fill="white" stroke="#234eed" stroke-width="3"/>`)).join('')}
 <path d="m722 443 5 56 14-13 15 24 12-7-15-24 20-5Z" stroke="#fff" stroke-width="4" stroke-linejoin="round" fill="#15214a"/>`),
 crop('/assets/lessons/5-before.webp','168 149 864 308','The dark drop shadow extends below the cream lettering on the cinema poster.',`
 <defs><clipPath id="shadow-detail"><circle cx="780" cy="309" r="111"/></clipPath></defs>
 <g clip-path="url(#shadow-detail)"><g transform="translate(780 309) scale(1.8) translate(-771 -349)">${picture('/assets/lessons/5-before.webp')}</g></g>
 <circle cx="780" cy="309" r="114" fill="none" stroke="#fff" stroke-width="7"/>`),
 crop('/assets/lessons/9-after.webp','415 471 780 278','The grain and curve of the beach continue across the repaired area.',`
 <path d="M470 560 C700 589 903 739 1138 631" stroke="#18304e" stroke-width="3" stroke-dasharray="8 8" fill="none"/>
 <g stroke="white" stroke-width="4" fill="#234eed"><circle cx="470" cy="560" r="9"/><circle cx="1138" cy="631" r="9"/></g>`),
 `<div class="rm-split">${['Before','After'].map((label,i)=>`<div>${crop(i?'/assets/lessons/9-after.webp':'/assets/lessons/9-before.webp','745 468 364 265',i?'Repaired sand and water.':'AUG 24 over the shoreline.')}<span>${label}</span></div>`).join('')}</div>`
]

// Artwork coordinates in the 1200 × 750 originals. Each row gives a selection,
// a close-up, a context sample and a shared frame for the two comparison crops.
const frames={
 3:[[353,276,490,178],[600,367,542,'The spacing between the joined letters in Mango'],[600,491,610,'The rule between Mango and the soda description'],[600,340,780]],
 4:[[494,530,212,54],[600,556,484,'The height of the letters in the new button label'],[852,554,580,'Blue padding between the final letter and the rounded button edge'],[600,532,540]],
 5:[[312,490,576,106],[520,339,398,'The striped sun behind the Open Air shadow',true],[600,539,758,'The space between South and Garden'],[600,520,711]],
 6:[[220,163,758,120],[505,224,376,'The W replacing two V shapes'],[922,270,546,'The cream border beside the flower and the shop name'],[471,166,589]],
 7:[[225,599,750,104],[772,654,337,'The outline around the bottom caption',true],[600,651,914,'The height of the capital letters on the laptop'],[600,585,1002]],
 10:[[380,316,309,167],[540,400,638,'The spacing of the translated word SORTIE'],[816,403,557,'The clear gap between the final E and the arrow'],[560,366,754]],
 11:[[416,269,382,214],[609,390,361,'The strokes connecting the lowercase letters in Louise'],[411,485,505,'The loop of the L just above the small print'],[596,347,724]],
 12:[[826,429,178,66],[912,465,309,'Matching digit heights in the new price'],[859,462,431,'The space from the dotted leader to the dollar sign'],[912,448,287]],
 13:[[267,244,639,277],[603,394,652,'The top edges of the joined lowercase letters'],[600,396,886,'Spacing across the whole word on the record sleeve'],[600,350,795]],
 14:[[453,362,293,110],[597,415,564,'Spacing along the new product name'],[600,486,722,'The fine type below the name on the label'],[600,373,545]],
 15:[[286,200,622,187],[765,356,570,'The sky gradient next to the printed letters'],[600,276,695,'The dot and upright of the new lowercase i'],[601,230,810]],
 16:[[339,229,523,87],[804,308,454,'The clean white margin above the chart'],[604,278,682,'The height of the new dashboard heading'],[600,217,720]]
}
const view=(cx,cy,width,ratio=2.8)=>{
 const height=width/ratio
 return [Math.max(0,Math.min(1200-width,cx-width/2)),Math.max(0,Math.min(750-height,cy-height/2)),width,height].join(' ')
}
function examples(id,before,after,from,to){
 const [[x,y,w,h],[cx,cy,size,detail,original],[tx,ty,span,context],[mx,my,wide]]=frames[id]
 const frame=Math.max(w*1.29,h*3.65)
 const scale=frame/650
 const handles=[x,x+w].flatMap(a=>[y,y+h].map(b=>`<rect x="${a-5*scale}" y="${b-5*scale}" width="${10*scale}" height="${10*scale}" rx="2" fill="white"/>`)).join('')
 const box=`<g stroke="#224cff" stroke-width="${2*scale}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#3055ff" fill-opacity=".13"/>${handles}</g>`
 const ring=`<circle cx="${cx}" cy="${cy}" r="${size*.138}" fill="none" stroke="white" stroke-width="${size*.013}"/><circle cx="${cx}" cy="${cy}" r="${size*.138}" fill="none" stroke="#254ae3" stroke-width="${size*.005}"/>`
 return [
  crop(before,view(x+w/2,y+h/2,frame),'Selection around '+from,box),
  crop(original?before:after,view(cx,cy,size),detail,ring),
  crop(after,view(tx,ty,span),context),
  `<div class="rm-split">${[before,after].map((src,i)=>`<div>${crop(src,view(mx,my,wide,1.4),i?to:from)}<span>${i?'After':'Before'}</span></div>`).join('')}</div>`
 ]
}

export function controls(items,copy,id,before,after,from,to){
 const diagrams=id===9?removal:examples(id,before,after,from,to)
 if(items.length!==diagrams.length)throw Error('Each technique needs an illustration')
 return `<section class="wrap space rm-controls" id="techniques">
 <div class="rm-heading"><div><div class="kicker">Editor controls</div><h2>${copy.tip}</h2></div>
 <a class="link" href="#editor">Back to ${copy.term} ↑</a></div>
 <div class="rm-grid">${items.map(([,heading,body],i)=>`<article>
 <div class="rm-demo">${diagrams[i]}</div>
 <div class="rm-body"><h3><span aria-hidden="true">0${i+1}</span>${heading}</h3>${body}</div>
 </article>`).join('')}</div>
 ${id===9?`<div class="rm-modes">
 <h3>Which mask should I use?</h3>
 <p>Open <strong>Advanced settings → Selection &amp; mask</strong> and check the blue overlay. It shows which parts of the picture will change.</p>
 <dl>
 <div><dt>Detected strokes</dt><dd>Start here when you select a line found by the scan. On the Rose label, check that the blue follows the letters and leaves the center of the o clear. This option requires a detected selection.</dd></div>
 <div><dt>Contrast</dt><dd>Try this for a manually drawn box when the ink stands out from the background. Yellow letters on a navy poster are a good example. Use Eraser if the overlay picks up a nearby stripe.</dd></div>
 <div><dt>Entire box</dt><dd>Use this when everything inside a rectangle can go, such as a solid date badge on a plain wall. Avoid it where the shoreline runs through the date. The box would include both water and sand.</dd></div>
 </dl></div>`:''}</section>`
}
