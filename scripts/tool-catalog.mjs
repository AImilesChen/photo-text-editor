// Descriptions and examples are editorial content. The same records drive navigation and the tool pages.
export const specialty=[
 {
  path:'/change-text-in-photo',scene:11,art:'place-card',mode:'photo',
  upload:'Choose a photo',name:'Change text in a photo',summary:'Fit a new name on a tilted place card.',
  heading:'Change Text in a <em>Photo</em>',title:'Change Text in a Photo Online | Names, Signs and Cards',
  intro:'Replace a name or a line of lettering. Match the angle of the paper and check the edges of every stroke.',
  meta:'Change text in a photo of a sign, invitation or place card. Select a name, match the angle and preview the new lettering before you download.',
  example:'A new guest at the same table',alt:'Illustration of a floral place card with the name Luna',
  label:'Replace Emma with Luna',sample:'place card',hint:'Keep the name separate from the table number.',
  detail:'The capital L in Luna loops below the rest of the name. The table number sits just underneath it. Use the straight lines of smaller type above and below the name as guides for the angle.',
  steps:['Choose the place card or upload a photo. Select the whole name, including the long curves of the capital. Use Manual select if the scan only finds the printed lines.',
   'Check Original text, then enter the new name. In Advanced settings, open Type &amp; position. Set Angle to follow the card and compare the height of the lowercase letters.',
   'Choose Add, then Generate image. Open a result and drag the divider over the name. Check both the loop of the L and the line underneath.'],
  limit:'The angle control rotates a straight line. A sharply receding surface or a curved inscription can still look uneven.',
  faq:[
   ['Can I change handwriting in a photo?','Select the whole connected word and try a script font. A similar font can suggest the same pen style, but it cannot reproduce a person’s handwriting exactly.'],
   ['How do I keep the name centered?','Look at the space between the name and the floral border on each side. Adjust the horizontal position before making the letters wider. A long flourish may need extra space on one side.'],
   ['What if the paper has a visible texture?','Check Background view before changing the font. Keep the selection close to the original ink so the surrounding paper grain stays intact.'],
   ['Can I edit the table number too?','Yes. Add the name first and select the number separately. That lets you keep the smaller printed type. Generate both changes together.']
  ],related:['match-font-in-image','edit-text-in-poster']
 },
 {
  path:'/edit-price-in-image',scene:12,art:'menu',mode:'price',
  upload:'Choose a menu or sale graphic',name:'Edit a price',summary:'Update a menu price and align the decimals.',
  heading:'Edit a Price in an <em>Image</em>',title:'Edit a Price in an Image | Menu and Sale Graphic Editor',
  intro:'Change a price on your menu or promotional artwork while keeping the currency and columns aligned.',
  meta:'Update prices on your own café menu or sale poster. Select digits, align decimal points and compare several price changes in one preview.',
  example:'One price, three aligned rows',alt:'Illustrated café menu with a new oat latte price of $5.50',
  label:'Change $4.50 to $5.50',sample:'café menu',hint:'Select the price separately from the drink name.',
  detail:'The oat latte price changes while the other two drinks stay the same. Compare the decimal points down the column. A difference of a few pixels is easier to see there than at the outside edge of the dollar sign.',
  steps:['Open the café menu and select the middle price. If scanning groups the whole row, draw a box around the amount with Manual select.',
   'Check the currency symbol and decimal separator in Original text. Enter $5.50 if the selection includes the dollar sign, or 5.50 if it only includes the numbers.',
   'Choose Add and Generate image. Open the result at full size. Check the amount against your price list and compare its right edge with the rows above and below.'],
  limit:'Use this for menus, listings and advertising you control. Do not alter receipts, invoices, payment records or other documents used as proof.',
  faq:[
   ['Can I change several prices at once?','Yes. Select each amount separately and choose Add after every change. Check the pending list against your menu before generating a single set of results.'],
   ['Should I select the currency symbol?','Leave it outside the selection if the currency and spacing stay the same. Include it when the new amount needs more room. Enter it only once.'],
   ['How do I fit a longer price?','Make room on the left for an extra digit while keeping the decimal point aligned. Use a slightly narrower font if the amount would touch the item name.'],
   ['Can I edit a percentage on a sale graphic?','Yes. Select the full offer if the number of digits changes. Keep the end date separate, then verify both details before publishing.']
  ],related:['edit-text-in-product-image','edit-text-in-poster']
 },
 {
  path:'/match-font-in-image',scene:13,art:'vinyl',mode:'font',
  upload:'Choose a lettering sample',name:'Match a font',summary:'Compare lettering, weight and spacing.',
  heading:'Match a Font in an <em>Image</em>',title:'Match a Font in an Image | Compare Similar Lettering',
  intro:'Select a word to see similar fonts. Compare stroke weight, size and spacing before replacing the text.',
  meta:'Match a font in an image by comparing similar typefaces. Adjust weight, spacing and angle, then preview the replacement alongside the original.',
  example:'A record sleeve in two words',alt:'Illustrated record sleeve showing Groove in yellow script',
  label:'Compare the curves in Disco and Groove',sample:'record sleeve',hint:'Select lettering to open Type &amp; position.',
  detail:'Both words contain a lowercase o. Look at its opening, the angle of the stroke and the width of the outline. Ignore the overall word width.',
  steps:['Open the record sleeve or choose an image. Select one line with a consistent style. Correct any misread letters in Original text before matching.',
   'Type &amp; position opens when you select a line. Try Match from original or choose a font from the list. Compare the tallest letters first, then refine the weight and spacing.',
   'Type the new word, choose Add and generate a preview. Compare the shared letters at the same zoom level. Use Edit again to fine-tune the closest result.'],
  limit:'You get a visual approximation from available fonts. This tool cannot certify the exact font name or extract a font file.',
  faq:[
   ['Will I get the original font name?','The editor names a suggested font. A flattened image may have used a different typeface.'],
   ['Why does a shorter replacement look smaller?','A word with more lowercase letters can look shorter at the same size. Compare the main letter height before adjusting spacing. Keep some empty space if the replacement has fewer letters.'],
   ['What makes a good sample for font matching?','Use a sharp line with several different letters. A round letter, a straight stem and a distinctive capital provide more clues than a single digit. Keep neighboring styles outside the selection.'],
   ['Can I match an outline and a shadow?','Check the inside letter shape first. Then compare the outlines and the direction of the shadow. Painted textures and layered effects may need manual adjustments.']
  ],related:['change-text-in-photo','replace-text-in-image']
 },
 {
  path:'/edit-text-in-product-image',scene:14,art:'soap',mode:'product',
  upload:'Choose a product photo',name:'Edit a product label',summary:'Swap a scent, flavor or size on packaging.',
  heading:'Edit Text in a <em>Product Image</em>',title:'Edit Text in a Product Image | Update Packaging Labels',
  intro:'Change a product name, scent or size in a listing photo. Check the new label against the package edges.',
  meta:'Edit text on a product label in a listing photo. Update a variant, align the lettering with the packaging and check highlights at full size.',
  example:'One package, a different scent',alt:'Illustrative packaging mockup showing Sage on a soap label',
  label:'Replace Mint with Sage',sample:'soap label',hint:'Keep the label rules and the product name separate.',
  detail:'Mint and Sage have four letters each, but their shapes take up different amounts of space. The thin rules around the scent name make useful guides for the baseline and margins.',
  steps:['Start with a front-facing photo. Select the scent name without including either line around it. Check that the original label reads Mint.',
   'Enter Sage, then compare the position of the first capital with the last lowercase letter. Adjust spacing before changing the size. Leave room for the tail of the g.',
   'Add any other variant changes as separate areas. Generate once, then inspect the package border and highlights. Compare the final label with the product you are listing.'],
  limit:'Strong reflections, transparent bottles and wraparound labels may need a different source photo. Verify all product claims before publishing.',
  faq:[
   ['Can I change a size without changing the brand name?','Yes. Select only the size and its unit, for example 250 ml. Keep brand artwork, barcode lines and surrounding symbols out of the mask.'],
   ['What if the label is angled?','Use a printed rule as a reference. Adjust Angle under Type &amp; position until the replacement follows the same slope. Inspect both ends on curved packaging.'],
   ['Can I create several variants?','Work from the original photo for each variant. Save one result, return to the editor and change the name again. Reusing a downloaded JPG can introduce compression artifacts.'],
   ['Which file should I use for a listing?','Use PNG for crisp, flat artwork. For a photographic listing with a file size limit, compare a JPG at your intended display size. Check the small print after export.']
  ],related:['edit-price-in-image','edit-text-in-jpg']
 },
 {
  path:'/edit-text-in-jpg',scene:15,art:'sierra',mode:'jpeg',
  upload:'Choose a JPG photo',name:'Edit text in JPG',summary:'Replace a photo caption and set JPG quality.',
  heading:'Edit Text in a <em>JPG</em>',title:'Edit Text in JPG or JPEG Images Online | Photo Text Editor',
  intro:'Change words in a JPEG photo and preview the repair. JPG is the default download on this page.',
  meta:'Edit text in JPG and JPEG files without the original design. Replace a caption, check the photo background and adjust JPG export quality.',
  example:'A title over a mountain ridge',alt:'Illustration showing Golden in place of Sunset on a mountain poster',
  label:'Replace Sunset with Golden',sample:'JPG poster',hint:'Check the landscape between the letters.',
  detail:'A JPEG stores the title and landscape in the same pixels. Watch where the edge of the sun meets the ridge as you move the slider. That edge should continue through the space between the new letters.',
  steps:['Choose the highest quality JPG or JPEG you have. Select the title and check the original spelling. Include any faint edge left by compression.',
   'Enter Golden, choose Add and generate the image. Open a result and check Background view to see whether the ridge stays continuous.',
   'Open the result you prefer. Leave Format on JPG and set the quality before downloading, or select PNG if you plan to do more editing.'],
  limit:'Re-saving a JPG can soften small letters. Start from the original file for each revision. Export cannot restore detail already lost to compression.',
  faq:[
   ['Do .jpg and .jpeg work the same way?','Yes. They are two extensions for the same image format. You can open either one directly without renaming it.'],
   ['Why can’t I click into the original sentence?','A JPEG has no editable text layer. Select a detected line or draw a box around it. The editor repairs the old lettering and draws your replacement.'],
   ['How can I reduce the download size?','Open a result and lower the JPG quality a little. Compare the fine edges around the letters after saving. A smaller file may show more artifacts.'],
   ['Will the dimensions change?','The editor exports at the original pixel dimensions. Open one image at a time, up to 8 MB and 12 megapixels, with no side longer than 8,192 pixels.']
  ],related:['edit-text-in-png','change-text-in-photo']
 },
 {
  path:'/edit-text-in-png',scene:16,art:'chart',mode:'png',
  upload:'Choose a PNG graphic',name:'Edit text in PNG',summary:'Change small labels and keep edges sharp.',
  heading:'Edit Text in a <em>PNG</em>',title:'Edit Text in PNG Images Online | Screenshots and Graphics',
  intro:'Replace a label in a PNG graphic or screenshot. Check fine edges and download at the original pixel size.',
  meta:'Edit text in a PNG screenshot, chart or graphic. Select small labels, keep adjacent lines clear and download your edited PNG at its original size.',
  example:'A chart with a new heading',alt:'Illustrative chart with the title New visitors',
  label:'Change Page views to New visitors',sample:'PNG chart',hint:'Select the heading without the plot or legend.',
  detail:'A chart heading often sits just above a grid line. A selection that reaches too far down can erase part of the chart. Compare the space between the original label and the plot with the longer replacement.',
  steps:['Upload the PNG or paste a screenshot. Zoom in and select the heading. Use Manual select if the scan groups it with nearby labels.',
   'Enter the new heading. Match the original left edge or center point. Use the mask eraser to protect fine lines, then choose Add and Generate image.',
   'Open a result, check the chart at full size and keep PNG selected for download. Verify the small labels at the size readers will see.'],
  limit:'PNG avoids another round of lossy compression. It cannot sharpen an already blurry screenshot. Inspect repaired areas carefully on transparent graphics.',
  faq:[
   ['Can I paste a screenshot?','On a computer, copy the image and paste it into the editor. If the clipboard holds a link instead of image data, save the PNG first and choose Upload image.'],
   ['Can I keep transparency?','Choose PNG when you need transparent pixels. A JPG export fills transparent areas with white. Check the edges around replaced text because repairing the background can affect those pixels.'],
   ['How do I avoid covering a nearby icon?','Zoom in and open Selection &amp; mask under Advanced settings. Use Eraser to exclude the icon from the repair. Keep the replacement short enough to clear the icon too.'],
   ['Should I convert a JPG to PNG first?','You can upload the original JPG directly. Choose PNG on the result if you want to avoid another JPEG compression step. Converting beforehand will not recover lost details.']
  ],related:['edit-text-in-jpg','edit-text-in-screenshot']
 }
]

