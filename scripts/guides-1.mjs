export default {
  "edit-text-in-image": {
    phrase: "edit text in an image",
    title: "A practical guide to correcting image text",
    sections: [
      ["How to edit text in an image when you only have a flat file","Imagine a café sends you a menu for tomorrow morning. The oat latte is now served over ice. You have a picture of the board, a price list and ten minutes to update the post. Start with the largest available copy of the menu. Save the attachment itself, since a screenshot of the message may contain a smaller preview.","To edit text in an image like this, first read the whole row. The drink name sits on the left, a dotted leader fills the gap and the price sits on the right. Treat those as three separate elements. The name is the only part that needs to move."],
      ["Where should the new word start?","Find the left edge of the drink above and the one below. Use that invisible vertical line as your starting point when you edit text in an image with a list layout. Centering a shorter name in the old space can make an otherwise straight column look ragged.","Try “Iced oat latte” in the available space. If the last letter reaches the dots, compare “Oat latte, iced” or a shorter name approved by the café. A smaller font on just one item may suggest a footnote. Keep the names at the same visual height whenever possible."],
      ["A final check for the person reading the menu","When you edit text in an image for a counter display, step away from the screen. Can someone still follow the row from the first word to the right price? A tiny change in vertical position can point the eye at the item below.","Read the description under the name as well. If it still says “steamed milk,” the menu sends mixed signals. You can edit text in an image in several places before generating the finished copy. Add a separate change for that description and check the two lines together against the updated menu."]
    ],
    faq: [
      ["Can I edit text in an image without a layered design file?","Yes. The image provides the background and a sample of the existing letters. Select that sample and supply the replacement. The exported picture is still a single image, so keep any original design file you have for future layout changes."],
      ["Why does correcting Original text leave the preview unchanged?","That field describes the pixels already present. To edit text in an image and see a different word, put the desired wording in New text, choose Add and generate the result. Correcting a scan alone only changes what the editor understands about the source."],
      ["Can I keep the price and description exactly where they are?","Make a separate selection for the name. Check the far right of the mask for dots or currency marks. After generating, slide the comparison across the entire row and watch the digits. They should stay still as the name changes."],
      ["How do I edit text in an image if only one letter is wrong?","Try selecting the complete word first. Fonts often adjust the distance between pairs of letters. Replacing just the middle character can leave awkward gaps on both sides. For evenly spaced serial labels on your own design, a single character may work better."]
    ],
    notes: ["scan","bounds","weight","compare"],
    questions: ["local","input","credits","restore"],
    links: ["replace-text-in-image","remove-text-from-image","match-font-in-image","translate-text-in-image","edit-text-in-screenshot"]
  },
  "replace-text-in-image": {
    phrase: "replace text in an image",
    title: "Planning a set of replacements",
    sections: [
      ["How to replace text in an image across a family of labels","A flavor change can affect more than the large word in the middle. On a citrus drink, “Lemon” may appear on the front, on a small neck band and in the description below the illustration. Make a quick list of which mentions belong to this flavor and which describe the entire range.","Before you replace text in an image for the new flavor, decide whether the artwork still makes sense. A peach name above a lemon illustration could confuse a shopper. Use an approved picture of the right product and limit the changes to the wording that needs correction."],
      ["Work from the largest line down","Start with the flavor name. The curve of a bottle often makes the first and last letters look narrower than the middle ones. When you replace text in an image of packaging, use the middle letters to judge the height and the outside letters to judge the available space.","Add the collection name separately. “Orchard collection” takes a different amount of space than “Citrus collection.” Look at the blank strip between the two lines. A tall capital in the lower line or a descending letter in the upper line can close that strip even when both words fit horizontally."],
      ["Check the set before making another version","If you replace text in an image for a catalog, place the finished label beside a product from the same range. Cover the pictures with your hand for a moment. You should be able to spot the category, the flavor and the supporting copy in the same order on both products.","Start each flavor from the same clean master. If you replace text in an image that has already been retouched several times, faint edges can build up around the label. Give each export a descriptive name that includes the flavor and the intended placement."]
    ],
    faq: [
      ["Can I replace text in an image and keep the same capital letters?","Enter the spelling and case you want in Replacement text. Look for a version that preserves the brand’s treatment of the first letter. Compare rounded capitals with flat ones before reducing the height to fit a longer name."],
      ["How can I spot a missed occurrence?","Scan the picture in strips from top to bottom. Look for small badges, repeated captions and background packaging. Compare your pending list with your written list before generating. Leave unrelated mentions alone, especially text on another product that will remain on sale."],
      ["Can I replace text in an image with two different fonts?","Yes. Handle each line in its own selection. A decorative flavor name and a plain ingredient heading need different references. Set the type for one area, add the change and then select the next line to make its own adjustments."],
      ["How do I replace text in an image when the new phrase is much shorter?","Find what the original wording was centered over, such as a seal or an illustration. Center the shorter phrase on that feature and leave more empty room at the ends. Stretching four letters to cover the space of eight can deform their shapes."]
    ],
    notes: ["bounds","tracking","layers","compare"],
    questions: ["input","credits","restore","zoom"],
    links: ["edit-text-in-product-image","edit-price-in-image","match-font-in-image","edit-text-in-poster","edit-text-in-image"]
  },
  "remove-text-from-image": {
    phrase: "remove text from an image",
    title: "A cleaner background after removal",
    sections: [
      ["How to remove text from an image and keep the surrounding pattern","A promotion printed over a shop window may cover both a reflection and the frame behind it. Look for the simplest part of the background first. A word on a single pane has similar color on every side, which gives the editor useful material to fill the space.","When you remove text from an image with a repeating design, follow one stripe across the lettering. Find where it enters the first letter and where it comes out of the last. Those two points give you a practical way to judge whether the repair follows the pattern."],
      ["Choose between a stroke and a rectangle","For thin lettering on textured paper, start with the detected strokes. The empty centers of an O and a P may contain useful paper fibers. Protecting those little islands helps when you remove text from an image with visible grain or tiny printed details.","A solid caption strip calls for a different decision. If the strip belongs to the design, remove only its lettering. If the entire strip should go, a rectangular selection can cover it, but the editor will have to estimate a much larger area. Check the corners for an obvious rectangular patch."],
      ["What happens under an old date stamp?","An orange date in the corner of a landscape often comes with a narrow black shadow. To remove text from an image like this, zoom in on the last digit. Look just below it and to the right. A dark edge left outside the selection can survive even after every orange pixel disappears.","Check the grass or pavement around the repair at normal size. If you remove text from an image containing a face or a unique detail directly behind the words, the missing detail is unknown. Look for an earlier uncropped photo when that detail matters."]
    ],
    faq: [
      ["Can I remove text from an image without leaving a blank box?","Inspect the mask in Advanced settings before choosing Remove Text. A stroke mask gives the editor smaller gaps to fill. A flat wall usually blends more easily than a patterned curtain. Use the Background view to inspect the repair."],
      ["How do I handle a translucent subtitle?","Zoom in on a pale letter over a dark area and then on a dark edge over a light area. Both can belong to the subtitle. Include the faint edge around each character and protect any background lines that run through the spaces."],
      ["Can I remove text from an image and put a new caption there later?","Yes. Save a clean copy if you need the picture for several future captions. If you already know the new line, replacing the original directly also gives the editor a sample of its size and style before it disappears."],
      ["Is it safe to remove text from an image before sharing private information?","For sensitive information, use a proper redaction process and inspect the final file separately. A plausible repair can still leave readable fragments. Only edit pictures you have permission to change and keep the unedited original in a safe place."]
    ],
    notes: [
      ["Keep the border outside the box","To remove unwanted text beside a frame, zoom in and draw a box around the word in the image text remover. On this label, leave the flower and the package weight outside the box.","Open Selection & mask in Advanced settings. Use the brush to include missed strokes and the eraser to protect the paper inside the o."],
      ["Check for a second outline","Look just below the cream letters on the poster. Each one casts a dark shadow. Selecting the bright strokes alone can leave a second copy of the word behind.","If an outline remains, choose Edit again. Brush over the shadow in Selection & mask, keeping the thin stripes between the letters clear. Choose Remove Text to preview the repair."],
      ["Follow the texture through the repair","Trace the shoreline from the untouched sand on the left to the water on the right. The curve should continue smoothly across the area where the date used to be.","Check the grain at normal size, then zoom in. If a patch repeats or a line bends, narrow the mask around the strokes. A clean copy of the artwork can help when a unique detail was completely covered."],
      ["Compare both sides of the edit","In the image text remover, drag the divider slowly over the old date. Watch the water above the letters and the sand below. A sudden change in color or grain can reveal a repair even when the numbers are gone.","Switch to After and view the whole picture. If one corner still catches your eye, choose Edit again and adjust just that part of the mask."]
    ],
    questions: ["local","input","credits","restore"],
    links: ["replace-text-in-image","change-text-in-photo","edit-text-in-meme","edit-text-in-jpg"]
  },
  "translate-text-in-image": {
    phrase: "translate text in an image",
    title: "Planning space for another language",
    sections: [
      ["How to translate text in an image when the new language needs more room","Consider a museum sign with “Open today” above the hours. A translator supplies “Ouvert aujourd’hui.” The new line includes a curved apostrophe and a longer second word. Put the approved phrase beside the original and decide which words must stay together.","When you translate text in an image with a narrow sign, the available width comes from the space between its borders. A wider text box can include a decorative line in the repair. Inspect the mask after widening the area and remove any border pixels it has picked up."],
      ["Keep numbers attached to their meaning","A train notice might contain a platform number, a departure time and a destination. Before you translate text in an image for travelers, write those facts down separately. Some languages put the platform number first. A line break in the wrong place can attach that number to the destination instead.","Ask a fluent reader to check the complete notice, including the time format. Give a short abbreviation its full context. A letter used for a day of the week in the original language may stand for a different day in the new one."],
      ["A reading test for bilingual artwork","To translate text in an image while keeping a second language visible, identify which lines form pairs. Put the new wording into one member of each pair. Preserve the distance between languages within a pair and the larger gap between separate instructions.","Look at the finished artwork without the source next to it. Can a reader move through one language without jumping to the other? If you translate text in an image that has arrows or numbered steps, check that each direction still points to the intended place after the wording moves."]
    ],
    faq: [
      ["Can I translate text in an image using a translation I already have?","Yes. Copy the approved sentence into the translation field and keep the scan in the original language. Remove extra line breaks from the pasted wording. Then add only the breaks that make sense within the space on the picture."],
      ["How do I check accented characters?","Inspect the highest and lowest marks in the line. An accent above a capital or a cedilla below a letter can extend past the bounds of the original English words. Leave enough vertical room and confirm the font draws the complete character."],
      ["Can I translate text in an image from English to Japanese?","Supply the Japanese wording and check that your selected font displays every character. A short row of square characters can look denser than a longer English line. Review its visual weight and ask a reader to check punctuation and line endings."],
      ["Should I translate text in an image one word at a time?","Start with a complete phrase whenever the grammar changes. A word by word replacement can preserve the original order even when that order sounds unnatural in the target language. Keep isolated elements like a separate room number in their own boxes."]
    ],
    notes: ["scan","tracking","script","compare"],
    questions: ["local","input","credits","zoom"],
    links: ["replace-text-in-image","edit-text-in-screenshot","edit-text-in-poster","edit-text-in-product-image","match-font-in-image"]
  }
}
