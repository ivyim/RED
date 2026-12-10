import { cherrySyrup } from './syrup.js'
import * as T from 'three'
import { studio, ruby } from './glass.js'
import { sculpture } from './sculpture.js'

export function mountJuicy(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' })
  renderer.setClearColor(0x000000)
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))
  renderer.transmissionResolutionScale = .5
  renderer.toneMapping = T.ReinhardToneMapping
  const scene = new T.Scene()
  const environment = studio(renderer)
  scene.environment = environment.texture
  const camera = new T.PerspectiveCamera(32,1,.1,50)
  const glass = ruby(), stemGlass = ruby(true)
  const object = sculpture(glass,stemGlass)
  object.position.y = -.16
  const pivot = new T.Group()
  pivot.add(object)
  scene.add(pivot)
  const syrup = cherrySyrup(scene, camera, object)
  function resize() {
    const {width,height} = canvas.getBoundingClientRect()
    if (!width || !height) return
    renderer.setSize(width,height,false)
    camera.aspect = width/height
    const span = Math.max(5.8,5.65/camera.aspect)
    const distance = span / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)))
    const elevation = T.MathUtils.degToRad(14)
    camera.position.set(0, distance * Math.sin(elevation), distance * Math.cos(elevation))
    camera.lookAt(0,0,0)
    const viewportHeight = window.frameElement?.ownerDocument.documentElement.clientHeight ?? height
    camera.setViewOffset(width,height,0,.07*viewportHeight,width,height)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  const events = new AbortController()
  const on = (name,fn) => canvas.addEventListener(name,fn,{signal:events.signal})
  let pointer = null
  let lastX = 0, lastSample = 0, yawSpeed = 0
  let downX = 0, downY = 0, dragged = false, pressedFruit = null
  const clickSlop = 5
  on('pointerdown', e => {
    if (pointer !== null || e.button !== 0) return
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    downX = lastX = e.clientX
    downY = e.clientY
    dragged = false
    pressedFruit = syrup.pick(e.clientX,e.clientY,canvas)?.object
    lastSample = e.timeStamp
    yawSpeed = 0
  })
  on('pointermove', e => {
    if (e.pointerId !== pointer) return
    if (!dragged && Math.hypot(e.clientX-downX,e.clientY-downY) <= clickSlop) return
    dragged = true
    const scale = 3.7 / Math.min(canvas.clientWidth, canvas.clientHeight)
    const angle = (e.clientX - lastX) * scale
    const dt = Math.max(1/120, (e.timeStamp - lastSample)/1000)
    pivot.rotation.y += angle
    yawSpeed = T.MathUtils.lerp(yawSpeed, T.MathUtils.clamp(angle/dt, -3, 3), .55)
    lastX = e.clientX
    lastSample = e.timeStamp
  })
  on('pointerup', e => {
    if (e.pointerId !== pointer || dragged || !pressedFruit) return
    if (Math.hypot(e.clientX-downX,e.clientY-downY) > clickSlop) return
    const hit = syrup.pick(e.clientX,e.clientY,canvas)
    if (hit?.object === pressedFruit) syrup.start(hit)
  })
  on('lostpointercapture', e => {
    if (e.pointerId !== pointer) return
    yawSpeed *= Math.exp(-Math.max(0, e.timeStamp - lastSample)/75)
    pointer = null
  })
  on('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    yawSpeed = 0
    pivot.rotation.y += e.key === 'ArrowLeft' ? -.13 : .13
  })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let previous = 0, phase = 0
  renderer.setAnimationLoop(now => {
    const dt = Math.min((now - previous)/1000, .05)
    previous = now
    if (pointer === null) {
      pivot.rotation.y += yawSpeed * dt
      yawSpeed *= Math.exp(-3.1 * dt)
      if (!reduced.matches) phase += dt
    }
    object.rotation.y = .12 * Math.sin(phase * .22)
    pivot.position.y = .038 * Math.sin(phase * .48)
    syrup.update(dt)
    renderer.render(scene,camera)
  })
  return () => {
    renderer.setAnimationLoop(null)
    events.abort(); observer.disconnect()
    syrup.dispose()
    object.children.forEach(m=>m.geometry.dispose())
    glass.dispose(); stemGlass.dispose(); environment.dispose(); renderer.dispose()
  }
}