const existing=[
 ['edit-text-in-image','Edit image text','Correct a word or select a missed line.','input-2.png'],
 ['replace-text-in-image','Replace text','Change several labels in a single edit.','input-3.png'],
 ['remove-text-from-image','Remove text','Erase a caption and repair the background.','input-9.png'],
 ['translate-text-in-image','Translate text','Fit your own translation to a sign.','input-10.png'],
 ['edit-text-in-screenshot','Edit a screenshot','Revise a button or interface label.','input-4.png'],
 ['edit-text-in-poster','Edit a poster','Change a title, date or venue.','input-5.png'],
 ['fix-text-in-ai-image','Fix AI image text','Correct garbled words in generated art.','input-6.png'],
 ['edit-text-in-meme','Edit a meme','Replace a caption and check the outline.','input-7.png']
].map(([slug,name,summary,image])=>({path:'/'+slug,name,summary,image}))
const groups=[
 ['Text editing','editing',[...existing.slice(0,4),specialty[2]]],
 ['Photos and designs','designs',[specialty[0],specialty[1],specialty[3],...existing.slice(4)]],
 ['File formats','formats',specialty.slice(4)]
]
export const tools=groups.flatMap(group=>group[2])
export const directory={path:'/tools',heading:'Photo Text <em>Tools</em>',title:'Photo Text Editing Tools | Edit, Replace and Remove Text',
 meta:'Choose a photo text tool for your image. Replace words, remove captions, match fonts, edit menu prices and work with JPG or PNG files online.'}
