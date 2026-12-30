const mailbox='support@phototexteditor.net'
const contact=`<a href="mailto:${mailbox}">${mailbox}</a>`
const privacy={
 path:'/privacy-policy', title:'Privacy Policy',accent:'Policy',
 description:'How Photo Text Editor processes images in your browser, what our hosting provider receives, and how to exercise your privacy rights.',
 lead:'Editing runs on your device. For signed-in users, uploads can include automatic cloud text recognition. This policy explains what happens on your device and what information reaches us when you visit or contact us.',
 sections:[
 ['operator','Who runs this site',`<p><strong>mielschen</strong> operates Photo Text Editor at phototexteditor.net from China. We are responsible for the personal information we process to run this website and respond to you. You can reach us at ${contact}.</p>
 <p>This policy covers our free browser edition. You can edit an image without creating an account or entering payment information.</p>`],
 ['images','Your images and text',`<p>When you choose, drop or paste a picture, your browser opens it on your device. Guest scans and all editing run in your browser.</p>
 <p><strong>Optional cloud scanning.</strong> When the upload area shows the Google Cloud Vision notice, choosing, dropping or pasting an image there requests automatic text recognition. Our Cloudflare service sends a JPEG copy of the entire picture to Google Cloud Vision to read words and locate them. Select <strong>Keep images local</strong> before adding an image to opt out. We remember that preference for this tab in session storage. Samples and rescans run locally. The scan can include personal details visible in the image. Do not send sensitive material. You can keep editing locally instead. Once sent, a request cannot be recalled.</p>
 <p>The app does not save the image or recognized words on our servers. We return the scan results to your browser. To enforce usage limits, we record a random request ID, timestamp and account reference in our database. We remove the account reference when you delete the account. See <a href="https://cloud.google.com/vision/docs/data-usage" rel="external noreferrer">how Google handles Cloud Vision data</a>.</p>
 <p>We do not maintain an online edit history or use your editor files for training or advertising. We cannot retrieve your work for you. Before editing, remove personal information you do not need and make sure you have permission to use the image.</p>
 <p><strong>To discard a draft,</strong> select <strong>Clear image</strong> or close the tab. This removes the working copy from the editor. Your original file, downloads, clipboard, device backups and browser recovery data are controlled by your device and browser.</p>`],
 ['requests','Website requests and storage',`<p>We use <a href="https://www.cloudflare.com/privacypolicy/" rel="external noreferrer">Cloudflare</a> to deliver and protect the site. A visit sends network data such as your IP address, request time, requested URL, browser details and response status. When you scan text, a request for a language file may indicate your chosen language. It does not include the text you are reading.</p>
 <p>We use this information to deliver files, troubleshoot errors and prevent abuse. We use essential cookies for sign-in only if you choose that option. We do not run advertising or optional analytics trackers. Cloudflare may use security cookies when needed to protect the service. Your browser may cache site files, fonts and recognition data. Optional photo recognition and detailed repair download model files from this site and run on your device. These requests may indicate which tool you selected. Clearing website data removes cached copies under your browser’s controls.</p>
 <p>We do not sell personal information, share it for cross-context behavioral advertising or use it to make decisions with legal or similarly significant effects about you.</p>`],
 ['google','Google account data',`<p>Signing in is optional. When you choose Continue with Google, Google receives a sign-in request and processes it under its <a href="https://policies.google.com/privacy" rel="external noreferrer">privacy policy</a>. We request your Google account identifier and verified email address to create or recognize your account and display the signed-in address. We do not request access to Gmail, Drive or Photos. Google does not receive your editor content from us.</p>
 <p>We use Cloudflare Workers and D1 to verify sign-in and store the identifier, email, verification and account dates, terms acceptance and session records. We use Google data only to provide and protect your account. We do not sell it or use it for advertising, AI training or unrelated profiling. We do not retain Google access or identity tokens after verification.</p>
 <p>A sign-in cookie lasts up to 10 minutes. A session cookie lasts up to seven days or until you sign out in this browser. We store a digest of the session identifier. Expired sessions stop working immediately and are cleared on subsequent sign-ins. We keep account data until you delete your account or ask us to remove it, subject to applicable legal obligations. Choose Account, then Delete account to remove your account and sessions from the active database. Provider backups may persist through their recovery period. You may also <a href="https://myaccount.google.com/connections" rel="external noreferrer">disconnect us at Google</a>. Disconnecting at Google does not delete your account here.</p>`],
 ['messages','Messages and retention',`<p>If you email us, we receive your address, the name you include, message content, attachments and delivery details. We use them to reply, handle privacy and copyright requests, prevent misuse and resolve disputes. Our mail and hosting providers process the data needed to deliver and manage those communications.</p>
 <p>Include only the information needed for your request. Please do not email original images, identity documents, passwords or payment details. Information you put in an email leaves your device, even if your work in the editor stayed local.</p>
 <p>We keep correspondence for as long as needed to handle the request and follow-up. We retain limited records longer only where needed for legal obligations or specific disputes. We keep technical records only as needed to investigate faults or security incidents. Our hosting provider also maintains operational records under its own retention rules.</p>`],
 ['processing','Legal grounds and transfers',`<p>Where a legal basis is required, we process necessary data to provide the service you request, comply with legal obligations, and pursue legitimate interests in site security and responding to inquiries where those interests are not outweighed by your rights. Where consent is required, we ask for it before the relevant processing. You may withdraw it for the future.</p>
 <p>Our operator is in China. Website requests and messages may be handled in China, the United States or other countries where our providers operate. The protections there may differ from those in your country. Where required, transfers must have an applicable legal mechanism, such as an adequacy decision or contractual safeguards. Contact us to ask about a specific transfer or obtain information about the applicable safeguards.</p>
 <p>We may disclose information where required by law or as necessary to protect legal rights and site security. We limit disclosure to what is necessary for that purpose.</p>`],
 ['rights','Your choices and rights',`<p>Depending on where you live, you may ask for access, a copy, correction, deletion, portability or restriction of your information. You may also object to processing, appeal a refusal where available or complain to your local data protection authority. Exercising these rights will not affect your ability to use the free editor.</p>
 <p>Email ${contact} with the subject <strong>Privacy request</strong>. Tell us what you want us to do and which interaction it concerns. We may ask for limited information to verify you or an authorized representative. We respond within the period required by applicable law. We cannot access or delete files stored only on your device.</p>`],
 ['children','Children and policy updates',`<p>The service is intended for adults. We do not knowingly collect children’s personal information. If a child has sent personal information to us, please contact us so we can investigate and remove it where required.</p>
 <p>We will post changes here with a revised date and provide additional notice or request consent where required. See our <a href="/terms-of-service">Terms of Service</a> for rules on which images you may edit.</p>`]
 ]}
