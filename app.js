import {placeHits,notebook,anthems,flags,interactions,details,journeySounds,arrivals,distance} from './interactions.mjs';
import {labels,signs,vehicles,oceans,features} from './landmarks.mjs';
import {scene,audio,silence} from './player.mjs';
import {stickers,cards,tiles,pages,clips,countries,routes} from './atlas.mjs';
const ROOT = "original-assets/";
const app = document.querySelector("#app");
const statusLine = document.querySelector("#status");
const imageCache = new Map();

let renderId = 0;
let selectedFace = 1;
let loginDraft = {};
let roomIndex = 0;


// These five clips are relative to the inner chart. The other two include its frame.
const insetCharts=new Set(['a11j','c31j','d51j','f51j','g31j']);
const bags=new Map();
function nextVariant(key,values) {
  let bag=bags.get(key);
  if(!bag?.length) {
    const last=bag?.last;
    bag=[...values];
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    if(bag.at(-1)===last)bag.unshift(bag.pop());
    bags.set(key,bag);
  }
  return bag.last=bag.pop();
}

let toastTimer;
let route = { screen: "title", data: {} };
let history = [];

const tripNames=['Iz Kanade v ZDA','Iz Južne Amerike na Kitajsko','Iz ZDA v Avstralijo','Iz Mehike na Antarktiko','Iz ZDA v Afriko','Iz Južne Amerike v ZDA','Iz ZDA na Kitajsko','Iz Evrope v Afriko','Iz Evrope v ZDA','Iz Afrike v ZDA','Iz Afrike v Južno Ameriko','Iz Afrike v Mehiko','Iz Antarktike v Avstralijo','Iz Kitajske v Avstralijo','Iz Kitajske v Evropo','Iz Avstralije na Japonsko','Iz Avstralije v Evropo','Iz Avstralije v Afriko','Iz Japonske v Kanado'];
const destinations=routes.map(r=>arrivals[r.code][0]);
// Position of the matching background patch on each journey map.
const arrowOffsets={a1:[178,105],c5:[102,67],b3:[76,42],b4:[90,79],c3:[188,81],d2:[127,40],d4:[106,88],d5:[101,123],d7:[146,160],f3:[181,52],f5:[205,118],f6:[91,64],g3:[240,69]};
function routeArrows(view,r) {
  const [x,y]=arrowOffsets[r.code.slice(0,2)];
  const file=r.map.replace('.DIB','ARRO.DIB').replace('A11JARRO.DIB','a11jarro.dib');
  const layer=scene(file,640,380);
  layer.classList.add('route-arrows');
  layer.style.left=x/6.4+'%';
  layer.style.top=y/3.8+'%';
  view.append(layer);
  return layer;
}
function chooseFlight(choices) {
  const r=routes[choices[0]];
  const view=scene(r.map,640,380);
  routeArrows(view,r);
  const bar=strip();
  for(const i of choices) {
    const [,x,y]=routes[i].frames.at(-1);
    const start=()=>go('journey-detail',{i,auto:true,selected:true},false);
    view.hit(tripNames[i],[Math.max(0,x-30),Math.max(0,y-48),Math.min(x+153,640),Math.min(y+81,380)],start);
    bar.append(button(tripNames[i],start));
  }
  audio(r.voice);
  return stage(view,bar);
}
const journeyKey=r=>'journey:'+r.code.toUpperCase();
const doneTrip=(r,p=progress())=>p[journeyKey(r)]>=2;
const completed=()=>routes.filter(r=>doneTrip(r)).length;
function journeysScreen() {
  const panel=card('travel-list');
  const view=scene('PASSPORT/PASSLIST.DIB',278,416);
  const p=progress();
  routes.forEach((r,i)=>{
    const b=view.hit(tripNames[i],[55,49+i*18,269,67+i*18],()=>go('passport',{page:1+Math.floor(i/2)}));
    const file='PASSPORT/pp'+String(i+1).padStart(2,'0')+'.dib';
    b.append(art(file,'trip-title'));
    if(doneTrip(r,p)) b.classList.add('complete');
  });
  panel.append(view);
  return stage(panel,strip(button('Potni list',()=>go('passport')),completed()+' / 19'));
}
// Lengths shown in the English walkthrough. Unconfirmed routes use estimates.
const tripLength=[8,24,15,14,13,5,12,6,8,14,11,15,11,12,11,7,23,14,12];
const dateLabel=()=>new Date().toLocaleDateString('sl-SI');
function journeyDetailScreen({i,auto=false,selected=false,choices}) {
  if(choices)return chooseFlight(choices);
  const r=routes[i], view=scene(r.map,640,380);
  const bar=strip(tripNames[i]), root=stage(view,bar);
  let finish=false;
  const passport=()=>go('passport',{page:finish?10:1+Math.floor(i/2),award:finish},false);
  const flight=!!r.frames.length, duration=tripLength[i];
  const clock=card(flight?'watch':'calendar');
  const dial=card('needle'), number=card('elapsed');
  if(flight) clock.append(dial);
  clock.append(number);
  const update=(frame,total)=>{
    const value=Math.max(1,Math.round(duration*frame/total));
    number.textContent=value;
    dial.style.transform='rotate('+(45+value*15)+'deg)';
    // Keep the tilted hours window readable when the hand crosses it.
    dial.classList.toggle('crossing',value>=10 && value<=14);
  };
  const prefix=r.code.slice(0,2)+'1j';
  const sound=n=>journeySounds[prefix+n+'n.wav'];
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let running=false;
  async function travel() {
    if(running)return;
    running=true;
    bar.replaceChildren(tripNames[i],button('Prekini',back));
    view.append(clock);
    update(0,1);
    if(!selected){
      const arrows=routeArrows(view,r);
      await audio(r.voice);
      arrows.remove();
    }
    if(!view.isConnected)return;
    try {
      const arrived=flight?await view.flight(r.frames,update):await view.animate(clips[r.code],{hold:true,onFrame:update,offset:insetCharts.has(r.code)?[36,8]:[0,0]});
      if(!arrived || !view.isConnected) return;
      const fresh=!doneTrip(r);
      saveProgress(journeyKey(r),3);
      if(fresh)saveProgress('tripDate:'+r.code,dateLabel());
      finish=fresh && completed()===19;
      if(finish)saveProgress('certificateDate',dateLabel());
      const seal=button('',passport,'seal');
      seal.setAttribute('aria-label','Potni list');
      const mini=scene('PASSPORT/PASS3P.DIB',481,399);
      for(const side of [0,1]){
        const trip=routes[i-i%2+side];
        if(trip && doneTrip(trip))mini.stamp({picture:trip.stamp,rect:[side?239:10,57]});
      }
      seal.append('Potni list',mini);
      view.append(seal);
      bar.replaceChildren('Žig je v potnem listu!',button('Poglej žig',passport),...(finish?[]:[button('Razišči cilj',()=>go('explore',{tile:destinations[i]},false))]));
      const pair=arrivals[r.code][1];
      for(const path of [sound(pair),sound(pair+1),'JOURNEYS/Stamped.wav',sound(6)]) {
        if(!view.isConnected)return;
        if(path)await audio(path);
      }
      if(!view.isConnected)return;
      if(finish) {
        go('passport',{page:10,award:true},false);
        audio('PASSPORT/PASS10N.wav');
      } else if(auto) {
        await pause(900);
        if(view.isConnected)go('explore',{tile:destinations[i]},false);
      }
    } catch {
      running=false;
      bar.replaceChildren('Potovanja ni bilo mogoče naložiti.',button('Poskusi znova',travel));
    }
  }
  queueMicrotask(travel);
  return root;
}
function passportScreen({page=0,award=false}) {
  const view=scene(page?'PASSPORT/PASS3P.DIB':'PASSPORT/pass1p.dib',481,399);
  view.classList.add('passport');
  const turn=n=>{
    go('passport',{page:Math.max(0,n>10?0:n)},false);
    audio('PASSPORT/NSPGTN1S.WAV');
  };
  edges(view,481,399,d=>turn(page+d));
  if(!page) view.hit('Odpri naslovnico',[231,0,480,368],()=>turn(1));
  else for(let side=0;side<2;side++) {
    const i=2*(page-1)+side, r=routes[i];
    const x=side?239:10;
    if(!r) {
      const diploma=view.hit('Diploma',[x,35,x+225,344],()=>go('certificate'),'paper-label');
      diploma.textContent=completed()===19?'Odpri diplomo':'Za diplomo opravi vseh 19 potovanj.';
      diploma.disabled=completed()<19;
    } else {
      const label=view.hit(side?'Obrni naprej':'Obrni nazaj',[x,10,x+226,365],()=>turn(page+(side?1:-1)),'paper-label');
      label.textContent='Potovanje '+(i+1);
      if(doneTrip(r)) view.stamp({picture:r.stamp,rect:[x,57]});
      else label.append(document.createElement('br'),tripNames[i]);
      label.title=tripNames[i];
    }
  }
  if(page) {
    view.hit('Levi vogal',[0,322,92,399],()=>turn(page-1),'page-turn');
    view.hit('Desni vogal',[389,322,481,399],()=>turn(page+1),'page-turn');
  }
  const bar=strip(button(page?'‹ Prejšnja':'Odpri potni list',()=>turn(page?page-1:1)),button('Moja potovanja',()=>go('journeys')),completed()+' / 19');
  if(page) bar.append(button(page===10?'Naslovnica':'Naslednja ›',()=>turn(page+1)));
  if(award)bar.prepend('Čestitke! Opravil si vseh 19 potovanj.');
  return stage(view,bar);
}
function certificateScreen() {
  const view=scene('PASSPORT/PASSCERT.DIB',574,413);
  const name=card('diploma-name');
  name.textContent=readProfile()?.name||'';
  const date=card('diploma-date');
  if(!progress().certificateDate)saveProgress('certificateDate',dateLabel());
  date.textContent=progress().certificateDate;
  view.append(name,date);
  view.hit('Moja potovanja',[55,264,165,346],()=>go('journeys'));
  return stage(view,strip('Vseh 19 potovanj je opravljenih.'));
}


// A local profile key must also work on tablets connecting over LAN HTTP.
function playerId(){
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte=>byte.toString(16).padStart(2,'0')).join('');
}
function readProfile() { try { return JSON.parse(localStorage.getItem("mfawe-profile") || "null"); } catch { return null; } }
function writeProfile(profile) { localStorage.setItem("mfawe-profile", JSON.stringify(profile)); }
function progress() { try { return JSON.parse(localStorage.getItem("mfawe-progress") || "{}"); } catch { return {}; } }
function saveProgress(key, value = true) { const state = progress(); state[key] = value; localStorage.setItem("mfawe-progress", JSON.stringify(state)); }

