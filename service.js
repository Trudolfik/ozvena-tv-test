(function(){
'use strict'
var http=require('http')
function check(fn){
  try{return fn()?'ano':'ne'}catch(e){return 'chyba'}
}
var data=JSON.stringify({
  version:'0.5.2',
  platform:check(function(){return typeof tizen!=='undefined' && tizen}),
  local:check(function(){return tizen.messageport.requestTrustedLocalMessagePort('OzvenaCheck052').isTrusted===true}),
  remote:check(function(){return typeof tizen.messageport.requestTrustedRemoteMessagePort==='function'}),
  launch:check(function(){return typeof tizen.application.launch==='function'})
})
var server=http.createServer(function(req,res){
  res.setHeader('Connection','close')
  res.setHeader('Cache-Control','no-store')
  if(req.headers.host!=='127.0.0.1:31752'||req.headers.origin!=='https://www.youtube.com'||req.url!=='/ozvena/check052'){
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
  res.end(data)
})
server.on('error',function(){})
server.setTimeout(3000)
server.listen(31752,'127.0.0.1',function(){
  setTimeout(function(){server.close()},90000)
})
})()
