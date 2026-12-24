const $=s=>document.querySelector(s)
// One 10 Hz master. Crop only the standalone title band for responsive HTML captions.
// All three panels use the same decoded frame, even during seeks and replay.
export function startComparison(low,starts,anticipate){
 const reel=$('.reels'),film=$('#round'),run=$('#run'),scrub=$('#scrub')
 const methods=[['MELT','XYZ + RGB'],['DP3','XYZ'],['π₀.₅','adapted']]
 const panels=methods.map(([name,input],i)=>{
   const fig=document.createElement('figure')
   fig.innerHTML='<div class="experiment"><canvas class="view" width="848" height="480" aria-hidden="true"></canvas><small></small></div><figcaption><span>'+name+(i===2?' (adapted)':'')+'</span><strong aria-label="'+[20,9,12][i]+' successes in 20 trials">'+[20,9,12][i]+'<span>/20</span></strong></figcaption>'
   reel.append(fig)
   return {ctx:fig.querySelector('.view').getContext('2d',{alpha:false}),result:fig.querySelector('small')}
 })
 let chapters=[],active=-1,visible=false,wanted=!low,started=false
 function status(){
   const title=film.error?'Retry':film.ended?'Replay':film.paused?(film.currentTime?'Resume':'Play'):'Pause'
   run.querySelector('span').textContent=title
   run.querySelector('use').setAttribute('href',title==='Pause'?'#pause':title==='Replay'?'#reset':'#play')
   run.setAttribute('aria-label',title+' matched recordings')
 }
 function prepare(preload='auto'){
   film.preload=preload
   if(started)return
   started=true
   film.src='assets/MELT_Round_1.mp4?v=web'
 }
 function sync(){
   if(document.fullscreenElement===film)return
   if(!wanted||!visible||document.hidden||$('dialog[open]')){film.pause();return}
   prepare()
   if(film.paused&&!film.ended)film.play().catch(e=>{if(e.name!=='AbortError'){wanted=false;status()}})
 }
 function focus(){
   if(!visible||reel.getBoundingClientRect().top < -8)
     reel.scrollIntoView({behavior:low?'instant':'smooth',block:'start'})
 }
 function seek(time,play){
   prepare()
   if(play){wanted=true;focus()}
   film.currentTime=time
   update(time)
   if(play&&starts?.naturalWidth&&chapters[active]?.start===time){
     // Each chapter row contains the three synchronized views at that exact cut.
     panels.forEach(({ctx},i)=>ctx.drawImage(starts,i*424,2160+active*240,424,240,0,0,848,480))
   }
   sync()
 }
 const buttons=[]
 fetch('assets/chapters.json').then(r=>r.json()).then(rows=>{
   chapters=rows
   for(const {name,start} of chapters){
     const btn=document.createElement('button')
     btn.innerHTML='<img alt="" loading="lazy" src="assets/object-'+buttons.length+'.jpg" width="324" height="216"><span>'+name+'</span>'
     btn.setAttribute('aria-label',name)
     btn.onclick=()=>seek(start,true)
     $('.objects').append(btn)
     buttons.push(btn)
   }
   update(film.currentTime)
 })
 const stamp=t=>'0:'+String(Math.floor(t)).padStart(2,'0')
 function update(t){
   scrub.value=t
   scrub.style.setProperty('--played',100*t/Number(scrub.max)+'%')
   $('#filmTime').textContent=stamp(t)+' / '+stamp(Number(scrub.max))
   if(!chapters.length)return
   const idx=Math.max(0,chapters.filter(c=>c.start<=t+.0001).length-1)
   if(idx===active)return
   active=idx
   const chapter=chapters[idx]
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',idx===i))
   panels.forEach(({result},j)=>{
     const {seconds,outcome}=chapter.items[j]
     result.className=outcome
     result.textContent=outcome[0].toUpperCase()+outcome.slice(1)+' · '+seconds.toFixed(2)+' s'
   })
 }
 function draw(source){
   panels.forEach(({ctx},i)=>{
     const w=(source.videoWidth||source.naturalWidth)/3
     ctx.drawImage(source,w*i,0,w,w*480/848,0,0,848,480)
   })
 }
 function render(){
   if(film.readyState>=2&&!film.seeking)draw(film)
   update(film.currentTime)
 }
 const poster=new Image()
 poster.onload=()=>{if(active<=0&&film.readyState<2)draw(poster)}
 const preload=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting)return
   preload.disconnect()
   poster.src='assets/first-attempt.webp'
   if(anticipate&&!document.hidden&&!started)prepare('metadata')
 },{rootMargin:anticipate?'0px 0px 1000px':'460px 0px'})
 preload.observe(reel)
 if(film.requestVideoFrameCallback){
   const frame=(now,info)=>{
     if(!film.seeking){draw(film);update(info.mediaTime)}
     film.requestVideoFrameCallback(frame)
   }
   film.requestVideoFrameCallback(frame)
 }else film.ontimeupdate=render
 film.onseeked=film.onloadeddata=render
 film.onplay=film.onpause=film.onerror=status
 film.onended=()=>{wanted=false;render();status()}
 run.onclick=()=>{
   if(!film.paused){wanted=false;sync();return}
   if(film.error){started=false;prepare()}
   if(film.ended){seek(0,true);return}
   wanted=true;focus();sync()
 }
 reel.onclick=()=>run.click()
 scrub.oninput=()=>seek(Number(scrub.value),false)
 document.addEventListener('fullscreenchange',()=>{
   if(document.fullscreenElement===film){film.controls=true;return}
   if(film.controls){film.controls=false;wanted=!film.paused;render();sync()}
 })
 $('#expandRound').onclick=async()=>{
   prepare()
   try{
     if(document.fullscreenElement)await document.exitFullscreen()
     else if(film.requestFullscreen)await film.requestFullscreen()
     else film.webkitEnterFullscreen?.()
   }catch{window.open(film.src,'_blank','noopener')}
 }
 new IntersectionObserver(([entry])=>{
   visible=entry.intersectionRatio>=.65
   sync()
 },{threshold:[0,.65]}).observe(reel)
 document.addEventListener('visibilitychange',sync)
 for(const d of document.querySelectorAll('dialog'))new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['open']})
}