async function assetUrl(path, type = "image/bmp") {
  const key = `${type}:${path}`;
  if (imageCache.has(key)) return imageCache.get(key);
  const response = await fetch(ROOT + path);
  if (!response.ok) throw new Error(`Manjka datoteka ${path}`);
  const bytes = await response.arrayBuffer();
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  imageCache.set(key, url);
  return url;
}
function art(path, className = "art") { const img = document.createElement("img"); img.className = className; img.alt = ""; img.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='480'%3E%3Crect width='100%25' height='100%25' fill='%23f8edc8'/%3E%3C/svg%3E"; assetUrl(path).then(url => { if (img.isConnected) img.src = url; }).catch(() => { if (img.isConnected) statusLine.textContent = `Predogled brez slike: ${path}`; }); return img; }
function inlineArt(path, className = "detail-image") { return art(path, `inline-art ${className}`); }

function toast(message) { document.querySelector(".toast")?.remove(); const el = document.createElement("div"); el.className = "toast"; el.textContent = message; document.querySelector(".game-shell")?.append(el); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.remove(), 3000); }
function go(screen, data = {}, push = true) { if (push && (route.screen !== screen || screen==='explore' && data.tile!==route.data.tile)) history.push(route); route = { screen, data }; render(); }
function back() { route = history.pop() || { screen: "bedroom", data: { room: roomIndex } }; render(); }
function setRoom(index) { roomIndex = (index + rooms.length) % rooms.length; route = { screen: "bedroom", data: { room: roomIndex } }; render(); }
function shell(background, title = "", withNav = true) { const root = document.createElement("section"); root.className = "game-shell"; root.append(art(background)); root.insertAdjacentHTML("beforeend", '<div class="screen-wash"></div>'); if (title) root.insertAdjacentHTML("beforeend", `<div class="screen-title">${title}</div>`); if (withNav) root.append(nav()); return root; }

function card(className = "card") { const el = document.createElement("section"); el.className = className; return el; }
function button(label, handler, className = "primary-button") { const b = document.createElement("button"); b.className = className; b.textContent = label; b.onclick = handler; return b; }

const chapters=['Divje mačke','Pernati prijatelji','Čudovite stavbe','Opičje norčije','Kako je mraz','Čudovite rastline','Slavni kipi','Medvedje potrebščine','Bitja z luskami','Šaljivci'];
const areas={
  d2:'Severna in zahodna Evropa',d3:'Južna in srednja Evropa',d1:'Severni Atlantik',
  d4:'Severna Afrika',d5:'Južna in osrednja Afrika',e5:'Madagaskar',
  e1:'Severozahod Rusije',e2:'Zahodna Rusija',f1:'Severna Sibirija',f2:'Sibirija',
  g1:'Severovzhod Rusije',g2:'Vzhodna Rusija',g3:'Japonska',
  e3:'Osrednja Azija',e4:'Indija in Bližnji vzhod',f3:'Kitajska',f4:'Jugovzhodna Azija',
  f5:'Indonezija in severna Avstralija',f6:'Avstralija',g6:'Nova Zelandija',
  a1:'Sever Aljaske',a2:'Aljaska',b1:'Sever Kanade',b2:'Zahodna Kanada',c1:'Grenlandija',
  c2:'Vzhodna Kanada',b3:'Zahod ZDA',c3:'Vzhod ZDA',b4:'Mehika',c4:'Karibi',
  c5:'Sever Južne Amerike',c6:'Jug Južne Amerike',d0:'Arktika',d7:'Antarktika',
  a3:'Tihi ocean I',a4:'Tihi ocean II',a5:'Tihi ocean III',a6:'Tihi ocean IV',
  b5:'Tihi ocean V',b6:'Tihi ocean VI',g4:'Tihi ocean VII',g5:'Tihi ocean VIII',
  d6:'Južni Atlantik',e6:'Indijski ocean'
};
const rooms=[
  [['Zemljevid sveta','map',260,14,552,244],['Kovček','suitcase',458,254,606,364],['Vozila',1,22,18,228,190],['Opica',2,370,270,456,356],['Telefon',3,4,236,99,326],['Kenguru',4,238,235,365,393],['Vlak',6,333,358,526,432],['Blazina',8,20,330,116,413]],
  [['Izberi državo','flags',294,28,511,188],['Igre','activities',280,303,638,448],['Kovček','suitcase',0,323,78,458],['Izhod','exit',135,60,225,139],['Halja',3,126,140,220,376],['Svetilka','lamp',284,220,377,328]],
  [['Televizija','tv',311,190,457,336],['Kazalo','index',236,227,310,326],['Globus',1,42,144,125,261],['Kovček','suitcase',542,285,640,384],['Pingvin',2,357,47,434,136],['Album s slikami','album',438,27,491,134],['Potni list','passport',491,60,529,134],['Okno','weather',123,18,309,194]],
  [['Razglednice','board',31,20,353,255],['Kazalo','index',318,230,379,302],['Kovček','suitcase',0,323,112,443],['Avto',2,382,135,460,199],['Letalo',1,339,68,441,134],['Podmornica',3,482,47,570,114],['Ladja',4,512,122,625,209],['Telefon',5,411,270,493,356],['Blazina',7,170,338,303,432]]
];

function strip(...children) {
  const bar=card('strip');
  bar.append(...children);
  return bar;
}
function stage(view,bar,withNav=true) {
  const root=card('game-shell original');
  root.append(view);
  if(withNav) root.append(nav());
  if(bar) root.append(bar);
  return root;
}

// The original renderer keeps a 640 × 460 stage, including the 80px map toolbar.
// Include the toolbar and any wrapped rows when fitting the tablet viewport.
const tablet=matchMedia('(any-pointer: coarse)');
const fitGame=new ResizeObserver(([entry])=>{
  const {width,height}=entry.contentRect;
  if(tablet.matches && width && height && entry.target.isConnected){
    const limit=Math.floor(1000*width/height)/10+'dvh';
    if(app.style.getPropertyValue('--fit')!==limit)app.style.setProperty('--fit',limit);
  }
});
function present(root) {
  const primary=['bedroom','title','login','map','album','explore','discovery','country','tv','suitcase'];
  if(primary.includes(route.screen) && route.data.channel===undefined){
    for(const bar of root.querySelectorAll(':scope > .strip'))bar.remove();
  }
  fitGame.disconnect();
  app.replaceChildren(root);
  fitGame.observe(root);
}

function backdrop() {
  for(const entry of history.slice().reverse()) {
    if(entry.screen==='explore' || entry.screen==='discovery') {
      const tile=entry.data.tile||entry.data.id.slice(0,2);
      return stage(scene(tiles[tile][entry.data.physical?1:0],640,380));
    }
    if(entry.screen==='bedroom') {
      const n=(entry.data.room??roomIndex)+1;
      return stage(scene('BEDROOM/BED'+n+'/BDRM'+n+'M.DIB',640,460),null,false);
    }
    if(entry.screen==='map') break;
  }
  return stage(scene('NAV/WMAP1M.DIB',640,460),null,false);
}
function overlay(view,bar) {
  const root=backdrop();
  const background=root.firstChild;
  background.hit('Zapri okno',[0,0,640,460],back);
  view.classList.add('overlay');
  root.append(view,bar);
  const close=button('×',back,'close-window');
  close.setAttribute('aria-label','Zapri');
  root.append(close);
  return root;
}

