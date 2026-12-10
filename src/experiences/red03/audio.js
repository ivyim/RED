// All sources feed one gate so mute and page exit are immediate.
export class Sound {
  static enabled=false // Temporary chapter-wide audio switch.
  activate(){
    if(!Sound.enabled)return null
    this.context??=new AudioContext()
    if(!this.output){this.output=this.context.createGain();this.output.gain.value=.38;this.output.connect(this.context.destination)}
    if(this.context.state==='suspended')this.context.resume().catch(()=>{})
    return this.context
  }
  hit(frequencies,duration,gain){
    if(!this.context)return
    const c=this.context,t=c.currentTime
    for(const [i,hz] of frequencies.entries()){
      const o=c.createOscillator(),e=c.createGain()
      o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*(hz<200?.45:.93),t+duration)
      e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(gain/(i+1),t+.003)
      e.gain.exponentialRampToValueAtTime(.0001,t+duration)
      o.connect(e);e.connect(this.output);o.start(t);o.stop(t+duration+.005)
      o.onended=()=>{o.disconnect();e.disconnect()}
    }
  }
  noise(seconds=2){
    const c=this.context,b=c.createBuffer(1,Math.ceil(c.sampleRate*seconds),c.sampleRate)
    const x=b.getChannelData(0)
    for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1
    const source=c.createBufferSource();source.buffer=b;source.loop=true
    return source
  }
  close(){if(this.context&&this.context.state!=='closed')this.context.close().catch(()=>{})}
}
