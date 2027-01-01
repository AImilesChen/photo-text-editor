// Each tool owns its task copy and the controls surfaced above Advanced settings.
// Fields refer to the same inputs used by the renderer and undo history.
const modes={
 'edit-text-in-image':['edit','Edit text','New text','Select a line to edit.','Enter your new text. Add another line or generate when ready.','size align'],
 'replace-text-in-image':['replace','Replace text','Replacement text','Select the words to replace.','Replace the selected text or apply the same change to identical lines.','align tracking'],
 'remove-text-from-image':['remove','Remove text','', 'Select one or more lines to remove.','Select the text to remove. Tap again to deselect, or draw a box with Manual select.',''],
 'translate-text-in-image':['translate','Add your translation','Your translation','Select a line to translate.','Paste your own translation. Choose a writing direction if needed.','flow font size'],
 'match-font-in-image':['font','Match a font','Text to try','Select a line to match its font.','Compare similar fonts below. These are visual matches, not exact identifications.','font weight tracking'],
 'change-text-in-photo':['photo','Change photo text','New wording','Select the text in your photo.','Match the lettering to the angle and color of the photo.','angle color opacity'],
 'edit-price-in-image':['price','Edit price','New price','Select the price, including the currency symbol.','Enter the full price as it should appear. Align it with nearby amounts.','align size'],
 'edit-text-in-product-image':['product','Edit product label','New label text','Select the label or variant to update.','Follow the label angle and keep the lettering inside the packaging edges.','angle tracking size'],
 'edit-text-in-screenshot':['screen','Edit screenshot','New label','Select a label in the screenshot.','Keep the original alignment and leave space around nearby icons.','align size weight'],
 'edit-text-in-poster':['poster','Edit poster text','New headline or details','Select a headline, date or other poster text.','Match the headline size and spacing. Add each line separately.','size tracking effect'],
 'fix-text-in-ai-image':['fix','Fix lettering','Corrected text','Select incorrect lettering or draw a box around it.','Enter the correct spelling even if the original text is unreadable.','font size'],
 'edit-text-in-meme':['meme','Edit meme caption','New caption','Select the caption to change.','Use Enter for line breaks. Adjust the outline and its color for contrast.','size outline edge'],
 'edit-text-in-jpg':['jpeg','Edit JPG text','New photo text','Select a caption or line to edit.','Open a result to adjust JPG quality before downloading.','color size'],
 'edit-text-in-png':['png','Edit PNG text','New graphic text','Select the text in your graphic.','Keep the edges clear of nearby lines. PNG export preserves the original dimensions.','align size color']
}

export function configureTool(html,path){
 const profile=modes[path.slice(1)]
 if(!profile)throw Error('No editor mode for '+path)
 const [tool,title,label,prompt,hint,quick]=profile
 const page=html.replace('id="editor"',`id="editor" data-tool="${tool}" data-prompt="${prompt}" data-quick="${quick}"`)
  .replace(/<div class="scan-tips">.*?<\/div>/,`<div class="scan-tips"><strong>${title}</strong><p>${hint}</p></div>`)
  .replace('for="replace">New text','for="replace">'+label)
  .replace('<small>New text</small>','<small>'+label+'</small>')
  .replace('placeholder="Type your replacement"',`placeholder="${tool==='price'?'e.g. $4.50':tool==='translate'?'Paste your translation':'Enter '+label.toLowerCase()}"`)
 if(!page.includes('data-tool="'+tool+'"')||!page.includes('<strong>'+title+'</strong>'))throw Error('Missing editor for '+path)
 return page
}