function edges(view,width,height,onMove,vertical=false) {
  const sides=[['Levo',[-1,0],[0,0,16,height],'w'],['Desno',[1,0],[width-16,0,width,height],'e']];
  if(vertical) sides.push(['Gor',[0,-1],[16,0,width-16,13],'n'],['Dol',[0,1],[16,height-13,width-16,height],'s']);
  for(const [name,delta,rect,dir] of sides) {
    const b=view.hit(name,rect,()=>onMove(...delta),'edge');
    b.style.cursor=dir+'-resize';
  }
  swipe(view,onMove,vertical);
}
function swipe(view,onMove,vertical=false){
  view.classList.add('swipe-area');
  let origin;
  view.addEventListener('pointerdown',e=>{
    origin=null;
    if(!e.isPrimary || e.button!==0 || e.target.closest('.inset,.tour,.reward,.places-lens,input,select,textarea'))return;
    origin=e;
  });
  view.addEventListener('pointercancel',()=>{origin=null});
  view.addEventListener('pointerup',e=>{
    if(origin?.pointerId!==e.pointerId)return;
    const dx=origin.clientX-e.clientX,dy=origin.clientY-e.clientY;
    origin=null;
    const horizontal=Math.abs(dx)>Math.abs(dy);
    if(!horizontal&&!vertical)return;
    if(Math.max(Math.abs(dx),Math.abs(dy))<Math.min(64,view.clientWidth*.1))return;
    onMove(horizontal?Math.sign(dx):0,horizontal?0:Math.sign(dy));
  });
}
const centeredLens=()=>({x:185,y:75});
function togglePlaces(level){
  const current=route.screen==='explore'?route.data:null;
  const last=[route,...history.slice().reverse()].find(e=>e.screen==='explore'||e.screen==='discovery');
  const mode=current?.physical?2:current?.lens?1:0;
  level??=(mode+1)%3;
  const data={physical:level===2,lens:level===1?centeredLens():null};
  if(!last)return go('map',data);
  go('explore',{...current,tile:last.data.tile||last.data.id.slice(0,2),...data},!current);
  audio(level?'NAV/NSPLAC1S.WAV':'NAV/NSPLAC2S.WAV');
}
function mapPlaces(map,tile,host){
  for(const [x,y,r,d,key] of placeHits[tile]||[]){
    const i=countries.findIndex(c=>c[1].toLowerCase().endsWith('/'+key+'1p.dib'));
    const item=i>=0?countries[i]:details[key];
    if(!item)continue;
    map.hit(item[0],[x,y,r,d],()=>showLinked(host,item,i>=0),'map-name');
  }
}
function placesSwitch(n,b){
  const mode=route.screen==='explore'?(route.data.physical?2:route.data.lens?1:0):0;
  b.setAttribute('aria-pressed',String(!!mode));
  b.title=['Kraji · lupa','Kraji · celoten zemljevid','Kraji · slike'][mode];
  if(mode){
    const slider=scene('NAV/PLACESW'+(mode===1?3:5)+'.DIB',640,480);
    Promise.all([slider.ready,n.ready]).then(()=>{
      const ctx=n.firstChild.getContext('2d');
      ctx.fillStyle='white';
      ctx.fillRect(290,5,64,51);
      ctx.drawImage(slider.firstChild,0,0,53,45,296,9,53,45);
    });
  }
  let start;
  b.style.touchAction='none';
  b.onpointerdown=e=>{
    if(!e.isPrimary)return;
    start=e.clientY;
    b.setPointerCapture(e.pointerId);
  };
  b.onpointercancel=()=>{start=undefined};
  b.onpointerup=e=>{
    if(!e.isPrimary)return;
    const rect=b.getBoundingClientRect();
    if(Math.abs(start-e.clientY)>rect.height*.12){
      const y=(e.clientY-rect.top)/rect.height;
      togglePlaces(y<.27?0:y>.52?2:1);
    }
    start=undefined;
  };
  b.onclick=()=>togglePlaces();
}
function placesLens(view,tile,pos){
  // The cutout shows the same coordinates on the CD's second map.
  const frame=card('places-lens');
  frame.tabIndex=0;
  frame.setAttribute('role','group');
  frame.setAttribute('aria-label','Lupa za kraje');
  frame.title='Povleci lupo ali jo premakni s puščicami';
  const glass=card('lens-glass');
  const map=scene(tiles[tile][1],640,380);
  mapPlaces(map,tile,view);
  glass.append(map);
  frame.append(glass);
  for(const [side,x,y,w,h] of [
    ['LEFT',0,0,15,208],['TOP',15,0,229,28],
    ['RIGHT',244,0,16,208],['BOTTOM',15,175,229,33]
  ]){
    const part=scene('NAV/P'+side+'.DIB',w,h);
    Object.assign(part.style,{position:'absolute',left:x/2.6+'%',top:y/2.08+'%',width:w/2.6+'%',height:h/2.08+'%'});
    frame.append(part);
  }
  function move(x,y){
    pos.x=Math.round(Math.max(-15,Math.min(396,x)));
    pos.y=Math.round(Math.max(-28,Math.min(205,y)));
    frame.style.left=pos.x/6.4+'%';
    frame.style.top=pos.y/3.8+'%';
    map.style.left=-(pos.x+15)/2.29+'%';
    map.style.top=-(pos.y+28)/1.47+'%';
  }
  let drag;
  frame.onpointerdown=e=>{
    e.stopPropagation();
    if(drag||e.button!==0||e.target.closest("button"))return;
    frame.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:pos.x,top:pos.y};
  };
  frame.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const scale=640/view.getBoundingClientRect().width;
    move(drag.left+(e.clientX-drag.x)*scale,drag.top+(e.clientY-drag.y)*scale);
  };
  frame.onpointerup=e=>e.stopPropagation();
  frame.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
  frame.onkeydown=e=>{
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!dir)return;
    e.preventDefault();
    e.stopPropagation();
    move(pos.x+dir[0]*12,pos.y+dir[1]*12);
  };
  move(pos.x,pos.y);
  view.append(frame);
}
function nav() {
  const n=scene('NAV/navbar.dib',640,80);
  n.classList.add('original-nav');
  const edges=[0,82,172,278,363,463,538,640];
  ['Nazaj','Album','Zemljevid sveta','Kraji','Moja soba','Kazalo','Kovček'].forEach((label,i)=>{
    const target=['back','album','map','places','bedroom','index','suitcase'][i];
    const b=n.hit(label,[edges[i],0,edges[i+1],80],()=>target==='back'?back():target==='places'?togglePlaces():go(target));
    if(target==='places')placesSwitch(n,b);
    const num=[1,2,3,0,4,5,6][i];
    if(num) b.onpointerenter=e=>e.pointerType!=='touch'&&n.animate('NAV/NAVBAR'+num+'A.ANI',{sound:false});
  });
  return n;
}
function players(){
  return JSON.parse(localStorage.getItem('mfawe-players')||'[]');
}
function showPlayerSelection(){
  const profile=readProfile();
  if(profile){
    const others=players().filter(p=>p.profile.id!==profile.id);
    profile.id??=playerId();
    localStorage.setItem('mfawe-players',JSON.stringify([{profile,state:progress()},...others]));
    localStorage.removeItem('mfawe-profile');
    localStorage.removeItem('mfawe-progress');
  }
  history=[];
  lampOn=false;
  go('players',{},false);
}
function playerScreen(){
  const view=scene('TITLE/titl2m.dib',640,460);
  const panel=card('players');
  const title=document.createElement('h2');
  title.textContent='Izberi potni list';
  const list=card('player-list');
  for(const {profile,state} of players()){
    const choose=button('',()=>{
      localStorage.setItem('mfawe-progress',JSON.stringify(state));
      writeProfile(profile);
      go('bedroom',{room:0},false);
    },'player');
    choose.append(art('LOGIN/FACE'+String(profile.face||1).padStart(4,'0')+'.DIB','player-face'),profile.name);
    list.append(choose);
  }
  panel.append(title,list,button('Novi potni list',()=>{
    loginDraft={};selectedFace=1;
    go('login',{step:2});
  }));
  view.append(panel);
  return stage(view,null,false);
}
function titleScreen() {
  const view=scene('TITLE/titl1m.dib',640,460);
  view.animate(clips.titl1m1a,{sound:false}).then(done=>{
    if(done) view.animate(clips.titl1m2a,{sound:false});
  });
  const returning=!!readProfile() || players().length>0;
  const start=returning?showPlayerSelection:()=>go('login',{step:2},false);
  const cover=view.hit(returning?'Izberi potni list':'Začni novo raziskovanje',[0,0,640,460],start);
  cover.removeAttribute('title');
  view.classList.add('title-scene');
  return stage(view,null,false);
}
let lampOn=false;
function bedroomScreen(data={}) {
  if(Number.isInteger(data.room)) roomIndex=data.room;
  const n=roomIndex+1;
  const view=scene('BEDROOM/BED'+n+'/BDRM'+n+'M.DIB',640,460);
  if(n===2){
    const photo=piece(view,'LOGIN/FACE'+String(readProfile()?.face||1).padStart(4,'0')+'.DIB',540,110,78,94,78,98);
    photo.style.pointerEvents='none';
  }
  function tour(){
    if(view.querySelector('.tour'))return;
    silence();
    const guide=scene('BEDROOM/BED1/BDRMSM1P.DIB',638,458);
    guide.classList.add('tour');
    const close=()=>{guide.remove();silence()};
    guide.hit('Končaj predstavitev',[0,0,638,458],close);
    guide.append(button('Preskoči ogled',close,'skip-tour'));
    view.append(guide);
    guide.animate('BEDROOM/BED1/BDRMSM1A.ANI').then(done=>{if(done)close()});
  }
  if(n===1 && data.welcome){
    data.welcome=false;
    queueMicrotask(()=>{
      audio('BEDROOM/BED1/BDRM1M1N.WAV');
    });
  }
  for(const [label,target,...box] of rooms[roomIndex]) {
    if(target==='exit'){
      view.hit(label,box,showPlayerSelection);
      continue;
    }
    if(target==='lamp'){
      const switcher=view.hit(label,box,()=>{
        lampOn=!lampOn;
        switcher.setAttribute('aria-pressed',String(lampOn));
        view.lamp(lampOn);
      });
      switcher.setAttribute('aria-pressed',String(lampOn));
      if(lampOn)view.lamp(true,false);
      continue;
    }
    if(target==='weather'){
      view.hit(label,box,()=>{
        const id=nextVariant('weather','678abc');
        view.animate(clips['bdrm3m'+id+'a']);
      });
      continue;
    }
    if(target==='board'){
      view.hit(label,box,()=>go('postcards',{board:true}));
      pinMail(view);
      continue;
    }
    if(target==='tv'){
      view.hit(label,box,()=>go('tv',{channel:nextVariant('tv',[0,1,2,3,4])}));
      continue;
    }
    const play=()=>view.animate(clips['bdrm'+n+'m'+target+'a']);
    const b=view.hit(label,box,()=>label==='Vlak'?tour():typeof target==='string'?go(target):play());
    if(typeof target==='number') b.onpointerenter=e=>e.pointerType!=='touch'&&view.animate(clips['bdrm'+n+'m'+target+'a'],{sound:false});
  }
  edges(view,640,460,dx=>setRoom(roomIndex+dx));
  const bar=strip(button('‹',()=>setRoom(roomIndex-1)),'Moja soba '+n+' / 4',button('›',()=>setRoom(roomIndex+1)),button('Potni list',()=>go('passport')),button('Potovanja',()=>go('journeys')));
  if(n===1) bar.append(button('Pokaži sobo',tour));
  return stage(view,bar,false);
}

function mapScreen() {
  const view=scene('NAV/WMAP1M.DIB',640,460);
  view.classList.add('wall');
  // The seven columns and six latitude bands match the CD directories A through G.
  const columns=[76,145,214,282,353,422,490,560];
  const rows=[95,132,169,207,247,286,326];
  const names={a4:'Tihi ocean',b3:'Severna Amerika',c5:'Južna Amerika',d2:'Evropa',d5:'Afrika',f3:'Azija',f6:'Avstralija',g2:'Vzhodna Rusija',g3:'Japonska'};
  for(const tile of Object.keys(tiles)) {
    const col=tile.charCodeAt(0)-97, row=Number(tile[1]);
    const box=row===0?[76,48,560,95]:row===7?[76,326,560,365]:
      [columns[col],rows[row-1],columns[col+1],rows[row]];
    const spot=view.hit(names[tile]||areas[tile],box,()=>go('explore',{tile,physical:!!route.data.physical,lens:route.data.lens?centeredLens():null}),'sector');
    if(row===0||row===7) spot.classList.add('polar');
  }
  view.hit('Nazaj v sobo',[3,357,131,458],()=>go('bedroom'));

  return stage(view,null,false);
}

