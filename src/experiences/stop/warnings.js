// One shuffled pass across the field keeps both sides populated at every scale.
function cells(count){
  const slots=Array.from({length:count},(_,i)=>i)
  for(let i=count-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[slots[i],slots[j]]=[slots[j],slots[i]]
  }
  return slots
}

export function warningField(canvas,setActive){
  const layer=document.createElement('div')
  layer.className='warning-field'
  layer.setAttribute('aria-hidden','true')
  canvas.before(layer)
  let timer

  function resize(){
    const frame=window.frameElement
    const footer=frame?.ownerDocument.querySelector('.experience-footer .step')
    if(footer){
      const bounds=frame.getBoundingClientRect(),arrow=footer.getBoundingClientRect()
      layer.style.bottom=Math.max(0,bounds.bottom-arrow.top+8)+'px'
    }
  }

  function clear(){
    clearTimeout(timer)
    layer.replaceChildren()
    setActive(false)
  }

  function play(label){
    clearTimeout(timer)
    layer.replaceChildren()
    resize()
    const w=layer.clientWidth,h=layer.clientHeight
    if(!w||!h){setActive(false);return}
    setActive(true)
    const cols=Math.max(3,Math.min(9,Math.round(w/145)))
    const rows=Math.max(4,Math.min(8,Math.round(h/86)))
    const count=2*cols*rows,events=[]
    const origin=performance.now()
    let slots
    for(let i=0;i<count;i++){
      const cell=i%(cols*rows)
      if(!cell)slots=cells(cols*rows)
      const k=slots[cell]
      const text=document.createElement('span')
      const outline=i%2===1
      if(outline)text.className='outline'
      text.textContent=label
      const sizeRoll=Math.random()
      const size=sizeRoll>.87?.21+.10*Math.random():.032+.145*Math.random()**1.6
      text.style.fontSize=Math.max(13,Math.min(w,h)*size)+'px'
      text.style.left=((k%cols+.18+.64*Math.random())/cols*100)+'%'
      text.style.top=((Math.floor(k/cols)+.17+.66*Math.random())/rows*100)+'%'
      text.style.opacity=(.38+.56*Math.random())*(sizeRoll>.87&&!outline?.73:1)
      const progress=(i+Math.random())/count
      const start=i===0?0:progress<.12?progress/.12*1000:1000+(progress-.12)/.88*1970
      const end=3800+Math.random()*1195
      events.push([start,()=>layer.append(text)],[end,()=>text.remove()])
      // Large filled words hold longer and dip less to limit broad brightness changes.
      const large=sizeRoll>.87&&!outline
      for(let t=start+400+Math.random()*690;t+190<end;t+=680+Math.random()*1090){
        events.push([t,()=>{text.style.visibility=large?'visible':'hidden';if(large)text.classList.add('blink-low')}],
          [t+75+Math.random()*110,()=>{text.style.visibility='';text.classList.remove('blink-low')}])
      }
    }
    events.sort((a,b)=>a[0]-b[0])
    let next=0
    function update(){
      const elapsed=performance.now()-origin
      while(next<events.length&&events[next][0]<=elapsed)events[next++][1]()
      if(next<events.length)timer=setTimeout(update,Math.max(1,events[next][0]-elapsed))
      else setActive(false)
    }
    update()
  }
  return {play,clear,resize,dispose(){clearTimeout(timer);layer.remove()}}
}
