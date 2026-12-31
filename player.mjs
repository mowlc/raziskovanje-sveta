import {bitmap,animation,unpack,narration} from './media.mjs';

let context, source, speechId=0;
const bytes = async path=>{
  const result=await fetch('original-assets/'+path);
  if (!result.ok) throw Error(path);
  return new Uint8Array(await result.arrayBuffer());
};
function report(error) {
  console.error(error);
  document.getElementById('status').textContent='Datoteke ni mogoče predvajati. '+error.message;
}
function unlock() {
  context ??= new AudioContext();
  if (context.state==='suspended'||context.state==='interrupted') context.resume().catch(()=>{});
}
for(const type of ['pointerdown','pointerup','keydown','click']) document.addEventListener(type,unlock,{capture:true});
export function silence() {
  speechId++;
  source?.stop();
  source=null;
}
function play(buffer) {
  source=context.createBufferSource();
  const gain=context.createGain();
  gain.gain.value=.68;
  source.buffer=buffer;
  source.connect(gain).connect(context.destination);
  const done=new Promise(resolve=>{source.onended=resolve});
  source.start();
  return done;
}
function mono(samples,rate) {
  const b=context.createBuffer(1,samples.length,rate);
  b.copyToChannel(samples,0);
  return play(b);
}
export async function audio(path) {
  if(!path || !context) return;
  silence();
  const id=speechId;
  try {
    const data=await bytes(path);
    if(id!==speechId) return;
    const voice=narration(data);
    if(voice) return mono(voice.samples,voice.rate);
    else {
      const buffer=await context.decodeAudioData(data.buffer);
      if(id===speechId) return play(buffer);
    }
  } catch(e) { report(e); }
}

function paint(ctx,pixels,palette,w,h,stride,x,y,transparent) {
  const frame=ctx.createImageData(w,h);
  for(let row=0,k=0;row<h;row++) for(let col=0;col<w;col++,k+=4) {
    const index=pixels[row*stride+col];
    if(transparent && index===253) continue;
    frame.data.set(palette[index],k);
  }
  ctx.putImageData(frame,x,y);
}

// Stretch the recorded flyby with overlapping, smoothly windowed grains.
// Keep the original pitch contour and avoid cycling through takeoff on long flights.
function flyby(clip,seconds){
  const rate=clip.rate;
  const samples=new Float32Array(Math.ceil(seconds*rate));
  const span=Math.round(.13*rate),hop=Math.floor(span/2);
  const start=Math.floor(.08*rate),end=Math.floor(1.16*rate)-span;
  for(let offset=0;offset<samples.length;offset+=hop){
    const t=offset/samples.length;
    const pos=Math.floor(start+(end-start)*t);
    for(let i=0;i<span && i+offset<samples.length;i++){
      const weight=.5-.5*Math.cos(2*Math.PI*i/span);
      const fade=Math.min(1,(samples.length-i-offset)/(.26*rate));
      samples[i+offset]+=weight*fade*(clip.pcm[pos+i]-128)/128;
    }
  }
  return samples;
}
export function scene(path,width,height) {
  const host=document.createElement('div');
  host.className='scene';
  host.style.aspectRatio=width+'/'+height;
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  host.append(canvas);
  const ready=bytes(path).then(bitmap).then(b=>{
    paint(ctx,b.pixels,b.palette,b.width,b.height,b.width,0,0,true);
    return b;
  });
  ready.catch(report);
  const layer=canvas.cloneNode();
  host.append(layer);
  const fx=layer.getContext('2d');
  let ticket=0;
  function cancel() {
    ticket++;
    fx.clearRect(0,0,width,height);
  }
  async function animate(file,{sound=true,hold=false,onFrame,offset=[0,0]}={}) {
    cancel();
    const id=ticket;
    const active=()=>ticket===id && host.isConnected;
    try {
      const [base,clip]=await Promise.all([ready,bytes(file).then(animation)]);
      if(!active()) return false;
      if(sound && context && clip.pcm.length) {
        silence();
        mono(Float32Array.from(clip.pcm,v=>(v-128)/128),clip.rate);
      }
      const start=performance.now();
      for(let i=0;i<clip.frames.length;i++) {
        const f=clip.frames[i];
        if(f.encoded.length) paint(fx,unpack(f),base.palette,f.w,f.h,f.stride,f.x+offset[0],f.y+offset[1],true);
        onFrame?.(i+1,clip.frames.length);
        const delay=start+1000*(i+1)/clip.fps-performance.now();
        if(delay>0) await new Promise(resolve=>setTimeout(resolve,delay));
        if(!active()) return false;
      }
      if(!hold) cancel();
      return true;
    } catch(e) {
      if(!active()) return false;
      report(e);
      cancel();
      if(onFrame)throw e;
      return true;
    }
  }
  let lampVersion=0;
  async function lamp(on,click=true) {
    const version=++lampVersion;
    const [base,clip]=await Promise.all([ready,bytes('BEDROOM/BED2/BDRM2M2A.ANI').then(animation)]);
    if(version!==lampVersion || !host.isConnected)return;
    const f=clip.frames[0];
    if(on)paint(ctx,unpack(f),base.palette,f.w,f.h,f.stride,f.x,f.y,true);
    else paint(ctx,base.pixels,base.palette,width,height,width,0,0,true);
    if(click && context){
      silence();
      mono(Float32Array.from(clip.pcm.subarray(0,clip.rate*.55),v=>(v-128)/128),clip.rate);
    }
  }
  async function flight(frames,onFrame) {
    cancel();
    const id=ticket;
    let engine;
    try {
      const clip=animation(await bytes('BEDROOM/BED4/BDRM4M1A.ANI'));
      if(!host.isConnected || id!==ticket)return false;
      if(context){
        silence();
        mono(flyby(clip,frames.length*.2+.18),clip.rate);
        engine=source;
      }
    } catch(error){ report(error); }
    try {
      let step=0;
      for (const [file,x,y] of frames) {
        const b=bitmap(await bytes(file));
        if(!host.isConnected || id!==ticket) return false;
        fx.clearRect(0,0,width,height);
        paint(fx,b.pixels,b.palette,b.width,b.height,b.width,x,y,true);
        onFrame?.(++step,frames.length);
        await new Promise(resolve=>setTimeout(resolve,200));
      }
      return host.isConnected && id===ticket;
    } finally { if(engine && source===engine)silence(); }
  }
  async function stamp(sticker) {
    const [,b]=await Promise.all([ready,bytes(sticker.picture).then(bitmap)]);
    if(!host.isConnected) return;
    const tile=document.createElement('canvas');
    tile.width=b.width;
    tile.height=b.height;
    paint(tile.getContext('2d'),b.pixels,b.palette,b.width,b.height,b.width,0,0,true);
    ctx.drawImage(tile,sticker.rect[0],sticker.rect[1]);
  }
  function hit(label,[x,y,r,b],action,style='') {
    const btn=document.createElement('button');
    btn.className='hit '+style;
    btn.setAttribute('aria-label',label);
    btn.title=label;
    btn.style.cssText='left:'+x/width*100+'%;top:'+y/height*100+'%;width:'+(r-x)/width*100+'%;height:'+(b-y)/height*100+'%';
    btn.onclick=action;
    host.append(btn);
    return btn;
  }
  return Object.assign(host,{hit,animate,lamp:(...args)=>lamp(...args).catch(report),flight,cancel,stamp:s=>stamp(s).catch(report),ready});
}
