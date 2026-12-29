;(()=>{
'use strict'
if(window!==window.top||window.__oz03)return
window.__oz03=true
// The input clock counts seconds of sound actually played by YouTube.
// If the user selects 1.5×, 1 s on this clock already contains 1.5 s of media.
const IN_RATE = 16000
const VOICE_RATE = 24000
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))

// Box-filter downmix with fractional coverage. Frame boundaries never reset
// the sampling phase, including on devices running at 44.1 kHz.
class Packetizer {
  constructor(rate, emit) {
    this.step = rate / IN_RATE
    this.emit = emit
    this.left = this.step
    this.sum = 0
    this.index = 0
    this.samples = new Int16Array(1600)
  }

  write(l, r) {
    for (let i = 0; i < l.length; i++) {
      const sample = (l[i] + r[i]) * 0.5
      const used = Math.min(1, this.left)
      this.sum += sample * used
      this.left -= used
      if (this.left > 1e-8) continue
      this.samples[this.index++] = Math.round(clamp(this.sum / this.step, -1, 1) * 32767)
      const rest = 1 - used
      this.sum = sample * rest
      this.left = this.step - rest
      if (this.index === 1600) this.flush()
    }
  }

  flush() {
    if (this.index) this.emit(this.samples.slice(0, this.index))
    this.index = 0
  }
}

let last=null,ticks=0
const timer=setInterval(()=>{
 const video=Array.from(document.querySelectorAll('video')).filter(v=>!v.paused&&!v.ended&&!v.muted&&v.readyState>=2&&v.videoWidth&&v.offsetWidth&&!v.closest('.ad-showing,.ad-interrupting')).sort((a,b)=>b.offsetWidth-a.offsetWidth)[0]
 if(!video||last!==video){last=video;ticks=0;return}
 if(++ticks<10)return
 clearInterval(timer)
 run(video)
},500)
function run(v){
 const panel=document.createElement('div')
 panel.style.cssText='position:fixed;top:5%;left:4%;z-index:2147483647;padding:22px;background:#111438f5;color:white;font:26px/1.35 sans-serif;white-space:pre-line;pointer-events:none'
 document.body.appendChild(panel)
 let audio='Vzorek zvuku · 2 s',picture='Kontrola obrazu…'
 const show=()=>{panel.textContent='Ozvěna TV 0.3 · místní test\n'+audio+'\n'+picture}
 show()
 setTimeout(()=>panel.remove(),60000)
 ;(async()=>{
  try{
   const c=document.createElement('canvas'),d=c.getContext('2d')
   c.width=160;c.height=90
   d.fillStyle='white';d.fillRect(0,0,1,1)
   if(d.getImageData(0,0,1,1).data[0]!==255)throw Error('kontrola plátna selhala')
   let lit=0,changed=0,prev=null
   for(let i=0;i<12;i++){
    if(v.paused||!v.isConnected)throw Error('video přerušeno')
    d.clearRect(0,0,160,90);d.drawImage(v,0,0,160,90)
    const a=d.getImageData(0,0,160,90).data
    let sum=0
    for(let k=0;k<a.length;k+=4)sum+=a[k]+a[k+1]+a[k+2]
    if(sum>0)lit++
    if(prev!==null&&sum!==prev)changed++
    prev=sum
    await new Promise(resolve=>setTimeout(resolve,450))
   }
   picture='Obraz · '+lit+'/12 nečerných · změn '+changed+'\nVideo '+v.videoWidth+' × '+v.videoHeight
  }catch(e){picture='Obraz · '+e.message}
  show()
 })()
 let ctx,volume,source,proc,zero,echo,finished=false,watch,buffer
 const finish=message=>{
  if(finished)return
  finished=true;clearTimeout(watch)
  if(volume)volume.gain.value=1
  if(echo){try{echo.stop()}catch(e){} echo.disconnect()}
  if(proc){proc.onaudioprocess=null;proc.disconnect();try{source.disconnect(proc)}catch(e){}}
  if(zero)zero.disconnect()
  buffer=null
  audio=message;show()
 }
 try{
  if(v.mediaKeys||!v.currentSrc||(new URL(v.currentSrc).origin!==location.origin&&v.crossOrigin===null))throw Error('nepřístupný zdroj')
  ctx=new AudioContext()
  volume=ctx.createGain();volume.connect(ctx.destination)
  proc=ctx.createScriptProcessor(2048,2,2)
  zero=ctx.createGain();zero.gain.value=0;zero.connect(ctx.destination)
  source=ctx.createMediaElementSource(v);source.connect(volume)
  watch=setTimeout(()=>finish('Čas vypršel · '+ctx.state),11000)
  for(const name of ['pause','seeking','emptied','ended','volumechange'])v.addEventListener(name,()=>finish('Přehrávání se změnilo · test přerušen'),{once:true})
  ctx.resume().catch(()=>finish('Zvukový kontext nelze spustit'))
  buffer=new Int16Array(32000)
  let pos=0,peak=0
  const pack=new Packetizer(ctx.sampleRate,chunk=>{
   if(finished||pos>=32000)return
   buffer.set(chunk,pos);pos+=chunk.length
   for(const x of chunk)peak=Math.max(peak,Math.abs(x))
   if(pos<32000)return
   if(peak<32)return finish('Vzorek bez signálu')
   const clip=ctx.createBuffer(1,48000,VOICE_RATE),out=clip.getChannelData(0)
   for(let i=0;i<out.length;i++){
    const t=i*2/3,k=Math.floor(t),f=t-k
    out[i]=((1-f)*buffer[k]+f*buffer[Math.min(k+1,31999)])/32768
   }
   buffer=null
   echo=ctx.createBufferSource();echo.buffer=clip
   const level=ctx.createGain();level.gain.value=0.65
   echo.connect(level);level.connect(ctx.destination)
   echo.onended=()=>finish('Přehrání vzorku dokončeno · 16 → 24 kHz\nBylo slyšet opakování?')
   volume.gain.value=0.18
   audio='Teď má být slyšet opakování';show();echo.start()
  })
  proc.onaudioprocess=e=>{
   if(finished||pos>=32000)return
   try{pack.write(e.inputBuffer.getChannelData(0),e.inputBuffer.getChannelData(1))}catch(err){finish('Zvuk · '+err.message)}
  }
  source.connect(proc);proc.connect(zero)
 }catch(e){finish('Zvuk · '+e.message)}
}
})()
