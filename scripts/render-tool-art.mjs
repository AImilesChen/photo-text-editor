// Render the original sample artwork locally. Run only when the designs change.
import {launch} from '../lab/fixtures.mjs'
import fs from 'node:fs'
import sharp from 'sharp'
const out='examples/tool-lessons/'
fs.mkdirSync(out,{recursive:true})
const browser=await launch()
try{
 const p=await browser.newPage()
 for(const [name,file] of Object.entries({DM:'dm-sans-latin-wght-normal',Serif:'fraunces-latin-wght-italic',Script:'lobster-latin-400-normal',Tall:'bebas-neue-latin-400-normal',Block:'barlow-condensed-latin-800-normal',Hand:'caveat-latin-400-normal',Loop:'great-vibes-latin-400-normal'})){
  await p.evaluate(async ([name,src])=>{const f=new FontFace(name,'url('+src+')',{weight:name==='DM'||name==='Serif'?'100 900':'400'});await f.load();document.fonts.add(f)},[name,'data:font/woff2;base64,'+fs.readFileSync('.release/web/assets/fonts/'+file+'.woff2').toString('base64')])
 }
 for(const id of [3,4,5,6,7,9,10,11,12,13,14,15,16])for(const edit of [false,true]){
 const data=await p.evaluate(([id,edit])=>{
 const c=document.createElement('canvas');c.width=1200;c.height=750
 const g=c.getContext('2d'),pi=Math.PI
 let seed=127
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const fill=color=>{g.fillStyle=color;g.fill()}
 function box(x,y,w,h,color,r=0){g.beginPath();g.roundRect(x,y,w,h,r);fill(color)}
 function dot(x,y,r,color,h=r,a=0){g.beginPath();g.ellipse(x,y,r,h,a,0,2*pi);fill(color)}
 function shape(path,color){g.fillStyle=color;g.fill(new Path2D(path))}
 function print(str,x,y,size,font,color,spacing=0,align='center',weight=400){
  g.fillStyle=color;g.font=weight+' '+size+'px '+font;g.letterSpacing=spacing+'px';g.textAlign=align;g.fillText(str,x,y)
 }
 function label(str,x,y,size,color,space=6){print(str,x,y,size,'DM',color,space,'center',800)}
 function repeat(n,fn){for(let i=0;i<n;i++)fn(i)}
 function move(x,y,a,fn){g.save();g.translate(x,y);g.rotate(a);fn();g.restore()}
 function star(x,y,r,col){move(x,y,0,()=>{g.scale(r/50,r/50);shape('M0 -50 Q5 -4 45 0 Q5 4 0 50 Q-5 4 -45 0 Q-5 -4 0 -50',col)})}
 function flower(x,y,r,col,core){repeat(8,k=>move(x,y,k*pi/4,()=>dot(0,-r*.58,r*.27,col,r*.46)));dot(x,y,r*.33,core)}
 const cream='#fff2d6',blue='#173f99',navy='#122542',red='#ed482d',yellow='#ffd259',ink='#22253b',pine='#18463c'
 const change=(a,b)=>edit?b:a
 function bg(col){box(0,0,1200,750,col)}
 function stripes(col){repeat(14,k=>box(k*96,0,48,750,col))}
 function panel(x,y,w,h,col,r=18){g.save();g.shadowColor='#24143344';g.shadowOffsetY=17;g.shadowOffsetX=10;g.shadowBlur=32;box(x,y,w,h,col,r);g.restore()}
 function leaves(x,y,r,col){repeat(7,k=>move(x,y,(k-3)*.44,()=>dot(0,-r*.69,r*.14,col,r*.62)))}
 if(id===3){
  bg('#ffbeaa');stripes('#ffad95')
  panel(120,76,960,598,cream,65)
  for(const x of [155,1045]){leaves(x,388,152,pine);dot(x,421,112,'#fa752e');dot(x,421,97,cream);dot(x,421,90,'#ffa528');repeat(10,i=>move(x,421,i*pi/5,()=>box(-3,0,6,95,cream)))}
  label('SUN GROVE',600,199,35,pine,11)
  star(384,183,28,red);star(810,183,28,red)
  print(change('Orange','Mango'),600,407,161,'Script',red)
  box(372,477,456,3,pine)
  label(change('CITRUS SODA','TROPICAL SODA'),600,548,39,pine,5)
  label('330 ML',600,611,22,pine,3)
 }
 if(id===4){
  bg('#c4dafb');dot(120,100,556,'#b9cbfb');dot(1080,750,508,'#d2c6ff')
  panel(139,83,922,584,'white',33)
  print('Share project',204,196,53,'DM',ink,0,'left',760);print('×',966,191,58,'DM',ink)
  box(201,251,801,118,'#edf1fb',16)
  dot(262,310,34,blue);label('J',262,324,37,'white',0)
  print('Jamie Park',327,323,37,'DM',ink,0,'left',670);print('Owner',931,322,32,'DM','#68738f',0,'right')
  print('Only invited people can view this project.',207,444,36,'DM','#616a86',0,'left')
  box(201,502,801,105,'#3d50db',18)
  print(change('Copy link','Copy project link'),600,570,42,'DM','white',0,'center',720)
 }
 if(id===5){
  bg('#173349');repeat(18,k=>move(600,388,k*pi/9,()=>shape('M0 0 L-80 -900 H80Z','#21425b')))
  dot(600,338,293,'#f88543');repeat(11,i=>box(266,318+i*30,669,3+i*1.25,'#173349'))
  shape('M0 390L340 478 575 418 871 478 1200 380V750H0Z','#132b40')
  for(const x of [140,1030]){star(x,214,63,yellow);star(x+68,293,25,cream)}
  label('FILM CLUB   /   JULY 17',600,123,30,cream)
  print('Open Air',600,362,200,'Script','#112942');print('Open Air',600,351,200,'Script',cream)
  print(change('EAST TERRACE','SOUTH GARDEN'),600,584,121,'Tall',yellow,3)
  label('DOORS AT 7 PM',600,675,33,cream)
 }
 if(id===6){
  bg('#abcada')
  repeat(25,k=>{dot(random()*1200,random()*750,96,'#568671')})
  box(92,170,1016,601,'#ea9c6e');box(154,294,888,416,'#183b40')
  repeat(7,k=>box(155+k*146,293,12,430,'#cb7648'))
  for(const x of [225,955]){leaves(x,669,125,'#87bb71');box(x-48,643,96,100,'#ce633a')}
  repeat(11,k=>{let x=50+k*100,col=k%2?cream:'#de4a29';box(x,370,100,71,col);dot(x+50,440,50,col,47)})
  panel(74,87,1052,265,'#10433e')
  box(89,102,1022,235,cream,10);box(95,108,1010,223,'#10433e',8)
  print(change('FLOVVER SHOP','FLOWER SHOP'),600,269,137,'Block',cream,1)
  for(const x of [168,1032])flower(x,218,44,'#ffc6bb',yellow)
 }
 if(id===7){
  bg('#72bec9');dot(600,418,443,'#acdee3')
  for(const x of [122,1070]){star(x,349,78,cream);star(x+50,430,38,yellow)}
  dot(600,639,323,'#9d673c',360);dot(401,302,87,'#754625');dot(799,302,87,'#754625');dot(600,403,239,'#b37844',223)
  for(const x of [518,682]){dot(x,355,15,ink);dot(x+5,350,4,'white')}
  dot(600,438,94,'#f6ca8b',65);dot(600,408,39,ink,24);box(596,414,8,44,ink)
  shape('M552 450 Q600 472 648 450 Q600 492 552 450',ink)
  box(286,502,628,285,navy,35);dot(600,562,23,cream)
  function caption(s,y){print(s,600,y+10,98,'Block',ink);g.strokeStyle=ink;g.lineWidth=18;g.lineJoin='round';g.strokeText(s,600,y);g.fillText(s,600,y+3);g.fillStyle='white';g.fillText(s,600,y)}
  caption('ONE QUICK EMAIL',140);caption(change('TEN MINUTES LATER','THREE COFFEES LATER'),686)
 }
 if(id===9){
  bg('#badddd');dot(884,238,140,'#fff4c8');box(0,372,1200,380,'#51acae')
  repeat(62,k=>box(random()*1200,380+random()*364,25+random()*110,4,'#e9fffe77'))
  shape('M0 370Q100 284 180 318T462 374Z','#3f8785')
  shape('M0 566 Q300 503 700 621 T1200 542 V750H0Z','#f6ce92')
  move(344,537,-.21,()=>{box(-6,-193,12,260,pine);repeat(7,k=>{const x=-260+k*74;shape('M0 -239 Q'+x+' -230 '+x+' -99 h75Z',k%2?cream:red);dot(x+37,-99,37,k%2?cream:red,18)})})
  print(change('AUG 24',''),933,664,87,'Tall','#a04328',5)
 }
 if(id===10){
  bg('#bad9ef');dot(984,133,224,'#ffe397');box(0,510,1200,240,'#5b9486')
  for(const x of [101,1097])leaves(x,757,225,pine)
  box(558,0,84,750,'#61685f')
  panel(103,148,994,416,pine,22);box(119,164,962,384,cream,13);box(126,171,948,370,pine,10)
  label('01   /   RIVERSIDE',600,260,34,cream)
  print(change('EXIT','SORTIE'),535,470,206,'Tall',cream,6)
  shape('M839 375H943L898 330L919 309L1000 390L919 471L898 450L943 405H839Z',cream)
 }
 if(id===11){
  bg('#b2b991');repeat(22,k=>move(random()*1200,random()*750,random()*6,()=>leaves(0,0,177,'#839768')))
  move(600,370,-.104,()=>{
   panel(-432,-259,864,518,'#fff7eb')
   box(-400,-230,800,460,'#9c773d');box(-396,-226,792,452,'#fff7eb')
   label('WITH LOVE',0,-126,33,pine)
   print(change('Alice','Louise'),0,75,210,'Loop','#89494b')
   label('GARDEN PARTY',0,166,27,pine,8)
  })
  for(const x of [94,1090]){flower(x,455,121,'#f4b99c','#a73c34');flower(x+67,531,67,cream,yellow)}
 }
 if(id===12){
  bg('#fae3b5');stripes('#edc692')
  panel(103,63,994,624,'#fff8e6',29)
  print('Daybreak',600,209,120,'Script','#b84126')
  for(const x of [264,932])star(x,163,47,'#e0872d')
  box(184,254,832,4,'#b84126')
  ;['Croissant','Brioche','Morning bun'].forEach((s,i)=>{
   const y=363+i*117;print(s,197,y,55,'Serif',pine,0,'left',650)
   print(['$3.25',change('$4.00','$4.75'),'$5.50'][i],994,y,55,'DM',pine,0,'right',710)
   if(i<2)repeat(72,j=>dot(195+11*j,y+35,1.6,'#b3866a'))
  })
 }
 if(id===13){
  bg('#142d8c');repeat(22,k=>move(600,375,k*pi/11,()=>shape('M0 0 L-73 -900H71Z','#2847ae')))
  dot(601,373,325,'#f25541')
  for(const x of [125,1070]){star(x,512,71,cream);star(x-10,243,39,yellow)}
  label('STEREO SERIES',600,161,33,cream,10)
  move(600,458,-.11,()=>{
   print(change('Roller','Boogie'),14,25,256,'Script','#361f59')
   g.lineJoin='round';g.lineWidth=32;g.strokeStyle='#361f59';g.strokeText(change('Roller','Boogie'),0,0)
   g.strokeStyle=cream;g.lineWidth=15;g.strokeText(change('Roller','Boogie'),0,0)
   g.fillStyle='#ffcb34';g.fillText(change('Roller','Boogie'),0,0)
  })
  label('SIDE A   •   45 RPM',600,627,32,cream,6)
 }
 if(id===14){
  bg('#e4b8aa');dot(885,337,462,'#f5d0b8')
  for(const x of [185,1024]){leaves(x,652,344,pine);flower(x,619,119,'#fef0d0','#df732b')}
  dot(636,680,385,'#40251d34',35)
  panel(284,72,632,612,'#ea8855',40);box(284,88,632,567,'#ffc181',34)
  box(291,132,618,478,'#fff5da',8)
  label('SLOW BLOOM',600,221,32,'#8e412f',9);flower(600,303,52,'#dd603e',yellow)
  print(change('Rose','Jasmine'),600,457,123,'Serif',pine,0,'center',650)
  label('BATH SALTS   /   250 G',600,548,23,pine,3)
 }
 if(id===15){
  let grad=g.createLinearGradient(0,0,0,750);grad.addColorStop(0,'#829ccf');grad.addColorStop(.6,'#ffc49b');grad.addColorStop(1,'#fff3c5');bg(grad)
  dot(865,443,103,'#fff6cc')
  shape('M0 525L218 399 443 532 560 467 889 620 1200 431V750H0Z','#83649a')
  shape('M0 564Q289 436 506 586T1200 514V750H0Z','#543d80')
  shape('M0 570Q240 674 483 647T1200 564V750H0Z','#202952')
  label('FIELD NOTES    /    06',600,139,32,navy,7)
  print(change('Alpine','Summit'),600,351,192,'Serif','#222952',1,'center',640)
  repeat(80,k=>move(random()*1200,665+random()*120,0,()=>{let h=50+random()*100;shape('M0 -'+h+'L-19 0H19Z','#202952')}))
 }
 if(id===16){
  bg('#d4e5f7');panel(117,82,966,586,'white',25)
  label('STUDIO    /    Q3',600,195,28,'#545c73')
  print(change('Subscriptions','New members'),600,294,74,'DM',ink,0,'center',740)
  repeat(4,k=>box(206,364+70*k,788,2,'#ced6ea'))
  ;[74,118,93,158,187,121,167,212].forEach((h,i)=>box(222+i*98,575-h,68,h,i===7?'#e67537':'#4660dd',8))
  box(206,574,788,3,'#8291af')
  print('WEEK 01',206,618,23,'DM',ink,2,'left',670);print('WEEK 08',994,618,23,'DM',ink,2,'right',670)
 }
 if(![4,16].includes(id)){
  const pixels=g.getImageData(0,0,1200,750),a=pixels.data
  seed=91
  for(let i=0;i<a.length;i+=4){let n=(random()-.5)*17;for(let k=0;k<3;k++)a[i+k]+=n}
  g.putImageData(pixels,0,0)
 }
 return c.toDataURL().split(',')[1]
 },[id,edit])
 const art=sharp(Buffer.from(data,'base64'))
 const ext=id===15?'jpg':[4,16].includes(id)?'png':'webp'
 await (ext==='jpg'?art.jpeg({quality:91}):ext==='png'?art.png():art.webp({quality:87})).toFile(out+id+(edit?'-after.':'-before.')+ext)
 }
}finally{await browser.close()}
