;(()=>{
'use strict'
if(window!==window.top||window.__oz053||location.origin!=='https://www.youtube.com')return
window.__oz053=true
function run(){
 const p=document.createElement('div')
 p.style.cssText='position:fixed;top:6%;left:5%;max-width:85%;z-index:2147483647;padding:26px;background:#111438f5;color:white;font:26px/1.45 sans-serif;white-space:pre-line;pointer-events:none'
 document.body.appendChild(p)
 const show=s=>{p.textContent='Ozvěna 0.5.3 · test spojení\n'+s}
 show('Čekám na automatické spuštění aplikace Ozvena Spojeni…')
 let blocked=false
 const policy=e=>{if((e.blockedURI||'').includes('127.0.0.1:31753'))blocked=true}
 document.addEventListener('securitypolicyviolation',policy)
 function end(s){
   document.removeEventListener('securitypolicyviolation',policy)
   show(s+'\nVyfoť výsledek. Žádný klíč nezadávej.')
   setTimeout(()=>p.remove(),90000)
 }
 let attempts=0
 function probe(){
   attempts++
   const x=new XMLHttpRequest()
   x.onloadend=()=>{
     if(x.status===200){
       try{
         const d=JSON.parse(x.responseText)
         const labels={ok:'Služba přijala odpověď',trust:'Kontrola důvěry selhala',port:'Nelze vytvořit port',launchfail:'Spuštění aplikace selhalo',reply:'Chyba potvrzení',timeout:'Nepřišla odpověď z aplikace'}
         if(d.version==='0.5.3'){
           if(Object.prototype.hasOwnProperty.call(labels,d.state))return end(labels[d.state])
           if(attempts<35)return setTimeout(probe,1100)
           return end('Čas testu vypršel')
         }
       }catch(e){}
       return end('Neočekávaná odpověď')
     }
     if(blocked)return end('Spojení blokují pravidla stránky')
     if(attempts<6)return setTimeout(probe,1500)
     end('Služba neodpověděla nebo je spojení blokované')
   }
   try{
     x.open('GET','http://127.0.0.1:31753/ozvena/check053')
     x.timeout=1800
     x.send()
   }catch(e){end('Přehrávač nedovolil požadavek')}
 }
 probe()
}
if(document.body)run()
else document.addEventListener('DOMContentLoaded',run,{once:true})
})()
