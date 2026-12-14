'use strict';
const http=require('http');
const fs=require('fs');
const path=require('path');
const os=require('os');
const WebSocket=require('ws');
const PORT=Number(process.env.PORT||3001);
const ROOT=__dirname;
const rooms=new Map();
function code(){return Math.random().toString(36).slice(2,8).toUpperCase();}
function send(ws,data){if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data));}
function snapshot(room){return {type:'state',players:room.players.map(p=>({name:p.name,ready:p.ready}))};}
function broadcast(room,data){for(const p of room.players)send(p.ws,data);}
function leave(ws){const room=ws.room;if(!room)return;room.players=room.players.filter(p=>p.ws!==ws);ws.room=null;if(room.players.length)broadcast(room,snapshot(room));else rooms.delete(room.code);}
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent((req.url||'/').split('?')[0]);
 if(pathname==='/'||pathname==='/index.html'){
  fs.createReadStream(path.join(ROOT,'index.html')).on('error',()=>{res.writeHead(500);res.end('Não foi possível abrir index.html');}).pipe(res);return;
 }
 if(pathname==='/health'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:true,rooms:rooms.size}));return;}
 res.writeHead(404);res.end('Não encontrado');
});
const wss=new WebSocket.Server({server});
wss.on('connection',ws=>{
 ws.on('message',raw=>{
  let m;try{m=JSON.parse(raw.toString())}catch(_){send(ws,{type:'error',message:'Mensagem inválida.'});return;}
  if(m.type==='create'){
   if(ws.room)return;
   let c;do{c=code()}while(rooms.has(c));
   const room={code:c,players:[]};rooms.set(c,room);
   room.players.push({ws,name:String(m.name||'Jogador').slice(0,20),ready:false});ws.room=room;
   send(ws,{type:'room',room:c,role:'host',players:room.players.map(p=>({name:p.name,ready:p.ready}))});
  }else if(m.type==='join'){
   if(ws.room)return;
   const room=rooms.get(String(m.room||'').toUpperCase());
   if(!room){send(ws,{type:'error',message:'Sala não encontrada. Confira o código.'});return;}
   if(room.players.length>=2){send(ws,{type:'error',message:'Esta sala já está cheia.'});return;}
   room.players.push({ws,name:String(m.name||'Jogador').slice(0,20),ready:false});ws.room=room;
   send(ws,{type:'room',room:room.code,role:'guest',players:room.players.map(p=>({name:p.name,ready:p.ready}))});
   broadcast(room,snapshot(room));
  }else if(m.type==='ready'){
   const room=ws.room;if(!room)return;
   const p=room.players.find(x=>x.ws===ws);if(!p)return;
   p.ready=!!m.ready;broadcast(room,snapshot(room));
   if(room.players.length===2&&room.players.every(x=>x.ready))broadcast(room,{type:'start',players:room.players.map(x=>({name:x.name,ready:x.ready}))});
  }else if(m.type==='leave'){leave(ws);}
 });
 ws.on('close',()=>leave(ws));
});
server.listen(PORT,'0.0.0.0',()=>{
 const nets=os.networkInterfaces(),ips=[];
 for(const list of Object.values(nets))for(const n of list||[])if(n.family==='IPv4'&&!n.internal)ips.push(n.address);
 console.log('F1 Manager multiplayer ativo:');
 console.log('Neste computador: http://localhost:'+PORT);
 for(const ip of ips)console.log('Na mesma Wi-Fi: http://'+ip+':'+PORT);
 console.log('Deixe esta janela aberta durante a partida.');
});
