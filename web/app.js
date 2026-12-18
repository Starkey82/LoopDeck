const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],seq=n=>Array.from({length:n},(_,i)=>i)
const paths={folder:'M2 6V4h8l3 3h9v13H2V6m0 5h20',save:'M4 3h13l4 4v14H3V3z M8 3v6h8V3M7 21v-8h10v8',download:'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',loop:'M3 12V9q0-3 3-3h14l-3-3m3 3-3 3M21 12v3q0 3-3 3H4l3 3m-3-3 3-3',copy:'M8 8h13v13H8z M4 16H3V3h13v1',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4 0v-7',plus:'M12 4v16M4 12h16',sliders:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z',kick:'M21 11a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 18l-2 4m14-4 2 4M12 20v-6m-1-1h2v2h-2z',snare:'M3 10q9 4 18 0v8q-9 4-18 0zM6 12v6m12-6v6M4 3l13 6M20 3 8 9',hat:'M12 3v18m-4 0h8M2 9l10-3 10 3zM2 13h20l-10 3z',clap:'M4 13v-3a1.5 1.5 0 0 1 3 0v2-6a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v9l3-3q3-1 2 2l-6 8H8z',bass:'M2 12q2-12 5 0t5 0 5 0 5 0',keys:'M2 5h20v14H2zM7 5v8h2V5m6 0v8h2V5M8 13v6m8-6v6',play:'M6 3v18l15-9z',stop:'M5 5h14v14H5z',pause:'M6 4h4v16H6zM15 4h4v16h-4z'}
function icon(k){return '<svg viewBox="0 0 24 24" fill="'+(['play','pause','stop'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
all('[data-i]').forEach(b=>b.innerHTML=icon(b.dataset.i)+b.innerHTML);$('keys').innerHTML=icon('keys')
const sounds=['Kick','Snare','Hi-Hat','Clap','Bass','Synth','Piano','Bell','Pluck','Saw Lead','Tom','Sample','Guitar','Strings'],colors=['#ff7059','#ff9d47','#f6cd46','#53c99a','#65aafa','#af8af4','#ef82b2','#62cec9'],grid=()=>seq(16).map(()=>[]),roots=[36,38,42,39,36,60,60,72,60,60,45,60,48,60]
let tracks=[],patterns=[[]],p=0,selected=4,ac,bus,analyser,playing=false,current=-1,next=0,at=0,queue=[],repeat=true,toastTimer
function addTrack(k){tracks.push({k,v:75,root:roots[k],decay:100,tone:75});patterns.forEach(pat=>pat.push(grid()))}
;[[0,4,8,12],[4,12],[0,2,3,6,8,10,11,14],[4,12,15],[0,3,6,8,10,14],[2,6,9,11,14]].forEach((hits,i)=>{addTrack(i);hits.forEach((h,j)=>patterns[0][i][h]=[i===4?[36,36,43,39,34,31][j]:i===5?[63,67,70,67,65][j]:roots[i]])})
tracks[2].v=47;tracks[3].v=44;tracks[5].v=51
const pat=()=>patterns[p],name=i=>sounds[tracks[i].k],color=i=>colors[i%8],audible=i=>!tracks[i].mute&&(!tracks.some(t=>t.solo)||tracks[i].solo),pitch=n=>'C C# D D# E F F# G G# A A# B'.split(' ')[n%12]+(Math.floor(n/12)-1)
function toast(t){$('msg').hidden=false;$('msg').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('msg').hidden=true,3000)}
function range(r){r.style.setProperty('--p',100*r.value/(+r.max||100)+'%')}
function levels(){range($('volume'));range($('swing'));$('vol').value=$('volume').value+'%';$('sw').value=$('swing').value+'%';if(bus)bus.gain.value=$('volume').value/100}
$('volume').oninput=$('swing').oninput=levels;levels()
function setup(ctx){let b=ctx.createGain(),c=ctx.createDynamicsCompressor();c.threshold.value=-8;c.ratio.value=6;b.gain.value=$('volume').value/100;b.connect(c);c.connect(ctx.destination);if(ctx===ac){analyser=ctx.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.35;analyser.maxDecibels=-12;c.connect(analyser)}return b}
function unlock(){if(!ac){ac=new AudioContext();bus=setup(ac)}if(ac.state==='suspended')ac.resume()}
const noises=new WeakMap()
function voice(ctx,out,t,n,start){
let k=t.k,f=440*2**((n-69)/12),ratio=2**((n-roots[k])/12),len=t.decay/100,amp=t.v/100,filter=ctx.createBiquadFilter()
filter.frequency.value=180*2**(t.tone/15);filter.connect(out)
function hit(type,hz,d,a,end,delay=0){
let s,g=ctx.createGain(),time=start+delay;d*=len
if(type==='noise'||type==='sample'){s=ctx.createBufferSource();if(type==='noise'){if(!noises.has(ctx)){let b=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);let data=b.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;noises.set(ctx,b)}s.buffer=noises.get(ctx);s.loop=true;let hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=hz;s.connect(hp);hp.connect(g)}else{if(!t.buffer)return;s.buffer=t.buffer;s.playbackRate.value=ratio;s.connect(g)}}
else{s=ctx.createOscillator();s.type=type;s.frequency.setValueAtTime(hz,time);if(end)s.frequency.exponentialRampToValueAtTime(end,time+Math.min(.075,d*.45));s.connect(g)}
let peak=Math.max(.00001,a*amp);g.gain.setValueAtTime(0,time);g.gain.linearRampToValueAtTime(peak,time+.003);if(type==='sample')g.gain.setValueAtTime(peak,time+Math.max(.003,d-.02));g.gain.exponentialRampToValueAtTime(.00001,time+Math.max(.01,d));g.connect(filter);s.start(time);s.stop(time+d+.02)
}
switch(k){
case 0:hit('sine',165*ratio,.65,1.25,46*ratio);hit('noise',2200,.035,.2);break
case 1:hit('triangle',240*ratio,.27,.55,160*ratio);hit('noise',900*ratio,.42,.8);break
case 2:filter.frequency.value*=2;hit('noise',5800*ratio,.17,.64);break
case 3:for(let i=0;i<3;i++)hit('noise',1250*ratio,i===2?.4:.055,.65,0,i*.013);break
case 4:hit('triangle',f,.88,.8);hit('sine',f,.85,.38);hit('sawtooth',2*f,.25,.095);break
case 5:hit('triangle',f,1,.5);hit('sine',2.005*f,.75,.2);hit('sawtooth',f*.994,.65,.11);break
case 6:[1,2,3,4].forEach(h=>hit('sine',f*h,2/h,.52/h));break
case 7:[1,2.71,4.03].forEach(h=>hit('sine',f*h,2.6/h,.42/h));break
case 8:hit('square',f,.39,.26);hit('triangle',2*f,.26,.2);break
case 9:hit('sawtooth',f,.95,.27);hit('sawtooth',f*1.007,.95,.23);break
case 10:hit('sine',260*ratio,.65,.9,110*ratio);break
case 11:if(t.buffer)hit('sample',0,t.buffer.duration/ratio,.85);break
case 12:hit('sawtooth',f,.69,.22);hit('square',f*.996,.54,.12);hit('noise',1900,.039,.09);break
case 13:hit('sawtooth',f*.996,2.3,.135);hit('triangle',f,2.55,.29);hit('sawtooth',f*1.005,2.2,.12);break
}}
function preview(i,n){unlock();voice(ac,bus,tracks[i],n,ac.currentTime)}
function step(ctx,out,j,time,bar=p){patterns[bar].forEach((row,i)=>{if(audible(i))row[j].forEach(n=>voice(ctx,out,tracks[i],n,time))})}
const bpm=()=>Math.max(40,Math.min(240,+$('tempo').value||120)),duration=j=>15/bpm()*(1+(j%2?-1:1)*$('swing').value/100)
let chain=false,cue=0,activeSong='demo'

function afterBar(bar){
 if(chain&&bar+1<patterns.length)return bar+1
 return repeat?(chain?0:bar):-1
}
function transportReset(){cue=p;next=0;queue=[]}
function tick(){
 if(!playing)return
 while(at<ac.currentTime+.07&&cue>=0){
 if(at<ac.currentTime-.1)at=ac.currentTime
 step(ac,bus,next,at,cue)
 queue.push([next,at,tracks.map((t,i)=>audible(i)?[...patterns[cue][i][next]]:[]),cue])
 at+=duration(next)
 if(++next===16){next=0;cue=afterBar(cue)}
 }
 if(cue<0&&ac.currentTime>=at)halt()
}
function halt(pause=false){
 playing=false;hits=[];transportReset()
 if(pause){next=(current+1)%16;if(current===15)cue=Math.max(0,afterBar(p))}
 else if(chain)p=cue=0
 if(bus){bus.gain.setTargetAtTime(0,ac.currentTime,.008);bus=setup(ac)}
 $('play').innerHTML=icon('play')
 if(!pause){$('pattern').value=p;paint();mark(-1)}
}
function chooseBar(bar){
 let resume=playing;halt();p=bar;transportReset();draw(false);if(resume)$('play').click()
}
function setMode(){
 $('mode').value=chain?'song':'bar'
 $('mode').title=chain?'Play all patterns in order':'Play the selected pattern only'
}
$('mode').onchange=()=>{let bar=p;chain=$('mode').value==='song';setMode();chooseBar(bar)}
function arrange(id){
 let pop=id==='rick',rock=id==='blink'
 let kit=pop?[[0,76],[1,55],[2,32],[3,35],[4,58,105],[6,34,80],[5,76,190]]:
 rock?[[0,80],[1,79],[2,51],[10,48],[4,65,93],[12,52,104],[5,71,161]]:
 [[0,88],[1,51],[2,26],[3,38],[4,69,210],[13,46,189],[7,42,185]]
 let parts=kit.map(([k,v,decay=100])=>({k,v,decay,root:roots[k],tone:k===12?62:75}))
 let bars=seq(8).map(b=>{
 let a=kit.map(grid),put=(i,steps,...ns)=>steps.forEach(s=>a[i][s]=ns.length?[...ns]:[parts[i].root]),line=(i,notes)=>notes.forEach(([s,n])=>put(i,[s],n))
 if(pop){
 let [bass,...chord]=[[30,54,58,61,65],[32,56,60,63],[29,53,56,60],[34,53,58,61],[30,54,58,61,65],[32,56,60,63],[34,53,58,61],[34,53,58,61]][b]
 put(0,[0,4,8,12]);put(1,b===7?[4,12,14,15]:[4,12]);put(2,[2,6,10,14]);put(3,[4,12])
 put(4,[0,3,8,11],bass);put(4,[6,14],bass+12);put(5,[0,6,10],...chord)
 line(6,[
 [[0,68],[2,70],[4,73],[6,70],[9,77],[12,77]],
 [[0,75],[10,68],[12,70],[14,73]],
 [[0,70],[3,75],[6,75],[9,73],[12,72],[14,70]],
 [[6,68],[8,70],[10,73],[12,70]],
 [[0,73],[4,75],[8,72],[12,68]],
 [[0,68],[4,75],[8,73]],
 [[0,68],[2,70],[4,73],[6,70],[9,77],[12,77]],
 [[0,75],[8,73],[12,72],[14,70]]][b])
 }else if(rock){
 let root=[36,36,31,29,36,36,31,29][b],eights=[0,2,4,6,8,10,12,14]
 put(0,b%2?[0,6,8,10]:[0,2,6,8,14]);put(1,[4,12]);put(2,eights)
 if(b%4===3){put(3,[10,11,14,15]);put(1,[13])}
 put(4,eights,root);put(5,eights,root+12,root+19,root+24)
 if(b%4===1)put(5,[14],43,50,55)
 line(6,[
 [[0,67],[2,67],[4,67],[6,67],[8,69],[10,67],[12,64],[14,60]],
 [[0,67],[2,67],[4,67],[6,67],[8,69],[10,67],[12,64],[14,60]],
 [[0,67],[2,67],[4,67],[6,67],[8,69],[10,67],[12,62],[14,59]],
 [[0,65],[2,65],[4,65],[6,65],[8,67],[10,65],[12,64],[14,62]]][b%4])
 if(b>=4)for(let s of [0,4,8,12])a[6][s].push(a[6][s][0]+12)
 }else{
 let groups=[[32,56,60,63],[29,53,56,60],[31,55,59,62],[36,55,60,63]]
 put(0,b%2?[0,5,8,11,14]:[0,3,8,10]);put(1,[4,12]);put(2,[0,2,4,6,8,10,12,14]);put(3,[4,12])
 if(b%4===3)put(2,[13,15])
 for(let half of [0,1]){
 let j=half*8,[bass,...chord]=groups[(b%2)*2+half]
 put(4,[j,j+5],bass);put(5,[j,j+4],...chord)
 }
 line(6,[
 [[0,75],[3,75],[6,75],[8,72],[12,72],[14,68]],
 [[0,71],[4,74],[8,72],[14,67]],
 [[0,68],[2,72],[6,75],[8,72],[11,68],[14,65]],
 [[0,67],[4,71],[8,72]]][b%4])
 }
 return a
 })
 parts[6].root=bars[0][6][0][0]
 return {tracks:parts,patterns:bars,selected:6,p:0,chain:true,tempo:pop?113:rock?149:80,swing:0}
}
$('play').onclick=()=>{if(playing)return halt(true);unlock();playing=true;at=ac.currentTime+.025;$('play').innerHTML=icon('pause');tick()}
$('stop').onclick=()=>halt();$('loop').onclick=()=>{$('loop').classList.toggle('on',repeat=!repeat)}
$('tempo').onchange=()=>$('tempo').value=Math.round(bpm());$('up').onclick=()=>$('tempo').value=Math.min(240,bpm()+1);$('down').onclick=()=>$('tempo').value=Math.max(40,bpm()-1)
document.onkeydown=e=>{if(e.code==='Space'&&!e.repeat&&!$('dialog').open&&!['INPUT','SELECT'].includes(e.target.tagName)){e.preventDefault();$('play').click()}}
setInterval(tick,22)
function mark(j){current=j;all('.now').forEach(b=>b.classList.remove('now'));all('[data-j="'+j+'"]').forEach(b=>b.classList.add('now'));$('count').textContent=String(p+1).padStart(2,'0')+'.0'+(1+(Math.max(0,j)>>2))+'.0'+(1+Math.max(0,j)%4)}
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d'),data=new Uint8Array(1024),meter=document.querySelector('.meter')
meter.innerHTML='<i></i>'.repeat(22)
function animate(){requestAnimationFrame(animate);while(queue.length&&queue[0][1]<=ac.currentTime)strike(queue.shift());highwayFrame();let peak=0;if(analyser){analyser.getByteTimeDomainData(data);for(let v of data)peak=Math.max(peak,Math.abs(v-128)/128)}
g.clearRect(0,0,500,90);g.strokeStyle='#354133';g.lineWidth=1;g.beginPath();for(let x=0;x<500;x+=25){g.moveTo(x,0);g.lineTo(x,90)}for(let y=5;y<90;y+=20){g.moveTo(0,y);g.lineTo(500,y)}g.stroke();g.beginPath();g.strokeStyle='#b5f68e';g.lineWidth=2.5
for(let x=0;x<500;x++){let h=peak>.001?(data[x*2]-128)*.34:playing?0:Math.sin(x*.37)*(4+32*Math.exp(-(x%125)/40))*(.6+.4*Math.cos(x*.11));g.lineTo(x,45+h)}g.stroke()
;[...meter.children].forEach((el,i)=>el.style.background=i<(playing?peak*26:0)?i>18?'#ff6a32':'#68b579':'')}
function groups(fn){return '<div class=steps>'+seq(4).map(i=>'<div class=group>'+seq(4).map(j=>fn(4*i+j)).join('')+'</div>').join('')+'</div>'}
function draw(center=true){
$('pattern').innerHTML=patterns.map((_,i)=>'<option value="'+i+'">Pattern '+String(i+1).padStart(2,'0')+'</option>').join('')+'<option value="-1">+ New pattern</option>';$('pattern').value=p
$('choose').innerHTML=tracks.map((t,i)=>'<option value="'+i+'">'+name(i)+' · '+(i+1)+'</option>').join('');$('choose').value=selected
$('rack').innerHTML='<div class="row nums"><b></b>'+groups(j=>'<span data-j="'+j+'">'+String(j+1).padStart(2,'0')+'</span>')+'</div>'+tracks.map((t,i)=>`<div class="row ${selected===i?'selected':''} ${audible(i)?'':'dim'}" style="--c:${color(i)}"><div class=track><button class=instrument title="Select ${name(i)} for piano roll"><span class=badge>${icon(['kick','snare','hat','clap','bass','keys'][t.k]||'bass')}</span>${name(i)}</button><button class="mute ${t.mute?'on':''}" title=Mute>M</button><button class="solo ${t.solo?'on':''}" title=Solo>S</button><input type=range aria-label="${name(i)} volume" value="${t.v}"></div>${groups(j=>'<button class="pad" aria-label="'+name(i)+' step '+(j+1)+'" data-i="'+i+'" data-j="'+j+'"></button>')}</div>`).join('')
all('.track').forEach((r,i)=>{let [b,m,s,v]=r.children,t=tracks[i];b.onclick=()=>{selected=i;draw();preview(i,t.root)};m.onclick=()=>{t.mute=!t.mute;draw(false)};s.onclick=()=>{t.solo=!t.solo;draw(false)};range(v);v.oninput=()=>{t.v=+v.value;range(v)}})
let roll=$('roll'),y=roll.scrollTop;document.body.style.setProperty('--c',color(selected))
roll.innerHTML=seq(85).map(a=>{let n=96-a,q=pitch(n);return '<div class="pitch '+(q.includes('#')?'black':'')+'"><button class=key data-key="'+n+'">'+q+'</button>'+seq(16).map(j=>'<button aria-label="'+q+' step '+(j+1)+'" data-n="'+n+'" data-j="'+j+'"></button>').join('')+'</div>'}).join('')
roll.scrollTop=center?(96-tracks[selected].root)*roll.firstElementChild.offsetHeight-roll.clientHeight/2:y
all('.key').forEach(b=>b.onclick=()=>preview(selected,+b.dataset.key));paint();mark(current)
}
function paint(){all('.pad,[data-n]').forEach(b=>{let {i=selected,n,j}=b.dataset,notes=pat()[i][j],on=n?notes.includes(+n):!!notes.length;b.classList.toggle(n?'note':'lit',on);b.setAttribute('aria-pressed',String(on))})}
let stroke
function toggle(b,first){let {i=selected,n,j}=b.dataset,notes=pat()[i][j],v=n?+n:tracks[i].root,on=n?notes.includes(v):!!notes.length
if(first)stroke={add:!on,roll:!!n};if(stroke.roll!==!!n||on===stroke.add)return
pat()[i][j]=stroke.add?[...notes,v]:n?notes.filter(x=>x!==v):[]
if(stroke.add&&!playing)preview(+i,v);paint()}
document.onpointerdown=e=>{if(e.pointerType!=='touch'&&e.button===0&&e.target.matches('.pad,[data-n]'))toggle(e.target,true)}
document.onpointerover=e=>{if(stroke&&e.buttons===1&&e.target.matches('.pad,[data-n]'))toggle(e.target,false)}
document.onpointerup=document.onpointercancel=()=>stroke=null
document.onclick=e=>{if((!e.detail||e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)&&e.target.matches('.pad,[data-n]')){toggle(e.target,true);stroke=null}}
$('choose').onchange=e=>{selected=+e.target.value;draw()}
$('pattern').onchange=e=>{let n=+e.target.value;if(n<0)n=patterns.push(tracks.map(grid))-1;chooseBar(n)}
$('copy').onclick=()=>{chooseBar(patterns.push(structuredClone(pat()))-1);toast('Pattern duplicated')}
function confirmAction(title,fn){let d=$('dialog');d.innerHTML='<h2>'+title+'</h2><div class=line><button class=push id=cancel>Cancel</button><button class=dark id=yes>Confirm</button></div>';$('cancel').onclick=()=>d.close();$('yes').onclick=()=>{d.close();fn();draw(false)};if(!d.open)d.showModal()}
$('clear').onclick=()=>confirmAction('Clear all notes in this pattern?',()=>patterns[p]=tracks.map(grid))
$('erase').onclick=()=>confirmAction('Clear '+name(selected)+' notes?',()=>pat()[selected]=grid())
const read=f=>new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)})
async function decode(t){unlock();let r=await fetch(t.src);t.buffer=await ac.decodeAudioData(await r.arrayBuffer())}
function editor(newTrack){
let d=$('dialog'),t=newTrack?{k:6,v:75,root:60,tone:75,decay:100}:{...tracks[selected]}
d.innerHTML=`<h2>${newTrack?'Add track':'Edit instrument'}</h2><div class=line><label>Sound</label><select id=sound>${sounds.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')}</select></div><div id=sample><input id=audio type=file accept="audio/*"><p id=status></p></div><div class=line><label>Pad note</label><select id=root>${seq(85).map(i=>'<option value="'+(12+i)+'">'+pitch(12+i)+'</option>').join('')}</select></div>${['tone','decay','v'].map((k,i)=>'<div class=line><label>'+['Tone','Decay','Volume'][i]+'</label><input id="'+k+'" type=range min="'+[0,10,0][i]+'" max="'+[100,250,100][i]+'" value="'+t[k]+'"></div>').join('')}<div class=line><button id=test>Audition</button>${!newTrack&&tracks.length>1?'<button id=remove>Delete</button>':''}<button class=push id=cancel>Cancel</button><button class=dark id=apply>${newTrack?'Add':'Apply'}</button></div>`
$('sound').value=t.k;$('root').value=t.root;$('sample').hidden=t.k!==11;$('status').textContent=t.buffer?'Sample loaded':'Choose an audio file'
$('sound').onchange=e=>{t.k=+e.target.value;$('sample').hidden=t.k!==11;$('root').value=t.root=roots[t.k]}
$('root').onchange=e=>t.root=+e.target.value
for(let k of ['tone','decay','v']){range($(k));$(k).oninput=e=>{t[k]=+e.target.value;range(e.target)}}
$('audio').onchange=async e=>{let f=e.target.files[0];if(!f)return;delete t.buffer;try{$('status').textContent='Loading…';t.src=await read(f);await decode(t);$('status').textContent='Sample ready'}catch{$('status').textContent='Could not decode that file'}}
function valid(){if(t.k===11&&!t.buffer){$('status').textContent='Choose a playable sample first';return false}return true}
$('test').onclick=()=>{if(valid()){unlock();voice(ac,bus,t,t.root,ac.currentTime)}}
$('cancel').onclick=()=>d.close()
if($('remove'))$('remove').onclick=()=>confirmAction('Delete track from every pattern?',()=>{tracks.splice(selected,1);patterns.forEach(a=>a.splice(selected,1));selected=Math.max(0,selected-1)})
$('apply').onclick=()=>{if(!valid())return;if(newTrack){selected=tracks.length;addTrack(t.k)}else{let shift=t.root-tracks[selected].root;if(shift)patterns.forEach(a=>a[selected]=a[selected].map(ns=>[...new Set(ns.map(n=>Math.min(96,Math.max(12,n+shift))))]))}tracks[selected]=t;d.close();draw();autosave(true)}
d.showModal()}
$('add').onclick=()=>editor(true);$('edit').onclick=()=>editor(false)
function download(blob,file){
 if(window.LoopdeckFiles||window.chrome?.webview)return saveDevice(blob,file)
 let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),120000)
}
$('file').onchange=async e=>{let f=e.target.files[0];if(!f)return;e.target.value='';try{let a=JSON.parse(await f.text());if(!Number.isInteger(a.p)||!a.tracks.length||!a.patterns[a.p]||!a.tracks.every(t=>Number.isInteger(t.k)&&sounds[t.k]&&Number.isInteger(t.root)&&t.root>=12&&t.root<=96&&[t.v,t.decay,t.tone].every(x=>Number.isFinite(x)&&x>=0&&x<=250))||!a.patterns.every(pa=>pa.length===a.tracks.length&&pa.every(row=>row.length===16&&row.every(ns=>ns.every(n=>Number.isInteger(n)&&n>=12&&n<=96)))))throw Error()
for(let t of a.tracks)if(t.k===11){if(!t.src.startsWith('data:'))throw Error();await decode(t)}
autosave();modal.close()
let entry={...fresh(unique(f.name.replace(/\.json$/i,''))),draft:{tracks:a.tracks.map(({buffer,...t})=>t),patterns:a.patterns,p:+a.p,chain:a.chain===true,selected:0,bpm:Math.max(40,Math.min(240,+a.bpm||120)),swing:a.swing??0,volume:a.volume??80}}
books.set(entry.id,entry);persist(entry);await loadSong(entry.id,true);toast('Project imported')}catch{toast('Unable to open this Loopdeck project')}}
$('wav').onclick=async()=>{
let btn=$('wav'),original=btn.innerHTML;btn.disabled=true
try{
const score=structuredClone(chain?patterns:[pat()]),parts=tracks.map((t,i)=>audible(i)?{...t}:null),bars=score.length,rate=44100,barTime=240/bpm(),size=Math.round(rate*barTime*bars),lead=Math.round(rate*barTime),times=seq(16).map(duration)
const fileName=fileTitle()+(bars>1?'-song':'-bar-'+(p+1))+'.wav'
const ctx=new OfflineAudioContext(1,size+lead,rate),out=setup(ctx)
function schedule(index){
 let time=index<0?0:lead/rate+index*barTime
 let rows=score[index<0?bars-1:index]
 for(let j=0;j<16;j++){
 rows.forEach((row,i)=>{if(parts[i])row[j].forEach(n=>voice(ctx,out,parts[i],n,time))})
 time+=times[j]
 }
}
btn.textContent='Rendering…'
schedule(-1)
let paused=ctx.suspend(lead/rate-.022),done=ctx.startRendering()
for(let i=0;i<bars;i++){
 await paused
 btn.textContent='Rendering '+(i+1)+'/'+bars
 schedule(i)
 if(i+1<bars)paused=ctx.suspend(lead/rate+(i+1)*barTime-.022)
 await ctx.resume()
}
let data=(await done).getChannelData(0),buf=new ArrayBuffer(44+size*2),v=new DataView(buf)
function str(pos,s){[...s].forEach((c,i)=>v.setUint8(pos+i,c.charCodeAt(0)))}
str(0,'RIFF');str(8,'WAVEfmt ');str(36,'data');for(let [o,x] of [[4,36+size*2],[16,16],[24,rate],[28,rate*2],[40,size*2]])v.setUint32(o,x,true)
for(let [o,x] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(o,x,true)
for(let i=0;i<size;i++)v.setInt16(44+2*i,32767*Math.max(-1,Math.min(1,data[i+lead])),true)
await download(new Blob([buf],{type:'audio/wav'}),fileName)}catch{toast('Could not render audio')}finally{btn.disabled=false;btn.innerHTML=original}}
draw()

const road=$('road'),r=road.getContext('2d'),stage=$('highway'),sky=document.createElement('canvas')
let hits=[],lastStep=-1,lastPaint='',stagePlaying
paths.expand='M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'
paths.shrink='M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6'
paths.fold='M5 16l7-8 7 8'
$('expand').innerHTML=icon('expand');$('fold').innerHTML=icon('fold')
$('stagePlay').onclick=()=>$('play').click()
function enlarge(big){
 stage.classList.toggle('big',big);document.body.style.overflow=big?'hidden':''
 $('expand').innerHTML=icon(big?'shrink':'expand');$('expand').title=big?'Restore view':'Expand highway'
}
$('expand').onclick=()=>enlarge(!stage.classList.contains('big'))
$('fold').onclick=()=>{enlarge(false);let closed=stage.classList.toggle('fold');$('fold').setAttribute('aria-expanded',String(!closed));$('fold').title=closed?'Show highway':'Collapse highway'}
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&stage.classList.contains('big'))enlarge(false)})
function strike([j,time,notes,bar]){
 if(p!==bar){p=bar;$('pattern').value=p;paint()}
 mark(j);lastStep=time
 notes.forEach((ns,i)=>{if(ns.length)hits[i]={time,ns}})
}
const spectrum=new Uint8Array(512),levelsByBand=new Float32Array(48)
let reactive=!matchMedia('(prefers-reduced-motion: reduce)').matches,terrain=[],stars=[],flow=0,sceneTime=0,low=0,mid=0,high=0
paths.reactive='M2 11v2m4-6v10m4-14v18m4-15v12m4-10v8m4-6v4'
function syncScene(){
 const b=$('reactive')
 b.innerHTML=icon('reactive');b.classList.toggle('on',reactive);b.setAttribute('aria-pressed',String(reactive))
 b.title=reactive?'Freeze background':'Animate background with music'
 lastPaint=''
}
$('reactive').onclick=()=>{reactive=!reactive;syncScene()}
syncScene()
function landscape(w,h,d){
 sky.width=road.width;sky.height=road.height
 let c=sky.getContext('2d');c.scale(d,d)
 let grad=c.createLinearGradient(0,0,0,h)
 ;[[0,'#090b20'],[.28,'#302154'],[.48,'#a54479'],[.5,'#39194e'],[1,'#090c21']].forEach(([t,v])=>grad.addColorStop(t,v))
 c.fillStyle=grad;c.fillRect(0,0,w,h)
 let seed=32,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 stars=seq(Math.ceil(w*h/2000)).map(()=>[rand()*w,rand()*h*.44,rand(),rand()*6.28])
 for(let [x,y,k] of stars){c.fillStyle='rgba(225,224,255,'+(.28+k*.7)+')';c.fillRect(x,y,.45+k,.45+k)}
 terrain=seq(3).map(j=>{
 let line=[]
 for(let x=0;x<w+50;x+=12+rand()*20)line.push([x,h*(.27+j*.081+.043*Math.sin(x/49+j)+rand()*.09),Math.floor(rand()*48)])
 return line
 })
 c.strokeStyle='#915aca65'
 for(let i=-22;i<=22;i++){c.beginPath();c.moveTo(w*.5,h*.51);c.lineTo(w*(.5+i*.097),h);c.stroke()}
}
function musicScene(w,h){
 let now=ac?.currentTime||0,dt=Math.max(0,Math.min(.08,now-sceneTime)),active=reactive&&playing&&+$('volume').value>0
 sceneTime=now
 let kick=0,hat=0,accent=0,tint='#b275ff',strength=0
 if(active){
 analyser.getByteFrequencyData(spectrum)
 const hz=ac.sampleRate/analyser.fftSize
 function band(a,b){
 let v=0
 for(let k=Math.max(1,Math.floor(a/hz));k<=Math.min(511,Math.ceil(b/hz));k++)v=Math.max(v,spectrum[k])
 return (v/255)**2
 }
 function smooth(old,target){return old+(target-old)*(1-Math.exp(-dt*(target>old?38:9)))}
 low=smooth(low,band(35,145));mid=smooth(mid,band(180,2200));high=smooth(high,band(4000,14000))
 for(let i=0;i<48;i++)levelsByBand[i]=smooth(levelsByBand[i],band(50*1.125**i,50*1.125**(i+1)))
 tracks.forEach((t,i)=>{
 let hit=hits[i]
 if(!hit||!audible(i)||!t.v)return
 let age=now-hit.time,amount=Math.min(1,1.5*t.v/100)*Math.min(1,+$('volume').value/50)
 if(age<0||age>1)return
 if(t.k===0||t.k===10)kick=Math.max(kick,amount*Math.exp(-age*7))
 if(t.k===2)hat=Math.max(hat,amount*Math.exp(-age*11))
 if(t.k===1||t.k===3)accent=Math.max(accent,amount*Math.exp(-age*7))
 let weight=amount*Math.exp(-age*4)*(t.k>=4?1:.44)
 if(weight>strength){strength=weight;tint=color(i)}
 })
 flow+=dt*bpm()/60*Math.min(1,low+mid+high+kick+hat+accent)
 }else{low=mid=high=0;levelsByBand.fill(0);if(!playing)flow=0}
 let bass=Math.min(1,low*.57+kick*.66),spark=Math.min(1,high*.75+hat*.9+accent*.48)
 const c=r
 c.save()
 function halo(x,y,radius,col,alpha){
 if(alpha<.005)return
 let glow=c.createRadialGradient(x,y,0,x,y,radius)
 glow.addColorStop(0,col);glow.addColorStop(1,col+'00')
 c.save();c.globalAlpha=alpha;c.fillStyle=glow;c.fillRect(x-radius,y-radius,2*radius,2*radius);c.restore()
 }
 let rad=Math.min(.17*h,.085*w)*(1+.24*bass),x=w*.148,y=h*.313
 halo(x,y,rad*2.5,'#ff704f',.32+.42*bass)
 halo(w*.89,h*.33,h*.58,tint,Math.min(.65,.36*mid+.33*strength))
 if(spark>.015){
 c.save();c.fillStyle='#fffaff'
 for(let [sx,sy,k,a] of stars){
 let twinkle=Math.max(0,Math.sin(flow*3+a))**4*spark
 if(twinkle<.05)continue
 let len=(2+6*k)*twinkle
 c.globalAlpha=Math.min(1,twinkle*1.6)
 c.fillRect(sx-len,sy,2*len,1);c.fillRect(sx,sy-len,1,2*len)
 }
 c.restore()
 }
 c.save();c.beginPath();c.arc(x,y,rad,0,7);c.clip()
 let grad=c.createLinearGradient(0,y-rad,0,y+rad);grad.addColorStop(0,'#ffe99b');grad.addColorStop(1,'#ff4888');c.fillStyle=grad
 for(let i=0;i<16;i++)c.fillRect(x-rad,y-rad+i*rad/8,2*rad,rad/8*(i<6?1.1:1-i*.035))
 c.restore()
 terrain.forEach((line,j)=>{
 c.beginPath();c.moveTo(0,h*.51)
 for(let [a,b,index] of line){
 let energy=levelsByBand[index],wave=Math.sin(a/w*20-flow*2+j)
 c.lineTo(a,Math.min(h*.507,b-h*(.069*energy+.019*mid*wave+.022*accent)*(1-j*.22)))
 }
 c.lineTo(w,h*.51);c.closePath();c.fillStyle=['#522e68','#30214f','#16142f'][j];c.fill()
 c.strokeStyle='#b477cf88';c.stroke()
 if(strength>.01){c.save();c.globalAlpha=strength*.83;c.strokeStyle=tint;c.lineWidth=1.6;c.stroke();c.restore()}
 })
 for(let i=0;i<12;i++){
 let z=((i+flow)%12)/12,gy=h*(.51+.49*z*z)
 c.fillStyle='#945dd978';c.fillRect(0,gy,w,1+z*.7)
 if(i%3===0){c.fillStyle=tint;c.globalAlpha=.52*strength+.23*bass;c.fillRect(0,gy,w,1.5+z);c.globalAlpha=1}
 }
 if(accent>.01){halo(w*.1,h*.52,h*.4,'#ff79ce',accent*.39);halo(w*.9,h*.52,h*.4,'#ff79ce',accent*.39)}
 c.restore()
}
// Project a glossy eighth-note mesh into a small depth buffer. Reuse views across lanes.
const noteViews=new Map()
function noteView(view){
 if(noteViews.has(view))return noteViews.get(view)
 const res=156,bitmap=document.createElement('canvas')
 bitmap.width=bitmap.height=res
 const ctx=bitmap.getContext('2d'),img=ctx.createImageData(res,res),depth=new Float32Array(res*res).fill(-Infinity)
 const {sin,cos,PI}=Math,yaw=view*.05,cy=cos(yaw),sy=sin(yaw)
 function project([x,y,z]){
 let X=x*cy+z*sy,Z=z*cy-x*sy,Y=y*.984-Z*.178
 Z=Z*.984+y*.178
 let f=134/(1-Z*.27)
 return [78+X*f,78-Y*f,Z]
 }
 function face(a,b,c){
 let dx=b[0]-a[0],dy=b[1]-a[1],dz=(b[2]-a[2])*134,ex=c[0]-a[0],ey=c[1]-a[1],ez=(c[2]-a[2])*134,D=dx*ey-dy*ex
 if(Math.abs(D)<.0001)return
 let nx=(dy*ez-dz*ey)/D,ny=(dz*ex-dx*ez)/D,nz=1/Math.hypot(nx,ny,1)
 nx*=nz;ny*=nz
 let diffuse=Math.max(0,-.41*nx-.63*ny+.66*nz),shine=Math.pow(Math.max(0,-.26*nx-.4*ny+.878*nz),30),rim=(1-nz)**3
 let light=.37+.78*diffuse+.48*rim,white=Math.min(1,shine*.95+rim*.47+Math.max(0,light-1))
 let x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(res-1,Math.ceil(Math.max(a[0],b[0],c[0])))
 let y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(res-1,Math.ceil(Math.max(a[1],b[1],c[1])))
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
 let u=((x-a[0])*ey-(y-a[1])*ex)/D,v=((y-a[1])*dx-(x-a[0])*dy)/D
 if(u<-.001||v<-.001||u+v>1.001)continue
 let n=y*res+x,z=a[2]+(dz*u+ez*v)/134
 if(depth[n]>=z)continue
 depth[n]=z;img.data[n*4]=255*Math.min(light,1)*(1-white);img.data[n*4+1]=255*white;img.data[n*4+3]=255
 }}
 function surface(m,n,fn){
 let prev
 for(let j=0;j<=m;j++){
 let row=seq(n+1).map(k=>project(fn(j/m,2*PI*k/n)))
 if(prev)for(let k=0;k<n;k++){face(prev[k],prev[k+1],row[k]);face(row[k],prev[k+1],row[k+1])}
 prev=row
 }}
 surface(32,56,(u,a)=>{let t=PI*u,x=.252*sin(t)*cos(a),y=.169*cos(t);return [-.164+x*.927-y*.375,-.317+x*.375+y*.927,.174*sin(t)*sin(a)]})
 surface(12,40,(u,a)=>[.02+.054*cos(a),-.29+.783*u,.054*sin(a)])
 surface(1,40,(u,a)=>[.02+.054*u*cos(a),.493,.054*u*sin(a)])
 surface(40,36,(u,a)=>{let width=.062*(1-u**4)+.009
 return [-.022+.337*sin(u*2.04)+width*cos(a),.425-.47*u+.068*(1-u)*cos(a),.066*sin(a)*(1-u**3)+.06*sin(PI*u)]})
 noteViews.set(view,img);return img
}
const sprites=new Map()
function sprite(view,c){
 const key=view+c
 if(sprites.has(key))return sprites.get(key)
 const mask=noteView(view),bmp=document.createElement('canvas');bmp.width=bmp.height=mask.width
 let ctx=bmp.getContext('2d'),out=ctx.createImageData(bmp.width,bmp.height),rgb=c.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
 for(let i=0;i<mask.data.length;i+=4)if(mask.data[i+3]){
 for(let j=0;j<3;j++)out.data[i+j]=rgb[j]*mask.data[i]+mask.data[i+1]
 out.data[i+3]=255}
 ctx.putImageData(out,0,0);sprites.set(key,bmp);return bmp
}
function ring(x,y,rad,c,flash=0){
 r.save();r.translate(x,y);r.scale(1,.32)
 r.beginPath();r.arc(0,0,rad,0,Math.PI*2);r.fillStyle='#080b1b';r.fill()
 r.strokeStyle=c;r.shadowColor=c;r.shadowBlur=8;r.lineWidth=Math.max(2,rad*.102);r.stroke()
 if(flash>0){r.globalAlpha=flash;r.fillStyle=c;r.fill();r.beginPath();r.arc(0,0,rad*(2-flash),0,Math.PI*2);r.strokeStyle='white';r.stroke()}
 r.restore()
}

