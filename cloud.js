// Fig. 3 — positions are relative to the recorded center in cm. UV is in D455 pixels.
export async function initCloud(colors,low){
 const $=s=>document.querySelector(s)
 const [d,buffer]=await Promise.all([fetch('assets/sample.json').then(r=>r.json()),fetch('assets/cloud.bin').then(r=>r.arrayBuffer())])
 const a=new Float32Array(buffer), count=a.length/6, ids=d.indices, centers=d.center_actor_indices
 const canvas=$('#cloud'),ctx=canvas.getContext('2d'),camera=new Image()
 camera.src='assets/camera.webp'
 const chosen=centers[9]
 // Actor point 469, undistorted projection from ABC_point_projection.csv.
 // Motion_AC frame 0111 uses a 618 px gate centered on (467, 172).
 const target=$('.observation i')
 if(chosen===469){
  target.style.left='49.339734%'
  target.style.top='65.503283%'
  target.hidden=false
 }
 let rotated=false,blend=0,blendFrame=0
 let w,h,stage=-1,az=-2.71,el=.52,zoom=1,local=0,shells=[0,0,0],rgb=false,frame=0
 const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(v,max))
 const lerp=(a,b,t)=>a+(b-a)*t
 const xy=new Float32Array(count*2),dist=new Float32Array(count)
 for(let i=0;i<count;i++)dist[i]=Math.hypot(a[6*i],a[6*i+1],a[6*i+2])
 const point=i=>[xy[2*ids[i]],xy[2*ids[i]+1]]
 function dot(x,y,r,color,outline){
   ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI)
   if(color){ctx.fillStyle=color;ctx.fill()}
   if(outline){ctx.strokeStyle=outline;ctx.stroke()}
 }
 function paint(){
  if(!w||stage<0)return
  ctx.clearRect(0,0,w,h)
  const m=Math.min(w,h),basis=m*.372*zoom/10
  const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el)
  const s=m/338*zoom,cx=w*.5,cy=h*.5
  const project=(x,y,z)=>[cx+basis*(-sa*x+ca*y),cy+basis*(se*(ca*x+sa*y)-ce*z)]
  const ux=cx-462*s,uy=cy-145*s
  
  ctx.save()
  function photograph(){
   if(!camera.naturalWidth)return
   ctx.save()
   ctx.globalAlpha=blend
   const fit=Math.min(w/848,h/480);ctx.drawImage(camera,(w-848*fit)/2,(h-480*fit)/2,848*fit,480*fit)
   ctx.restore()
  }
  if(blend===1){photograph();ctx.restore();return}
  // Batch the depth samples into color bins so that each draw costs few state changes.
  const cloud=Array.from({length:14},()=>new Path2D())
  for(let i=0;i<count;i++){
   const j=6*i,x=a[j],y=a[j+1],z=a[j+2]
   const baseX=rotated?cx+(-sa*(x-17)+ca*(y+6))*m/59*zoom:ux+a[j+3]*s
   const baseY=rotated?cy+(se*(ca*(x-17)+sa*(y+6))-ce*(z-7))*m/59*zoom:uy+a[j+4]*s
   const px=xy[2*i]=lerp(baseX,cx+basis*(-sa*x+ca*y),local)
   const py=xy[2*i+1]=lerp(baseY,cy+basis*(se*(ca*x+sa*y)-ce*z),local)
   if(px<0||px>w||py<0||py>h)continue
   const far=local>.5&&dist[i]>10.05
   const r=clamp(m/495,.84,1.6)*(1+.3*local)*Math.sqrt(zoom)
   const path=cloud[(far?7:0)+Math.round(6*a[j+5])]
   path.rect(px-r*.75,py-r*.75,r*1.5,r*1.5)
  }
  const [tx,ty]=point(chosen)
  cloud.forEach((p,i)=>{
    ctx.fillStyle='rgba(12,49,68,'+((i<7?1:.29)*(.22+.11*(i%7)))+')'
    ctx.fill(p)
  })
  for(let i=0;i<ids.length;i++){
    const [x,y]=point(i)
    dot(x,y,Math.max(1.25,m*.0036),local>.5?'#14466150':'#36758caa')
  }
  if(local<1){
   ctx.globalAlpha=stage===5?smooth((.68-local)/.68):1-local
   for(const n of centers){
    const [x,y]=point(n)
    if(stage===5){
     const r=m*.0095
     ctx.fillStyle='#21b8bb';ctx.strokeStyle='#082433';ctx.lineWidth=1.2
     ctx.fillRect(x-r,y-r,r*2,r*2);ctx.strokeRect(x-r,y-r,r*2,r*2)
    }else dot(x,y,m*.006,'#4ed7d3','#0a3742')
   }
   ctx.globalAlpha=1
  }
  for(let i=2;i>=0;i--){
   if(shells[i]<.002)continue
   const R=[2,5,10][i]*(.72+.28*shells[i]),r=R*basis,col=colors[i]
   ctx.globalAlpha=shells[i]*local;ctx.lineWidth=1.2
   dot(cx,cy,r,['#a3eeef37','#4ed7d31a','#21b8bb0e'][i],col+'e6')
   ctx.lineWidth=1;ctx.strokeStyle=col+'94'
   for(let plane=0;plane<3;plane++){
    ctx.beginPath()
    for(let t=0;t<=120;t++){
     const u=R*Math.cos(t*Math.PI/60),v=R*Math.sin(t*Math.PI/60)
     const p=plane===0?project(u,v,0):plane===1?project(0,u,v):project(u,0,v)
     ctx.lineTo(...p)
    }
    ctx.setLineDash([3,4]);ctx.stroke();ctx.setLineDash([])
   }
   for(const n of d.neighbors[i]){
    const [x,y]=point(n)
    ctx.lineWidth=1.1;dot(x,y,Math.max(3.2,m*.0075),col,'#ffffff')
   }
   ctx.globalAlpha=1
  }
  // Radial labels belong to the sphere silhouette, never to fabricated samples.
  ctx.font='500 '+clamp(m/35,13,17)+'px Menlo, monospace'
  ctx.textBaseline='middle'
  function leader(x,y,sx,sy,label,color){
   const dx=x+sx,dy=y+sy,dir=Math.sign(sx)
   const left=dir<0?dx-ctx.measureText(label).width-15:dx+15
   if(left<0||left+ctx.measureText(label).width>w||dy<10||dy>h-10)return
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(dx,dy);ctx.lineTo(dx+dir*10,dy)
   ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke()
   ctx.fillStyle=color;ctx.shadowColor='#fff';ctx.shadowBlur=7
   ctx.strokeStyle='#fffffff8';ctx.lineWidth=3;ctx.strokeText(label,left,dy);ctx.fillText(label,left,dy);ctx.shadowBlur=0
  }
  if(local>.95&&stage!==4){
   for(let i=0;i<3;i++)if(shells[i]>.96){
    const r=basis*[2,5,10][i],theta=[2.88,-.35, m<480?1.05:.78][i]
    const sign=i===0?-1:1
    leader(cx+Math.cos(theta)*r,cy+Math.sin(theta)*r,sign*m*.06,(i===1?-1:1)*m*.054,[2,5,10][i]+' cm',colors[i])
   }
  }
  ctx.lineWidth=1.6;dot(tx,ty,m*.019,'#fff','#004557');dot(tx,ty,m*.008,'#004557')
  if(local<.01)leader(tx+m*.015,ty+m*.015,m*.1,m*.1,stage===5?'Token 09':'Center 09','#003f4b')
  if(stage===5){
    const side=lerp(m*.022,m*.067,local)
    ctx.globalAlpha=1;ctx.fillStyle='#4ed7d3';ctx.fillRect(tx-side/2,ty-side/2,side,side)
    ctx.strokeStyle='#0b2331';ctx.strokeRect(tx-side/2,ty-side/2,side,side)
  }
  if(blend>0)photograph()
  ctx.restore()
 }
 function mixImage(to,duration=500){
  cancelAnimationFrame(blendFrame)
  const from=blend,start=performance.now()
  function step(t){
   const k=low?1:clamp((t-start)/duration)
   blend=lerp(from,to,k*k*(3-2*k))
   paint()
   canvas.style.opacity=1-.88*exitAmount*(1-blend);drawFusion()
   if(k<1)blendFrame=requestAnimationFrame(step)
  }
  step(start)
 }
 // Composite feature vectors on a separate plane. Geometry stays registered
 // throughout fusion. Only the camera moves when leaving for the output view.
 const fx=$('#fusion'),g=fx.getContext('2d')
 let fusionTime=0,exitAmount=0
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
 const phase=(start,len)=>smooth((fusionTime-start)/len)
 const ink='#003c47',warm='#135c75'
 function strip(values,x,y,width,height,col,opacity=1){
   if(opacity<=0)return
   const u=width/128
   g.save();g.fillStyle=col
   for(let j=0;j<128;j++){
    const level=clamp((values[j]-d.bounds[0])/(d.bounds[1]-d.bounds[0]))
    g.globalAlpha=opacity*(.22+.78*level)
    g.fillRect(x+j*u,y-height/2,u*.93,height)
   }
   g.restore()
 }
 function drawFusion(){
  g.clearRect(0,0,w,h)
  if((stage!==4&&exitAmount<=0)||blend===1)return
  const m=Math.min(w,h),cx=w/2,cy=h/2
  const unit=clamp(m/510,.81,1.4)
  const shown=phase(0,460)*(stage===4?1:exitAmount)*(1-blend)
  const add=phase(2300,730),pack=phase(3060,760)
  const size=clamp(m*.09,32,76),gap=m*.078
  const left=cx-m*.239,width=m*.478,thick=Math.max(13,m*.040)
  g.save()
  function label(text,x,y,color,alpha=1,align='center',scale=1){
   g.save()
   g.globalAlpha=clamp(alpha)
   g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
   g.font='500 '+Math.max(13,15*unit*scale)+'px Menlo, monospace'
   g.fillText(text,x,y);g.restore()
  }
  // Use all 128 measured channels at every scale. Line widths encode alpha
  // with a subpixel stroke floor so that small contributions remain visible.
  for(let i=0;i<3;i++){
   const fade=phase(90+i*115,420)*shown,col=colors[i],y=cy-(.305-i*.078)*m
   const weight=d.alpha[i],pct=(100*weight).toFixed(1)+'%'
   const x0=cx+(i-1)*width*.35
   g.save()
   g.beginPath();g.moveTo(x0,y+thick*.5)
   g.bezierCurveTo(x0,cy-gap*.9,cx+(i-1)*size*.36,cy-gap,cx+(i-1)*size*.28,cy-size*.36)
   g.strokeStyle=col
   g.lineWidth=.8+weight*m*.009
   g.globalAlpha=fade*phase(620,550)*.74
   g.stroke();g.restore()
   g.save();g.fillStyle='#ffffff';g.globalAlpha=fade
   g.fillRect(left-2,y-thick/2-2,width+4,thick+4);g.restore()
   g.save()
   g.fillStyle=['#a3eeef','#4ed7d3','#21b8bb'][i];g.globalAlpha=fade*.42
   g.fillRect(left,y-thick/2,width,thick);g.restore()
   strip(d.f[i],left,y,width,thick,col,fade)
   label([2,5,10][i]+' cm',left-unit*14,y,col,fade,'right')
   label(pct,left+width+unit*14,y,col,fade,'left')
   // Each descriptor is multiplied by the stored coefficient before summing.
   const q=phase(760+i*95,1090),travel=4*q*(1-q)
   if(travel>0){
    const ww=width*(1-.33*q)
    strip(d.f[i],cx-ww/2,lerp(y,cy,q),ww,thick,col,fade*travel*(.26+.74*weight))
   }
  }
  const weighted=d.u
  const signal=weighted.map((v,j)=>v+add*d.position[j])
  const sumOpacity=shown*phase(1500,540)
  const widthNow=lerp(width*.82,size,pack)
  // The position vector is separate from the weighted local descriptor.
  const pos=shown*phase(2010,420)
  const posY=cy+m*.243
  strip(d.position,left,posY,width,thick,warm,pos)
  label('Position embedding',cx,posY+thick*1.35,warm,pos)
  label('+',cx,cy+m*.17,warm,pos*(1-pack),'center',1.65)
  if(pack>0){
   g.save();g.globalAlpha=shown*pack;g.lineWidth=1.5;g.strokeStyle=warm
   const tip=cy+m*.16
   g.beginPath();g.moveTo(cx,posY-thick*.65);g.lineTo(cx,tip);g.moveTo(cx-unit*5,tip+unit*5);g.lineTo(cx,tip);g.lineTo(cx+unit*5,tip+unit*5);g.stroke();g.restore()
  }
  if(add>0&&add<1)strip(d.position,left,lerp(posY,cy,add),width,thick,warm,4*add*(1-add)*shown)
  // Repack the 128 channels into a 16 by 8 matrix anchored to center 09.
  for(let j=0;j<128;j++){
   const ratio=clamp((signal[j]-d.bounds[0])/(d.bounds[1]-d.bounds[0]))
   const x=lerp(cx-width*.41+j*width*.82/128,cx-size*.5+(j%16)*size/16,pack)
   const y=lerp(cy-thick*.58,cy-size*.5+Math.floor(j/16)*size/8,pack)
   g.fillStyle=ink;g.globalAlpha=sumOpacity*(.23+.77*ratio)
   g.fillRect(x,y,lerp(width*.82/145,size/20,pack),lerp(thick*1.16,size/10,pack))
  }
  g.globalAlpha=sumOpacity;g.strokeStyle=warm;g.lineWidth=1.3
  const rh=lerp(thick*1.16,size,pack)
  g.strokeRect(cx-widthNow/2-4,cy-rh/2-4,widthNow+8,rh+8)
  label('Weighted sum',cx,cy+thick*1.86,ink,sumOpacity*(1-pack))
  label('Token 09',cx,cy+size*.5+unit*22,ink,sumOpacity*pack,'center',1.05)
  g.restore()
 }
 // A single time base keeps the camera, the three measured features and the
 // selected center in register. No wheel handling, sticky container or scroll seeks.
 const cycle=7800,button=$('#motion'),bar=$('.cloudLine')
 let time=low?2710:0,paused=low,visible=false,previous=0,drag=null
 const animate=()=>visible&&!document.hidden&&!paused&&!rgb&&!drag&&!$('dialog[open]')
 function display(){
   const t=time
   const phaseId=t<740?0:t<1550?1:t<2130?2:t<2880?3:t<6100?4:5
   const changed=phaseId!==stage
   stage=phaseId
   local=smooth((t-740)/740)*(1-smooth((t-6270)/905))
   shells=[smooth((t-980)/480),smooth((t-1550)/505),smooth((t-2130)/505)]
   fusionTime=clamp((t-2880)/3110)*4050
   exitAmount=smooth((t-2880)/380)*(1-smooth((t-6100)/270))
   canvas.style.opacity=1-.88*exitAmount*(1-blend)
   bar.style.setProperty('--progress',t/cycle)
   const status=rgb?'RGB observation':t<740?'32 shared centers':t<1550?'2 cm neighborhood':t<2130?'5 cm neighborhood':t<2880?'10 cm neighborhood':t<4630?'Geometry-conditioned fusion':t<5500?'Adding position':t<6380?'One local token':'32 tokens'
   if($('#phase').textContent!==status)$('#phase').textContent=status
   if(changed)canvas.dataset.stage=stage
   if(stage!==4||changed||rgb)paint()
   drawFusion()
 }
 function tick(now){
   frame=0
   if(!animate())return
   if(previous)time=(time+Math.min(now-previous,110))%cycle
   previous=now
   display()
   frame=requestAnimationFrame(tick)
 }
 function sync(){
   if(frame)cancelAnimationFrame(frame)
   frame=0;previous=0
   const playing=!paused&&!rgb
   button.querySelector('use').setAttribute('href',playing?'#pause':'#play')
   button.setAttribute('aria-label',playing?'Pause animation':'Play animation')
   if(animate())frame=requestAnimationFrame(tick)
 }
 function photo(on){
   rgb=on
   $('.canvasBox').classList.toggle('rgb',on)
   $('#rgb').textContent=on?'XYZ':'RGB';$('#rgb').setAttribute('aria-pressed',String(on))
   display();mixImage(+on,310);sync()
 }
 button.onclick=()=>{
   if(rgb){paused=false;photo(false)}
   else{paused=!paused;sync()}
 }
 $('#rgb').onclick=()=>photo(!rgb)
 camera.onload=paint
 $('#home').onclick=()=>{
   rotated=false;zoom=1;az=-2.71;el=.52;time=low&&paused?2710:0
   photo(false);display()
 }
 for(const [key,f]of [['plus',1.18],['minus',1/1.18]])$('#'+key).onclick=()=>{
   if(rgb)photo(false)
   zoom=clamp(zoom*f,.65,2.1);paint()
 }
 canvas.onpointerdown=e=>{
   if(rgb)return
   drag=[e.clientX,e.clientY,az,el]
   canvas.setPointerCapture(e.pointerId);sync()
 }
 canvas.onpointermove=e=>{
   if(!drag)return
   const [x,y,b,c]=drag
   if(Math.hypot(x-e.clientX,y-e.clientY)<3)return
   rotated=true
   if(stage===4){time=2760;display()}
   az=b+(e.clientX-x)*.008;el=clamp(c+(e.clientY-y)*.008,-1.5,1.5);paint()
 }
 canvas.onlostpointercapture=()=>{drag=null;sync()}
 new ResizeObserver(()=>{
   const scale=Math.min(devicePixelRatio,2)
   w=canvas.clientWidth;h=canvas.clientHeight;canvas.width=w*scale;canvas.height=h*scale
   fx.width=canvas.width;fx.height=canvas.height
   g.setTransform(scale,0,0,scale,0,0);ctx.setTransform(scale,0,0,scale,0,0)
   display();paint()
 }).observe(canvas)
 document.addEventListener('visibilitychange',sync)
 for(const d of document.querySelectorAll('dialog'))new MutationObserver(sync).observe(d,{attributes:true,attributeFilter:['open']})
 new IntersectionObserver(([e])=>{visible=e.intersectionRatio>=.35;sync()},{threshold:[0,.35]}).observe(canvas)
 sync()
}
