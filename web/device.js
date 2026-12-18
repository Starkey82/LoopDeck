'use strict'
let exporting=false
function sendToWindows(msg) {
  const bridge=window.chrome.webview
  return new Promise(resolve=>{
    const receive=e=>{
      bridge.removeEventListener('message',receive)
      resolve(e.data)
    }
    bridge.addEventListener('message',receive)
    bridge.postMessage(msg)
  })
}
async function saveDevice(blob, file) {
  if(exporting){toast('An export is in progress');return}
  exporting=true
  const output = window.LoopdeckFiles
  try {
    if(output){
      if(!output.begin(file,blob.size,file.endsWith('.wav')))throw Error()
    }else{
      const result=await sendToWindows('start '+blob.size+' '+file)
      if(result==='cancel')return
      if(result==='extension'){toast('Keep the original file extension');return}
      if(result!=='ready')throw Error()
    }
    const chunkSize = 120 * 1024
    for (let i=0; i<blob.size; i+=chunkSize) {
      const url = await read(blob.slice(i, i+chunkSize))
      const data=url.slice(url.indexOf(',')+1)
      if (output ? !output.chunk(data) : await sendToWindows('data '+data)!=='ready') throw Error()
    }
    if(output ? !output.finish() : await sendToWindows('end')!=='saved') throw Error()
    if(!output)toast('File saved')
  } catch {
    if(output)output.abort()
    else await sendToWindows('abort')
    toast('Could not export the file')
  } finally { exporting=false }
}
function prepareExit() {
  if (playing) halt(true)
  autosave()
}
function backInStudio() {
  if (modal.open) modal.close()
  else if (stage.classList.contains('big')) enlarge(false)
  else if (document.body.classList.contains('mixing')) $('mixer').click()
  else { prepareExit(); return false }
  return true
}
for (const [id,label] of Object.entries({
  play:'Play or pause',stop:'Stop',loop:'Repeat',stagePlay:'Play or pause',fold:'Toggle Note Highway',
  expand:'Toggle full screen',copy:'Duplicate pattern',erase:'Clear track',up:'Increase tempo',down:'Decrease tempo'
})) $(id).setAttribute('aria-label',label)
$('msg').setAttribute('role','status')
$('tempo').inputMode='numeric'
const pads = $('rack').closest('section')
pads.id='sequencer'
const piano = $('roll').closest('section')
piano.id='piano'
for (let section of [pads,piano]) {
  const nav=document.createElement('div')
  nav.className='banks'
  nav.innerHTML='<span class="tiny">Steps</span><button data-bank="1" aria-pressed="true">1 – 8</button><button data-bank="2" aria-pressed="false">9 – 16</button>'
  if (section === pads) nav.innerHTML+='<button id="mixer" class="push" aria-pressed="false">Mixer</button>'
  section.firstElementChild.after(nav)
}
for (let btn of all('[data-bank]')) btn.onclick=()=>{
  const bank=btn.dataset.bank
  document.body.classList.toggle('second',bank==='2')
  document.body.classList.remove('mixing')
  $('mixer').setAttribute('aria-pressed','false')
  all('[data-bank]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.bank===bank)))
}
$('mixer').onclick=()=>{
  const active=document.body.classList.toggle('mixing')
  $('mixer').setAttribute('aria-pressed',String(active))
}
document.addEventListener('keydown',e=>{
  if (modal.open || !(e.ctrlKey||e.metaKey)) return
  if (e.key.toLowerCase()==='o') { e.preventDefault(); $('file').click() }
  if (e.key.toLowerCase()==='e') { e.preventDefault(); $('wav').click() }
})
if (window.LoopdeckFiles) document.addEventListener('visibilitychange',()=>{
  if (document.hidden) prepareExit()
})
// The note highway can be folded to leave more room for editing.
$('fold').addEventListener('click',()=>{
  try { localStorage.setItem('loopdeck.fold',stage.classList.contains('fold')?'1':'0') } catch {}
})
try { if (localStorage.getItem('loopdeck.fold')==='1') $('fold').click() } catch {}
if (window.chrome?.webview || !window.LoopdeckFiles) {
  const about=document.createElement('button')
  about.className='legal'
  about.textContent='WebView2 license'
  about.onclick=async()=>{
    const res=await fetch('LICENSE.txt')
    if(!res.ok)return
    const content=await res.text()
    show('<div class="line"><h2>Microsoft WebView2</h2><button class="push" id="closeLegal">Close</button></div><pre></pre>')
    modal.classList.add('wide')
    modal.querySelector('pre').textContent=content
    $('closeLegal').onclick=()=>modal.close()
  }
  document.querySelector('main').append(about)
}