function moveTile(tile,physical,dx,dy) {
  let next=String.fromCharCode(97+(tile.charCodeAt(0)-97+dx+7)%7)+(+tile[1]+dy);
  if(!tiles[next] && dy) next=dy<0?'d0':'d7';
  if(!tiles[next] || tile===next) return;
  go('explore',{tile:next,physical,lens:route.data.lens && {...route.data.lens}},true);
  direction(dx,dy);
}
function direction(dx,dy){
  if(dx||dy)audio('NAV/WMAP1M'+(Math.abs(dy)>=Math.abs(dx)?dy<0?1:3:dx>0?2:4)+'N.WAV');
}
function landmarks(view,tile) {
  const sign=signs[tile]||[];
  const ocean=oceans[tile];
  const prop=features[tile];
  if(ocean) {
    const [movie,...box]=ocean;
    view.hit(['Severno ledeno morje','Atlantski ocean','Indijski ocean','Tihi ocean'][movie],box,()=>go('tv',{movie,tile}));
  }
  for(const [name,...box] of labels[tile]||[]) {
    const i=countries.findIndex(c=>c[0]===name);
    if(i>=0) view.hit(name,box,()=>go('country',{i}));
  }
  for(const [dest,...box] of sign) {
    view.hit('Smerokaz · '+areas[dest],box,()=>{
      go('explore',{tile:dest,lens:route.data.lens && {...route.data.lens}});
      direction((dest.charCodeAt(0)-tile.charCodeAt(0)+10)%7-3,dest[1]-tile[1]);
    });
  }
  if(prop) {
    const [name,file,x,y,r,b,movie]=prop;
    view.hit(name,[x,y,r,b],async()=>{
      if(await view.animate(file) && movie!==undefined) go('tv',{movie,tile});
    });
  }
  if(tile==='c3'){
    view.hit('Raketa',[98,276,166,379],async()=>{
      if(await view.animate('C/C3US/C3USSP1A.ANI',{hold:true}))go('tv',{movie:4,tile});
    });
  }
  if(vehicles[tile]) {
    const choices=routes.flatMap((r,i)=>r.code.startsWith(tile)?[i]:[]);
    view.hit(choices.length===1?'Ladja':'Letalo',vehicles[tile],()=>{
      if(choices.length===1) return go('journey-detail',{i:choices[0],auto:true});
      go('journey-detail',{choices});
    });
  }
}
const found=(s,p=progress())=>!!p['sticker:'+s.id];
const count=(p=progress())=>stickers.slice(0,30).filter(s=>found(s,p)).length;
const byId=id=>cards.find(c=>c.id===id);
function exploreScreen(data) {
  const {tile,physical=false}=data;
  const view=scene(tiles[tile][+physical],640,380);
  edges(view,640,380,(dx,dy)=>moveTile(tile,physical,dx,dy),true);
  if(physical)mapPlaces(view,tile,view);
  else landmarks(view,tile);
  if(progress().albumPending)queueMicrotask(()=>celebrate(view));
  const local=cards.filter(c=>c.id.startsWith(tile));
  const open=id=>go('discovery',{id});
  if(!physical) for(const c of local) {
    const spot=view.hit(c.title,c.rect,()=>open(c.id));
    if(data.seek===c.id)spot.classList.add('marked');
  }
  if(data.lens)placesLens(view,tile,data.lens);
  return stage(view);
}
// A click outside a nested panel dismisses only the topmost one.
document.addEventListener('click',e=>{
  const top=[...app.querySelectorAll('.inset')].at(-1);
  if(top&&!top.contains(e.target)){
    e.preventDefault();
    e.stopImmediatePropagation();
    top.querySelector(':scope > .dismiss').click();
  }
},true);
function inset(host,child,label) {
  silence();
  const layer=card('inset');
  const dismiss=button('×',close,'dismiss');
  dismiss.setAttribute('aria-label','Zapri '+label);
  function close(){
    silence();
    layer.remove();
    siblings.forEach(el=>{el.inert=false;el.removeAttribute('aria-hidden')});
    if(progress().albumPending && host.isConnected && host.classList.contains('popup'))celebrate(host.parentElement);
  }
  layer.onclick=e=>{if(e.target===layer)close()};
  const siblings=[...host.children].filter(el=>!el.inert);
  siblings.forEach(el=>{el.inert=true;el.setAttribute('aria-hidden','true')});
  layer.append(child,dismiss);
  host.append(layer);
  return close;
}
function countrySize(pic){
  return /\/x(engl|scot|wale|nire)1p\./i.test(pic)?[437,270]:[536,331];
}
function showLinked(host,item,country=false,second=false){
  const [title,pic,voice,other,extra]=item;
  const [w,h]=country?countrySize(pic):item.slice(3);
  const box=scene(second?other:pic,w,h);
  box.style.width=Math.min(92,w/5.36)+'%';
  const close=inset(host,box,title);
  const listen=()=>audio(second?extra:voice);
  box.hit('Poslušaj '+title,[0,0,w,h],listen);
  const flip=country && other?()=>{
    close();
    showLinked(host,item,true,!second);
  }:null;
  bindCard(box,pic,flip,second);
  saveProgress('place:'+title);
  listen();
}
function showFacts(view,key,flip){
  const us=key==='xusoa1p';
  const folder=us?'B/B3US/FACTFILE/':'D/D3EU/FACTFILE/';
  const prefix=us?'FFUS1P':'FFUK1P';
  const [w,h,x,y,mw,mh]=us?[548,369,238,94,281,230]:[545,365,343,128,166,194];
  const box=scene(folder+prefix.toLowerCase()+'.dib',w,h);
  box.style.width='91%';
  const close=inset(view,box,'Naj…');
  bindAnthem(box,key,[24,68,210,111]);
  box.hit('Zapri seznam',us?[390,102,437,174]:[301,256,345,327],close);
  if(flip)box.hit('Razdalja',us?[456,115,524,179]:[215,266,274,329],()=>{close();flip()});
  let map;
  const labels=['Najdaljša reka','Največje mesto','Najvišja gora','Najvišja zgradba',us?'Največja država':'Največje jezero'];
  labels.forEach((name,i)=>{
    const top=111+i*46;
    box.hit(name,[25,top,221,top+46],()=>{
      map?.remove();
      map=scene(folder+prefix+(i+2)+'D.'+(!us&&i===4?'dib':'DIB'),mw,mh);
      map.style.cssText='position:absolute;pointer-events:none;left:'+100*x/w+'%;top:'+100*y/h+'%;width:'+100*mw/w+'%;aspect-ratio:'+mw+'/'+mh;
      box.append(map);
      audio(folder+prefix+(i+1)+'N.WAV');
    });
  });
}
function showCapital(view,row){
  const [city,...country]=row[0].split(', ');
  const box=card('capital-info');
  const title=button(city,()=>audio(row[3]));
  const link=button('Glavno mesto',()=>showLinked(box,details[367]));
  box.append(title,link,' države '+country.join(', '));
  inset(view,box,city);
  audio(row[3]);
}
function bindAnthem(view,key,area){
  const file=anthems[key];
  if(!file)return;
  const rect=area||interactions[key]?.find(row=>row[4]===file);
  const control=view.hit('Državna himna',rect||[36,87,120,128],async()=>{
    if(control.classList.contains('playing')){silence();return}
    control.classList.add('playing');
    control.setAttribute('aria-label','Ustavi himno');
    control.title='Ustavi himno';
    try{await audio(file)}
    finally{
      control.classList.remove('playing');
      control.setAttribute('aria-label','Državna himna');
      control.title='Državna himna';
    }
  },rect?'trumpet':'anthem-link');
  if(!rect){
    const original=scene('CPOPS/ATOE/XAUSR/XAUSR1p.dib',536,331);
    const horn=document.createElement('canvas');
    horn.width=51;
    horn.height=28;
    original.ready.then(()=>horn.getContext('2d').drawImage(original.firstChild,272,42,51,28,0,0,51,28));
    control.append(horn);
  }
  
}
function bindCard(view,path,flip,second=false) {
  const key=path.split('/').pop().split('.')[0].toLowerCase();
  const records=interactions[key]||[];
  const modes=distance[key];
  if(second&&modes) {
    const [left,vehicles]=modes;
    vehicles.forEach(([file,voice],index)=>{
      const y=65+index*78;
      view.hit(['Peš','Z letalom','Z avtom'][index],[left+12,y,left+91,y+67],()=>{
        audio(voice);
        view.animate(file,{sound:false,hold:true});
      });
    });
  }
  const seen=new Set();
  for(const [x,y,r,d,action] of records) {
    if(action===anthems[key])continue;
    const rect=[x,y,r,d];
    const hit=(label,fn)=>view.hit(label,rect,fn);
    if(second && action!=='flip' && modes && r>modes[0] && x<modes[0]+101)continue;
    if(action==='flip'){
      if(flip)hit(second?'Mesta':'Razdalja',flip);
    } else if(action.startsWith('post')){
      hit('Razglednica',()=>postcardsScreen({number:+action.slice(4),host:view}));
    } else if(action.startsWith('@')){
      hit(['Severno ledeno morje','Atlantski ocean','','Tihi ocean'][+action.slice(1)],()=>go('tv',{movie:+action.slice(1)}));
    } else if(/\.wav$/i.test(action)){
      const capital=notebook[2].find(row=>row[3]===action);
      if(capital){hit(capital[0],()=>showCapital(view,capital));continue}
      hit(/w\.wav$/i.test(action)?'Izgovori ime':'Predvajaj opis',()=>audio(action));
    } else {
      const country=countries.find(c=>c[1].toLowerCase().includes('/'+action+'/'));
      const item=country||details[action];
      if(!item || seen.has(rect.join()))continue;
      seen.add(rect.join());
      hit(item[0],()=>showLinked(view,item,!!country));
    }
  }
  if(key==='xusoa1p'||key==='xukin1p'){
    view.hit('Naj…',key==='xusoa1p'?[384,83,430,155]:[292,236,337,308],()=>showFacts(view,key,flip));
  } else bindAnthem(view,key);
  if(flip&&!records.some(a=>a[4]==='flip')) {
    const turn=view.hit('Obrni kartico',[428,264,514,313],flip,'turn-card');
    turn.textContent=second?'Mesta':'Razdalja';
  }
}

// The Slovenian CD has an animated Antarctic scene and narration, but no live footage.
function celebrate(view) {
  if(!view?.isConnected || !progress().albumPending || count()!==30)return;
  saveProgress('albumPending',false);
  view.querySelector('.popup')?.remove();
  const book=scene(pages[0][0],632,414);
  book.classList.add('reward');
  view.append(book);
  const open=()=>go('album',{page:0},route.screen!=='discovery');
  book.hit('Odpri poln album',[312,0,632,414],open);
  book.hit('Nadaljuj raziskovanje',[0,0,312,414],dismiss);
  const msg=button('Čestitke! Zbral si vseh 30 nalepk!',open,'reward-label');
  book.append(msg);
  let timer;
  function dismiss(){
    clearTimeout(timer);
    book.remove();
    silence();
    if(route.screen==='discovery')back();
  }
  audio('SBOOK/SB011S.WAV');
  book.animate(stickers[30].ani,{sound:false,hold:true}).then(done=>{
    if(done)book.stamp(stickers[30]);
  });
  timer=setTimeout(()=>{if(book.isConnected)dismiss()},8500);
}

