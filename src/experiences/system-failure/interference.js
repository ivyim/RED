// R and G encode offsets into the browser's composited SourceGraphic.
// A constant offset copies a strip; a descending R ramp repeats source columns.
export function startInterference(root,getClicks,getStress){
  // Keep the live scene painted while the browser resolves each SVG displacement map.
  // Only the non-interactive copy passes through the filter.
  const signal=document.createElement('div')
  signal.className='torn-signal'
  signal.inert=true
  signal.hidden=true
  signal.setAttribute('aria-hidden','true')
  const backdrop=document.createElement('canvas')
  const copy=backdrop.getContext('2d')
  const background=root.querySelector('canvas')
  const windows=document.createElement('div')
  windows.className='popup-layer'
  signal.append(backdrop,windows)
  root.append(signal)
  function copyPopup(el){
    const visual=el.cloneNode(true)
    visual.removeAttribute('id')
    windows.append(visual)
  }
  root.querySelectorAll('.fault[id]').forEach(copyPopup)
  const overlay=document.createElement('canvas')
  overlay.className='interference'
  overlay.hidden=true
  overlay.setAttribute('aria-hidden','true')
  signal.append(overlay)
  const noise=overlay.getContext('2d')
  const field=document.createElement('canvas')
  const map=field.getContext('2d',{alpha:false})
  const image=document.querySelector('#signal-map'),shift=document.querySelector('#signal-shift')
  const tile=document.createElement('canvas')
  tile.width=137
  tile.height=61
  const ink=tile.getContext('2d'),pixels=ink.createImageData(tile.width,tile.height)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const rand=n=>Math.random()*n
  const integer=n=>Math.floor(rand(n))
  const severity=()=>Math.min(1,.32+.50*getStress()+.22*(1-Math.exp(-getClicks()/15)))
  let timer,stopped=false,currentScale=0

  function schedule(){
    const delay=(850+rand(2800))/(1+3.2*severity())
    timer=setTimeout(burst,delay)
  }
  function burst(){
    const level=severity()*(reduced.matches?.4:1)
    const end=performance.now()+90+rand(130)+level*270
    const w=overlay.width=root.clientWidth,h=overlay.height=root.clientHeight
    if(!w||!h){schedule();return}
    if(backdrop.width!==w||backdrop.height!==h){backdrop.width=w;backdrop.height=h}
    field.width=Math.min(512,w)
    field.height=h
    const sx=field.width/w
    map.setTransform(sx,0,0,1,0,0)

    function sample(){
      if(stopped)return
      if(performance.now()>=end){
        signal.hidden=true
        overlay.hidden=true
        schedule()
        return
      }
      const scale=Math.min(w*.85,90+level*(440+rand(400)))
      const channel=d=>Math.max(0,Math.min(255,Math.round(127.5+d*255/scale)))
      const address=(dx,dy)=>'rgb('+channel(dx)+','+channel(dy)+',0)'
      map.fillStyle=address(0,0)
      map.fillRect(0,0,w,h)
      noise.clearRect(0,0,w,h)
      for(let i=0;i<pixels.data.length;i+=4){
        pixels.data[i]=75+integer(164)
        pixels.data[i+3]=integer(245)
      }
      ink.putImageData(pixels,0,0)
      const grain=noise.createPattern(tile,'repeat')
      // Partition the full height without gaps. Unaffected rows keep identity addresses.
      for(let y=0;y<h;){
        const rows=1+integer((3+Math.random()**2*(40+28*level))*h/900)
        if(Math.random()<.36+.59*level){
          map.fillStyle=address((Math.random()-.5)*scale,(Math.random()-.5)*8*level)
          map.fillRect(0,y,w,rows)
        }
        y+=rows
      }
      for(let i=0;i<14+Math.floor(level*85);i++){
        const x=integer(w),y=integer(h),width=4+rand(w*(.14+.38*level))
        const height=1+integer(Math.random()**2*(6+level*36))
        const dx=(Math.random()-.5)*scale*.6,dy=(Math.random()-.5)*scale*.24
        switch(integer(7)){
          case 0:{ // Reverse the address slope to stretch a narrow source sample.
            const run=Math.min(width,scale*.38)
            const ramp=map.createLinearGradient(x,0,x+run,0)
            ramp.addColorStop(0,address(dx+run*.48,dy))
            ramp.addColorStop(1,address(dx-run*.48,dy))
            map.fillStyle=ramp
            map.fillRect(x,y,run,height)
            break
          }
          case 1:
            noise.fillStyle='#000'
            noise.fillRect(x,y,width,Math.min(height,3))
            break
          case 2:
          case 3:
            noise.fillStyle=grain
            noise.globalAlpha=.35+.40*level
            noise.fillRect(x,y,width,height)
            noise.globalAlpha=1
            break
          default:
            map.fillStyle=address(dx,dy)
            map.fillRect(x,y,width,height)
        }
      }
      image.setAttribute('href',field.toDataURL('image/png'))
      currentScale=scale
      shift.setAttribute('scale',scale)
      overlay.hidden=false
      copy.drawImage(background,0,0,w,h)
      signal.hidden=false
      timer=setTimeout(sample,reduced.matches?180:36+rand(52))
    }
    sample()
  }
  schedule()
  return {
    copyPopup,
    hitTarget(event){
      if(overlay.hidden||event.detail===0)return event.target
      // CSS filters move painted pixels without moving DOM hit boxes.
      const x=event.clientX,y=event.clientY
      const u=Math.floor(x*field.width/root.clientWidth),v=Math.floor(y*field.height/root.clientHeight)
      const pixel=map.getImageData(u,v,1,1).data
      return document.elementFromPoint(x+(pixel[0]/255-.5)*currentScale,
        y+(pixel[1]/255-.5)*currentScale)
    },
    stop(){stopped=true;clearTimeout(timer);signal.remove()}
  }
}
