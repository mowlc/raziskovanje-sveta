import {placeHits,notebook,anthems,flags,interactions,details,journeySounds,arrivals,distance} from './interactions.mjs';
import {labels,signs,vehicles,oceans,features} from './landmarks.mjs';
import assert from 'node:assert/strict';
import {readFileSync as read,readdirSync} from 'node:fs';
import {stickers,cards,clips,tiles,pages,countries,routes} from './atlas.mjs';
import {bitmap,animation,unpack,narration} from './media.mjs';
process.chdir('original-assets');
assert.equal(pages.length,12);
assert.equal(cards.length,151);
assert.equal(new Set(cards.map(c=>c.id)).size,151);
assert.equal(cards.filter(c=>c.album).length,30);
assert.equal(stickers.length,31);
for(const [i,s] of stickers.slice(0,30).entries()) {
  const c=cards.find(c=>c.id===s.id);
  assert.equal(c.sticker,i);
  assert.ok(c.album);
  assert.equal(+s.picture.split('/').at(-1).slice(2,4),3+Math.floor(i/3));
  assert.equal(+s.picture.split('/').at(-1).slice(4,6),i);
  assert.ok(tiles[c.id.slice(0,2)]);
}
for(const c of cards) {
  const [x,y,r,b]=c.rect;
  assert.ok(x>=0&&y>=0&&r<=640&&b<=380&&x<r&&y<b,c.id);
}
assert.equal(routes.length,19);
assert.equal(routes.filter(r=>r.frames.length).length,12);
for(const r of routes) {
  assert.ok(r.map && r.stamp && (clips[r.code] || r.frames.length));
  for (const [file,x,y] of r.frames) {
    const b=bitmap(read(file));
    assert.ok(x+b.width<=640 && y+b.height<=380);
  }
}
function mapBox(id,[x,y,r,b]) {
  assert.ok(tiles[id] && x>=0 && y>=0 && r<=640 && b<=380 && x<r && y<b, id);
}
for (const [id,items] of Object.entries(labels)) for (const [name,...box] of items) {
  mapBox(id,box);
  assert.ok(countries.some(c=>c[0]===name),name);
}
for (const [id,items] of Object.entries(signs)) for (const [dest,...box] of items) {
  mapBox(id,box);
  assert.ok(tiles[dest],dest);
}
for (const [id,[movie,...box]] of Object.entries(oceans)) {
  mapBox(id,box);
  assert.ok(movie>=0 && movie<=3);
}
for (const [id,[,,...box]] of Object.entries(features)) mapBox(id,box);
for (const [id,box] of Object.entries(vehicles)) {
  mapBox(id,box);
  assert.ok(routes.some(r=>r.code.startsWith(id)));
}
for(const r of routes) assert.ok(vehicles[r.code.slice(0,2)]);
const files=new Set(JSON.stringify([anthems,flags,stickers,cards,clips,tiles,pages,countries,routes,features,interactions,details,distance,Object.values(journeySounds)]).match(/[^"]+?\.(?:wav|ani|dib)(?=")/gi));
for(const [part,w,h] of [['PTOP',229,28],['PBOTTOM',229,33],['PLEFT',15,208],['PRIGHT',16,208],['PLACESW3',640,480]]){
  const file='NAV/'+part+'.DIB';
  const image=bitmap(read(file));
  assert.deepEqual([image.width,image.height],[w,h],part);
  files.add(file);
}
for(const [,map] of Object.values(tiles)){
  const image=bitmap(read(map));
  assert.deepEqual([image.width,image.height],[640,380],map);
}
for(const n of [1,2])files.add('NAV/NSPLAC'+n+'S.WAV');
for(const c of cards.filter(c=>!c.ani)){
  assert.ok(c.sound,c.title);
  if(['e24','c25'].includes(c.id)){
    const sound=narration(read(c.sound));
    assert.ok(sound.samples.length/sound.rate>4,c.title);
  }
}
for(const path of ['C/C3US/C3USSP1A.ANI','MOVIES/SPACEM1V.ANI','MOVIES/SPACEM1X.DIB','NAV/PLACESW5.DIB','BEDROOM/BED2/bdrm2m3a.ANI','BEDROOM/BED3/BDRM3M1A.ANI'])files.add(path);
for(const [game,name] of [['MEMM','MEMSM1'],['PAP','PAPSM1'],['TREASURE','THTSM1']]){
  const clip=animation(read('BEDROOM/BED2/'+game+'/'+name+'A.ANI'));
  assert.ok(clip.pcm.length/clip.rate>25 && clip.frames.length>100);
}
for(const [name,n] of [['THIM',13],['THIW',8],['THEM',12],['THEW',13]]){
  for(let i=1;i<=n;i++)files.add('BEDROOM/BED2/TREASURE/'+name+String(i).padStart(4,'0')+'.DIB');
}
for(let i=1;i<=6;i++) files.add('NAV/NAVBAR'+i+'A.ANI');
for(const file of ['BEDROOM/BED4/BDRM4M1A.ANI','BEDROOM/BED2/BDRM2M2A.ANI']){
  files.add(file);
  const clip=animation(read(file));
  assert.ok(clip.pcm.subarray(0,clip.rate).some(v=>Math.abs(v-128)>10),file);
}
for(let n=1;n<=4;n++)files.add('NAV/WMAP1M'+n+'N.WAV');
for(const [folder,prefix] of [['B/B3US/FACTFILE/','FFUS1P'],['D/D3EU/FACTFILE/','FFUK1P']]){
  files.add(folder+prefix.toLowerCase()+'.dib');
  for(let n=1;n<=5;n++){
    files.add(folder+prefix+n+'N.WAV');
    files.add(folder+prefix+(n+1)+'D.'+(prefix==='FFUK1P'&&n===5?'dib':'DIB'));
  }
}
for(const [key,title] of [['xengl1p','London'],['xscot1p','Edinburgh'],['xnire1p','Belfast'],['xwale1p','Cardiff'],['ycali1p','San Francisco'],['xusoa1p','Puščava']]){
  assert.ok(interactions[key].some(row=>details[row[4]]?.[0]===title),title);
}
let frames=0,animations=0,voices=0;
for(const f of files) {
  const data=read(f);
  if(/\.ani$/i.test(f)) {
    const clip=animation(data);
    assert.ok(clip.frames.length>0,f);
    for(const frame of clip.frames) {
      if(frame.encoded.length) { unpack(frame); frames++; }
    }
    animations++;
  } else if(/\.dib$/i.test(f)) {
    const b=bitmap(data);
    assert.ok(b.width>0 && b.height>0,f);
  } else {
    const voice=narration(data);
    if(voice) {
      assert.ok(voice.samples.length>0 && voice.samples.some(v=>Math.abs(v)>.001),f);
      voices++;
    }
  }
}
console.log({files:files.size,animations,frames,voices});
assert.equal(details[873][0],'Tajfun');
assert.ok(interactions.xtaiw1p.some(a=>a[4]==='873' && a[0]<=65 && a[2]>=65));
const actions=Object.values(interactions).flat();
assert.equal(new Set(actions.map(a=>a[4]).filter(k=>k.startsWith('post'))).size,10);
for(const [x,y,r,b,k] of actions){
  assert.ok(x<r&&r<=536&&y<b&&b<=331);
  if(k.startsWith('x'))assert.ok(countries.some(c=>c[1].toLowerCase().includes('/'+k+'/')),k);
  if(/^\d+$/.test(k))assert.ok(details[k],k);
}
for(const path of ['BEDROOM/BED1/BDRMSM1A.ANI',cards.find(c=>c.id==='d71').ani]) {
  const a=animation(read(path));
  for(const f of a.frames) if(f.encoded.length)unpack(f);
}
console.log({actions:actions.length,definitions:Object.keys(details).length});

