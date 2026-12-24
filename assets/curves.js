const colors=['#007878','#24374e','#1ca8b8','#72849c','#606095','#798182']
function node(parent,tag,attrs,content){
 const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
 if(content!==undefined)el.textContent=content
 parent.append(el)
 return el
}
export function drawCurves(data){
 const root=document.querySelector('#readout'),slider=root.querySelector('#trial')
 const charts=Array.from(root.querySelectorAll('.chart'),figure=>({
    svg:figure.querySelector('svg'),lines:data[figure.dataset.input],pins:[]
 }))
 let selected=-1,hover=-1
 const keys=charts[0].lines.map(({name},i)=>{
   const key=document.createElement('button')
   key.style.setProperty('--key',colors[i])
   key.innerHTML='<i></i>'+name
   key.onfocus=()=>{if(key.matches(':focus-visible')){hover=i;highlight()}}
   key.onblur=()=>{hover=-1;highlight()}
   key.setAttribute('aria-pressed','false')
   root.querySelector('.seriesKey').append(key)
   bind(key,i)
   key.onclick=()=>{selected=selected===i?-1:i;hover=-1;highlight()}
   return key
 })
 for(const c of charts){
   c.readout=document.createElement('span')
   c.readout.className='detail'
   c.readout.id='detail-'+c.svg.parentNode.dataset.input
   slider.setAttribute('aria-describedby',charts.filter(chart=>chart.readout).map(chart=>chart.readout.id).join(' '))
   c.svg.parentNode.append(c.readout)
 }
 function highlight(){
   const hot=selected>=0?selected:hover
   root.querySelectorAll('[data-i]').forEach(n=>n.classList.toggle('muted',hot>=0&&n.dataset.i!==String(hot)))
   keys.forEach((k,i)=>k.setAttribute('aria-pressed',String(i===selected)))
   for(const c of charts){
     c.readout.hidden=hot<0
     if(hot<0)continue
     const {name,series}=c.lines[hot]
     const [t,n]=series[slider.value-1]
     c.readout.textContent=name+'  ·  '+n+'/'+slider.value+'  ·  '+t.toFixed(2)+' s'
   }
 }
 function bind(el,i){
   el.dataset.i=i
   el.onpointerenter=e=>{if(e.pointerType==='mouse'){hover=i;highlight()}}
   el.onpointerleave=()=>{hover=-1;highlight()}
 }
 function update(){
   const attempt=+slider.value
   slider.style.setProperty('--played',100*(attempt-1)/19+'%')
   slider.setAttribute('aria-valuetext','After '+attempt+' of 20 attempts')
   root.querySelector('output').textContent=attempt
   charts.forEach(({lines,pins,x,y},j)=>lines.forEach(({series},i)=>{
     const [t,n,status]=series[attempt-1]
     pins[i].setAttribute('aria-label',lines[i].name+' '+n+'/'+attempt+' in '+t.toFixed(2)+' s')
     const pin=pins[i],ok=status==='success'
     pin.setAttribute('transform','translate('+x(t)+' '+y(n)+')')
     pin.setAttribute('fill',ok?colors[i]:'none')
     pin.setAttribute('stroke',ok?'white':colors[i])
     pin.setAttribute('r',ok?4.4:5)
   }))
   highlight()
 }
 function render(chart){
   const {svg,lines,pins}=chart,w=svg.clientWidth,h=svg.clientHeight
   const axis=w<330?13:w<480?14:15
   const x=chart.x=t=>27+t*(w-43)/300
   const y=chart.y=n=>h-49-n*(h-63)/20
   svg.setAttribute('viewBox','0 0 '+w+' '+h)
   svg.replaceChildren()
   const text=(a,b,t,align='middle')=>node(svg,'text',{x:a,y:b,fill:'#202426','font-size':axis,'text-anchor':align},t)
   for(let n=0;n<=20;n+=5){
     node(svg,'path',{d:'M'+x(0)+' '+y(n)+' H'+x(300),stroke:'#dce3e5'})
     text(17,y(n)+4,n,'end')
   }
   for(let t=0;t<=300;t+=w<420?75:50)text(x(t),h-24,t)
   text(w/2,h-2,'Cumulative active time (s)')
   for(let i=lines.length-1;i>=0;i--){
     const {series}=lines[i]
     const g=node(svg,'g',{stroke:colors[i],fill:'none','stroke-linejoin':'round'})
     bind(g,i)
     let d='M'+x(0)+' '+y(0),crosses=''
     for(const [t,n,status] of series){
        d+='H'+x(t)+'V'+y(n)
        if(status!=='success')crosses+='M'+(x(t)-2.5)+' '+(y(n)-2.5)+'l5 5m0 -5l-5 5'
     }
     // Let the pointer follow a thin staircase without requiring pixel-perfect aim.
     node(g,'path',{d,stroke:'transparent','stroke-width':9,'pointer-events':'stroke'})
     node(g,'path',{d,'stroke-width':i===0?3:i===1?2.35:1.8,'stroke-dasharray':['none','none','none','7 2','none','3 3'][i]})
     if(crosses)node(g,'path',{d:crosses,'stroke-width':1.35})
     pins[i]=node(g,'circle',{'stroke-width':1.5})
   }
 }
 function layout(){charts.forEach(render);update()}
 slider.oninput=update
 const observer=new ResizeObserver(layout)
 charts.forEach(chart=>observer.observe(chart.svg))
 layout()
}
