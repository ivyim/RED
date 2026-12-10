import referenceUrl from './reference-data.js'

function generator(seed){
  return ()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return (seed+.5)/4294967296
  }
}

export async function readReference(){
  const image=new Image()
  image.src=referenceUrl
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=image.naturalWidth
  canvas.height=image.naturalHeight
  const context=canvas.getContext('2d')
  context.drawImage(image,0,0)
  return context.getImageData(0,0,canvas.width,canvas.height)
}

export function pigmentBed(count,reference,aspect){
  const {width,height,data}=reference
  const cropWidth=Math.min(width,height*aspect)
  const cropHeight=Math.min(height,width/aspect)
  const left=(width-cropWidth)/2,top=(height-cropHeight)/2
  const random=generator(742581)
  count=Math.ceil(count*4/3)
  const mirror=(v,n)=>Math.min(n-1,Math.floor(n-Math.abs(n-Math.abs(v))))
  const rest=new Float32Array(count*3),grain=new Float32Array(count*4)
  const tint=new Uint8Array(count*3)
  for(let i=0;i<count;){
    const margin=i%4===0
    const x=margin?1.6*random()-.3:random()
    const y=margin?1.6*random()-.3:random()
    if(margin&&x>=0&&x<=1&&y>=0&&y<=1)continue
    const pixel=4*(mirror(top+y*cropHeight,height)*width+mirror(left+x*cropWidth,width))
    const red=data[pixel],green=data[pixel+1],blue=data[pixel+2]
    const luminance=.2126*red+.7152*green+.0722*blue
    const density=.022+.978*Math.pow((.75*red+.25*luminance)/255,1.35)
    if(random()>density)continue
    const j=i*3,k=i*4
    rest[j]=x-.5
    rest[j+1]=.5-y
    rest[j+2]=density
    tint[j]=red
    tint[j+1]=green
    tint[j+2]=blue
    const angle=2*Math.PI*random(),radius=Math.sqrt(-2*Math.log(Math.max(.003,random())))
    grain[k]=radius*Math.cos(angle)
    grain[k+1]=radius*Math.sin(angle)
    grain[k+2]=random()
    grain[k+3]=random()
    i++
  }
  return {rest,grain,tint}
}

export function magneticField(){
  const state={hover:0,charge:0,fast:[0,0],slow:[0,0],near:[0,0],time:0}
  const approach=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt))
  let firstHover=true,firstHold=true
  function follow(pos,x,y,rate,dt,initial){
    pos[0]=initial?x:approach(pos[0],x,rate,dt)
    pos[1]=initial?y:approach(pos[1],y,rate,dt)
  }
  return {state,step(dt,cursor){
    state.time+=dt
    state.hover=approach(state.hover,cursor.active&&!cursor.held?1:0,4.7,dt)
    state.charge=approach(state.charge,cursor.held?1:0,cursor.held?.85:.69,dt)
    if(cursor.active){
      follow(state.near,cursor.x,cursor.y,9,dt,firstHover)
      firstHover=false
    }else if(state.hover<.001)firstHover=true
    if(cursor.held){
      follow(state.fast,cursor.x,cursor.y,5.8,dt,firstHold)
      follow(state.slow,cursor.x,cursor.y,1.65,dt,firstHold)
      firstHold=false
    }else if(state.charge<.001)firstHold=true
  }}
}
