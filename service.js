(function(){
'use strict'
var http=require('http'),app='OzvLink053.Test'
var current=null,last=''
function session(){
var own,target,run=String(Date.now()),local,watches=[],finished=false
var d={version:'0.6.1',state:'start',step:'start',error:'-',local:'-',remote:'-',reply:'-',launch:'-',attempts:0,callbacks:0,direct:0,host:0,shape:'-',last:'-',self:'-',regular:'-',bridge:'-'}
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
 watches.forEach(function(w){try{local.removeMessagePortListener(w)}catch(e){}})
 watches=[]
}
function send(port,value){port.sendMessage([{key:'probe',value:value+'|'+run+'|'+own}])}
function poll(){
 if(finished)return
 if(d.attempts>=35)return finish('timeout')
 d.attempts++
 d.step='remote';d.error='-'
 var remote
 try{
  remote=tizen.messageport.requestTrustedRemoteMessagePort(app,'OzLink060')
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
  if(remote&&((remote.appId!==undefined&&remote.appId!==app)||(remote.messagePortName!==undefined&&remote.messagePortName!=='OzLink060'))){d.step='identity';return finish('failed')}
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
// Only fixed diagnostic messages. No API credentials, audio or user data.
function describe(x){
 if(x===null)return 'null'
 if(Array.isArray(x))return 'array('+Math.min(x.length,99)+')'
 return typeof x
}
function decode(x,depth){
 if(depth>3)return null
 if(typeof x==='string'&&x.length<=4096){
  try{return decode(JSON.parse(x),depth+1)}catch(e){return null}
 }
 if(!x||typeof x!=='object')return null
 if(x.length===1&&x[0]&&x[0].key==='probe'&&typeof x[0].value==='string')return x[0].value
 if(x.key==='probe'&&typeof x.value==='string')return x.value
 if(typeof x.probe==='string')return x.probe
 for(var i=0,keys=['data','items','message'];i<keys.length;i++){
  if(Object.prototype.hasOwnProperty.call(x,keys[i])){
   var v=decode(x[keys[i]],depth+1);if(v!==null)return v
  }
 }
 return null
}
function receive(kind,data,remote){
 if(finished)return
 d.callbacks++;d[kind]++
 d.shape=describe(data)
 try{
  var value=decode(data,0)
  if(value==='self|'+run){d.self='received';return}
  if(value!=='pong|'+run+'|saved'&&value!=='pong|'+run+'|read'){d.last=value===null?'format':'different';return}
  d.last='pong'
  if(!target){d.last='early';return}
  d.reply=trust(remote)
  if(remote){
   if(d.reply!=='true'&&d.reply!=='undefined'){d.last='trust';return}
   if(remote.appId!==undefined&&remote.appId!==app){d.reply='wrong-app';return}
   if(remote.messagePortName!==undefined&&remote.messagePortName!=='OzLink060'){d.reply='wrong-port';return}
  }
  d.storage=value.split('|')[2];d.step='ack'
  send(target,'ok');finish('ok')
 }catch(e){d.error=err(e);finish('failed')}
}
function register(kind,fn){
 try{
  var w=local.addMessagePortListener(fn)
  if(w&&typeof w.then==='function'){
   d[kind]='pending'
   w.then(function(id){d[kind]=typeof id;if(finished){try{local.removeMessagePortListener(id)}catch(e){}}else if(id!==undefined)watches.push(id)},function(){d[kind]='rejected'})
  }else{
   d[kind]=typeof w
   if(w!==undefined)watches.push(w)
  }
  return true
 }catch(e){d[kind]=err(e);return false}
}
function selfTest(){
 try{
  var r=tizen.messageport.requestTrustedRemoteMessagePort(own,'OzReply060')
  function trySend(port){
   if(finished)return
   if(trust(port)!=='true'&&trust(port)!=='undefined'){d.self='trust';return}
   d.self='sent'
   try{port.sendMessage([{key:'probe',value:'self|'+run}])}catch(e){d.self=err(e)}
  }
  if(r&&typeof r.then==='function'){d.self='pending';r.then(trySend,function(e){d.self=err(e)})}
  else trySend(r)
 }catch(e){d.self=err(e)}
}
function launch(){
 d.step='self'
 try{
  own=tizen.application.getCurrentApplication().appInfo.id
  if(typeof own!=='string'||!/^[a-zA-Z0-9_.-]{1,128}$/.test(own))return finish('failed')
 }catch(e){d.error=err(e);return finish('failed')}
 d.step='local'
 try{
  local=tizen.messageport.requestTrustedLocalMessagePort('OzReply060')
  d.local=trust(local)
 }catch(e){d.error=err(e);return finish('failed')}
 if(d.local!=='true')return finish('failed')
 d.step='listener'
 var regular=register('regular',function(data,remote){receive('direct',data,remote)})
 var bridge=false
 try{
  // Register a callback created in Node's own JavaScript context.
  // This wrapper does not access global data or TizenBrew internals.
  var wrap=require('vm').runInThisContext('(function(fn){return function(data,remote){fn(data,remote);};})')
  bridge=register('bridge',wrap(function(data,remote){receive('host',data,remote)}))
 }catch(e){d.bridge=err(e)}
 if(!regular&&!bridge)return finish('failed')
 selfTest()
 d.step='launch';d.launch='pending';d.state='running'
 var started=false
 function startPoll(){
  if(finished||started)return
  started=true
  poll()
 }
 setTimeout(startPoll,1000)
 setTimeout(function(){if(!finished&&d.launch==='pending')d.launch='timeout'},10000)
 function launchfail(e){if(!finished){d.launch='failed';d.error=err(e);finish('failed')}}
 try{tizen.application.launch(app,function(){if(!finished){d.launch='ok';startPoll()}},launchfail)}
 catch(e){launchfail(e)}
}
setTimeout(launch,500)
setTimeout(function(){if(!finished)finish('timeout')},31000)
return d
}
var server=http.createServer(function(req,res){
 res.setHeader('Connection','close')
 res.setHeader('Cache-Control','no-store')
 if(req.headers.host!=='127.0.0.1:31761'||req.headers.origin!=='https://www.youtube.com'||!/^[/]ozvena[/]check061[?]run=[0-9]{10,18}$/.test(req.url)){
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
server.listen(31761,'127.0.0.1')
})()
