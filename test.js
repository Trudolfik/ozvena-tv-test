;(()=>{
'use strict'
if(window!==window.top||window.__oz05)return
window.__oz05=true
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
function problem(v) {
  if (!v.isConnected) return 'Přehrávač byl odpojen'
  if (v.paused || v.ended) return 'Video stojí'
  if (v.seeking) return 'Probíhá posun videa'
  if (v.muted || !(v.volume>0)) return 'Zvuk je vypnutý'
  if (v.readyState<2) return 'Video čeká na data'
  if (!v.videoWidth || !v.offsetWidth) return 'Přehrávač není viditelný'
  if (!(v.currentTime>0)) return 'Není dostupný čas videa'
  if (ad(v)) return 'Probíhá reklama'
  return ''
}
const eligible = v => !problem(v)
function median(values) {
  const sorted=values.slice().sort((a,b)=>a-b)
  return sorted[Math.floor(sorted.length/2)]
}
const model='models/gemini-4-live-translate'
const endpoint='wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token='
function encode(a) {
  const bytes=new Uint8Array(a.length*2), dv=new DataView(bytes.buffer)
  for(let i=0;i<a.length;i++) dv.setInt16(i*2,a[i],true)
  return btoa(String.fromCharCode.apply(null,bytes))
}
function decode(s) {
  if(typeof s!=='string'||s.length>768000) throw Error()
  const raw=atob(s)
  if(raw.length%2 || !raw.length) throw Error()
  const a=new Float32Array(raw.length/2)
  for(let i=0;i<a.length;i++) a[i]=((raw.charCodeAt(2*i)|raw.charCodeAt(2*i+1)<<8)<<16>>16)/32768
  return a
}
let ticks=0, last, url
const timer=setInterval(()=>{
  const v=Array.from(document.querySelectorAll('video')).filter(eligible).sort((a,b)=>b.offsetWidth-a.offsetWidth)[0]
  if(!v || last!==v || url!==v.currentSrc) { ticks=0; last=v; url=v&&v.currentSrc; return }
  if(++ticks<10) return
  clearInterval(timer)
  run(v)
},500)
function run(v) {
  const host=document.createElement('div')
  const panel=document.createElement('div')
  panel.style.cssText='position:fixed;top:5%;left:4%;max-width:85%;z-index:2147483647;padding:22px;background:#111438f5;color:white;font:26px/1.35 sans-serif;white-space:pre-line'
  host.attachShadow({mode:'closed'}).appendChild(panel)
  document.body.appendChild(host)
  function show(msg){panel.textContent='Ozvěna TV 0.5.0 · český překlad\n'+msg}
  if(v.mediaKeys || !url || (new URL(url).origin!==location.origin && v.crossOrigin===null) ||
     !Number.isFinite(v.duration) || v.playbackRate!==1) {
    show('Vyber běžné nechráněné video s rychlostí 1×.')
    return setTimeout(()=>host.remove(),10000)
  }
  show('Do Google Gemini odejde zvuk videa. Možné poplatky.\nPouze jednorázový token. Nikdy nevkládej API klíč.\n')
  const field=document.createElement('input')
  field.type='password'; field.autocomplete='off'; field.placeholder='Pouze auth_tokens/…'
  field.style.cssText='display:block;background:white;color:black;font:24px sans-serif;padding:10px;width:90%'
  panel.appendChild(field)
  let state='idle', live=false, ws, ctx, gain, source, proc, zero, monitor, timeout, drain
  let sent=0,  first=null, inputAt, next=0, samples=0, start, voiceSize=0
  const estimates=[], voices=[], playing=new Set(), listeners=[]
  function stop(message) {
    if(state==='done')return
    state='done';field.value='';window.removeEventListener('keydown',keys,true)
    clearInterval(monitor);clearTimeout(timeout);clearTimeout(drain)
    for(const [name,fn] of listeners)v.removeEventListener(name,fn)
    window.removeEventListener('pagehide',cancel)
    if(gain)gain.gain.value=1
    if(proc){proc.onaudioprocess=null;proc.disconnect();if(source)try{source.disconnect(proc)}catch(_){}}
    if(zero)zero.disconnect()
    if(ws){ws.onclose=ws.onerror=ws.onmessage=ws.onopen=null;try{ws.close()}catch(_){}}
    for(const s of playing){s.onended=null;try{s.stop()}catch(_){}s.disconnect()}
    playing.clear();voices.length=0
    show(message+'\nOdesláno '+(sent/10).toFixed(1)+' s zvuku'+(first===null?'':' · první zvuk po '+first+' ms'))
    setTimeout(()=>host.remove(),45000)
  }
  const cancel=()=>stop('Zastaveno · změna přehrávání')
  function valid(){return eligible(v)&&v.currentSrc===url&&v.playbackRate===1&&!v.mediaKeys&&!document.hidden}
  function listen(name,fn){listeners.push([name,fn]);v.addEventListener(name,fn)}
  function status(msg){
    show(msg)
    button('Zastavit',()=>stop('Zastaveno'))
  }
  function button(label,fn){
    const b=document.createElement('button');b.textContent=label
    b.style.cssText='background:#164f70;color:white;font:22px sans-serif;margin:10px;padding:12px;outline-offset:3px'
    b.onclick=e=>{if(e.isTrusted)fn()};panel.appendChild(b)
  }
  function play(a,when,offset=0){
    const buf=ctx.createBuffer(1,a.length,VOICE_RATE)
    buf.getChannelData(0).set(a)
    const s=ctx.createBufferSource();s.buffer=buf;s.connect(ctx.destination)
    s.onended=()=>{
      playing.delete(s);s.disconnect()
      if(!playing.size) {
        gain.gain.value=1
        if(!live||state==='tail')stop('Hotovo · původní zvuk obnoven')
      }
    }
    playing.add(s);s.start(when,offset);gain.gain.value=0.15
  }
  function replay(){
    if(state!=='ready'||v.seeking||v.readyState<2)return
    if(!valid())return cancel()
    const offset=v.currentTime-start
    if(offset<0)return
    if(offset>.5||offset>=voiceSize/VOICE_RATE)return stop('Návrat mimo vzorek')
    const audio=new Float32Array(voiceSize)
    let i=0
    for(const a of voices){audio.set(a,i);i+=a.length}
    voices.length=0
    state='playing'
    status('Česká ukázka · sleduj soulad řeči s obrazem')
    play(audio,ctx.currentTime,offset)
  }
  function complete(){
    if(state!=='drain')return
    if(!voiceSize)return stop('Gemini nevrátilo hlas')
    ws.onclose=ws.onerror=ws.onmessage=null;ws.close()
    if(live){
      state='tail'
      if(!playing.size)stop('Hotovo · původní zvuk obnoven')
      return
    }
    if(!valid())return cancel()
    start=median(estimates)
    const target=start-.35
    let ok=false
    for(let i=0;i<v.seekable.length;i++)if(v.seekable.start(i)<=target&&v.seekable.end(i)>=v.currentTime)ok=true
    if(!ok||!Number.isFinite(start)||Math.abs(estimates[estimates.length-1]-start)>.25||
        Math.abs(v.currentTime-start)>16)return stop('Nepřesný čas · návrat vynechán')
    state='seek';status('Vracím video na začátek ukázky…')
    v.currentTime=target
  }
  function schedule(ms){
    clearTimeout(drain)
    drain=setTimeout(()=>{try{complete()}catch(_){stop('Chyba při návratu')}},ms)
  }
  function send(data){
    if(ws.readyState!==1||ws.bufferedAmount>192000)throw Error()
    ws.send(JSON.stringify(data))
  }
  function capture(){
    if(state!=='connecting'||!valid()||ctx.state!=='running')return cancel()
    gain=ctx.createGain();gain.connect(ctx.destination)
    proc=ctx.createScriptProcessor(2048,2,2)
    zero=ctx.createGain();zero.gain.value=0;zero.connect(ctx.destination)
    source=ctx.createMediaElementSource(v);source.connect(gain)
    const pack=new Packetizer(ctx.sampleRate,chunk=>{
      if(state!=='capture')return
      if(!valid())return cancel()
      if(!sent)inputAt=performance.now()
      send({realtimeInput:{audio:{data:encode(chunk),mimeType:'audio/pcm;rate=16000'}}})
      sent++
      if(sent===(live?300:seconds*10)){
        state='drain'
        send({realtimeInput:{audioStreamEnd:true}})
        status('Čekám na dokončení překladu…')
        schedule(6000)
      }
    })
    state='capture';status(live?'Živý překlad · až 30 s se zpožděním':'Překládám šest sekund řeči…')
    proc.onaudioprocess=e=>{
      if(state!=='capture')return
      try{
        const a=e.inputBuffer
        samples+=a.length
        estimates.push(v.currentTime-samples/ctx.sampleRate)
        pack.write(a.getChannelData(0),a.getChannelData(1))
      }catch(_){stop('Odesílání zvuku přerušeno')}
    }
    source.connect(proc);proc.connect(zero)
  }
  function receive(e){
    try{
      const data=JSON.parse(typeof e.data==='string'?e.data:new TextDecoder().decode(e.data))
      if(data.error||data.goAway)return stop('Gemini ukončilo spojení')
      if(data.setupComplete)return capture()
      if(state!=='capture'&&state!=='drain')return
      const content=data.serverContent
      if(!content||!sent)return
      if(!valid())return cancel()
      for(const part of (content.modelTurn||{}).parts||[]){
        const a=part.inlineData
        if(!a)continue
        if(!/^audio\/pcm(?:;\s*rate=24000)?$/i.test(a.mimeType||''))return stop('Neznámý formát zvuku')
        const samples=decode(a.data)
        voiceSize+=samples.length
        if(voiceSize>(live?45:10)*VOICE_RATE)return stop('Příliš dlouhá odpověď')
        if(first===null)first=Math.round(performance.now()-inputAt)
        if(live){
          next=Math.max(next,ctx.currentTime+.04)
          if(next-ctx.currentTime>4)return stop('Překlad se příliš opožďuje')
          play(samples,next)
          next+=samples.length/VOICE_RATE
        }else voices.push(samples)
        if(state==='drain')schedule(2000)
      }
      if(state==='drain'&&content.turnComplete&&voiceSize)schedule(1100)
    }catch(_){stop('Chyba při zpracování odpovědi')}
  }
  async function begin(mode){
    if(state!=='idle')return
    const token=field.value.trim();field.value=''
    if(!/^auth_tokens\/[^\s]{12,8192}$/.test(token))return stop('Vyžadován jednorázový token · nic neodesláno')
    if(!valid()||v.duration-v.currentTime<(mode?40:18))return stop('Vyber delší video s řečí')
    clearTimeout(timeout)
    live=mode;state='connecting'
    status('Připojuji Gemini…')
    for(const n of ['pause','emptied','ended','ratechange','error','loadstart','volumechange'])listen(n,cancel)
    listen('waiting',()=>{if(state!=='seek'&&state!=='ready')cancel()})
    listen('seeking',()=>{if(state!=='seek')cancel()})
    listen('seeked',()=>{if(state==='seek')state='ready';else cancel()})
    window.addEventListener('pagehide',cancel)
    timeout=setTimeout(()=>stop('Čas testu vypršel'),live?55000:40000)
    monitor=setInterval(()=>{
      try{
        if(state==='seek'||state==='ready'){
          if(v.currentSrc!==url||ad(v)||document.hidden)return cancel()
          replay()
        }else if(!valid())cancel()
      }catch(_){stop('Chyba časování')}
    },35)
    try{
      ctx=new AudioContext()
      await ctx.resume()
      if(state==='done'||!valid())return cancel()
      ws=new WebSocket(endpoint+encodeURIComponent(token))
      ws.binaryType='arraybuffer'
      ws.onopen=()=>{
        try{send({setup:{model,generationConfig:{responseModalities:['AUDIO'],
          translationConfig:{targetLanguageCode:'cs',echoTargetLanguage:false}}}})}
        catch(_){stop('Spojení selhalo')}
      }
      ws.onmessage=receive
      ws.onclose=ws.onerror=()=>stop('Spojení nedostupné · zkontroluj platnost tokenu a přístup ke Gemini')
    }catch(_){stop('Připojení nelze spustit')}
  }
  timeout=setTimeout(()=>stop('Zadání tokenu vypršelo'),180000)
  button('Odeslat 6 s a vrátit',()=>begin(false))
  button('Odeslat 30 s živě',()=>begin(true))
  button('Zrušit',cancel)
  const controls=Array.from(panel.children)
  let index=0
  controls.forEach((c,i)=>c.onfocus=()=>{index=i})
  function keys(e){
    if(state==='done'||!e.isTrusted)return
    const k=e.keyCode
    if(state!=='idle'){
      if(k===10009||k===27){e.preventDefault();e.stopImmediatePropagation();cancel()}
      return
    }
    if(k===10009||k===27){cancel();return}
    if(![37,38,39,40,13].includes(k))return
    if(index===0&&[37,39,13].includes(k)){e.stopImmediatePropagation();return}
    e.preventDefault();e.stopImmediatePropagation()
    if(k===13){if(index===3)cancel();else begin(index===2);return}
    index=Math.max(0,Math.min(3,index+([37,38].includes(k)?-1:1)))
    controls[index].focus()
  }
  window.addEventListener('keydown',keys,true)
  field.focus()
}
})()