function discoveryScreen(data) {
  const c=byId(data.id), tile=c.id.slice(0,2);
  const view=scene(tiles[tile][0],640,380);
  const bar=strip(c.title);
  const root=stage(view,bar);
  const reveal=()=>{
    if(!root.isConnected) return;
    view.cancel();
    const picture=scene(c.pic,536,331);
    picture.classList.add('popup');
    picture.hit('Poslušaj opis',[0,0,536,331],()=>audio(c.voice),'silent-hit');
    view.querySelector('.popup')?.remove();
    view.append(picture);
    let fresh=false;
    saveProgress('place:'+c.title);
    const replay=()=>{picture.remove();run()};
    bar.replaceChildren(button('‹ Zemljevid',leave),button('Poslušaj',()=>audio(c.voice)),button('Ponovi',replay));
    if(c.sticker>=0) {
      const s=stickers[c.sticker];
      fresh=!found(s);
      if(fresh) {
        saveProgress('sticker:'+c.id);
        if(count()===30)saveProgress('albumPending');
      }
      const show=()=>progress().albumPending?celebrate(view):go('album',{page:2+Math.floor(c.sticker/3),reveal:c.id},false);
      const [x,y]=c.album;
      picture.hit('Odpri nalepko v albumu',[x,y,x+56,y+63],show,'album-link');
      bar.append(button((fresh?'Nova nalepka! ':'✓ ')+ 'Album '+count()+'/30',show));
    }
    bindCard(picture,c.pic);
    if(!postPlaces.includes(c.title))bar.append(button('Razglednica',()=>go('postcards',{place:c.title})));
    data.open=true;
    const finalSticker=fresh && count()===30;
    audio(c.voice).then(()=>{
      if(finalSticker && picture.isConnected && !picture.querySelector('.inset')) celebrate(view);
    });
  };
  function leave() {
    if(history.at(-1)?.screen==='explore') back();
    else go('explore',{tile},false);
  }
  function run() {
    bar.replaceChildren(c.title,button('Odpri kartico',reveal),button('‹ Zemljevid',leave));
    if(c.ani) view.animate(c.ani).then(done=>{if(done)reveal()});
    else {
      audio(c.sound).then(()=>{
        if(root.isConnected && !view.querySelector('.popup'))reveal();
      });
    }
  }
  view.hit('Zapri kartico oziroma preskoči animacijo',[0,0,640,380],()=>{
    if(view.querySelector('.popup')) leave();
    else reveal();
  },'silent-hit');
  if(data.open) queueMicrotask(reveal);
  else run();
  return root;
}
function albumScreen(data) {
  const page=data.page??0;
  const [image,voice]=pages[page];
  const view=scene(image,632,414);
  view.classList.add('book');
  const p=progress(), total=count(p);
  const turn=i=>go('album',{page:i},false);
  swipe(view,dx=>{if(page+dx>=0)turn((page+dx)%pages.length)});
  const previous=button('‹ Prejšnja',()=>turn(page-1));
  previous.disabled=page===0;
  const next=button(page===0?'Odpri album ›':page===11?'Naslovnica':'Naslednja ›',()=>turn((page+1)%12));
  const bar=strip(previous,button('Vsebina',()=>turn(1)),(page+1)+' / 12',next,button('Poslušaj',()=>audio(voice)),'Nalepke '+total+' / 30');
  const root=overlay(view,bar);
  const guide=strip();
  view.after(guide);
  function showHint(s) {
    const tile=s.id.slice(0,2);
    guide.replaceChildren(s.title+' · '+areas[tile],button('Poišči na zemljevidu',()=>go('explore',{tile,seek:s.id})));
    audio(s.hint);
  }
  function showSticker(s) {
    guide.replaceChildren(s.title,button('Obišči znova',()=>go('explore',{tile:s.id.slice(0,2),seek:s.id})));
    view.animate(s.ani);
  }
  if(page>0) view.hit('Listaj nazaj',[36,366,97,411],()=>turn(page-1),'page-turn');
  if(page>0) view.hit('Listaj naprej',[529,366,590,411],()=>turn((page+1)%12),'page-turn');
  view.hit('Kazalo albuma',page<2?[584,0,632,43]:[0,0,35,43],()=>turn(1));
  chapters.forEach((name,i)=>{
    const x=page>=i+2?0:590;
    const y=43+i*36;
    const n=stickers.slice(i*3,i*3+3).filter(s=>found(s,p)).length;
    const tab=view.hit(name+' · '+n+'/3',[x,y,x+40,y+36],()=>turn(i+2));
    if(n===3) tab.classList.add('complete');
    if(page===1) view.hit(name,[320,56+i*32,580,87+i*32],()=>turn(i+2));
  });
  if(page===0) {
    view.hit('Odpri naslovnico',[311,2,581,410],()=>turn(1));
    const label=card('book-label');
    label.textContent=readProfile()?.name||'';
    view.append(label);
    guide.append(total===30?'Čestitke! Album je poln.':'Razišči svet in poišči 30 nalepk.',button('Na zemljevid',()=>go('map')));
    if(total===30) {
      saveProgress('albumPending',false);
      view.stamp(stickers[30]);
      view.animate(stickers[30].ani);
    }
  } else if(page===1) {
    const owner=card('owner');
    owner.textContent=readProfile()?.name||'';
    view.append(owner);
    guide.append('Izberi poglavje ali zavihek ob robu albuma.');
  } else {
    guide.append('Za namig klikni obris. Zbrane nalepke lahko oživiš.');
    const start=(page-2)*3;
    for(const s of stickers.slice(start,start+3)) {
      const owned=found(s,p);
      if(owned) {
        view.stamp(s);
        if(data.reveal===s.id) showSticker(s);
      }
      view.hit(s.title+(owned?' · oživi':' · namig'),s.rect,()=>owned?showSticker(s):showHint(s));
    }
  }
  if(!data.reveal) audio(voice);
  return root;
}

function countryScreen({i,second=false,capital}) {
  const [title,pic,voice,other,extra]=countries[i];
  const view=scene(second?other:pic,...countrySize(pic));
  saveProgress('place:'+title);
  const listen=()=>audio(second?extra:voice);
  if(capital)audio(capital);
  else if(!second || !distance[pic.split('/').pop().split('.')[0].toLowerCase()])listen();
  const bar=strip(title,button('Poslušaj',listen),button('Razglednica',()=>go('postcards',{place:title})));
  if(other) {
    const flip=()=>go('country',{i,second:!second},false);
    bar.append(button(second?'Prva stran':'Druga stran',flip));
    view.hit('Poslušaj opis',[0,0,536,331],listen);
    bindCard(view,pic,flip,second);
  } else {
    view.hit('Poslušaj opis',[0,0,...countrySize(pic)],listen);
    bindCard(view,pic);
  }
  return overlay(view,bar);
}

function tvScreen(data) {
  if(data.channel!==undefined)return television(data.channel);
  const n=data.movie??0;
  const [name,key]=[['Severno ledeno morje','arctio'],['Atlantski ocean','atlano'],['Indijski ocean','indiao'],['Tihi ocean','pacifo'],['Vesolje','spacem']][n];
  const file=clips[key+'1v'];
  const pic='MOVIES/'+key.toUpperCase()+'1X.DIB';
  const view=scene(pic,640,380);
  const play=()=>view.animate(file,{hold:true});
  if(data.tile) {
    const background=scene(tiles[data.tile][0],640,380);
    background.hit('Zapri film',[0,0,640,380],back,'silent-hit');
    view.classList.add('movie');
    background.append(view);
    view.hit('Predvajaj znova',[52,24,588,355],play,'silent-hit');
    play();
    return stage(background,strip(name,button('Ponovi film',play),button('Zapri',back)));
  }
  play();
  return stage(view,strip(name,button('Ponovi film',play),button('Naslednji film ›',()=>go('tv',{movie:(n+1)%5},false))));
}

function loginScreen({step=1}) {
  const view=scene('LOGIN/LOGIN'+step+'P.DIB',481,step===3?399:402);
  view.classList.add('login-book');
  const loginStage=bar=>{
    const base=scene('TITLE/titl2m.dib',640,460);
    base.append(view);
    return stage(base,bar,false);
  };
  const move=step=>go('login',{step},false);
  if(step===1) {
    view.hit('Odpri naslovnico',[230,0,480,370],()=>move(2));
    view.animate(clips.login1a);
    return stage(view,strip(button('Odpri potni list',()=>move(2))),false);
  }
  const editing=step===2;
  if(players().length){
    const cancel=button('×',()=>go('players',{},false),'dismiss');
    cancel.setAttribute('aria-label','Nazaj na izbiro igralca');
    view.append(cancel);
  }
  const form=document.createElement('form');
  form.className='identity';
  const face=view.hit('Izberi obraz',[317,74,395,172],()=>cycle(1));
  face.disabled=!editing;
  function cycle(delta) {
    selectedFace=(selectedFace+delta+23)%24+1;
    face.replaceChildren(art('LOGIN/FACE'+String(selectedFace).padStart(4,'0')+'.DIB','face-art'));
  }
  cycle(0);
  for(const [field,label,y,max] of [['name','Ime',17,20],['age','Starost',34.5,2],['address','Naslov',52.5,50]]) {
    const input=document.createElement('input');
    input.name=field;
    input.setAttribute('aria-label',label);
    input.value=loginDraft[field]||'';
    input.maxLength=max;
    input.required=field!=='address';
    input.readOnly=!editing;
    input.style.top=y+'%';
    if(field==='age') input.inputMode='numeric';
    input.enterKeyHint=field==='address'?'done':'next';
    input.onkeydown=e=>{
      if(e.key!=='Enter'||e.isComposing||!editing)return;
      if(input.nextElementSibling?.matches('input')){
        e.preventDefault();
        input.nextElementSibling.focus();
      }
    };
    form.append(input);
  }
  view.append(form);
  if(editing) {
    view.animate(clips.login1a);
    view.hit('Prejšnji obraz',[407,83,455,125],()=>cycle(-1),'portrait-up');
    view.hit('Naslednji obraz',[407,125,455,167],()=>cycle(1),'portrait-down');
    const confirm=document.createElement('button');
    confirm.type='submit';
    confirm.className='passport-confirm';
    confirm.textContent='Potrdi';
    form.append(confirm);
    form.noValidate=true;
    form.onsubmit=e=>{
      e.preventDefault();
      const missing=form.querySelector('input:required:invalid') ||
        [...form.querySelectorAll('input:required')].find(input=>!input.value.trim());
      if(missing){
        missing.focus();
        return toast('Vpiši ime in starost.');
      }
      loginDraft=Object.fromEntries(new FormData(form));
      loginDraft.face=selectedFace;
      move(3);
    };
    view.hit('Novi potni list',[285,274,430,310],()=>{form.reset();loginDraft={};selectedFace=1;cycle(0)});
    return loginStage(null);
  }
  view.animate(clips.login3a,{sound:false});
  const enter=()=>{
    history=[];
    writeProfile({...loginDraft,id:playerId(),created:new Date().toISOString()});
    go('bedroom',{room:0,welcome:true},false);
    audio('LOGIN/LOGIN4S.WAV');
  };
  view.hit('Veljaven potni list',[303,213,431,312],enter);
  const ok=button('Vstopi v mojo sobo',enter,'enter-room');
  view.append(ok);
  return loginStage(strip(button('Popravi',()=>move(2))));
}

function suitcaseScreen() {
  const view=scene('OPTIONS/SUIT1P.DIB',530,396);
  for(const [label,target,box,n] of [
    ['Raziskovanja','map',[115,34,205,121]],['Potovanja','journeys',[206,39,300,125]],
    ['Razglednice','postcards',[301,38,392,124]],['Album','album',[393,79,470,232]],
    ['Pokaži mi','showme',[47,143,190,251],1],['Kako se znajdeš','memory',[195,141,294,245]],
    ['Kako raziskuješ','draw',[295,143,396,254]],['Možnosti','options',[282,284,390,366],4],
    ['Izhod','players',[410,282,484,367],5]
  ]) {
    const b=view.hit(label,box,target==='players'?showPlayerSelection:()=>go(target));
    if(n) b.onpointerenter=e=>e.pointerType!=='touch'&&view.animate('OPTIONS/SUIT1P'+n+'A.ANI',{sound:false});
  }
  view.hit('Natisni',[52,285,136,365],()=>window.print());
  view.hit('Skopiraj napredek',[163,282,255,365],async()=>{
    try {
      await navigator.clipboard.writeText('Nalepke '+count()+'/30 · Potovanja '+completed()+'/19');
      toast('Napredek je kopiran.');
    } catch {toast('Brskalnik ni dovolil kopiranja.')}
  });
  return overlay(view,strip(button('Potni list',()=>go('passport')),button('Moja soba',()=>go('bedroom'))));
}

