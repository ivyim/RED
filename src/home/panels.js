export function mountPanels(host,home){
  home.querySelector('.help').innerHTML='<svg viewBox="0 0 16 24" aria-hidden="true" focusable="false"><path d="M2.7 7.2C2.7 3.9 4.9 2 8 2c3.2 0 5.3 2 5.3 4.9 0 4.6-5.5 5.1-5.5 9.2v.8M7.8 20.6v.8" fill="none" stroke="currentColor" stroke-width=".75" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>'
  const shade=document.createElement('div')
  shade.className='backdrop'
  host.append(shade)
  function panel(id,body){
    const el=document.createElement('aside')
    el.id=id
    el.className='panel '+id
    el.inert=true
    el.setAttribute('role','dialog')
    el.setAttribute('aria-modal','true')
    el.setAttribute('aria-labelledby',id+'-label')
    el.innerHTML='<header><span id="'+id+'-label">'+id.toUpperCase()+'</span><button aria-label="Close '+id+'"></button></header>'+body
    host.append(el)
    return el
  }
  const intro=panel('intro',`<div class="intro-content">
    <div class="copy"><p>Red is more than a color.</p>
    <p>In design, red can attract attention, create tension, evoke desire, and signal danger.</p>
    <p>Through imagery, typography, movement, and interaction, RED explores how a single color can create different emotional experiences.</p></div>
    <h2>WHAT DOES RED<br>MAKE US FEEL?</h2></div>
    <canvas class="ribbons" data-ribbon="intro" aria-hidden="true"></canvas>`)
  const index=panel('index',`<nav aria-label="Exhibition"><a href="/RED/">HOME</a><a href="/RED/red/">RED</a><a href="/RED/after-red/">AFTER RED</a></nav><canvas class="ribbons" data-ribbon="index" aria-hidden="true"></canvas>`)
  let current=null,returnTo=null,timer
  function close(){
    if(!current)return
    current.classList.remove('open')
    current.inert=true
    current=null
    returnTo.setAttribute('aria-expanded','false')
    shade.classList.remove('visible')
    // Intercept outside clicks until the sliding edge has fully cleared.
    timer=setTimeout(()=>{
      shade.classList.remove('blocking');home.inert=false;returnTo.focus({preventScroll:true})
    },matchMedia('(prefers-reduced-motion: reduce)').matches?0:430)
  }
  function open(el,button){
    clearTimeout(timer)
    if(current){current.inert=true;current.classList.remove('open');returnTo.setAttribute('aria-expanded','false')}
    returnTo=button;current=el;home.inert=true;el.inert=false
    button.setAttribute('aria-expanded','true')
    shade.classList.add('visible','blocking');el.classList.add('open')
    el.querySelector('button').focus({preventScroll:true})
  }
  for(const el of [intro,index]){
    const trigger=home.querySelector('[aria-controls="'+el.id+'"]')
    trigger.addEventListener('click',()=>open(el,trigger))
    el.querySelector('button').addEventListener('click',close)
    el.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();close()}
      if(e.key!=='Tab')return
      const stops=el.querySelectorAll('button,a')
      if(e.shiftKey&&document.activeElement===stops[0]){e.preventDefault();stops[stops.length-1].focus()}
      if(!e.shiftKey&&document.activeElement===stops[stops.length-1]){e.preventDefault();stops[0].focus()}
    })
  }
  index.querySelector('nav').addEventListener('click',e=>{
    const link=e.target.closest('a')
    if(link){if(link.pathname===location.pathname)e.preventDefault();close()}
  })
  shade.addEventListener('click',close)
  return {get active(){return home.inert}}
}
