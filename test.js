;(()=>{
'use strict'
if(window!==window.top||window.__ozPortProbe)return
window.__ozPortProbe=true
function run(){
 const p=document.createElement('div')
 p.style.cssText='position:fixed;top:6%;left:5%;max-width:85%;z-index:2147483647;padding:26px;background:#111438f5;color:white;font:26px/1.45 sans-serif;white-space:pre-line;pointer-events:none'
 const lines=['Ozvěna 0.5.1 · kontrola rozhraní TV']
 function check(label,test){
  let result
  try{result=test()?'ano':'ne'}catch(e){result=['SecurityError','NotSupportedError','InvalidValuesError','UnknownError'].includes(e.name)?e.name:'chyba'}
  lines.push(label+' · '+result)
 }
 check('Tizen',()=>!!window.tizen)
 check('Vzdálený důvěryhodný port',()=>window.tizen&&window.tizen.messageport&&typeof window.tizen.messageport.requestTrustedRemoteMessagePort==='function')
 check('Místní důvěryhodný port',()=>{
   const m=window.tizen&&window.tizen.messageport
   if(!m||typeof m.requestTrustedLocalMessagePort!=='function')return false
   const port=m.requestTrustedLocalMessagePort('OzvenaCheck051')
   return port.isTrusted===true
 })
 check('Spouštění aplikací · přítomnost API',()=>window.tizen&&window.tizen.application&&typeof window.tizen.application.launch==='function')
 lines.push('Vyfoť výsledek. Žádný klíč nezadávej.')
 p.textContent=lines.join('\n')
 document.body.appendChild(p)
 setTimeout(()=>p.remove(),90000)
}
if(document.body)run()
else document.addEventListener('DOMContentLoaded',run,{once:true})
})()
