const name=location.hash.slice(1)
const scenes={thorns:()=>import('../thorns/main.js'),silence:()=>import('../silence/main.js'),temptation:()=>import('../temptation/main.js')}
if(scenes[name]){
  const canvas=document.querySelector('canvas')
  document.title=name.toUpperCase()
  canvas.setAttribute('aria-label',name)
  const {mount}=await scenes[name]()
  const events=new AbortController()
  let dispose,closed=false
  window.addEventListener('pagehide',()=>{
    closed=true
    events.abort()
    dispose?.()
  },{once:true})
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
  dispose=await mount(canvas,events.signal)
  if(closed)dispose?.()
}