const terms={
 path:'/terms-of-service',title:'Terms of Service',accent:'Service',
 description:'Read the rules for using Photo Text Editor, including image permissions, acceptable edits, ownership, and how to report a concern.',
 lead:'You choose the image, make the changes and decide how to use the result. These terms explain your responsibilities and the limits of the free editor.',
 sections:[
 ['agreement','Using the editor',`<p>These terms apply to the browser edition of Photo Text Editor at phototexteditor.net, operated by <strong>mielschen</strong> in China. By using the editor, you agree to these terms. If you do not agree, please do not use it.</p>
 <p>You must be at least 18 and have reached the age of legal adulthood where you live. If you use the editor on behalf of an organization, you must be authorized to act for it.</p>`],
 ['service','What is included',`<p>You can open an image, recognize or select text, replace wording, adjust lettering, compare results and download a PNG or JPG. Local editing requires no account, credits or subscription. When signed in, uploads may use automatic cloud recognition as shown in the editor, subject to available capacity. Choose Keep images local before uploading to use only your browser. This edition does not charge you or start a recurring payment.</p>
 <p>If you sign in with Google, you are responsible for keeping your Google account secure. Sign out on shared devices. You can delete your Photo Text Editor account in Account. This ends all sessions without deleting your Google account or local downloads.</p>
 <p>Save a copy before you clear the image, refresh the page or leave the editor. We do not offer online storage or recovery for this edition. Our <a href="/privacy-policy">Privacy Policy</a> explains how the website handles information.</p>`],
 ['ownership','Your images and rights',`<p>Use only images, text and other material you own or have permission to edit. Obtain any necessary consent from people depicted. Check licenses and permissions again before distributing a result, especially for advertisements or client work.</p>
 <p>You keep the rights you already hold in your material. You authorize only the processing needed to perform the edits you request. This gives us no right to publish your work, market with it or train models on it. Editing does not give you rights to another person’s content, name, likeness, logo or design.</p>
 <p>The website, original interface and branding belong to their respective owners. Third-party software and fonts remain subject to their own licenses.</p>`],
 ['acceptable-use','Acceptable use',`<p>Do not use this service to do any of the following.</p>
 <ul><li>Alter identity documents, receipts, proof of payment, contracts, financial or medical records, certificates or other documents used as evidence.</li>
 <li>Impersonate someone, fabricate an endorsement, falsify a transaction, or mislead others about what a person said or did.</li>
 <li>Infringe copyright, trademarks, privacy or publicity rights, or remove rights notices or watermarks without permission.</li>
 <li>Create unlawful, exploitative, abusive or non-consensual intimate material, or content that endangers children.</li>
 <li>Disrupt the site, circumvent access controls or interfere with other users.</li></ul>
 <p>Do not present a materially altered image as an authentic record. Disclose edits where the law requires it or when an omission would mislead viewers.</p>`],
 ['quality','Check the result',`<p>Recognition can misread words or numbers. Background repair can affect nearby details, and a suggested font may differ from the original. Small type, curves, handwriting and complex textures are particularly difficult.</p>
 <p>Compare your result with the original, check every changed area and keep your original file. We do not guarantee exact reconstruction, exclusive rights in the result or suitability for a particular purpose.</p>`],
 ['availability','Availability and limits',`<p>Performance depends on your device, browser, available memory and connection. We may change or suspend features for maintenance, security or legal reasons, or restrict use that violates these terms. We cannot guarantee uninterrupted access.</p>
 <p>To the extent permitted by law, the editor is provided as available. Nothing in these terms excludes liability that cannot lawfully be excluded or limits mandatory consumer protections, remedies or your right to bring a claim in a competent court.</p>`],
 ['contact','Reports and disputes',`<p>For support, a rights complaint or a request to review a restriction, email ${contact}. Identify the relevant page, describe the issue, explain your connection to it and tell us how to reach you. Please do not send sensitive files. We can investigate material hosted on our site but cannot retrieve a private edit made in someone’s browser.</p>
 <p>You may contact us to try to resolve a dispute. This does not prevent you from seeking help from a regulator or exercising your legal rights.</p>`],
 ['updates','Changes to these terms',`<p>We will publish revisions here and update the date. We will provide any additional notice or seek agreement where required by law. If you no longer agree, you can stop using the editor at any time.</p>`]
 ]}
