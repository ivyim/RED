const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>x*x*(3-2*x)

// Each catch holds the gear at a fixed tooth, unloads a fraction of a
// symbol in reverse, then takes up that slack before forward travel resumes.
export function catchPlan(stage,index,duration){
  const count=Math.max(0,stage-2),catches=[]
  let blocked=0
  for(let i=0;i<count;i++){
    const slot=(i+.58+.12*index+.32*Math.random())/count
    const start=duration*(.12+.74*slot)
    const length=duration*(.047+.014*(stage-3))*(.85+.3*Math.random())
    catches.push({start,length,slip:(stage-3)*.043*(.8+.4*Math.random())})
    blocked+=length
  }
  return {catches,runTime:duration-blocked}
}

export function caughtPosition(reel,seconds,progress){
  let running=seconds,backlash=0
  for(const c of reel.plan.catches){
    if(seconds<c.start)break
    const age=seconds-c.start
    running-=Math.min(age,c.length)
    if(age<c.length){
      const t=age/c.length
      backlash=c.slip*ease(clamp((t-.24)/.25))*(1-ease(clamp((t-.67)/.33)))
      break
    }
  }
  return reel.from+(reel.to-reel.from)*progress(clamp(running/reel.plan.runTime))
    -Math.sign(reel.to-reel.from)*backlash
}

// A loaded drum winds against the obstruction, slips back, and settles.
export function recoil(seconds,index,phase){
  const t=clamp((seconds-index*.053)/(.68+index*.044))
  return .17*Math.sin(Math.PI*t)**2*(.48*Math.sin(2*Math.PI*t)+.52*Math.sin(4*Math.PI*t+phase))
}

