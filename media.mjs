// DK Windows edition. BMPs use RLE8, ANI patches use a separate byte-run encoding.
export function bitmap(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const u32 = i => view.getUint32(i,true);
  const width = u32(18), height = u32(22);
  const pixels = new Uint8Array(width*height);
  const palette = Array.from({length:256}, (_,i) => {
    const j = 54 + 4*i;
    return [bytes[j+2],bytes[j+1],bytes[j],255];
  });
  let p = u32(10), x = 0, y = height-1;
  if (!u32(30)) {
    for (;y>=0;y--,p+=(width+3)&~3) pixels.set(bytes.subarray(p,p+width),y*width);
  } else while (p<bytes.length && y>=0) {
    const n=bytes[p++], v=bytes[p++], off=y*width+x;
    if (n) {
      pixels.fill(v,off,off+n);
      x+=n;
    } else if (v===0) { x=0; y--; }
    else if (v===1) break;
    else if (v===2) { x+=bytes[p++]; y-=bytes[p++]; }
    else {
      pixels.set(bytes.subarray(p,p+v),off);
      p+=v+(v&1);
      x+=v;
    }
  }
  return {width,height,pixels,palette};
}

export function animation(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const u16 = i => view.getUint16(i,true), u32 = i => view.getUint32(i,true);
  const frames=[], chunks=[];
  let length=0, p=14+u32(10);
  while (p+28<=bytes.length) {
    const sound=u32(p+2), size=u32(p+18);
    const x=view.getInt16(p+6,true), y=view.getInt16(p+8,true);
    const w=view.getInt16(p+10,true)-x, h=view.getInt16(p+12,true)-y;
    const stride=(w+1)&~1;
    if (size && (w<=0 || h<=0 || stride*h!==u32(p+14))) throw Error("Neveljavne mere sličice");
    p+=28;
    if (sound) { chunks.push(bytes.subarray(p,p+sound)); length+=sound; p+=sound; }
    if (p+size>bytes.length) throw Error("Nepopolna animacija");
    frames.push({x,y,w,h,stride,encoded:bytes.subarray(p,p+size)});
    p+=size;
  }
  // The ten sound pre-roll records precede the timed frames.
  const pcm=new Uint8Array(length);
  let off=0;
  for (const chunk of chunks) { pcm.set(chunk,off); off+=chunk.length; }
  return {frames:frames.slice(-u32(2)), fps:u16(6), pcm, rate:u32(18)};
}

export function unpack({stride,h,encoded}) {
  const out=new Uint8Array(stride*h);
  let i=0, k=0;
  while(i<encoded.length) {
    const run=encoded[i++], n=run&127;
    if (run&128) { out.set(encoded.subarray(i,i+n),k); i+=n; }
    else out.fill(encoded[i++],k,k+n);
    k+=n;
  }
  if (k!==out.length) throw Error("Neveljavna dolžina sličice");
  return out;
}

// The original Slovenian narration uses mono Microsoft ADPCM.
export function narration(bytes) {
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const u16=i=>v.getUint16(i,true), i16=i=>v.getInt16(i,true), u32=i=>v.getUint32(i,true);
  if (u16(20)!==2 || u16(22)!==1) return null;
  let p=12;
  while(p+8<bytes.length && u32(p)!==0x61746164) {
    const size=u32(p+4);
    p+=8+size+(size&1);
  }
  const end=Math.min(p+8+u32(p+4),bytes.length), block=u16(32);
  const adapt=[230,230,230,230,307,409,512,614,768,614,512,409,307,230,230,230];
  const samples=new Float32Array(2*(end-p));
  let n=0;
  for(p+=8;p+7<=end;p+=block) {
    const coeff=42+4*bytes[p], a=i16(coeff), b=i16(coeff+2);
    let delta=u16(p+1), last=i16(p+3), prev=i16(p+5);
    samples[n++]=prev/32768;
    samples[n++]=last/32768;
    for(let i=p+7;i<Math.min(p+block,end);i++) {
      for(const value of [bytes[i]>>4,bytes[i]&15]) {
        const s=Math.trunc((last*a+prev*b)/256)+delta*(value<8?value:value-16);
        prev=last;
        last=Math.max(-32768,Math.min(32767,s));
        samples[n++]=last/32768;
        delta=Math.max(16,Math.floor(delta*adapt[value]/256));
      }
    }
  }
  return {samples:samples.subarray(0,n),rate:u32(24)};
}