const sections=['Od A do Ž','Države in celine','Glavna mesta','Znameniti kraji','Reke, jezera in morja','Naravni čudeži','Rastline in živali','Ameriške države','Kaj to pomeni?'];
const notebooks=['ATZ','COU','CAP','FAM','RVR','NTR','PLA','STA','WHA'];
const fold=s=>s.toLocaleLowerCase('sl').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function indexScreen(){
  const view=scene('INDEX/NDMNUK1P.DIB',327,410);
  view.classList.add('notebook');
  const open=section=>go('index-detail',{section});
  for(const [row,section] of [0,1,2,3,4,5,6,8].entries()){
    const top=row===7?354:119+row*31;
    view.hit(sections[section],[23,top,280,top+30],()=>open(section),'index-line');
  }
  view.hit('Zapri kazalo',[276,7,320,54],back);
  return stage(view,strip(button('Ameriške države',()=>open(7)),button('Zapri kazalo',back)));
}
function indexDetailScreen(data){
  const {section}=data;
  const view=scene('INDEX/ND'+notebooks[section]+'1P.DIB',327,410);
  view.classList.add('notebook');
  const home=()=>history.at(-1)?.screen==='index'?back():go('index',{},false);
  view.hit('Nazaj na kazalo',[111,325,176,393],home);
  view.hit('Zavihek',[276,7,320,54],home);
  const input=document.createElement('input');
  input.className='book-search';
  input.setAttribute('aria-label','Vtipkaj besedo');
  input.value=data.query||'';
  const list=card('book-results');
  view.append(input,list);
  function open([title,kind,key,sound]){
    data.scroll=list.scrollTop;
    if(kind==='country'||kind==='capital'){
      const i=countries.findIndex(c=>c[1].split('/').pop().toLowerCase()===key+'1p.dib'||c[1].split('/').at(-2).toLowerCase()===key);
      if(i>=0)return go('country',{i,capital:sound});
    }
    if(kind==='discovery')return go('discovery',{id:key});
    if(kind==='definition'){
      const [,pic,voice,w,h]=details[key];
      const box=scene(pic,w,h);
      box.style.width='94%';
      inset(view,box,title);
      box.hit('Ponovi razlago',[0,0,w,h],()=>audio(voice));
      audio(voice);
      return;
    }
    go('explore',{tile:key,physical:true,indexTitle:title});
  }
  function filter(){
    data.query=input.value;
    const q=fold(input.value);
    const matches=notebook[section].filter(([title])=>fold(title).includes(q));
    if(q)matches.sort(([a],[b])=>Number(fold(b).startsWith(q))-Number(fold(a).startsWith(q)));
    list.replaceChildren(...matches.map(entry=>button(entry[0],()=>open(entry),'book-entry')));
    if(!matches.length)list.textContent='Ni zadetkov.';
    list.scrollTop=0;
  }
  input.oninput=filter;
  const start=()=>list.querySelector('button')?.click();
  input.onkeydown=e=>{if(e.key==='Enter')start();if(e.key==='ArrowDown')list.firstElementChild?.focus()};
  view.hit('Začni',[250,101,300,139],start);
  view.hit('Pomakni gor',[253,156,296,187],()=>list.scrollBy(0,-list.clientHeight*.85));
  view.hit('Pomakni dol',[253,296,296,326],()=>list.scrollBy(0,list.clientHeight*.85));
  view.hit('Premakni seznam',[253,187,296,296],e=>{
    list.scrollTop=(list.scrollHeight-list.clientHeight)*e.offsetY/e.currentTarget.clientHeight;
  });
  filter();
  queueMicrotask(()=>{list.scrollTop=data.scroll||0});
  return stage(view,strip(button('Nazaj na kazalo',home),sections[section]));
}
function showmeScreen() { const root = shell("OPTIONS/SUIT1P.DIB", "Pokaži mi", true); const p = progress(); const panel = card("card detail-card"); panel.innerHTML = `<h2>Tvoj napredek</h2><p>Obiskani kraji: <b>${Object.keys(p).filter(x => x.startsWith("place:")).length}</b></p><p>Končana potovanja: <b>${Object.keys(p).filter(x => x.startsWith("journey:") && p[x] >= 2).length}</b></p><p>Nalepke v albumu: <b>${count(p)} / 30</b></p><p class="muted">Tukaj lahko vedno vidiš, kaj si že raziskal/a.</p>`; root.append(panel); return root; }
function optionsScreen() { const root = shell("OPTIONS/SCOP1P.DIB", "Možnosti", true); const panel = card("card detail-card"); panel.innerHTML = `<h2>Nastavitve</h2><p>Zvoki in navigacija delujejo prek brskalnika.</p><button class="primary-button">🔊 Preizkusi zvok</button><hr><button class="tiny-button">Izbriši lokalni profil in napredek</button>`; panel.querySelector(".primary-button").onclick = () => audio("NAV/NSPLAC1S.WAV"); panel.querySelector(".tiny-button").onclick = () => { if (confirm("Izbrišem profil in napredek?")) { localStorage.setItem("mfawe-players",JSON.stringify(players().filter(p=>p.profile.id!==readProfile()?.id))); localStorage.removeItem("mfawe-profile"); localStorage.removeItem("mfawe-progress"); history = []; route = { screen: "title", data: {} }; render(); } }; root.append(panel); return root; }




