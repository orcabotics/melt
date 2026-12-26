import {startComparison} from './assets/results.js'
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const low=reduced||navigator.connection?.saveData||navigator.hardwareConcurrency<=2
const anticipate=!low&&!['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType)
const colors=['#a3eeef','#4ed7d3','#21b8bb']
const hero=$('.hero')
// The pending state is in the initial stylesheet, before the first paint.
function openScene(){
 const dots=$('#particles')
 if(!low){
   let seed=3192
   const rand=()=>((seed=seed*16807%2147483647)/2147483647)
   const ns='http://www.w3.org/2000/svg'
  
   for(let i=0;i<3;i++){
    const span=i===1?63:72,mid=11+i*39
    for(let k=0;k<112;k++){
     const x=(k%16+.5)/16,y=(Math.floor(k/16)+.5)/7
     const dot=document.createElementNS(ns,'circle')
     const dx=(.5-x)*span*.46+(rand()-.5)*(23+10*i)
     const dy=(rand()-.5)*(18+i*3)+3*Math.sin(x*6+i)
     dot.setAttribute('cx',123-3*y+span*x)
     dot.setAttribute('cy',mid-11+22*y)
     dot.setAttribute('r',.95+rand()*1.04)
     dot.setAttribute('fill',colors[i]);dots.append(dot)
     dot.animate([{transform:'translate('+dx+'px,'+dy+'px)',opacity:.14},
       {opacity:.96,offset:.47},{transform:'translate(0,0)',opacity:1,offset:.82},{opacity:0}],
       {duration:876+rand()*120,delay:i*68+rand()*40,fill:'both',easing:'cubic-bezier(.26,.08,.35,1)'}).onfinish=()=>dot.remove()
    }
   }
 }
 hero.classList.add('ready')
}
Promise.race([Promise.allSettled(all('.photo img').map(im=>im.decode())),new Promise(r=>setTimeout(r,400))]).then(openScene)
if(!low){
 const endMark=$('footer .word use:last-child')
 const repeat=new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting)return
  repeat.disconnect()
  endMark.animate([{opacity:0,transform:'translateX(-6px)'},{opacity:1,transform:'none'}],{duration:680,fill:'both',easing:'ease-out'})
 })
 repeat.observe($('footer'))
}
const menu=$('#menu')
menu.onclick=()=>menu.setAttribute('aria-expanded',menu.getAttribute('aria-expanded')!=='true')
document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.setAttribute('aria-expanded',false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.setAttribute('aria-expanded',false)})
all('a[href^="#"]').forEach(link=>link.onclick=e=>{
 e.preventDefault();let hash=link.hash
 history.pushState(null,'',hash)
 $(hash).scrollIntoView({behavior:low?'instant':'smooth'})
})
const demos=[
 ['Tennis ball',['B11','B02','B13'],[
 'After contact, the tennis ball rolls back. The gripper tracks it again and closes.',
 'The gripper intercepts the ball on the near side of the table.',
 'The wrist turns to reach the ball near the base of the arm.']],
 ['Continuous picks',['small_box_02','small_box_01','small_box_03','Large_Box'],
 [...Array(3).fill('Small bin.'),'Large bin.']],
 ['Rolling orange',['O04','O09'],['The gripper turns to meet an orange rolling diagonally across the table.','The gripper follows the orange across the front of the workspace.']],
 ['Wind-up frog',['F01','F02'],['The gripper follows a hopping wind-up frog.','The gripper adjusts its approach as the frog moves.']]
]
const movie=$('#movie video'),seek=$('#playhead'),stage=$('.stage')
const frames=$('.rolloutFrames'),toggle=$('.stage .toggle'),clock=$('.time')
let demo=$('#demo'),shown=frames.querySelector('img'),queued=null
let visible=false,paused=!!low,tick=0

