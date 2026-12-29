;(()=>{
if(window.__ozProbe)return
window.__ozProbe=true
let busy=false
let ticks=0;const timer=setInterval(async ()=>{
 if(busy)return
 const v=Array.from(document.querySelectorAll('video')).find(x=>!x.paused&&x.readyState>=2)
 if(!v){ticks=0;return} if(++ticks<8)return;clearInterval(timer)
 busy=true
 const p=document.createElement('div')
 p.style.cssText='position:fixed;top:6%;left:5%;z-index:2147483647;padding:25px;background:#141331ef;color:white;font:28px sans-serif;white-space:pre-line;pointer-events:none'
 document.body.appendChild(p)
 p.textContent='Ozvěna TV · měření 4 s'
 const out=x=>p.textContent+='\n'+x
 setTimeout(()=>p.remove(),30000)
 try{
 if(v.mediaKeys||!v.currentSrc||new URL(v.currentSrc).origin!==location.origin&&v.crossOrigin===null)throw Error('Chráněný nebo nepřístupný zdroj')
 const a=new AudioContext(),s=a.createMediaElementSource(v)
 s.connect(a.destination)
 window.__ozRoute={a,s}
 a.resume().catch(()=>{})
 const n=a.createScriptProcessor(2048,2,2)
 let peak=0,count=0
 n.onaudioprocess=b=>{
 const x=b.inputBuffer.getChannelData(0)
 for(let i=0;i<x.length;i++)peak=Math.max(peak,Math.abs(x[i]))
 count++
 }
 s.connect(n)
 const g=a.createGain()
 g.gain.value=0
 n.connect(g);g.connect(a.destination)
 setTimeout(()=>{
 s.disconnect(n);n.disconnect();g.disconnect()
 out('Zvuk '+(peak>0.0001?'OK':'bez signálu')+' · '+count+' bloků · '+a.state)
 },4000)
 }catch(x){out('Zvuk · '+x.message)}
 try{
 const c=document.createElement('canvas'),d=c.getContext('2d')
 c.width=160;c.height=90
 let seen=0,changed=0,last
 for(let i=0;i<8;i++){
 d.drawImage(v,0,0,160,90)
 const pixels=d.getImageData(0,0,160,90).data
 let sum=0
 for(let k=0;k<pixels.length;k+=4)sum+=pixels[k]+pixels[k+1]+pixels[k+2]
 if(sum>0)seen++
 if(i&&sum!==last)changed++
 last=sum
 await new Promise(r=>setTimeout(r,350))
 }
 out('Obraz · '+seen+'/8 neprázdných · změn '+changed)
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'))
 const bitmap=await createImageBitmap(blob)
 bitmap.close();out('JPEG a dekódování OK')
 }catch(x){out('Obraz · '+x.message)}
 out('Po testu ukončete testovací modul.')
},500)
})()
