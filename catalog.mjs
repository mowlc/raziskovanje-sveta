// Run from the web directory with Node to re-extract the original map and album.
import fs from 'node:fs';
import {bitmap} from './media.mjs';
process.chdir('original-assets');
const read = p => fs.readFileSync(p);
const files = fs.readdirSync('.', {recursive:true});
const paths = new Map(files.map(f=>[f.toLowerCase(),f]));
const index = read("Dkcode/INDEX1.IND");
const data = read("Dkcode/MFAWE.PNG");
const base = 8+16*index.readUInt32BE(0);
const names = new Map();
const decoder = new TextDecoder("windows-1250");
const tag = Buffer.from('00020002','hex');
function box(p) { return [0,2,4,6].map(j=>data.readUInt16BE(p+j)); }
for(let j=8;j<base;j+=16) {
  const pos=base+index.readUInt32BE(j);
  const title=decoder.decode(index.subarray(pos,index.indexOf(0,pos))).trim();
  const cmd=index.subarray(index.readUInt32BE(j+12),j+16<base?index.readUInt32BE(j+28):index.length);
  const key=cmd.toString("latin1").match(/\w\d\w\w1m.[as]/i)?.[0];
  if(!key) continue;
  let p=data.indexOf(key,85000);
  if(p<0) {
    const dest=Buffer.from('0002000000000000000000000008','hex');
    dest.writeUInt16BE(cmd.readUInt16BE(cmd.length-2),4);
    p=data.indexOf(dest,90000);
  }
  names.set(key.slice(0,7),[title,box(data.lastIndexOf(tag,p-6)+8)]);
}
// Five picture cards have no direct index link. Grbavi kit has two links.
for(const [id,title,rect] of [
  ['b4me1m9','Ciudad de Mexico',[371,151,440,212]],
  ['c2ca1m4','Grbavi kit',[420,228,527,360]],
  ['e4in1m7','Jeruzalem',[93,10,154,74]],
  ['f4th1m4','Hong Kong',[407,14,481,80]],
  ['g3ja1m1','Tokio',[269,201,323,282]],
  ['g3ja1m2','Makak',[317,0,448,126]]
]) names.set(id,[title,rect]);