function release(layer){
 layer.remove()
 if(layer instanceof HTMLVideoElement){
  layer.removeAttribute('src')
  layer.load()
 }
}
// First frames from the actual clips, packed in rollout order, then five comparison rows.
const starts=new Image(),slots=demos.flatMap(row=>row[1])
function loadStarts(){
 if(!starts.src)starts.src='assets/starts.webp'
}
starts.onload=()=>{if(shown.tagName!=='IMG'||demo.dataset.src!==slots[0])preview(demo)}
function preview(video){
 if(video!==demo||shown===demo||video.readyState>=2||!starts.naturalWidth)return
 const i=slots.indexOf(video.dataset.src)
 if(i<0)return
 const still=document.createElement('canvas')
 still.width=640;still.height=360
 still.setAttribute('aria-hidden','true')
 still.getContext('2d').drawImage(starts,i%2*640,Math.floor(i/2)*360,640,360,0,0,640,360)
 shown.replaceWith(still)
 release(shown)
 shown=still
}
// Retain the outgoing layer until the incoming one is ready to paint.
function reveal(video){
 if(video!==demo||shown===video||video.readyState<2)return
 release(shown)
 shown=video
}
function onFrame(video){
 const ready=()=>requestAnimationFrame(()=>reveal(video))
 if(video.readyState>=2)ready()
 else video.requestVideoFrameCallback?.(ready)
 // Some browsers suspend frame callbacks on a paused or occluded video.
 video.onplaying=()=>{
  requestAnimationFrame(ready)
  if(video===demo)prepareNext()
 }
 video.onloadeddata=()=>{if(video.paused)requestAnimationFrame(ready)}
 video.ontimeupdate=()=>{if(video===demo){progress();prepareNext()}}
 video.onended=()=>{if(video===demo)step(1)}
}
function load(video,preload='auto'){
 if(video.hasAttribute('src'))return
 video.muted=true
 video.preload=preload
 video.src='assets/'+video.dataset.src+'.mp4?v=720'
}
function makeVideo(src,preload){
 const video=document.createElement('video')
 video.playsInline=video.defaultMuted=true
 video.dataset.src=src
 load(video,preload)
 return video
}
// Only prepare likely choices. Reuse the same decoder on selection.
const standby=new Map()
function warm(src){
 if(!anticipate||document.hidden||src===demo.dataset.src||src===queued?.dataset.src||standby.has(src))return
 if(standby.size===3){
  const [key,unused]=standby.entries().next().value
  standby.delete(key)
  release(unused)
 }
 // Ask for the head only. Browsers can decode the opening frame without fetching the full clip.
 standby.set(src,makeVideo(src,'metadata'))
}
function takeVideo(src){
 const video=standby.get(src)
 standby.delete(src)
 if(video&&!video.error){
  video.preload='auto'
  return video
 }
 return makeVideo(src)
}
function intent(button,source){
 button.onpointerenter=button.onfocus=()=>warm(source())
}
function prepareNext(){
 if(low||queued||paused||!visible||demo.paused||!demo.duration)return
 // Prioritize the running clip. Only warm its successor near the end.
 if(demo.duration-demo.currentTime>2.2||!demo.buffered.length)return
 if(demo.buffered.end(demo.buffered.length-1)<demo.duration-.15)return
 const list=demos[task][1]
 queued=takeVideo(list[(take+1)%list.length])
}
function progress(){
 const ratio=demo.currentTime/(demo.duration||1)
 seek.value=ratio*1000
 seek.style.setProperty('--played',ratio*100+'%')
 const time=Math.floor(demo.currentTime/60)+':'+String(Math.floor(demo.currentTime%60)).padStart(2,'0')
 if(clock.textContent!==time)clock.textContent=time
 if(seek.getAttribute('aria-valuetext')!==time)seek.setAttribute('aria-valuetext',time)
}
function track(){
 progress()
 if(!demo.paused)tick=requestAnimationFrame(track)
}
function sync(){
 const play=visible&&!paused&&!document.hidden&&!$('dialog[open]')
 // Visibility and buffering may briefly suspend playback without changing the user's choice.
 const label=paused?'Play rollout':'Pause rollout'
 if(toggle.getAttribute('aria-label')!==label){
  toggle.setAttribute('aria-label',label)
  toggle.querySelector('use').setAttribute('href',paused?'#play':'#pause')
 }
 cancelAnimationFrame(tick)
 if(!play){
  demo.pause()
  if(queued){release(queued);queued=null}
  return
 }
 const video=demo
 load(video)
 video.play().catch(err=>{
  if(video!==demo||err.name==='AbortError')return
  paused=true
  sync()
 })
 tick=requestAnimationFrame(track)
}
function switchVideo(src){
 const old=demo
 old.pause()
 old.removeAttribute('id')
 old.setAttribute('aria-hidden','true')
 if(old!==shown)release(old)
 if(queued&&queued.dataset.src!==src){
  release(queued)
  queued=null
 }
 demo=queued||takeVideo(src)
 queued=null
 demo.id='demo'
 onFrame(demo)
 frames.prepend(demo)
 preview(demo)
 progress()
}
onFrame(demo)
sync()
function resume(){
 paused=false
 if(!visible){
  const rect=frames.getBoundingClientRect()
  visible=rect.top<innerHeight&&rect.bottom>0
 }
 sync()
}
toggle.onclick=()=>{
 if(paused&&demo.duration&&demo.currentTime>=demo.duration)step(1)
 else if(paused)resume()
 else{paused=true;sync()}
}
frames.onclick=()=>toggle.click()
if(!low){
 // The first clip gets priority. Fetch other tasks only after it has buffered.
 let nearby=false,primed=false
 function primeChoices(){
  if(!anticipate||!nearby||primed||document.hidden||demo.readyState<3)return
  primed=true
  for(const [i,[,sources]] of demos.entries()){
   if(i!==task)warm(sources[recent[i]])
  }
 }
 const warmup=new IntersectionObserver(([entry])=>{
  nearby=entry.isIntersecting
  if(!nearby){
   for(const video of standby.values())release(video)
   standby.clear()
   return
  }
  loadStarts()
  load(demo)
  primeChoices()
 },{rootMargin:anticipate?'700px 0px 1200px':'0px 0px 320px'})
 frames.addEventListener('canplay',primeChoices,true)
 warmup.observe(frames)
}
new IntersectionObserver(([entry])=>{
 // Start once the action is in view. Pause only on full exit.
 const active=entry.isIntersecting&&(visible||entry.intersectionRatio>=.35)
 if(active!==visible){visible=active;sync()}
},{threshold:[0,.35]}).observe(frames)
document.addEventListener('visibilitychange',sync)
const placementCounts={small_box_01:5,small_box_02:6,small_box_03:6,Large_Box:12}
function showClipInfo(video){
 const count=placementCounts[video.dataset.src]
 const panel=$('#performance')
 panel.hidden=!count
 if(!count)return
 $('#placementCount').textContent=count
 // Reused clips may already have metadata. Ignore late events after a switch.
 const updateDuration=()=>{
  if(video!==demo)return
  const seconds=video.duration
  $('#clipDuration').textContent=Number.isFinite(seconds)&&seconds>0?seconds.toFixed(2)+' s':'—'
 }
 video.ondurationchange=updateDuration
 updateDuration()
}
let task=0,take=0
const recent=demos.map(()=>0)
function step(delta){
 const count=demos[task][1].length
 showDemo(task,true,(take+delta+count)%count)
}
// Only the current segment seeks. The other segments start a new rollout.
const chapters=$('.chapters')
function updateChapters(name,sources){
 $('#taskName').textContent=name
 $('#sequence').textContent=(take+1)+' / '+sources.length
 chapters.setAttribute('aria-label',name+' rollouts')
 if(chapters.children.length!==sources.length){
  const items=sources.map((src,k)=>{
   const item=document.createElement('div')
   const button=document.createElement('button')
   button.onclick=()=>showDemo(task,true,k)
   item.append(button)
   return item
  })
  chapters.replaceChildren(...items)
 }
 const restoreFocus=chapters.contains(document.activeElement)
 Array.from(chapters.children).forEach((item,k)=>{
  const button=item.querySelector('button')
  const label=name+', rollout '+(k+1)+' of '+sources.length
  intent(button,()=>sources[k])
  button.hidden=k===take
  button.setAttribute('aria-label','Play '+label)
  button.title=label
  item.classList.toggle('past',k<take)
  if(k===take){
   if(seek.parentElement!==item)item.append(seek)
   seek.setAttribute('aria-label','Seek '+label)
  }
 })
 if(restoreFocus)seek.focus({preventScroll:true})
}
function showDemo(i,clicked=false,j=recent[i]){
 const [name,sources,descriptions]=demos[i],src=sources[j]
 const stageTask=task
 task=i;take=recent[i]=j
 updateChapters(name,sources)
 all('.thumbs button').forEach((b,n)=>b.setAttribute('aria-pressed',i===n))
 if(src!==demo.dataset.src)switchVideo(src)
 else if(clicked)demo.currentTime=0
 demo.setAttribute('aria-label',name+' '+(j+1)+'. '+descriptions[j])
 showClipInfo(demo)
 if(clicked&&i!==stageTask&&demo.getBoundingClientRect().top < -12&&!document.fullscreenElement)
   stage.scrollIntoView({behavior:low?'instant':'smooth',block:'start'})
 if(clicked)resume()
}
$('#prev').onclick=()=>step(-1)
$('#next').onclick=()=>step(1)
intent($('#prev'),()=>demos[task][1].at(take-1))
intent($('#next'),()=>demos[task][1][(take+1)%demos[task][1].length])
demos.forEach(([name],i)=>{
 const b=document.createElement('button')
 b.innerHTML='<img alt="" loading="lazy" src="assets/'+['B11','Large_Box','O04','F01'][i]+'-thumb.jpg">'+name
 intent(b,()=>demos[i][1][recent[i]])
 b.onclick=()=>showDemo(i,true);$('.thumbs').append(b)
})
showDemo(0)
seek.oninput=()=>{if(demo.duration)demo.currentTime=seek.value/1000*demo.duration}
$('#fullscreen').onclick=async()=>{
 if(document.fullscreenElement)await document.exitFullscreen()
 else if(stage.requestFullscreen)await stage.requestFullscreen()
 else demo.webkitEnterFullscreen?.()
}
if(anticipate){
 for(const button of all('[data-open="movie"]')){
  button.onpointerenter=button.onfocus=()=>{
   if(movie.preload==='none'){
    movie.poster=movie.dataset.poster
    movie.preload='metadata'
   }
  }
 }
}
all('[data-open]').forEach(b=>b.onclick=()=>{
 const dialog=$('#'+b.dataset.open)
 dialog.querySelectorAll('[data-lazy]').forEach(loadPicture)
 if(dialog.id==='movie'&&!movie.poster)movie.poster=movie.dataset.poster
 dialog.showModal();dialog.scrollTop=0;sync()
 if(dialog.id==='movie'){if(movie.ended)movie.currentTime=0;movie.play().catch(()=>{})}
})
all('dialog').forEach(d=>{
 d.onclick=e=>{
 if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}
 d.querySelector('.close').onclick=()=>d.close()
 d.onclose=()=>{movie.pause();sync()}
})
for(const copy of [$('#copy'),$('#modalCopy')])copy.onclick=async()=>{
 const citation=copy.closest('section,dialog').querySelector('p')
 try{await navigator.clipboard.writeText($('#cite p').textContent);copy.textContent='Copied'}
 catch{getSelection().selectAllChildren(citation);copy.textContent='Selected for copying'}
 setTimeout(()=>copy.textContent='Copy citation',1800)
}
const zoom=$('.zoom'),pan=$('.pan')
let drag=null,moved=false
zoom.onclick=e=>{
 if(moved&&e.detail)return
 const r=zoom.getBoundingClientRect(),x=e.detail?(e.clientX-r.left)/r.width:.5,y=e.detail?(e.clientY-r.top)/r.height:.5
 const on=zoom.getAttribute('aria-pressed')!=='true'
 zoom.setAttribute('aria-pressed',on)
 pan.scrollLeft=on?x*zoom.offsetWidth-pan.clientWidth/2:0
 pan.scrollTop=on?y*zoom.offsetHeight-pan.clientHeight/2:0
}
zoom.onpointerdown=e=>{
 moved=false
 if(e.pointerType==='mouse'&&zoom.getAttribute('aria-pressed')==='true'){
  drag=[e.clientX,e.clientY,pan.scrollLeft,pan.scrollTop]
  zoom.setPointerCapture(e.pointerId)
 }
}
zoom.onpointermove=e=>{
 if(!drag)return
 const dx=drag[0]-e.clientX,dy=drag[1]-e.clientY
 if(Math.hypot(dx,dy)>3)moved=true
 pan.scrollTo(drag[2]+dx,drag[3]+dy)
}
zoom.onlostpointercapture=()=>drag=null
$('#framework').addEventListener('close',()=>{zoom.setAttribute('aria-pressed','false');pan.scrollTo(0,0)})
function near(el,run){
 const ob=new IntersectionObserver(([e])=>{if(e.isIntersecting){ob.disconnect();run()}},{rootMargin:'460px 0px'})
 ob.observe(el)
}
function loadPicture(image){
 if(image.dataset.lazy){
  image.src=image.dataset.lazy
  delete image.dataset.lazy
 }
}
const pictures=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
  pictures.unobserve(entry.target)
  loadPicture(entry.target)
 }
},{rootMargin:'560px 0px'})
all('main img[data-lazy]').forEach(image=>pictures.observe(image))
startComparison(low,starts,anticipate)
near($('#encoding'),async()=> (await import('./cloud.js?v=ac')).initCloud(['#00838e','#007970','#045975'],low))
near($('#results'),async()=>{
 const {drawCurves}=await import('./assets/curves.js')
 drawCurves(await (await fetch('assets/curves.json')).json())
})

