// Each entry keeps a manual checkpoint plus an optional autosaved working copy.
const originals=[...$('song').options].map(o=>[o.value,o.text])
const beatlesTitles=Array.from(beatlesPresets,([id,preset])=>[id,preset.title+' · The Beatles'])
const factory=new Map([...originals,...beatlesTitles])
const demoData=structuredClone(snapshot()),books=new Map(),modal=$('dialog')
let db,ready=false,baseline='',saveTimer,loading=false,writeNumber=0
function snapshot(){
 return {tracks:tracks.map(({buffer,...t})=>t),patterns,p,chain,selected,bpm:bpm(),swing:$('swing').value,volume:$('volume').value}
}
function signature(){
 return JSON.stringify([tracks.map(({buffer,src,...t})=>t),patterns,chain,bpm(),$('swing').value,$('volume').value])
}
function titleOf(id=activeSong){return books.get(id)?.title||factory.get(id)||'Untitled'}
function fileTitle(){return titleOf().replace(/[^a-z0-9 _.-]/gi,'_')}
function statusText(text){$('saveState').textContent=text}
function defaultStatus(){
 let song=books.get(activeSong)
 statusText(!db?'Memory only · Export JSON':!song?'Factory preset':song.draft?'Draft autosaved':'Saved on this device')
}
function options(){
 let el=$('song');el.replaceChildren()
 for(let [label,items] of [['My Songs',sorted().map(s=>[s.id,s.title+(s.draft?' •':'')])],['Factory presets',originals],['The Beatles',beatlesTitles]]){
 if(!items.length)continue
 let group=document.createElement('optgroup');group.label=label
 for(let [id,text] of items)group.append(new Option(text,id))
 el.append(group)
 }
 el.value=activeSong
}
function sorted(){return [...books.values()].sort((a,b)=>b.updated-a.updated)}
function remember(){try{localStorage.setItem('loopdeck.last',activeSong)}catch{}}
function persist(entry,remove=false,original=null){
 const stamp=++writeNumber
 if(!db){defaultStatus();return}
 statusText('Saving…')
 window.savingSong=true
 function failed(){if(stamp===writeNumber){window.savingSong=false;statusText('Save failed · Export JSON');toast('Storage unavailable. Back up your song with Export JSON.');baseline=''}}
 try{
 let tx=db.transaction('songs','readwrite'),store=tx.objectStore('songs')
 if(original)store.put(original)
 if(remove)store.delete(entry.id);else store.put(entry)
 tx.onabort=failed
 tx.oncomplete=()=>{if(stamp===writeNumber){window.savingSong=false;defaultStatus()}}
 }catch{failed()}
}
function fresh(title){return {id:crypto.randomUUID(),title,updated:Date.now()}}
function unique(title,except){
 let base=title.trim().slice(0,65)||'Untitled',result=base,n=2
 while([...books.values()].some(s=>s.id!==except&&s.title.toLowerCase()===result.toLowerCase()))result=base+' '+n++
 return result
}
function checkpoint(entry,manual,original=null){
 let data=structuredClone(snapshot())
 if(manual){entry.saved=data;delete entry.draft}else entry.draft=data
 entry.updated=Date.now();books.set(entry.id,entry);activeSong=entry.id
 baseline=signature();options();remember();persist(entry,false,original)
}
function autosave(force=false){
 clearTimeout(saveTimer)
 if(!ready||loading||(!force&&baseline===signature()))return
 let entry=books.get(activeSong)||fresh(unique(titleOf().split(' · ')[0]+' remix'))
 checkpoint(entry,false)
}
function changed(){
 if(!ready||loading)return
 clearTimeout(saveTimer)
 if(baseline===signature()){if($('saveState').textContent==='Unsaved edits')defaultStatus();return}
 statusText('Unsaved edits')
 saveTimer=setTimeout(autosave,450)
}
async function loadSong(id,skip=false){
 if(loading)return
 if(!skip)autosave()
 const entry=books.get(id)
 const source=entry ? (entry.draft||entry.saved) : id==='demo' ? demoData : beatlesPresets.get(id)?.build() ?? arrange(id)
 let a=structuredClone(source),resume=playing
 loading=true;document.querySelector('main').inert=true
 try{
 for(let part of a.tracks)if(part.k===11)await decode(part)
 halt();activeSong=id;tracks=a.tracks;patterns=a.patterns;selected=a.selected??0;chain=!!a.chain;p=a.p
 $('tempo').value=a.bpm??a.tempo;$('swing').value=a.swing;$('volume').value=a.volume??80
 transportReset();setMode();levels();draw();options();remember();baseline=signature();defaultStatus()
 if(resume)$('play').click()
 }catch{options();toast('Could not load this song. Check its samples.')}
 finally{loading=false;document.querySelector('main').inert=false}
}
modal.addEventListener('close',()=>{if(!modal.open)modal.classList.remove('wide')})
function show(html){
 modal.classList.remove('wide');modal.innerHTML=html
 if(!modal.open)modal.showModal()
}
function askName(heading,suggestion,action,label='Save',except){
 show('<form id="naming"><h2></h2><p><label for="songTitle">Song name</label></p><input id="songTitle" required maxlength="68" autocomplete="off"><p class="hintText" id="nameHint">Saved on this device. Export JSON to back up your song.</p><div class="line"><button type="button" id="cancel" class="push">Cancel</button><button type="submit" class="dark" id="submitTitle"></button></div></form>')
 modal.querySelector('h2').textContent=heading
 $('submitTitle').textContent=label
 let field=$('songTitle');field.value=unique(suggestion,except);field.focus();field.select()
 $('cancel').onclick=()=>modal.close()
 $('naming').onsubmit=e=>{
 e.preventDefault();let title=field.value.trim()
 if(!title||[...books.values()].some(s=>s.id!==except&&s.title.toLowerCase()===title.toLowerCase())){$('nameHint').textContent='Enter a unique song name.';field.focus();return}
 modal.close();action(title)
 }
}
function saveSong(asCopy=false){
 autosave()
 let entry=books.get(activeSong)
 if(entry?.saved&&!asCopy){checkpoint(entry,true);return}
 let suggested=entry?entry.title+(asCopy&&entry.saved?' copy':''):titleOf().split(' · ')[0]+' remix'
 askName(asCopy?'Save As':'Save Song',suggested,title=>{
 if(entry&&!entry.saved){entry.title=title;checkpoint(entry,true)}
 else{
 if(entry&&asCopy)delete entry.draft
 checkpoint(fresh(title),true,entry)
 }
 },'Save',entry&&!entry.saved?entry.id:null)
}
function newSong(){
 autosave()
 askName('New Song','Untitled',title=>{
 let a=structuredClone(demoData);a.patterns=[a.tracks.map(grid)];a.p=0;a.chain=false;a.bpm=120;a.swing=0
 let entry={...fresh(title),saved:a};books.set(entry.id,entry);persist(entry);loadSong(entry.id,true)
 },'Create')
}
function confirmSong(message,label,fn){
 show('<h2></h2><p class="hintText">This action cannot be undone.</p><div class="line"><button class="push" id="cancel">Cancel</button><button class="dark" id="proceed"></button></div>')
 modal.querySelector('h2').textContent=message;$('proceed').textContent=label
 $('cancel').onclick=libraryView;$('proceed').onclick=()=>{modal.close();fn()}
}
function libraryView(){
 autosave()
 show('<div class="line"><h2>My Songs</h2><button class="push" id="closeSongs">Close</button></div><p class="hintText">Songs and drafts stay on this device. Export the current song as JSON to back it up or open it on another device.</p><div class="line files"><button id="blank">+ New Song</button><button id="openFile">Import JSON</button><button id="backup">Export JSON</button></div><div id="songRows"></div><h3>Factory presets</h3><div id="factoryList"></div>')
 modal.classList.add('wide')
 $('closeSongs').onclick=()=>modal.close()
 $('blank').onclick=newSong
 $('openFile').onclick=()=>$('file').click()
 $('backup').onclick=()=>{modal.close();download(new Blob([JSON.stringify(snapshot())],{type:'application/json'}),fileTitle()+'.json')}
 $('backup').title='Export current song · '+titleOf()
 function button(parent,text,fn){let b=document.createElement('button');b.textContent=text;b.onclick=fn;parent.append(b);return b}
 if(!books.size)$('songRows').textContent='Your saved songs and drafts will appear here.'
 for(let s of sorted()){
 let row=document.createElement('div');row.className='songRow';$('songRows').append(row)
 let info=document.createElement('div');row.append(info)
 let heading=document.createElement('strong');heading.textContent=s.title;info.append(heading)
 let detail=document.createElement('div'),data=s.draft||s.saved
 detail.className='hintText';detail.textContent=[s.id===activeSong?'Current':'',s.draft?'Draft':'Saved',data.bpm+' BPM',data.patterns.length+' bar'+(data.patterns.length===1?'':'s')].filter(Boolean).join(' · ');info.append(detail)
 button(row,'Open',()=>{modal.close();loadSong(s.id)}).className='dark'
 button(row,'Rename',()=>askName('Rename Song',s.title,title=>{s.title=title;persist(s);options();libraryView()},'Rename',s.id))
 button(row,'Duplicate',()=>askName('Duplicate Song',s.title+' copy',title=>{let copy={...fresh(title),saved:structuredClone(data)};books.set(copy.id,copy);persist(copy);options();libraryView()},'Duplicate'))
 if(s.saved&&s.draft)button(row,'Revert',()=>confirmSong('Restore the last save of “'+s.title+'”?','Revert',()=>{delete s.draft;persist(s);if(activeSong===s.id)loadSong(s.id,true);else{options();libraryView()}}))
 button(row,'Delete',()=>confirmSong('Delete “'+s.title+'”?','Delete',()=>{books.delete(s.id);persist(s,true);if(activeSong===s.id)loadSong('demo',true);else{options();libraryView()}}))
 }
 for(let [id,title] of originals)button($('factoryList'),title,()=>{modal.close();loadSong(id)})
 const collection=document.createElement('section')
 collection.className='beatlesList'
 collection.innerHTML='<h3>The Beatles <span>Instrumental loops</span></h3>'
 modal.append(collection)
 for(const [id,preset] of beatlesPresets){
   const b=button(collection,preset.title,()=>{modal.close();loadSong(id)})
   const details=document.createElement('span')
   details.textContent=preset.bars+' bars · '+preset.tempo+' BPM'
   b.append(details)
   if(id===activeSong)b.setAttribute('aria-current','true')
 }
}
$('song').onchange=e=>loadSong(e.target.value)
$('save').onclick=()=>saveSong()
$('saveAs').onclick=()=>saveSong(true)
$('mySongs').onclick=libraryView
$('newSong').onclick=newSong
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!modal.open&&ready)saveSong(e.shiftKey)}})
for(let event of ['input','change','click','pointerdown','pointerover'])document.addEventListener(event,e=>{
 if(event.startsWith('pointer')&&!e.buttons)return
 queueMicrotask(changed)
})
window.addEventListener('pagehide',()=>autosave())
document.addEventListener('visibilitychange',()=>{if(document.hidden)autosave()})
async function initSongs(){
 document.querySelector('main').inert=true
 try{
 const records=await new Promise((resolve,reject)=>{
 let req=indexedDB.open('loopdeck-library',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('songs',{keyPath:'id'})
 req.onerror=reject;req.onsuccess=()=>{
 db=req.result
 let read=db.transaction('songs').objectStore('songs').getAll()
 read.onsuccess=()=>resolve(read.result);read.onerror=reject
 }
 })
 for(let entry of records)books.set(entry.id,entry)
 }catch{db=null;toast('Storage unavailable. Use My Songs → Export JSON for backups.')}
 let last
 try{last=localStorage.getItem('loopdeck.last')}catch{}
 baseline=signature();ready=true
 await loadSong(books.has(last)||factory.has(last)?last:'demo',true)
}
initSongs()
