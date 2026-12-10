import {wordmark,ribbon} from '../home/art.js'
import {mountPanels} from '../home/panels.js'

export function mountHeader(page){
  page.querySelector('.field').insertAdjacentHTML('afterend',`<header class="mast"><button class="help" aria-label="Open introduction" aria-controls="intro" aria-expanded="false">?</button>
<div class="signature"><a class="main-mark" href="/RED/" aria-label="RED homepage"><canvas data-mark></canvas></a><canvas class="ribbons" data-ribbon="home" aria-hidden="true"></canvas></div>
<button class="menu" aria-label="Open index" aria-controls="index" aria-expanded="false"><i></i></button></header>`)
  const panels=mountPanels(document.body,page)
const decorations=[...document.querySelectorAll('[data-ribbon]')].map(canvas=>{
  const parent=canvas.parentElement,mark=parent.querySelector('[data-mark]')
  return {parent,mark,paint:mark&&wordmark(mark),draw:ribbon(canvas)}
})
  return {panels,paintHeader(t,smooth){
  for(const {parent,mark,draw,paint} of decorations){
    if(getComputedStyle(parent).visibility==='hidden')continue
    const crests=draw(t,smooth.x,smooth.y,mark?.getBoundingClientRect())
    paint?.(t,0,0,0,crests)
  }
  }}
}