for(const r of routes){
  const [tile,pair]=arrivals[r.code];
  assert.ok(tiles[tile]);
  for(const n of [pair,pair+1])assert.ok(journeySounds[r.code.slice(0,2)+'1j'+n+'n.wav']);
  assert.ok(bitmap(read(r.map.replace('.DIB','ARRO.DIB').replace('A11JARRO.DIB','a11jarro.dib'))).width);
}
for(let n=1;n<=10;n++){
  const id=String(n).padStart(2,'0');
  for(const name of ['post'+id+'1p.dib','POST'+id+'2P.DIB'])assert.equal(bitmap(read('POST/'+name)).width,424);
}
assert.match(flags.sloa,/AZSLOA/i);
const folders=['BEDROOM/BED2/PAP','BEDROOM/BED2/TREASURE','BEDROOM/BED2/MEMM','BEDROOM/BED3/TV','POST'];
for(const folder of folders){
  for(const name of readdirSync(folder)){
    const path=folder+'/'+name;
    if(/\.ani$/i.test(name))for(const frame of animation(read(path)).frames)if(frame.encoded.length)unpack(frame);
    if(/\.dib$/i.test(name))bitmap(read(path));
  }
}
for(const r of routes.filter(r=>!r.frames.length)){
  const [dx,dy]=['d71j','b41j'].includes(r.code)?[0,0]:[36,8];
  const base=bitmap(read(r.map));
  const score=(ox,oy)=>{
    let n=0;
    for(const f of animation(read(clips[r.code])).frames.filter(f=>f.encoded.length)){
      const p=unpack(f);
      for(let y=0;y<f.h;y+=3)for(let x=0;x<f.w;x+=3){
        if(p[y*f.stride+x]===base.pixels[(f.y+y+oy)*base.width+f.x+x+ox])n++;
      }
    }
    return n;
  };
  assert.ok(score(dx,dy)>score(dx?0:36,dy?0:8),r.code);
}
console.log('Preverjene ladijske poti, igre, televizija in razglednice.');
assert.equal(Object.keys(anthems).length,10);
for(const [key,file] of Object.entries(anthems)){
  assert.equal(file.split('/').pop().toLowerCase(),key.slice(0,5)+'1s.wav');
  assert.ok(narration(read(file)).samples.length>22050*5);
  const hits=interactions[key].filter(row=>row[4]===file);
  if(!['xukin1p','xsoua1p','xusoa1p'].includes(key))assert.equal(hits.length,1,key);
}
assert.ok(interactions.xausr1p.some(([x,y,r,b,file])=>x<300&&r>300&&y<55&&b>55&&file===anthems.xausr1p));
// Exercise the quiz controller independently of layout and audio.
const src=read(new URL('./app.js',import.meta.url),'utf8');
const quiz=src.slice(src.indexOf('function flagsScreen('),src.indexOf("document.addEventListener('keydown'"));
const make=()=>({style:{},children:[],classList:{add(){}},setAttribute(){},setAttributeNS(){},hit(){},append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]}});
const mockButton=(text,click)=>({...make(),textContent:text,click});
const run=Function('countries','flags','scene','desk','card','button','back','stage','saveProgress','go','strip','fold',quiz+';return flagsScreen({})');
const [view,bar]=run(countries,flags,make,'',make,mockButton,()=>{},(...nodes)=>nodes,()=>{},()=>{},make,s=>s);
const [question,grid]=view.children[0].children;
const unique=new Set();
for(let i=0;i<10;i++){
  unique.add(question.textContent);
  assert.equal(grid.children.length,8);
  assert.equal(bar.children[1].disabled,true);
  for(const tile of grid.children)if(!tile.disabled)tile.click();
  assert.equal(bar.children[1].disabled,false);
  if(i<9)bar.children[1].click();
}
assert.equal(unique.size,10);
assert.equal(bar.children[1].textContent,'Nov kviz');
assert.equal(notebook[0].length,1323);
for(const [title,kind,key,voice] of notebook.flat()){
  if(kind==='country'||kind==='capital')assert.ok(countries.some(c=>c[1].split('/').pop().toLowerCase()===key+'1p.dib'||c[1].split('/').at(-2).toLowerCase()===key),title);
  else if(kind==='definition')assert.ok(details[key],title);
  else if(kind==='discovery')assert.ok(cards.some(c=>c.id===key),title);
  else assert.ok(tiles[key],title);
  if(voice)assert.ok(read(voice).length);
}
console.log('Preverjenih 10 vprašanj in '+notebook.flat().length+' povezav kazala.');
