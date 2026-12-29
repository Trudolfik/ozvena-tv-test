(function(){
'use strict'
var http=require('http'),app='OzvLink053.Test',state='start',local,watch,attempts=0,finished=false
function finish(s){
 if(finished)return
 finished=true;state=s
 if(watch!==undefined)try{local.removeMessagePortListener(watch)}catch(e){}
}
function send(port,value){port.sendMessage([{key:'probe',value:value}],local)}
function poll(){
 if(finished)return
 if(++attempts>35)return finish('timeout')
 try{
  var remote=tizen.messageport.requestTrustedRemoteMessagePort(app,'OzLink053')
  if(!remote.isTrusted)return finish('trust')
  send(remote,'ping')
 }catch(e){if(e.name==='SecurityError')return finish('trust')}
 if(!finished)setTimeout(poll,500)
}
function launch(){
 try{
  local=tizen.messageport.requestTrustedLocalMessagePort('OzReply053')
  if(!local.isTrusted)return finish('trust')
  watch=local.addMessagePortListener(function(data,remote){
   if(finished||!remote||!remote.isTrusted||remote.appId!==app||remote.messagePortName!=='OzLink053'||data.length!==1||data[0].key!=='probe'||data[0].value!=='pong')return
   try{send(remote,'ok');finish('ok')}catch(e){finish('reply')}
  })
 }catch(e){return finish('port')}
 state='launch'
 setTimeout(function(){if(state==='launch')finish('launchfail')},10000)
 try{tizen.application.launch(app,function(){if(!finished){state='wait';poll()}},function(){finish('launchfail')})}
 catch(e){finish('launchfail')}
}
var server=http.createServer(function(req,res){
  res.setHeader('Connection','close')
  res.setHeader('Cache-Control','no-store')
  if(req.headers.host!=='127.0.0.1:31753'||req.headers.origin!=='https://www.youtube.com'||req.url!=='/ozvena/check053'){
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
  res.end(JSON.stringify({version:'0.5.3',state:state}))
})
server.on('error',function(){})
server.setTimeout(3000)
server.listen(31753,'127.0.0.1',function(){
  setTimeout(launch,4000)
  setTimeout(function(){server.close()},90000)
})
})()
