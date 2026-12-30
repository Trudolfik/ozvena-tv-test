(function(){
'use strict'
var http=require('http'),app='OzvLink053.Test'
var current=null,last=''
function session(){
var own,target,run=String(Date.now()),local,watch,finished=false
var d={version:'0.5.7',state:'start',step:'start',error:'-',local:'-',remote:'-',reply:'-',launch:'-',attempts:0}
function err(e){
 var n=e&&e.name
 return ['SecurityError','InvalidAccessError','NotFoundError','UnknownError','InvalidValuesError','TypeMismatchError','NotSupportedError','TypeError','ReferenceError','Error'].indexOf(n)>=0?n:'OtherError'
}
function trust(p){
 if(!p)return 'missing'
 if(p.isTrusted===true)return 'true'
 if(p.isTrusted===false)return 'false'
 if(typeof p.isTrusted==='undefined')return 'undefined'
 return 'other'
}
function finish(s){
 if(finished)return
 finished=true;d.state=s
 if(watch!==undefined)try{local.removeMessagePortListener(watch)}catch(e){}
}
function send(port,value){port.sendMessage([{key:'probe',value:value+'|'+run+'|'+own}])}
function poll(){
 if(finished)return
 if(d.attempts>=35)return finish('timeout')
 d.attempts++
 d.step='remote';d.error='-'
 var remote
 try{
  remote=tizen.messageport.requestTrustedRemoteMessagePort(app,'OzLink057')
  if(remote&&typeof remote.then==='function'){
   d.step='async'
   remote.then(probe,rejected)
   setTimeout(function(){if(!finished&&d.step==='async')finish('timeout')},4000)
   return
  }
  probe(remote)
 }catch(e){rejected(e)}
}
function rejected(e){
 if(finished)return
 d.error=err(e)
 if(d.error==='NotFoundError'||d.error==='UnknownError')return setTimeout(poll,500)
 finish('failed')
}
function probe(remote){
 if(finished)return
 d.step='remote'
 try{
  d.remote=trust(remote)
  if(remote&&typeof remote.sendMessage!=='function'){d.step='method';return finish('failed')}
  if(remote&&((remote.appId!==undefined&&remote.appId!==app)||(remote.messagePortName!==undefined&&remote.messagePortName!=='OzLink057'))){d.step='identity';return finish('failed')}
 }catch(e){
  d.error=err(e)
  if(d.error!=='NotFoundError'&&d.error!=='UnknownError')return finish('failed')
  return setTimeout(poll,500)
 }
 if(d.remote!=='true'&&d.remote!=='undefined')return finish('failed')
 d.step='send'
 target=remote
 try{send(remote,'ping')}catch(e){
  d.error=err(e)
  if(d.error!=='NotFoundError'&&d.error!=='UnknownError')return finish('failed')
  return setTimeout(poll,500)
 }
 if(finished)return
 d.step='reply'
 setTimeout(poll,500)
}
function launch(){
 d.step='self'
 try{
  own=tizen.application.getCurrentApplication().appInfo.id
  if(typeof own!=='string'||!/^[a-zA-Z0-9_.-]{1,128}$/.test(own))return finish('failed')
 }catch(e){d.error=err(e);return finish('failed')}
 d.step='local'
 try{
  local=tizen.messageport.requestTrustedLocalMessagePort('OzReply057')
  d.local=trust(local)
 }catch(e){d.error=err(e);return finish('failed')}
 if(d.local!=='true')return finish('failed')
 d.step='listener'
 try{
  watch=local.addMessagePortListener(function(data,remote){
   if(finished)return
   if(!target||!data||data.length!==1||!data[0]||data[0].key!=='probe'||data[0].value!=='pong|'+run)return
   try{
    d.reply=trust(remote)
    if(remote){
     if(d.reply!=='true'&&d.reply!=='undefined')return
     if(remote.appId!==undefined&&remote.appId!==app){d.reply='wrong-app';return}
     if(remote.messagePortName!==undefined&&remote.messagePortName!=='OzLink057'){d.reply='wrong-port';return}
    }
    d.step='ack'
    send(target,'ok');finish('ok')
   }catch(e){d.error=err(e);finish('failed')}
  })
 }catch(e){d.error=err(e);return finish('failed')}
 d.step='launch';d.launch='pending';d.state='running'
 setTimeout(function(){if(!finished&&d.launch==='pending'){d.launch='timeout';finish('failed')}},10000)
 function launchfail(e){if(!finished){d.launch='failed';d.error=err(e);finish('failed')}}
 try{tizen.application.launch(app,function(){if(!finished){d.launch='ok';poll()}},launchfail)}
 catch(e){launchfail(e)}
}
setTimeout(launch,500)
setTimeout(function(){if(!finished)finish('timeout')},31000)
return d
}
var server=http.createServer(function(req,res){
 res.setHeader('Connection','close')
 res.setHeader('Cache-Control','no-store')
 if(req.headers.host!=='127.0.0.1:31757'||req.headers.origin!=='https://www.youtube.com'||!/^[/]ozvena[/]check057[?]run=[0-9]{10,18}$/.test(req.url)){
  res.writeHead(403);res.end();return
 }
 res.setHeader('Access-Control-Allow-Origin','https://www.youtube.com')
 if(req.method==='OPTIONS'){
  res.setHeader('Access-Control-Allow-Methods','GET')
  res.setHeader('Access-Control-Allow-Private-Network','true')
  res.writeHead(204);res.end();return
 }
 if(req.method!=='GET'){res.writeHead(405);res.end();return}
 res.setHeader('Content-Type','application/json')
 if(last!==req.url){
  if(current&&(current.state==='running'||current.state==='start')){res.writeHead(409);res.end();return}
  last=req.url
  current=session()
 }
 res.end(JSON.stringify(current))
})
server.on('error',function(){})
server.setTimeout(3000)
server.listen(31757,'127.0.0.1')
})()
