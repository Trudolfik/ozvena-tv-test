;(()=>{
'use strict'
if(window!==window.top||window.__oz060||location.origin!=='https://www.youtube.com')return
window.__oz060=true
function run(){
 const p=document.createElement('div')
 p.style.cssText='position:fixed;top:6%;left:5%;max-width:85%;z-index:2147483647;padding:26px;background:#111438f5;color:white;font:26px/1.45 sans-serif;white-space:pre-line;pointer-events:none'
 document.body.appendChild(p)
 const show=s=>{p.textContent='Ozvěna 0.6.0 · úložiště a spojení\n'+s}
 show('Čekám na automatické spuštění aplikace Ozvena Spojeni…')
 let blocked=false
 const policy=e=>{if((e.blockedURI||'').includes('127.0.0.1:31760'))blocked=true}
 document.addEventListener('securitypolicyviolation',policy)
 function end(s){
   window.__oz060=false
   document.removeEventListener('securitypolicyviolation',policy)
   show(s+'\nVyfoť výsledek. Žádný klíč nezadávej.')
   setTimeout(()=>p.remove(),90000)
 }
 const runId=Date.now()
 let attempts=0
 function probe(){
   attempts++
   const x=new XMLHttpRequest()
   x.onloadend=()=>{
     if(x.status===409)return end('Předchozí test ještě běží. Zkus to za 30 sekund.')
     if(x.status===200){
       try{
         const d=JSON.parse(x.responseText)
         const steps={self:'zjištění ID služby',async:'čekání na port',method:'chybí metoda sendMessage',identity:'nesouhlasí cíl',start:'start',local:'vytvoření místního portu',listener:'registrace příjmu',launch:'spuštění pomocné aplikace',remote:'otevření vzdáleného portu',send:'odeslání zprávy',reply:'čekání na odpověď',ack:'potvrzení příjmu'}
         const val={true:'ano',false:'ne',undefined:'chybí příznak',missing:'chybí port',other:'jiný typ','wrong-app':'jiná aplikace','wrong-port':'jiný port','-':'—',ok:'ano',failed:'ne',pending:'čekám',timeout:'čas vypršel'}
         const fmt=v=>Object.prototype.hasOwnProperty.call(val,v)?val[v]:'?'
         if(d.version==='0.6.0'){
           if(d.state==='ok')return end(d.storage==='read'?'2/2 · Čtení ověřeno, zkušební údaj odstraněn.':'1/2 · Zápis ověřen. Ukonči modul a spusť ho znovu.')
           const title=d.state==='ok'?'Zkušební odpověď dorazila':d.state==='failed'?'Test zastaven':d.state==='timeout'?'Čas vypršel':'Probíhá test'
           const s=title+'\nKrok: '+(steps[d.step]||'?')+' · chyba: '+d.error+'\nMístní port: '+fmt(d.local)+' · vzdálený: '+fmt(d.remote)+'\nSpuštění: '+fmt(d.launch)+' · zpětný port: '+fmt(d.reply)+'\nPokusů: '+d.attempts+' · příjem: '+d.callbacks+' ('+d.direct+'/'+d.host+')'+'\nRegistrace: '+d.regular+'/'+d.bridge+' · vlastní: '+d.self+'\nFormát: '+d.shape+' · obsah: '+d.last
           if(['ok','failed','timeout'].includes(d.state))return end(s)
           show(s)
           if(attempts<40)return setTimeout(probe,1100)
           return end(s+'\nČas testu vypršel')
         }
       }catch(e){}
       return end('Neočekávaná odpověď')
     }
     if(blocked)return end('Spojení blokují pravidla stránky')
     if(attempts<12)return setTimeout(probe,1500)
     end('Služba neodpověděla nebo je spojení blokované')
   }
   try{
     x.open('GET','http://127.0.0.1:31760/ozvena/check060?run='+runId)
     x.timeout=1800
     x.send()
   }catch(e){end('Přehrávač nedovolil požadavek')}
 }
 probe()
}
if(document.body)run()
else document.addEventListener('DOMContentLoaded',run,{once:true})
})()
