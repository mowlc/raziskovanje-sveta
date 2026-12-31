"Already localized hit boxes and resource identifiers from the 1997 Slovenian CD."
import re,struct,json
from pathlib import Path
root=Path('original-assets')
b=(root/'Dkcode/MFAWE.PNG').read_bytes()
u=lambda p:int.from_bytes(b[p:p+2],'big')
L=lambda p:int.from_bytes(b[p:p+4],'big')
p=92;arr=[]
while p<38228:
 n=u(p);arr.append(b[p+2:p+2+n].decode('cp1250','replace').lower());p+=2+n
def strings(p,n):
 for i in range(n):
  l=u(p);yield b[p+2:p+2+l].decode().lower();p+=2+l
files={f.stem.lower()+f.suffix.lower():str(f.relative_to(root)) for f in root.rglob('*') if f.is_file()}
H=list(re.finditer(rb'(?:\x02[\x16-\x19]\x01[\x49-\x4b]|\x01\xb5\x01\x0e)\x00\x03\x00\x01\x8a\xd0',b))
from collections import Counter
# First entry of each country triple, followed by glossary resource IDs.
target={}
for i,s in enumerate(strings(75286,516)):
 if i%3==0:target[L(72394+i*4)]=s
for i,s in enumerate(strings(66701,64)):target[L(57497+i*4)]=s
G={}
for m in re.finditer(rb'\x01\x0c\x00\xa7\x00\x03\x00\x01\x8a\xd0',b):
 h=m.start()+4;k=arr[u(h+12)][:-1]
 for p in range(h+50,h+410):
  if 25<u(p)<450 and b'\r' in b[p+2:p+38] and min(b[p+2:p+9])>=13 and b[p+2+u(p):p+6+u(p)]==bytes(4):
   G[k]=b[p+2:p+2+u(p)].decode('cp1250','replace').split('\r')[0];break
extras={19:('yalas1','Aljaska'),293:('ysdak1','Južna Dakota'),294:('ycali1','Kalifornija'),297:('ytexa1','Teksas'),418:('yflor1','Florida'),402:('yywash1','Washington'),738:('yylond1','London'),1081:('yytrig1','Triglav'),1082:('yypoja1','Postojnska jama'),1083:('yypira1','Piran'),643:('d4af1m9','Lagos'),690:('e4in1m3','Naftni vrelec')}
target.update({9:'@0',20:'@3',60:'@1'})
def index_rows(number):
 data=(root/f'Dkcode/INDEX{number}.IND').read_bytes()
 def word(i):return int.from_bytes(data[i:i+4],'big')
 base=8+16*word(0)
 for j in range(8,base,16):
  pos=base+word(j)
  title=data[pos:data.index(0,pos)].decode('cp1250').strip()
  cmd=data[word(j+12):word(j+28) if j+16<base else len(data)]
  yield title,cmd
# City identifiers share numbers with discovery records. Resolve them in the city table only.
city_names={int.from_bytes(cmd[-4:],'big'):title.split(',')[0] for title,cmd in index_rows(1) if cmd[1]==4 and len(cmd)==22}
city_names.update({345:'Chicago',354:'Jackson',1122:'San Francisco'})
cities={L(58013+4*i):s[:-1] for i,s in enumerate(strings(67975,65))}
for n,s in cities.items():
 if n not in (402,738):extras[10000+n]=(s,city_names[n])
# US states in the sound table are ordered by English name.
states=[(title,int.from_bytes(cmd[6:10],'big')) for title,cmd in index_rows(8) if cmd[1]==7]
for (title,n),name in zip(states,strings(62781,50),strict=True):
 extras.setdefault(n,(name[:-1],title))
info={}
for n,(s,title) in list(extras.items())+[(n,(s[:-1],G[s[:-1]])) for n,s in target.items() if s.startswith('z')]:
 pic=files[s+'p.dib']
 w,h=struct.unpack_from('<II',(root/pic).read_bytes(),18)
 info[n]=[title,pic,files[s+'n.wav'],w,h]
 target[n]=str(n)
def export(name,obj):
 out.write('export const '+name+' = '+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+';\n')
