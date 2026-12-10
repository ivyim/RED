import * as T from 'three'
import {chapterSymbol} from '../main-red/wires.js'
import {mountPanels} from '../home/panels.js'
import {ribbon} from '../home/art.js'
import {groups} from './catalog.js'

const path=location.pathname.slice('/RED/'.length).split('/')[0]
const slug=path==='discover'?'enchant':path
const chapter=groups.findIndex(group=>group.some(([path])=>slug===path))
const entries=groups[chapter],index=entries.findIndex(([path])=>path===slug)
const title=slug.replaceAll('-',' ').toUpperCase(),number=String(chapter+1).padStart(2,'0')
const page=document.querySelector('.experience')
document.title='RED '+number+' — '+title
page.querySelector('h1').textContent=title
const badge=page.querySelector('.chapter-mark')
badge.href='/RED/red-'+number+'/'
badge.setAttribute('aria-label','Return to RED '+number)
for(const [selector,neighbor] of [['.previous',entries[index-1]],['.next',entries[index+1]]]){
  const link=page.querySelector(selector)
  if(neighbor)link.href='/RED/'+neighbor[0]+'/'
  else{link.setAttribute('role','link');link.setAttribute('aria-disabled','true')}
}

const file=entries[index][1]
if(file){
  const frame=document.createElement('iframe')
  frame.src='/RED/scenes/'+file;frame.title=title
  page.querySelector('.stage').append(frame)

}

mountPanels(document.body,page)
const panels=[...document.querySelectorAll('.panel')].map(el=>({el,canvas:el.querySelector('[data-ribbon]')}))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let frameId=0,previous=-100
function animatePanels(now){
  frameId=0
  let visible=false
  for(const p of panels){
    if(getComputedStyle(p.el).visibility==='hidden')continue
    visible=true
    if(now-previous<32)continue
    p.draw??=ribbon(p.canvas)
    const t=reduced.matches?0:now*.001
    p.draw(t,0,0)
  }
  if(now-previous>=32)previous=now
  if(visible)frameId=requestAnimationFrame(animatePanels)
}
const observer=new MutationObserver(()=>{if(!frameId)frameId=requestAnimationFrame(animatePanels)})
panels.forEach(({el})=>observer.observe(el,{attributes:true,attributeFilter:['class']}))

// Render the existing chapter mesh once at a common optical scale.
const renderer=new T.WebGLRenderer({canvas:badge.querySelector('canvas'),antialias:true,alpha:slug==='alarm'})
renderer.setSize(256,256,false);renderer.setClearColor(0,slug==='alarm'?0:1)
const {group,mat}=chapterSymbol(chapter)
mat.uniforms.viewport.value.set(160,160)
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.8,1.8,1.8,-1.8,.1,20)
camera.position.z=5;scene.add(group);renderer.render(scene,camera)
