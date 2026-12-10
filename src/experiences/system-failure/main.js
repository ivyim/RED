import {startBackground} from './background.js'

import {startInterference} from './interference.js'

const faults=[
  ['SYSTEM FAILURE','Kernel exception in the control subsystem.','Execution suspended.','KERNEL'],
  ['CONTROL LOST','Input ownership transferred to an invalid process.','No response from supervisor.','INPUT'],
  ['ACCESS DENIED','Write request rejected by protection layer.','Session privileges revoked.','ACCESS'],
  ['FATAL EXCEPTION','Invalid instruction at the return address.','Stack trace incomplete.','CPU'],
  ['RECOVERY FAILED','Checkpoint checksum does not match.','Rollback unavailable.','RESTORE'],
  ['CONNECTION INTERRUPTED','Carrier lost during state transfer.','Remote endpoint unresolved.','LINK'],
  ['SYSTEM UNSTABLE','Memory map diverged during verification.','Integrity check aborted.','MEMORY'],
  ['CRITICAL ERROR','Address translation returned a null page.','Interrupt queue stalled.','DISPATCH']
]

const sessions=new WeakMap()
export function mountSystemFailure(root){
  let session=sessions.get(root)
  if(!session){
    const layer=document.createElement('div')
    layer.className='popup-layer'
    root.append(layer)
    session={layer,windows:new Map(),serial:0,clicks:0}
    sessions.set(root,session)
  }
  const {layer,windows}=session
  const stress=()=>1-1/(1+Math.max(0,windows.size-1)/14)
  const random=(n)=>Math.floor(Math.random()*n)
  function spawn(first=false){
    const id=++session.serial,entry=first?faults[0]:faults[1+random(faults.length-1)]
    const code=(first?'000F':(id*71+random(1024)).toString(16).toUpperCase().padStart(4,'0'))
    const el=document.createElement('section')
    el.id='fault-'+id
    el.className='fault'+(!first&&id%3===0?' compact':'')
    el.style.setProperty('--width',(first?626:310+random(235))+'px')
    if(entry[0].length>15)el.style.setProperty('--type','10.5cqw')
    el.innerHTML='<header><span>'+entry[3]+' / EXCEPTION REPORT</span><button type="button" aria-label="Close '+entry[0]+'"></button></header><div class="report"><h1>'+entry[0]+'</h1><p>'+entry[1]+'<br>'+entry[2]+'</p></div><footer><span>FAULT&nbsp; 0x'+code+' &nbsp;/&nbsp; IRQ '+String(id%256).padStart(3,'0')+'</span><span class="trace" aria-hidden="true"></span></footer>'
    layer.append(el)
    const x=first?.5:Math.random(),y=first?.48:Math.random()
    const rect=el.getBoundingClientRect()
    const record=Object.freeze({id:el.id,z:id,width:rect.width,height:rect.height,
      x:Math.round((layer.clientWidth-rect.width)*x),y:Math.round((layer.clientHeight-rect.height)*y),
      content:el.innerHTML,element:el})
    Object.assign(el.style,{left:record.x+'px',top:record.y+'px',width:record.width+'px',
      height:record.height+'px',maxHeight:'none',zIndex:String(record.z)})
    el.style.setProperty('--trace-offset',random(50)+'px')
    windows.set(record.id,record)
    return el
  }
  function close(e){
    const button=interference.hitTarget(e)?.closest('button')
    const el=button?.closest('.fault')
    if(!el||windows.get(el.id)?.element!==el)return
    session.clicks++
    const n=1+random(2)
    let newest
    for(let i=0;i<n;i++){newest=spawn();interference.copyPopup(newest)}
    root.style.setProperty('--stress',stress())
    if(e.detail===0)newest.querySelector('button').focus()
  }
  root.addEventListener('click',close)
  if(!windows.size)spawn(true)
  const stop=startBackground(root.querySelector('canvas'),stress)
  const interference=startInterference(root,()=>session.clicks,stress)
  return ()=>{stop();interference.stop();root.removeEventListener('click',close)}
}
const dispose=mountSystemFailure(document.querySelector('#system'))
window.addEventListener('pagehide',e=>{if(!e.persisted)dispose()})