const stickerKeys='g22 d55 b38 e41 c52 g12 e45 e21 f61 d51 f51 b43 d71 f11 b12 b46 b39 f42 d22 b42 c31 a21 f21 d01 f53 c45 e51 g21 c54 c22'.split(' ');
const stickers=[];
for(const m of data.toString('latin1').matchAll(/sb\d{4}1a/gi)) {
  const id=data.readUInt16BE(m.index+12);
  const stem='sbook/'+(+m[0].slice(2,4)<7?'sb0to6':'sb7to12')+'/'+m[0].slice(0,6);
  stickers[id]={rect:box(m.index-22),picture:paths.get(stem+'2d.dib'),ani:paths.get(stem+'1a.ani'),
    hint:paths.get(stem+'1n.wav'),voice:paths.get(stem+'2n.wav')};
}
const cards=[],tiles={};
const tiger=bitmap(read(paths.get('g/g2rf/g2rf1m2p.dib')));
// The printed Album button is part of the picture, with a different position on each card.
const icon=tiger.pixels.slice(62*tiger.width+450,62*tiger.width+477);
for(const [path,file] of paths) {
  if(!/^[a-g]\/.*1m\.dib$/.test(path)) continue;
  const tile=path.slice(2,4);
  tiles[tile]=[file,paths.get(path.replace('1m','2m'))];
  for(const [k,pic] of paths) {
    if(!k.startsWith(path.slice(0,-4))||!k.endsWith('p.dib')||k.length!==path.length+2) continue;
    const stem=k.slice(0,-5), key=stem.slice(-7);
    const [title,rect]=names.get(key);
    const id=tile+key.at(-1), sticker=stickerKeys.indexOf(id);
    const bm=bitmap(read(pic)), offset=Buffer.from(bm.pixels).indexOf(icon);
    if((offset>=0)!==(sticker>=0)) throw Error(id);
    const album=offset<0?undefined:[offset%bm.width-14,Math.floor(offset/bm.width)-24];
    if(sticker>=0) Object.assign(stickers[sticker],{id,title});
    const ani=paths.get(stem+'a.ani');
    cards.push({id,title,rect,pic,album,sticker,voice:paths.get(stem+'n.wav'),
      ani:ani&&fs.statSync(ani).size?ani:undefined,sound:paths.get(stem+'s.wav')});
  }
}
const pages=Array.from({length:12},(_,i)=>{
  const stem='sbook/'+(i<6?'sb0to6':'sb7to12')+'/sb'+String(i+1).padStart(2,'0')+'1';
  return [paths.get(stem+'p.dib'),paths.get(stem+'n.wav')];
});
const clips=Object.fromEntries(files.filter(f=>/^(bedroom\/bed\d\/bdrm\dm.a|movies\/.*1v|journeys\/.*|title\/.*|login\/.*)\.ani$/i.test(f)).map(f=>[f.split('/').pop().slice(0,-4).toLowerCase(),f]));
if(cards.length!==151 || stickers.length!==31 || !stickers.slice(0,30).every(s=>s.id&&s.ani&&s.voice&&s.hint)) throw Error('Nepopoln album');
const labels = 'Afganistan|Afrika|Albanija|Alžirija|Angola|Antarktika|Argentina|Armenija|Avstralija|Avstrija|Azerbajdžan|Bahrajn|Bangladeš|Belgija|Belize|Belorusija|Benin|Butan|Bolivija|Bosna in Hercegovina|Bocvana|Brazilija|Brunej|Bolgarija|Burkina Faso|Burma|Burundi|Kambodža|Kamerun|Kanada|Srednjeafriška republika|Čad|Čile|Kitajska|Kolumbija|Kongo|Kostarika|Hrvaška|Kuba|Ciper|Češka|Danska|Džibuti|Dominikanska republika|Ekvador|Egipt|Salvador|Anglija|Ekvatorialna Gvineja|Eritreja|Estonija|Etiopija|Evropa|Finska|Francija|Gabon|Gambija|Gruzija|Nemčija|Gana|Grčija|Grenlandija|Gvatemala|Gvineja Bissau|Gvineja|Gvajana|Haiti|Honduras|Hong Kong|Madžarska|Islandija|Indija|Indonezija|Iran|Irak|Irska|Izrael|Italija|Slonokoščena obala|Jamajka|Japonska|Jordanija|Kazahstan|Kenija|Kuvajt|Kirgizistan|Laos|Latvija|Libanon|Lesoto|Liberija|Libija|Litva|Luksemburg|Makedonija|Madagaskar|Malavi|Mali|Malta|Malezija|Mavretanija|Mehika|Moldavija|Mongolija|Maroko|Mozambik|Namibija|Nepal|Nizozemska|Nova Zelandija|Nikaragva|Nigerija|Niger|Severna Irska|Severna Koreja|Norveška|Oman|Pakistan|Panama|Papua Nova Gvineja|Paragvaj|Peru|Filipini|Poljska|Portugalska|Katar|Romunija|Rusija|Ruanda|Savdska Arabija|Škotska|Senegal|Sierra Leone|Singapur|Slovenija|Slovaška|Somalija|Južnoafriška republika|Južna Amerika|Južna Koreja|Španija|Šrilanka|Sudan|Surinam|Svazi|Švedska|Švica|Sirija|Tajvan|Tadžikistan|Tanzanija|Tajska|Togo|Tunizija|Turčija|Turkmenistan|Združeni arabski emirati|Uganda|Velika Britanija|Ukrajina|Urugvaj|Združene države Amerike|Uzbekistan|Venezuela|Vietnam|Wales|Karibi|Jemen|Jugoslavija|Zair|Zambija|Zimbabve'.split('|');
const countries=[...paths.keys()].filter(k=>/^cpops.*1p.dib$/.test(k)).sort().map((k,i)=>{
  const stem=k.slice(0,-6);
  return [labels[i],paths.get(k),paths.get(stem+'1n.wav'),paths.get(stem+'2p.dib'),paths.get(stem+'2n.wav')];
});
if(countries.length!==labels.length) throw Error('Manjka država');
// Order of the nineteen printed passport labels. Two flights can share one base map.
const codes='a11j c51j b32j b41j c31j c52j b31j d22j d21j d42j d41j d51j d71j f32j f31j f51j f62j f61j g31j'.split(' ');
const routes=codes.map((code,i)=>{
  const dir=code.slice(0,2)+'1j', stem='journeys/'+dir+'/'+dir;
  const p=data.indexOf(code,90000);
  const frames=[];
  if(!clips[code]) {
    const n=data.readUInt16BE(p-4);
    for(let j=0;j<n;j++) {
      const file=paths.get('journeys/'+dir+'/'+code+String(j+1).padStart(4,'0')+'.dib');
      if(!file) throw Error(code);
      frames.push([file,data.readUInt16BE(p+74+j*4),data.readUInt16BE(p+76+j*4)]);
    }
  }
  // The CD swaps entries 2 and 7 between the list and the stamp sheets.
  const number=i===1?7:i===6?2:i+1;
  const stamp=paths.get('passport/pas'+(i%2?'r':'l')+String(number).padStart(4,'0')+'.dib');
  return {code,stamp,frames,map:paths.get(stem+'.dib'),voice:paths.get(stem+'1n.wav')};
});
console.log(JSON.stringify({stickers,cards,tiles,pages,clips,countries,routes}));
