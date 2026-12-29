;(()=>{
'use strict'
if(window!==window.top||window.__oz04)return
window.__oz04=true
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

const seconds = 6
const ad = v => v.closest('.ad-showing,.ad-interrupting,.ytp-ad-player-overlay')
const eligible = v => v.isConnected && !v.paused && !v.ended && !v.seeking &&
  !v.muted && v.volume > 0 && v.readyState >= 2 && v.videoWidth && v.offsetWidth &&
  v.currentTime > 0 && !ad(v)
function contains(v, start, end) {
  for (let i=0; i<v.seekable.length; i++) {
    if (v.seekable.start(i)<=start && v.seekable.end(i)>=end) return true
  }
  return false
}
let last, url, ticks=0
const timer = setInterval(()=>{
  const v=Array.from(document.querySelectorAll('video')).filter(eligible)
    .sort((a,b)=>b.offsetWidth-a.offsetWidth)[0]
  if (!v || v!==last || v.currentSrc!==url) {
    last=v
    url=v && v.currentSrc
    ticks=0
    return
  }
  if (++ticks<10) return
  clearInterval(timer)
  run(v)
},500)

async function run(v) {
  const panel=document.createElement('div')
  panel.style.cssText='position:fixed;top:5%;left:4%;max-width:85%;z-index:2147483647;padding:22px;background:#111438f5;color:white;font:26px/1.35 sans-serif;white-space:pre-line;pointer-events:none'
  document.body.appendChild(panel)
  function show(msg) { panel.textContent='Ozvěna TV 0.4.0 · test synchronizace\n'+msg }
  let phase='init', ctx, gain, source, proc, zero, echo, level, pcm, clip
  let watchdog, monitor, start, anchor, maxDiff=0, pos=0, peak=0
  const listeners=[]
  function listen(type, fn) {
    v.addEventListener(type,fn)
    listeners.push([type,fn])
  }
  function finish(msg) {
    if (phase==='done') return
    phase='done'
    clearTimeout(watchdog)
    clearInterval(monitor)
    for (const [type,fn] of listeners) v.removeEventListener(type,fn)
    // Keep the original media path alive until the page closes.
    if (gain) gain.gain.value=1
    if (echo) {
      echo.onended=null
      try { echo.stop() } catch (_) {}
      echo.disconnect()
    }
    if (level) level.disconnect()
    if (proc) {
      proc.onaudioprocess=null
      proc.disconnect()
      if (source) try { source.disconnect(proc) } catch (_) {}
    }
    if (zero) zero.disconnect()
    if (pcm) pcm.fill(0)
    pcm=clip=echo=null
    show(msg)
    setTimeout(()=>panel.remove(),60000)
  }
  const cancel=()=>finish('Test přerušen · změna přehrávání')
  function replay() {
    if (phase!=='ready' || v.seeking || v.readyState<2) return
    const offset=v.currentTime-start
    if (offset < -1 || offset > 0.5) return finish('Návrat mimo vzorek')
    if (offset < 0) return
    if (!eligible(v) || ctx.state!=='running') return cancel()
    echo=ctx.createBufferSource()
    echo.buffer=clip
    level=ctx.createGain()
    level.gain.value=0.85
    echo.connect(level)
    level.connect(ctx.destination)
    echo.onended=()=>{
      if (phase!=='play') return
      maxDiff=Math.max(maxDiff,Math.abs(v.currentTime-start-seconds))
      finish('Hotovo · původní zvuk obnoven\nNejvětší rozdíl časovačů ≈ '+Math.round(maxDiff*1000)+' ms\nSeděla řeč k pohybu úst?')
    }
    anchor=ctx.currentTime-offset
    phase='play'
    echo.start(0,offset)
    gain.gain.value=0.10
    show('2/2 · přehrávám vzorek přes ztišený originál\nSleduj pohyb úst a poslouchej případnou ozvěnu.')
  }
  function rewind() {
    if (peak<32) return finish('Ve vzorku chybí zvuk')
    if (!eligible(v) || v.currentSrc!==url || Math.abs(v.currentTime-start-seconds)>0.25)
      return finish('Nestabilní přehrávání · návrat vynechán')
    if (!contains(v,start-0.35,v.currentTime)) return finish('Úsek nelze přetočit')
    clip=ctx.createBuffer(1,seconds*VOICE_RATE,VOICE_RATE)
    const out=clip.getChannelData(0)
    for (let i=0;i<out.length;i++) {
      const t=i*IN_RATE/VOICE_RATE, k=Math.floor(t), f=t-k
      out[i]=((1-f)*pcm[k]+f*pcm[Math.min(k+1,pcm.length-1)])/32768
    }
    pcm.fill(0)
    pcm=null
    phase='seek'
    show('Vracím video o přibližně 6 sekund…')
    v.currentTime=start-0.35
  }
  try {
    if (v.playbackRate!==1 || !Number.isFinite(v.duration) || v.duration-v.currentTime<seconds+2 ||
        v.currentTime<0.5 || !contains(v,v.currentTime-0.35,v.currentTime))
      return finish('Vyber běžné delší video s posuvníkem a rychlostí 1×.')
    if (v.mediaKeys || !url || (new URL(url).origin!==location.origin && v.crossOrigin===null))
      return finish('Nepřístupný zdroj zvuku')
    show('Připravuji test…')
    for (const name of ['pause','emptied','ended','volumechange','ratechange','error','loadstart']) listen(name,cancel)
    listen('waiting',()=>{ if (phase==='capture' || phase==='play') cancel() })
    listen('seeking',()=>{ if (phase!=='seek') cancel() })
    listen('seeked',()=>{
      if (phase!=='seek') return cancel()
      phase='ready'
    })
    watchdog=setTimeout(()=>finish('Vypršel čas testu'),22000)
    ctx=new AudioContext()
    await ctx.resume()
    if (phase==='done' || !eligible(v) || v.currentSrc!==url) return cancel()
    gain=ctx.createGain()
    gain.connect(ctx.destination)
    proc=ctx.createScriptProcessor(2048,2,2)
    zero=ctx.createGain()
    zero.gain.value=0
    zero.connect(ctx.destination)
    source=ctx.createMediaElementSource(v)
    source.connect(gain)
    pcm=new Int16Array(seconds*IN_RATE)
    const pack=new Packetizer(ctx.sampleRate,chunk=>{
      if (phase!=='capture') return
      pcm.set(chunk,pos)
      pos+=chunk.length
      for (const x of chunk) peak=Math.max(peak,Math.abs(x))
      if (pos===pcm.length) rewind()
    })
    phase='capture'
    show('1/2 · ukládám 6 sekund řeči do paměti TV\nVideo se jednou vrátí. Nech ho běžet.')
    proc.onaudioprocess=e=>{
      if (phase!=='capture') return
      try {
        const input=e.inputBuffer
        if (!pos && start===undefined) start=v.currentTime-input.length/ctx.sampleRate
        pack.write(input.getChannelData(0),input.getChannelData(1))
      } catch (_) { finish('Chyba zpracování vzorku') }
    }
    source.connect(proc)
    proc.connect(zero)
    monitor=setInterval(()=>{
      try {
        if (!v.isConnected || v.currentSrc!==url || ad(v) || v.paused || v.muted ||
            v.playbackRate!==1 || ctx.state!=='running') return cancel()
        if (phase==='ready') replay()
        if (phase==='play') {
          const diff=Math.abs((v.currentTime-start)-(ctx.currentTime-anchor))
          maxDiff=Math.max(maxDiff,diff)
          if (diff>0.35) finish('Časovače se rozešly o více než 350 ms · test zastaven')
        }
      } catch (_) { finish('Chyba při přehrávání vzorku') }
    },25)
  } catch (_) { finish('Test není v tomto přehrávači dostupný') }
}
})()