# Read 536 × 331 picture records. Ignore duplicate distance-mode overlays.
actions={}
for idx,m in enumerate(H):
 h=m.start()+4
 name=arr[u(h+12)]
 key=name[:-1]+'p'
 if name.startswith('x'):key=name[:5]+'1p'
 picture=arr[u(h+12)-1]
 if picture.endswith('1p'):key=picture
 group=actions.setdefault(key,[])
 end=min(h+1900,H[idx+1].start()-30 if idx+1<len(H) else len(b))
 if name.startswith('x') and name.endswith('2n'):continue
 for q in re.finditer(rb'\x00\x02..\x00\x05(.{10})\x00\x01\x00\x00\x00\x00\x00\x01\x00\x07\x00\x01(.{6})',b[h:end],re.S):
  x,y,r,d,style=struct.unpack('>5H',q[1]);op,n,v=struct.unpack('>3H',q[2])
  if r>536 or d>331 or x>=r or y>=d:continue
  if op==11 and style==88 and key.startswith('x') and (arr[n-1]+'.wav') in files and arr[n-1].startswith(key[:5]) and arr[n-1].endswith(('w','s')):
   a=files[arr[n-1]+'.wav']
  elif op==2 and key=='xhait1p' and v==1013:a='flip'
  elif op==2 and (key.startswith('y') or key in ('xnire1p','xscot1p','xwale1p')) and v in cities and v not in (402,738):a=str(v+10000)
  elif op==2 and v in target:a=target[v]
  elif op==1 and style==69 and 42<r-x<68 and 45<d-y<75 and key.startswith('x'):a='flip'
  elif not key.startswith('x') and op==11 and style==88 and arr[n]+'.wav' in files and (arr[n].endswith('w') or y<85):a=files[arr[n]+'.wav']
  elif op==10 and style==69 and r-x<80 and b[h+q.end():h+q.end()+2]==bytes([0,210]):
   a='post'+str(n+1)
  else:continue
  entry=[x,y,r,d,a]
  if not any(row[4]==a and row[0]<r and row[2]>x and row[1]<d and row[3]>y for row in group):group.append(entry)
# In these country cards, op 11 refers to the resource just BEFORE n.
# Some localized cards omit the trumpet link, although the recording is present.
actions['xindi1p'].append([180,27,337,65,files['xindi1s.wav']])
# Commands following the last vehicle frame give the actual voice and arrival area.
arrivals={}
for code in 'a11j c51j b32j b41j c31j c52j b31j d22j d21j d42j d41j d51j d71j f32j f31j f51j f62j f61j g31j'.split():
 pos=b.index(code.encode(),90000)
 command=pos+(262 if u(pos-4)==29 else 932+4*u(pos-4))
 destination={4:'c3',109:'f3',78:'f6',43:'d7',71:'d5',30:'b3',68:'d4',100:'c5',35:'b4',149:'f5',29:'g3',89:'d2',16:'a1'}
 arrivals[code]=[destination[u(command+18)],int(arr[u(command)][-2])-1]
# Left edges of the three-button selector in the original distance illustrations.
distance={}
for code,x in zip('xausr xbraz xcana xchin xindi xjapa xruss xsoua xukin xusoa'.split(),[62,122,102,88,126,68,82,94,81,96]):
 distance[code+'1p']=[x,[[files[code+str(i)+'a.ani'],files[code+str(i+1)+'n.wav']] for i in [1,2,3]]]
# Each IND entry points to its printed label and a navigation command.
# Named ocean tiles have no discovery animation to identify them.
regions={23:'a3',28:'a4',33:'a6',34:'g4',39:'g5',40:'b5',45:'b6',459:'d6',518:'e6'}
for title,cmd in index_rows(1):
 if cmd[1]==6:regions[int.from_bytes(cmd[2:6],'big')]=cmd[10:12].decode()
def destination_for(title,cmd):
 op=cmd[1]
 num=int.from_bytes(cmd[2:6],'big')
 if op==8:return ['definition',str(num)]
 if op==6:return ['discovery',cmd[10:12].decode()+chr(cmd[16])]
 if op==1:
  country=target.get(int.from_bytes(cmd[-4:],'big'),'')
  if country.startswith('x'):return ['country',country]
 if op==2:
  path=cmd[12:-4].decode().lower().split('\\')
  if len(path)>2 and path[2].startswith('x'):return ['capital',path[2],files.get(path[-1]+'.wav')]
 return ['map',regions[num]]
notebook=[[[title,*destination_for(title,cmd)] for title,cmd in index_rows(i)] for i in range(1,10)]
# Place names on the second map have both rectangular and polygonal labels.
placeHits={}
for m in re.finditer(rb'\x02\x80\x01\x7c\x00\x03',b):
 h=m.start()
 name=arr[u(h+16)-1]
 if not re.fullmatch('[a-g][0-7]..2m',name):continue
 p=h+18
 rows=[]
 while u(p)==2 and b[p+7]==5 and u(p+16)==69:
  x,y,r,d=struct.unpack_from('>4H',b,p+8)
  q=b.find(bytes.fromhex('000100070001'),p+22,p+10000) if b[p+6] else p+24
  if q<0 or u(q+6)!=2:break
  action=target.get(u(q+10))
  if action:rows.append([x,y,r,d,action])
  p=q+22
 placeHits[name[:2]]=rows
with open('interactions.mjs','w') as out:
 export('placeHits',placeHits)
 export('notebook',notebook)
 export('anthems',{key:files[key[:5]+'1s.wav'] for key in distance})
 export('flags',{k[2:6]:v for k,v in files.items() if re.fullmatch('az....1d[.]dib',k) and '/FLGPOST/' in v})
 export('arrivals',arrivals)
 export('distance',distance)
 export('details',info)
 export('interactions',{k:v for k,v in actions.items() if v})
 export('journeySounds',{s:files[s] for s in files if files[s].startswith('JOURNEYS/') and s.endswith('n.wav')})
print(Counter('voice' if a[-1].endswith('.WAV') or a[-1].endswith('.wav') else 'link' if a[-1].isdigit() or a[-1].startswith('x') else a[-1] for l in actions.values() for a in l))