function escaped(value) {
  const el=document.createElement('span');
  el.textContent=value;
  return el.innerHTML.replaceAll('"','&quot;');
}
function television(channel){
  const dir='BEDROOM/BED3/TV/';
  const view=scene(dir+'TVCU1M.DIB',640,460);
  const names=['Severno ledeno morje','Atlantski ocean','Indijski ocean','Tihi ocean','Vesolje'];
  const bar=strip();
  function tune(i){
    channel=i;
    const play=()=>tune(i);
    bar.replaceChildren(names[i],button('Ponovi film',play),button('Naslednji film ›',()=>tune((i+1)%5)),button('V sobo',back));
    view.animate(dir+(i?'TVCU1M'+(i+1)+'V.ANI':'Tvcu1m1v.ani'),{hold:true});
  }
  names.forEach((name,i)=>view.hit(name,[32,198+i*40,227,237+i*40],()=>tune(i)));
  view.hit('Vizitka',[30,400,225,451],()=>view.animate(dir+'TVCU1M6V.ANI',{offset:[228,0]}).then(done=>{if(done)tune(channel)}));
  view.hit('Predvajaj',[337,345,399,389],()=>tune(channel));
  view.hit('Prejšnja oddaja',[400,345,457,389],()=>tune((channel+4)%5));
  view.hit('Ugasni televizijo',[247,389,312,455],back);
  view.hit('Kovček',[500,382,565,451],()=>go('suitcase'));
  view.hit('Naslednja oddaja',[245,60,555,337],()=>tune((channel+1)%5));
  queueMicrotask(()=>tune(channel));
  return stage(view,bar,false);
}
const postPlaces=['Ayers Rock, Avstralija','Kolosej, Italija','Mount Everest, Nepal','San Francisco, ZDA','Zlati paviljon, Japonska','Kitajski zid','Machu Picchu, Peru','Montreal, Kanada','Sfinga, Egipt','Bela hiša, ZDA'];
const digits=n=>String(n).padStart(2,'0');
const postFile=(n,rear)=>rear?'POST/POST'+digits(n)+'2P.DIB':'POST/post'+digits(n)+'1p.dib';
function pinMail(view){
  const mail=progress().mail||[];
  mail.slice(-10).reverse().forEach(({number},i)=>{
    const x=48+i%5*60,y=46+Math.floor(i/5)*99;
    const pin=view.hit('Preberi · '+postPlaces[number-1],[x,y,x+64,y+58],()=>postcardsScreen({letter:mail.length-1-i,host:view}));
    pin.append(scene('POST/POST'+digits(number)+(i%2+2)+'D.DIB',77,68));
  });
}
function postcardsScreen(data){
  const saved=progress(),mail=saved.mail||[],letter=mail[data.letter];
  const n=letter?.number||data.number||postPlaces.indexOf(data.place)+1;
  const home=()=>go('bedroom',{room:3},false);
  const list=()=>go('postcards',{board:true},false);
  const write=()=>go('postcards',{choose:true},false);
  if(!n && (data.choose||data.place)){
    const sheet=card('post-selection');
    const heading=document.createElement('h2');
    heading.textContent='Izberi sliko za novo razglednico';
    sheet.append(heading);
    postPlaces.forEach((place,i)=>{
      const option=button('',()=>go('postcards',{number:i+1},false),'post-choice');
      option.append(scene(postFile(i+1,false),424,284),place);
      sheet.append(option);
    });
    return stage(sheet,strip(button('Prejete razglednice',list),button('Nazaj',back)),false);
  }
  if(!n){
    const board=scene('BEDROOM/BED4/BDRM4M.DIB',640,460);
    board.ready.then(()=>{
      // Enlarge the corkboard, replacing the overlapping mobile and calendar
      // with unobstructed sections of the same wooden frame.
      const source=board.firstChild;
      const ctx=board.children[1].getContext('2d');
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(source,33,20,320,240,0,0,640,460);
      ctx.save();
      ctx.translate(640,0);
      ctx.scale(-1,1);
      ctx.drawImage(source,33,76,45,54,0,106,90,105);
      ctx.drawImage(source,33,198,45,62,0,341,90,119);
      ctx.restore();
    });
    const start=data.start||0;
    const entries=mail.map(({number},index)=>({number,index})).reverse();
    entries.slice(start,start+12).forEach(({number,index},i)=>{
      const x=34+i%4*148,y=64+Math.floor(i/4)*118;
      const pin=board.hit(postPlaces[number-1]+' · '+(index+1),[x,y,x+128,y+86],
        ()=>postcardsScreen({letter:index,host:board}),'board-pin');
      pin.append(scene(postFile(number,false),424,284));
    });
    function control(label,box,action){
      board.hit(label,box,action,'board-control').textContent=label;
    }
    control('Nazaj',[26,19,104,48],back);
    control('Napiši razglednico',[215,396,425,431],write);
    if(start)control('‹',[28,396,75,431],()=>go('postcards',{board:true,start:start-12},false));
    if(start+12<entries.length)control('›',[565,396,612,431],()=>go('postcards',{board:true,start:start+12},false));
    return stage(board,null,false);
  }
  const key='draft:'+n;
  const fields=[
    ['to','Dragi',81,41,106],
    ...['Prva','Druga','Tretja','Četrta','Peta'].map((name,i)=>['line'+(i+1),name+' vrstica',20,69+i*28,167]),
    ['from','Pošilja',83,212,104],['address','Naslov',221,125,181],
    ['town','Kraj',221,153,181],['country','Država',221,181,181]
  ];
  const pen=document.createElement('canvas').getContext('2d');
  const draft=letter||saved[key]||Object.fromEntries(fields.map(([k])=>[k,saved['post:'+digits(n)+':'+k]??(k==='from'?readProfile()?.name||'':'')]));
  const frame=card('mail-paper');
  function send(){
    if(!['to','address','line1','line2','line3','line4','line5'].some(k=>draft[k]?.trim())){toast('Napiši sporočilo ali ime prejemnika.');return}
    const state=progress();
    state.mail=[...(state.mail||[]),{...draft,number:n}];
    state[key]={from:readProfile()?.name||''};
    localStorage.setItem('mfawe-progress',JSON.stringify(state));
    if(data.host)data.host.querySelector('.inset > .dismiss')?.click();
    else home();
    toast('Razglednica je prispela na oglasno desko!');
  }
  function show(rear){
    const image=scene(postFile(n,rear),424,284);
    image.hit('Obrni sliko',rear?[386,242,424,284]:[0,0,424,284],()=>show(!rear));
    if(rear)for(const [k,name,x,y,width] of fields){
      const input=document.createElement('input');
      input.className='postal-field';
      input.setAttribute('aria-label',name);
      input.style.cssText='left:'+x/4.24+'%;top:'+y/2.84+'%;width:'+width/4.24+'%';
      input.value=draft[k]||'';
      input.readOnly=!!letter;
      input.maxLength=Math.floor(width/6);
      function fit(){
        pen.font='100px "Chalkboard SE","Comic Sans MS",Georgia,serif';
        const length=pen.measureText(input.value).width;
        input.style.fontSize=Math.min(3.9,(width/4.24-.95)*100/(length||1))+'cqw';
      }
      fit();
      input.oninput=()=>{fit();draft[k]=input.value;saveProgress(key,draft)};
      input.enterKeyHint=k==='country'?'done':'next';
      input.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing){
          if(input.nextElementSibling?.matches('input'))input.nextElementSibling.focus();
          else input.blur();
        }
      };
      image.append(input);
    }
    frame.replaceChildren(image);
    if(rear&&!letter){
      const stamp=image.hit('Pošlji',[339,19,412,101],send,'send-post');
      const globe=scene('TITLE/titl2m.dib',640,480);
      const icon=document.createElement('canvas');
      icon.width=146;icon.height=144;
      globe.ready.then(()=>icon.getContext('2d').drawImage(globe.firstChild,224,112,198,201,0,0,146,144));
      stamp.append(icon,'Pošlji v sobo');
    }
  }
  show(!!letter);
  if(data.host)return inset(data.host,frame,'razglednico');
  const root=backdrop();
  const host=root.firstChild;
  host.hit('Zapri razglednico',[0,0,640,460],back,'silent-hit');
  frame.classList.add('mail-standalone');
  host.append(frame);
  return root;
}
const desk='BEDROOM/BED2/';
function activitiesScreen(){
  const view=scene(desk+'ACTI1M.DIB',640,460);
  view.hit('V sobo',[0,0,640,460],()=>go('bedroom',{room:1},false),'silent-hit');
  for(const [name,target,box] of [['Ali se ujemata?','memory',[18,79,300,296]],['Naredi sliko','draw',[335,50,612,261]],['Lov na zaklad','treasure',[135,302,468,438]]]){
    view.hit(name,box,()=>go(target));

  }
  queueMicrotask(()=>audio(desk+'ACTI1M1N.WAV'));
  return stage(view,null,false);
}
function mini(view,dir,guide){
  const help=()=>{
    if(view.querySelector('.tour'))return;
    const movie=scene(dir+(guide==='memsm1'?'memsm1p.dib':guide+'P.DIB'),638,458);
    movie.classList.add('tour');
    const end=()=>{movie.remove();silence()};
    movie.hit('Končaj prikaz',[0,0,638,458],end);
    view.append(movie);
    movie.animate(dir+guide.toUpperCase()+'A.ANI').then(done=>{if(done)end()});
  };
  const exit=()=>go('activities',{},false);
  for(const [i,rect] of [[0,[0,0,39,460]],[1,[596,0,640,460]],[2,[39,443,596,460]]]){
    view.hit('Zapri igro '+(i+1),rect,exit,'silent-hit');
  }
  const trains={memsm1:[[521,31,585,87]],PAPSM1:[[86,16,155,78],[474,16,543,78]],THTSM1:[[197,9,258,58]]};
  trains[guide].forEach((rect,i)=>view.hit(i?'Navodila · desni vlak':'Navodila',rect,help));
  return stage(view,null,false);
}
function piece(view,path,x,y,w,h,sourceW=w,sourceH=h){
  const item=scene(path,sourceW,sourceH);
  item.classList.add('piece');
  item.style.cssText='left:'+x/6.4+'%;top:'+y/4.6+'%;width:'+w/6.4+'%;height:'+h/4.6+'%';
  view.append(item);
  return item;
}
const pauseGame=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function memoryScreen(){
  const dir=desk+'MEMM/',view=scene(dir+'memsm1p.dib',638,458);
  const items='TELE SUBM AERO LAMP CHAR PCAR BOAT SHOE BOOK CASE TRAN GLOB'.split(' ');
  const deck=items.map((_,i)=>i);
  const won=new Set();
  let left,right,locked=false,shown=[],next=[];
  piece(view,dir+'CARD2.DIB',81,191,144,235);
  piece(view,dir+'CARD2.DIB',238,180,144,235);
  // Load each face once, so a slow request cannot change the card after a click.
  const faces=items.map(name=>piece(view,dir+name+'0001.DIB',255,206,110,110));
  faces.forEach(f=>f.hidden=true);
  const paused=()=>view.querySelector('.tour');
  function cycle(){
    if(!next.length){
      next=deck.filter(v=>v!==left).sort(()=>Math.random()-.5).slice(0,4);
      next.splice(1+Math.floor(Math.random()*3),0,left);
    }
    if(right!==undefined)faces[right].hidden=true;
    right=next.shift();
    faces[right].hidden=false;
    faces[right].animateFlip?.cancel();
    faces[right].animateFlip=Element.prototype.animate.call(faces[right],
      [{transform:'perspective(45cqw) rotateX(-88deg)'},{transform:'perspective(45cqw) rotateX(0)'}],
      {duration:185,easing:'ease-out'});
  }
  function deal(){
    shown.forEach(el=>el.remove());
    const pool=deck.filter(i=>!won.has(i));
    left=pool[Math.floor(Math.random()*pool.length)];
    shown=[piece(view,dir+items[left]+'0006.DIB',98,217,110,110),
      piece(view,dir+'labl00'+digits(left+1)+'.dib',98,350,110,30)];
    next=[];
    cycle();
    locked=false;
  }
  async function stop(){
    if(locked||paused())return;
    locked=true;
    const correct=left===right;
    audio(dir+(correct?'MMPING1S':'MMGRON1S')+'.WAV');
    for(let i=2;i<=6;i++){
      await pauseGame(100);
      if(!view.isConnected)return;
      shown.push(piece(view,dir+items[right]+'000'+i+'.DIB',255,206,110,110));
    }
    shown.push(piece(view,dir+'labl00'+digits(right+1)+'.dib',255,339,110,30));
    if(correct){
      piece(view,dir+'Pic'+(left+1)+'.dib',405,179+won.size*31,157,31,157,35);
      won.add(left);
    }
    await pauseGame(670);
    if(!view.isConnected)return;
    if(won.size===4){
      saveProgress('memory');
      if(!paused())audio(dir+'MMWELD1N.WAV');
      return;
    }
    if(correct)deal();
    else {shown.splice(2).forEach(el=>el.remove());cycle();locked=false}
  }
  deal();
  const timer=setInterval(()=>{
    if(!view.isConnected||won.size===4){clearInterval(timer);return}
    if(!locked&&!paused())cycle();
  },1100);
  view.hit('Ustavi sliko',[238,180,382,415],stop);
  view.hit('Nova igra',[399,331,569,370],render);
  view.hit('Kovček',[514,391,584,444],()=>go('activities',{},false));
  return mini(view,dir,'memsm1');
}
function drawScreen(){
  const dir=desk+'PAP/',view=scene(dir+'PAP00000.DIB',640,460);
  const model=progress().picture||{bg:1,cells:Array(9).fill(0)};
  const msg=card('hint');
  let reels=[1,5,9,13],selected=1,pulling=false;
  const names='kača vesoljček slon hiša kamela raketa žirafa ura kaktus vesoljec drevo tovornjak palma zastava koča avto'.split(' ');
  function paint(){
    view.querySelectorAll(':scope > .piece,:scope > .hit:not([aria-label^=Navodila])').forEach(el=>el.remove());
    piece(view,dir+'TOP000'+model.bg+'.DIB',103,81,187,187);
    piece(view,dir+'SIDE000'+model.bg+'.DIB',340,81,188,188);
    for(let i=0;i<9;i++){
      const x=i%3*63,y=Math.floor(i/3)*63,id=model.cells[i];
      if(id){
        piece(view,dir+'PAP100'+digits(id)+'.DIB',107+x,85+y,55,55);
        piece(view,dir+'PAP200'+digits(id)+'.DIB',340+x,42+y,63,103);
      }
      view.hit('Polje '+(i+1),[103+x,81+y,166+x,144+y],()=>{
        model.cells[i]=model.cells[i]===selected?0:selected;
        saveProgress('picture',model);saveProgress('draw');audio(dir+'PPPLOT1S.WAV');paint();
      });
    }
    reels.forEach((id,i)=>{
      const x=73+i*62;
      piece(view,dir+'PAP100'+digits(id)+'.DIB',x,316,55,55);
      view.hit(names[id-1],[x,316,x+55,371],()=>{selected=id;paint()},id===selected?'marked':'');
      view.hit('Zamenjaj predmet '+(i+1),[x,374,x+55,401],()=>{
        reels[i]=i*4+1+id%4;selected=reels[i];audio(dir+'PPPING1S.WAV');paint();
      });
    });
    const handle=piece(view,dir+'HNDL0001.DIB',321,274,33,102);
    view.hit('Ročica',[318,267,367,389],async()=>{
      if(pulling)return;
      pulling=true;
      audio(dir+'MMLEVER.WAV');
      let last=handle;
      for(const index of [2,3,4,5,4,3,2,1]){
        const frame=piece(view,dir+'HNDL000'+index+'.DIB',321,274,33,102);
        await frame.ready;
        last.remove();last=frame;
        if(index===5){
          reels=reels.map((v,i)=>i*4+1+(v+Math.floor(Math.random()*3))%4);
          selected=reels[0];
        }
        await pauseGame(65);
        if(!view.isConnected)return;
      }
      pulling=false;
      paint();
    });
    view.hit('Novo ozadje',[371,317,517,341],()=>{model.bg=model.bg%4+1;saveProgress('picture',model);paint()});
    view.hit('Od začetka',[372,342,518,372],reset);
    view.hit('Kovček',[515,357,579,409],()=>go('activities',{},false));
    msg.textContent=selected?'Klikni na načrt · '+names[selected-1]:'Izberi predmet in klikni na načrt.';
  }
  function reset(){model.cells.fill(0);selected=0;saveProgress('picture',model);paint()}
  paint();
  return mini(view,dir,'PAPSM1');
}
function treasureScreen(){
  const dir=desk+'TREASURE/',view=scene(dir+'THBG1M.DIB',640,460);
  const msg=card('hint'),directions={Sever:[0,-1,'S'],Jug:[0,1,'J'],Vzhod:[1,0,'V'],Zahod:[-1,0,'Z']};
  const islands=['.#....','...#.#','.#.#..','......','##.#..','...#.#'];
  const plan=[];
  let x=0,y=0,dirName='',busy=false,boat,won=false;
  function position(){
    boat?.remove();
    boat=piece(view,dir+'THDT0001.DIB',160+x*61,32+y*61,94,76,106,85);
    boat.style.transition='left .25s,top .25s';
  }
  function showPlan(){
    view.querySelectorAll('.command').forEach(el=>el.remove());
    plan.forEach(([d,n],i)=>{
      const top=225+i*34;
      view.hit('Izbriši ukaz '+(i+1),[82,top,181,top+32],()=>{
        if(!busy){plan.splice(i,1);showPlan()}
      },'command').textContent=d+' '+n;
    });
    msg.textContent=dirName?'Koliko polj?':plan.length?'Dodaj smer ali klikni Zdaj.':'Izberi smer na kompasu in število polj.';
  }
  for(const [d,[dx,dy,label]] of Object.entries(directions)){
    const a=132+dx*35,b=88+dy*35;
    view.hit(d,[a-18,b-18,a+18,b+18],()=>{if(!busy&&!won){dirName=d;showPlan()}},'compass').textContent=label;
  }
  for(let i=0;i<6;i++){
    const a=80+i%3*35,b=143+Math.floor(i/3)*35;
    view.hit(i===5?'Briši':String(i+1),[a,b,a+32,b+31],()=>{
      if(busy||won)return;
      if(i===5){if(!dirName)plan.pop();dirName=''}
      else if(dirName&&plan.length<4){plan.push([dirName,i+1]);dirName=''}
      else {msg.textContent=plan.length===4?'Klikni Zdaj.':'Najprej izberi smer.';return}
      showPlan();
    },'steps').textContent=i===5?'✱':i+1;
  }
  piece(view,dir+'SPOT0001.DIB',460,391,27,21);
  const obstacles=[{x:2,y:2,type:'M',frames:13,name:'Krokodil'},{x:5,y:3,type:'W',frames:8,name:'Vrtinec'}];
  let tick=0;
  function animateObstacles(){
    for(const o of obstacles){
      const frame=piece(view,dir+'THI'+o.type+'00'+digits(1+tick%o.frames)+'.DIB',200+o.x*61,53+o.y*61,60,54);
      frame.title=o.name;
      frame.setAttribute('role','img');
      frame.setAttribute('aria-label',o.name);
      const old=o.frame;
      frame.ready.then(()=>old?.remove());
      o.frame=frame;
    }
    tick++;
  }
  animateObstacles();
  const timer=setInterval(()=>{
    if(!view.isConnected||won){clearInterval(timer);return}
    if(!view.querySelector('.tour'))animateObstacles();
  },220);
  position();showPlan();
  async function sail(){
    if(!plan.length||busy||won)return;
    busy=true;
    for(const [d,n] of plan){
      const [dx,dy]=directions[d];
      msg.textContent=d+' '+n;
      audio(dir+'THCHUG.WAV');
      for(let j=0;j<n;j++){
        await pauseGame(420);
        if(!view.isConnected)return;
        if(islands[y+dy]?.[x+dx]!=='.'){
          audio(dir+'THSINK.WAV');msg.textContent='Nasedel si! Poskusi znova.';
          await pauseGame(900);if(view.isConnected)render();return;
        }
        x+=dx;y+=dy;
        boat.style.left=(160+x*61)/6.4+'%';boat.style.top=(32+y*61)/4.6+'%';
        const obstacle=obstacles.find(o=>o.x===x && o.y===y);
        if(obstacle){
          clearInterval(timer);
          obstacle.frame.remove();
          boat.remove();
          audio(dir+(obstacle.type==='M'?'THMONST':'THWHIRL')+'.WAV');
          const count=obstacle.type==='M'?12:13;
          let last;
          for(let index=1;index<=count;index++){
            const frame=piece(view,dir+'THE'+obstacle.type+'00'+digits(index)+'.DIB',166+x*61,30+y*61,107,88);
            await frame.ready;
            last?.remove();last=frame;
            await pauseGame(135);
            if(!view.isConnected)return;
          }
          render();return;
        }
        if(x===4&&y===5){
          won=true;saveProgress('treasure');msg.textContent='Našel si zaklad!';
          audio(dir+'THWELL1N.WAV');
          piece(view,dir+'THBA0001.DIB',308,177,138,110);
          return;
        }
      }
    }
    busy=false;plan.length=0;dirName='';showPlan();
  }
  view.hit('Zdaj',[81,361,183,394],sail,'steps').textContent='Zdaj';
  view.hit('Začni znova',[74,406,188,439],render,'steps').textContent='Nova igra';
  view.hit('Kovček',[510,10,575,52],()=>go('activities',{},false));
  return mini(view,dir,'THTSM1');
}
function flagsScreen(data){
  data.quiz??=true;
  const list=countries.flatMap(([name,pic],i)=>{
    const code=pic.split('/').at(-2).slice(1).toLowerCase();
    const file=flags[code==='sout'?'souk':code];
    return file?[{name,file,i}]:[];
  }).sort((a,b)=>a.name.localeCompare(b.name,'sl'));
  const view=scene(desk+'FLGPOST/AZPOST1P.DIB',565,413);
  view.hit('Kovček',[499,3,565,56],()=>go('suitcase'));
  const panel=card('flag-sheet'),bar=strip();
  view.append(panel);
  const grid=card('flag-grid-new');
  const message=card('flag-message');
  message.setAttribute('role','status');
  const change=quiz=>go('flags',{quiz},false);
  const toggle=button(data.quiz?'Iskalnik držav':'Kviz z zastavami',()=>change(!data.quiz));
  const leave=button('V sobo',back);
  // All original DIBs have the printed country name below the flag.
  // Limit the canvas itself to the flag so labels cannot leak into a round.
  function tile(entry,label,action){
    const b=button('',action,'flag-tile');
    b.setAttribute('aria-label',label);
    b.append(scene(entry.file,101,56));
    grid.append(b);
    return b;
  }
  if(!data.quiz){
    const input=document.createElement('input');
    input.type='search';
    input.setAttribute('aria-label','Poišči državo');
    input.placeholder='Vpiši ime države …';
    input.value=data.query||'';
    const prev=button('‹',()=>show(data.start-12)),next=button('›',()=>show(data.start+12));
    const normalize=fold;
    function show(start){
      data.query=input.value;
      const result=list.filter(c=>normalize(c.name).includes(normalize(data.query)));
      data.start=Math.max(0,start);
      prev.disabled=!start;
      next.disabled=start+12>=result.length;
      grid.replaceChildren();
      message.textContent=result.length?(start+1)+'–'+Math.min(start+12,result.length)+' / '+result.length:'Ni zadetkov.';
      for(const entry of result.slice(start,start+12)){
        tile(entry,entry.name,()=>go('country',{i:entry.i})).append(entry.name);
      }
    }
    input.oninput=()=>show(0);
    input.onkeydown=e=>{if(e.key==='Enter')grid.firstChild?.click()};
    panel.append(input,grid);
    bar.append(prev,message,next,toggle,leave);
    show(data.start||0);
  }else{
    panel.classList.add('quiz');
    const question=card('flag-question');
    panel.append(question,grid,message);
    const score=card('flag-score');
    const next=button('Naprej',round);
    bar.append(score,next,toggle,leave);
    data.pool=list.map(e=>e.i);
    data.points=0;
    data.index=0;
    function round(){
      if(data.index===10)return change(true);
      const pick=pool=>pool.splice(Math.floor(Math.random()*pool.length),1)[0];
      const targetId=pick(data.pool);
      const target=list.find(e=>e.i===targetId);
      const pool=list.filter(e=>e!==target);
      const options=Array.from({length:7},()=>pick(pool));
      options.splice(Math.floor(Math.random()*8),0,target);
      let missed=false;
      data.index++;
      question.textContent='Poišči zastavo · '+target.name;
      message.textContent='Izberi eno od osmih zastav.';
      score.textContent='Vprašanje '+data.index+' / 10';
      next.disabled=true;
      grid.replaceChildren();
      options.forEach((entry,k)=>{
        const b=tile(entry,'Zastava '+(k+1),()=>{
          if(entry!==target){
            missed=true;
            b.disabled=true;
            b.classList.add('wrong');
            message.textContent='Poskusi znova.';
            return;
          }
          if(!missed)data.points++;
          saveProgress('flag:'+target.name);
          for(const el of grid.children)el.disabled=true;
          b.classList.add('correct');
          next.disabled=false;
          message.textContent='Pravilno! '+target.name;
          if(data.index===10){
            score.textContent='V prvem poskusu '+data.points+' / 10';
            next.textContent='Nov kviz';
          }
        });
      });
    }
    round();
  }
  return stage(view,bar,false);
}
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,select,textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
  if(e.key==='Escape' && route.screen==='explore' && !app.querySelector('.inset') && (route.data.lens||route.data.physical)){
    togglePlaces(0);
    return;
  }
  if(e.key==='Escape'){
    const close=[...app.querySelectorAll('.inset')].at(-1)?.querySelector(':scope > .dismiss')||app.querySelector('.tour .skip-tour,.reward [aria-label="Nadaljuj raziskovanje"]');
    if(close){close.click();return}
  }
  if(e.key==='Escape' && history.length) {back();return;}
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(dir && app.querySelector('.inset'))return;
  if(dir && route.screen==='explore') {
    e.preventDefault();
    moveTile(route.data.tile,route.data.physical,...dir);
  }
  if(dir && dir[0] && route.screen==='bedroom') setRoom(roomIndex+dir[0]);
  if(route.screen==='passport' && dir?.[0]){
    e.preventDefault();
    app.querySelector(dir[0]>0?'.passport [aria-label="Desni vogal"],.passport [aria-label="Odpri naslovnico"]':'.passport [aria-label="Levi vogal"]')?.click();
  }
  if(route.screen==='album' && ['ArrowLeft','ArrowRight'].includes(e.key)) {
    const page=(route.data.page??0)+(e.key==='ArrowRight'?1:-1);
    if(page>=0 && page<12) go('album',{page},false);
  }
});
function render() { silence(); const id = ++renderId; const { screen, data } = route; let view; if(screen==="players")view=playerScreen(); else if (screen === "title") view = titleScreen(); else if (screen === "login") view = loginScreen(data); else if (screen === "bedroom") view = bedroomScreen(data); else if (screen === "map") view = mapScreen(); else if (screen === "explore") view = exploreScreen(data);
  else if (screen === "discovery") view = discoveryScreen(data);
  else if (screen === "country") view = countryScreen(data); else if (screen === "index") view = indexScreen(); else if (screen === "index-detail") view = indexDetailScreen(data); else if (screen === "suitcase") view = suitcaseScreen(); else if (screen === "showme") view = showmeScreen(); else if (screen === "options") view = optionsScreen(); else if (screen === "journeys") view = journeysScreen(); else if (screen === "journey-detail") view = journeyDetailScreen(data); else if (screen === "postcards") view = postcardsScreen(data); else if (screen === "album") view = albumScreen(data); else if (screen === "passport") view = passportScreen(data); else if(screen==="certificate") view=certificateScreen(); else if(screen==="activities")view=activitiesScreen(); else if(screen==="treasure")view=treasureScreen(); else if (screen === "memory") view = memoryScreen(); else if (screen === "draw") view = drawScreen(); else if (screen === "flags") view = flagsScreen(data); else if (screen === "tv") view = tvScreen(data); else view = bedroomScreen({ room: roomIndex }); if (id === renderId) { present(view); statusLine.textContent = ""; } }

render();