export function relatedLink(slug){
 const t=tools.find(t=>t.path==='/'+slug)
 return '<a class="textlink" href="'+t.path+'">'+t.name+'</a>'
}
export function directoryBody(){
 const card=t=>`<a class="td-card" href="${t.path}"><img width="380" height="210" alt="" src="/assets/tool-${t.path.slice(1)}.webp"><div><h3>${t.name}<span aria-hidden="true">↗</span></h3><p>${t.summary}</p></div></a>`
 return `<main class="shell td-hub"><div class="td-intro"><h1>${directory.heading}</h1><p>Choose a task, then upload your image or try a sample.</p>
 <div class="td-jumps">${groups.map(([title,id])=>'<a href="#'+id+'">'+title+'</a>').join('')}</div></div>
 ${groups.map(([title,id,list])=>'<section id="'+id+'"><h2>'+title+'</h2><div class="td-grid">'+list.map(card).join('')+'</div></section>').join('')}
 <div class="td-guide"><a href="/how-to-edit-text-in-image">Read the editing guide →</a><a href="/pricing">Compare plans →</a></div></main>`
}
export function shortcuts(){
 const picks=[
  ['replace-text-in-image','Replace text','M4 7h16l-4-4M20 17H4l4 4'],
  ['remove-text-from-image','Remove text','m4 16 10-12 7 6-9 11H9zM8 11l7 6M12 21h9'],
  ['match-font-in-image','Match a font','M5 7V4h14v3M12 4v16m-4 0h8'],
  ['edit-price-in-image','Edit a price','M4 4h9l8 8-9 9-8-8zM9 9h.1']
 ]
 return '<section class="td-quick" aria-label="Popular tools">'+picks.map(([slug,title,d])=>'<a href="/'+slug+'"><svg aria-hidden="true" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" viewBox="0 0 24 24"><path d="'+d+'"/></svg>'+title+'</a>').join('')+'<a class="td-all" href="/tools">All tools →</a></section>'
}