export const policies=[privacy,terms]
export const footerLinks=policies.map(p=>`<a class="plain" href="${p.path}">${p.title}</a>`).join('')
export function legalPage(page,shell,root){
 const {path,title,accent,description,lead,sections}=page
 const name=title+' | Photo Text Editor'
 const heading=title.slice(0,-accent.length)+'<em>'+accent+'</em>'
 const anchors=sections.map(([id,label],i)=>`<a href="#${id}"><span aria-hidden="true">${String(i+1).padStart(2,'0')}</span>${label}</a>`).join('')
 const article=sections.map(([id,label,content],i)=>`<section id="${id}"><h2><span aria-hidden="true">${String(i+1).padStart(2,'0')}</span>${label}</h2>${content}</section>`).join('')
 const main=`<main id="legal-top" class="shell legal">
  <div class="legal-hero"><div class="legal-meta">Browser edition <span aria-hidden="true">/</span> Updated <time datetime="2026-12-29">December 29, 2026</time></div>
   <h1>${heading}</h1><p>${lead}</p></div>
  <div class="legal-layout">
    <aside aria-label="Contents"><div class="legal-index"><strong>On this page</strong>${anchors}</div>
      <details><summary>On this page</summary>${anchors}</details></aside>
    <article>${article}<div class="legal-end"><a href="#legal-top">Back to top ↑</a><a href="/#editor">Open editor →</a></div></article>
  </div></main>`
 return shell.replace(/<main[\s\S]*?<\/main>/,main)
  .replace(/<title>.*?<\/title>/,'<title>'+name+'</title>')
  .replace(/<meta name="description" content="[^"]*">/,'<meta name="description" content="'+description+'">')
  .replace(/<meta property="og:title" content="[^"]*">/,'<meta property="og:title" content="'+name+'">')
  .replace(/<meta property="og:description" content="[^"]*">/,'<meta property="og:description" content="'+description+'"><meta property="og:url" content="'+root+path+'">')
  .replace(/<link rel="canonical" href="[^"]*">/,'<link rel="canonical" href="'+root+path+'">')
  .replace(/<script type="application\/ld\+json">.*?<\/script>/,`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'WebPage',url:root+path,name,description,dateModified:'2026-12-29',inLanguage:'en'})}</script>`)
  .replace('</head>','<link rel="stylesheet" href="/assets/legal.css"></head>')
}