function highwayFrame(){
 if(stagePlaying!==playing){stagePlaying=playing;$('stagePlay').innerHTML=icon(playing?'pause':'play')}
 if(stage.classList.contains('fold'))return
 let w=road.clientWidth,h=road.clientHeight,d=Math.min(devicePixelRatio,2)
 if(!w||!h)return
 let sig=playing?'':JSON.stringify([w,h,d,current,p,chain,tracks.map(t=>[t.k,t.solo,t.mute]),pat(),$('speed').value,$('swing').value,repeat])
 if(sig&&lastPaint===sig)return
 lastPaint=sig
 if(road.width!==Math.round(w*d)||road.height!==Math.round(h*d)||!sky.width||sky.width===300&&sky.height===150){
 road.width=Math.round(w*d);road.height=Math.round(h*d);landscape(w,h,d)}
 r.setTransform(d,0,0,d,0,0);r.drawImage(sky,0,0,w,h);musicScene(w,h)
 let N=tracks.length,center=w/2,bottom=Math.min(w*(w<650?.96:.78),N*h*.53),top=bottom*(w<650?.62:.39),start=h*.112,finish=h-Math.min(78,h*.157),lane=bottom/N
 const width=u=>top+(bottom-top)*u,X=(i,u)=>center+(i/N-.5)*width(u),Y=u=>start+(finish-start)*u
 function poly(points,fill,stroke,size=1){r.beginPath();for(let [x,y] of points)r.lineTo(x,y);r.closePath();if(fill){r.fillStyle=fill;r.fill()}if(stroke){r.lineWidth=size;r.strokeStyle=stroke;r.stroke()}}
 function strip(i,j,a,b,fill,stroke){poly([[X(i,a),Y(a)],[X(j,a),Y(a)],[X(j,b),Y(b)],[X(i,b),Y(b)]],fill,stroke)}
 for(let i of [0,N]){

 poly([[X(i,0),Y(0)],[X(i,1.04),Y(1.04)],[X(i,1.04),Y(1.04)+11],[X(i,0),Y(0)+3]],'#392b62','#ab92ff')
 }
 strip(0,N,0,1.04,'#0c0c21ed','#827aa7')
 for(let i=0;i<N;i++)strip(i,i+1,0,1.04,color(i)+'0d','#ffffff25')
 for(let i of [0,N]){r.shadowBlur=10;r.shadowColor='#9465ff';strip(i-.009,i+.009,0,1.04,'#bdabff');r.shadowBlur=0}
 let now=ac?.currentTime||0,beat=15/bpm(),travel=beat*8/+$('speed').value
 let bar=playing?(queue[0]?.[3]??cue):p,j=playing?(queue[0]?.[0]??next):current<0?0:current,dt=playing?(queue[0]?.[1]??at)-now:0,events=[]
 for(let z=0;z<20&&bar>=0&&j<16&&dt<=travel;z++){
 let u=(1-dt/travel)/(1+dt/travel*(bottom/top-1))
 if(u>=0)events.push({j,u,bar,notes:playing&&z===0?queue[0]?.[2]:null})
 dt+=duration(j);if(++j===16){j=0;bar=afterBar(bar)}
 }
 for(let {j,u} of events)strip(0,N,u,u+(j%4===0?2:1)/(finish-start),j%4===0?'#ffffff59':'#ffffff17')
 const size=Math.min(lane*.68,h*.181,100)
 function label(s,x,y,sz,c,max){r.textAlign='center';r.textBaseline='middle';r.fillStyle=c;r.font='bold '+sz+'px monospace';r.fillText(s,x,y,max)}
 strip(0,N,.997,1.003,'#ffffffaa')
 for(let i=0;i<N;i++){
 let x=X(i+.5,1),c=color(i),age=playing&&hits[i]?now-hits[i].time:1,flash=Math.max(0,1-age/.2)
 r.globalAlpha=audible(i)?1:.26
 if(flash){r.save();r.globalAlpha*=flash*.32;strip(i,i+1,.71,1.04,c);r.restore()}
 ring(x,finish,Math.min(lane*.39,size*.66),c,flash)
 if(flash&&audible(i)){
 r.save();r.globalAlpha=flash;r.fillStyle=c;r.shadowBlur=7;r.shadowColor=c
 for(let k=0;k<9;k++){let a=k*2.4,l=size*(1-flash)*(.8+k%3*.22);r.fillRect(x+Math.cos(a)*l*.77,finish-l*(.65+.35*Math.sin(a)),3,3)}
 r.restore()}
 label(name(i),x,finish+(h-finish)*.69,Math.min(16,lane*.2),c,lane*.88)
 r.globalAlpha=1
 }
 for(let {j,u,bar,notes} of events.reverse()){
 for(let i=0;i<N;i++){
 let ns=notes?notes[i]:patterns[bar][i][j];if(!ns.length||!audible(i))continue
 let x=X(i+.5,u),y=Y(u),s=size*width(u)/bottom,c=color(i),view=Math.round(8*Math.sin(u*4.4+i*.83+j*.36)+3*(.5-i/N))
 r.save();r.translate(x,y);r.scale(1,.27);r.beginPath();r.arc(0,0,s*.43,0,Math.PI*2);r.fillStyle='#030210bd';r.fill();r.restore()
 r.shadowBlur=Math.min(13,s*.19);r.shadowColor=c+'bc'
 r.drawImage(sprite(view,c),x-s*.5,y-s*.95,s,s);r.shadowBlur=0
 if(tracks[i].k>=4&&width(u)/N>s*1.5){
 let max=width(u)/N*.48-s*.36
 label(ns.map(pitch).join('+'),x+s*.36+max/2,y-s*.34,Math.min(15,Math.max(10,s*.24)),'#fff',max)}
 }}
}
halt();animate()
