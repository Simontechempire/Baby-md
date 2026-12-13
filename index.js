import express from "express";
import makeWASocket,{useMultiFileAuthState,DisconnectReason,makeCacheableSignalKeyStore,Browsers} from "@whiskeysockets/baileys";
import {Boom} from "@hapi/boom";
import P from "pino";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {handleCoreCommand} from "./commands/core.js";
import {handleAntiLink} from "./commands/antilink.js";
import {handleProtectionMessage,handleWelcomeEvent} from "./commands/registry.js";

const root=path.dirname(fileURLToPath(import.meta.url)),app=express(),PORT=Number(process.env.PORT||3000);
const DATA=path.resolve(process.env.DATA_DIR||"./data"),SESSIONS=path.join(DATA,"sessions"),MAX_SESSIONS=Number(process.env.MAX_SESSIONS||50);
const log=P({level:process.env.LOG_LEVEL||"warn"}),BOOT_TIME=Date.now();
fs.mkdirSync(SESSIONS,{recursive:true});app.use(express.json({limit:"16kb"}));app.use(express.static(path.join(root,"public")));
const sockets=new Map(),reconnects=new Map(),pairing=new Set(),lastPair=new Map();
const digits=v=>String(v||"").replace(/\D/g,""),dir=n=>path.join(SESSIONS,n),auth=n=>path.join(dir(n),"auth"),cfgFile=n=>path.join(dir(n),"config.json");
const defaults=n=>({number:n,prefix:".",mode:"public",antiLink:false,welcome:false,blockedWords:[],botName:"BABY BOT 🎀",status:"starting",createdAt:new Date().toISOString()});
function config(n){try{return {...defaults(n),...JSON.parse(fs.readFileSync(cfgFile(n),"utf8")),number:n}}catch{return defaults(n)}}
function saveConfig(n,patch){fs.mkdirSync(dir(n),{recursive:true});const next={...config(n),...patch,number:n,updatedAt:new Date().toISOString()};const tmp=cfgFile(n)+".tmp";fs.writeFileSync(tmp,JSON.stringify(next,null,2),{mode:0o600});fs.renameSync(tmp,cfgFile(n));return next}
function sessions(){return fs.readdirSync(SESSIONS,{withFileTypes:true}).filter(x=>x.isDirectory()&&/^\d{7,15}$/.test(x.name)).map(x=>{const c=config(x.name),n=x.name;return {number:n.slice(0,3)+"••••"+n.slice(-4),status:sockets.get(n)?.user?"connected":c.status,prefix:c.prefix,mode:c.mode,botName:c.botName}})}
function bodyOf(msg){const m=msg?.message?.ephemeralMessage?.message||msg?.message?.viewOnceMessageV2?.message||msg?.message?.viewOnceMessage?.message||msg?.message||msg;return m?.conversation||m?.extendedTextMessage?.text||m?.imageMessage?.caption||m?.videoMessage?.caption||m?.documentMessage?.caption||""}
function loggedOut(err){const code=err instanceof Boom?err.output?.statusCode:err?.output?.statusCode||err?.statusCode;return code===DisconnectReason.loggedOut}
async function startSession(n){
 if(sockets.has(n)){const old=sockets.get(n);if(old.user||old.ws?.readyState===1)return old;try{old.end(new Error("stale socket"))}catch{}sockets.delete(n)}
 fs.mkdirSync(auth(n),{recursive:true});const {state,saveCreds}=await useMultiFileAuthState(auth(n));
 const sock=makeWASocket({auth:{creds:state.creds,keys:makeCacheableSignalKeyStore(state.keys,log)},logger:log,browser:Browsers.macOS("Safari"),printQRInTerminal:false,markOnlineOnConnect:false,syncFullHistory:false,connectTimeoutMs:60000,keepAliveIntervalMs:15000});
 sockets.set(n,sock);sock.ev.on("creds.update",saveCreds);
 sock.ev.on("connection.update",u=>{
  if(u.connection==="open"){saveConfig(n,{status:"connected"});const t=reconnects.get(n);if(t)clearTimeout(t);reconnects.delete(n);log.info({number:n},"session connected")}
  if(u.connection==="close"){if(sockets.get(n)===sock)sockets.delete(n);const out=loggedOut(u.lastDisconnect?.error);saveConfig(n,{status:out?"logged_out":"reconnecting"});if(out){fs.rmSync(auth(n),{recursive:true,force:true});log.warn({number:n},"logged-out credentials cleared; this number must pair again")}if(!out&&!reconnects.has(n)){const t=setTimeout(()=>{reconnects.delete(n);startSession(n).catch(e=>log.error({err:e,number:n},"reconnect failed"))},3000);reconnects.set(n,t)}}
 });
 sock.ev.on("group-participants.update",async update=>{try{await handleWelcomeEvent({sock,update,config:config(n)})}catch(e){log.warn({err:e},"welcome handler failed")}});
 sock.ev.on("messages.upsert",async({messages,type})=>{
  if(type!=="notify")return;
  for(const m of messages||[]){try{
   if(!m?.message)continue;const chat=m.key.remoteJid;if(!chat||chat==="status@broadcast"||chat.endsWith("@newsletter"))continue;
   const body=bodyOf(m).trim(),c=config(n);
   await handleAntiLink({sock,message:m,chat,number:n,config:c});
   await handleProtectionMessage({sock,message:m,chat,config:c});
   if(!body.startsWith(c.prefix))continue;
   const sender=m.key.fromMe?n:digits((m.key.participant||chat).split("@")[0].split(":")[0]),owner=sender===n;
   if(c.mode==="private"&&!owner)continue;
   const parts=body.slice(c.prefix.length).trim().split(/\s+/),cmd=(parts.shift()||"").toLowerCase(),arg=parts.join(" ");
   const handled=await handleCoreCommand({sock,message:m,chat,number:n,config:c,owner,command:cmd,args:arg,startedAt:BOOT_TIME,saveConfig});
   if(!handled)await sock.sendMessage(chat,{text:"Unknown command: "+cmd+"\nUse "+c.prefix+"menu."},{quoted:m});
  }catch(e){log.error({err:e,number:n},"message handler error")}}
 });
 saveConfig(n,{status:"connecting"});return sock;
}
async function pairNumber(n,res){
 if(n.length<7||n.length>15)return res.status(400).json({error:"Enter a valid international phone number with country code."});
 if(!sockets.has(n)&&!fs.existsSync(dir(n))&&sessions().length>=MAX_SESSIONS)return res.status(429).json({error:"Maximum number of sessions reached."});
 if(pairing.has(n))return res.status(409).json({error:"A pairing request for this number is already running."});
 if(Date.now()-(lastPair.get(n)||0)<15000)return res.status(429).json({error:"Wait 15 seconds before requesting another code for this number."});
 pairing.add(n);lastPair.set(n,Date.now());
 try{fs.mkdirSync(auth(n),{recursive:true});const {state}=await useMultiFileAuthState(auth(n));if(state.creds.registered){if(!sockets.has(n))await startSession(n);return res.status(409).json({error:"This number already has a saved linked session. Its session is kept separate."})}
  const sock=await startSession(n);await new Promise(r=>setTimeout(r,1800));if(sockets.get(n)!==sock)return res.status(503).json({error:"Pairing connection closed. Please try again."});
  const raw=await sock.requestPairingCode(n);return res.json({number:n,code:raw.match(/.{1,4}/g)?.join("-")||raw,message:"WhatsApp → Linked devices → Link a device → Link with phone number."});
 }catch(e){log.error({err:e,number:n},"pair code failed");return res.status(500).json({error:"Could not generate pairing code. Check server logs and retry."})}finally{pairing.delete(n)}
}
app.get("/health",(_q,r)=>r.json({status:"ok",activeSessions:sockets.size}));app.get("/api/sessions",(_q,r)=>r.json({sessions:sessions()}));
app.post("/api/pair",(q,r)=>pairNumber(digits(q.body?.number),r));app.get("/code",(q,r)=>pairNumber(digits(q.query?.number),r));
app.listen(PORT,"0.0.0.0",async()=>{log.info("Baby MD listening on "+PORT);for(const entry of fs.readdirSync(SESSIONS,{withFileTypes:true})){if(!entry.isDirectory()||!/^\d{7,15}$/.test(entry.name))continue;try{const {state}=await useMultiFileAuthState(auth(entry.name));if(state.creds.registered)await startSession(entry.name)}catch(e){log.error({err:e,number:entry.name},"session restore failed")}}});
function shutdown(){for(const t of reconnects.values())clearTimeout(t);for(const s of sockets.values()){try{s.end(new Error("server shutdown"))}catch{}}process.exit(0)}
process.on("SIGTERM",shutdown);process.on("SIGINT",shutdown);
