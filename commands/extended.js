import crypto from "node:crypto";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { downloadMediaMessage } from "@whiskeysockets/baileys";
import sharp from "sharp";

const enc = encodeURIComponent;
const json = async (url, options={}) => {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(15000), headers: { "user-agent":"BabyMD/2.1", accept:"application/json", ...(options.headers||{}) } });
  if (!r.ok) throw new Error("Service returned HTTP "+r.status);
  return r.json();
};
const text = m => m?.message?.conversation || m?.message?.extendedTextMessage?.text || m?.message?.imageMessage?.caption || m?.message?.videoMessage?.caption || "";
const senderJid = m => m?.key?.participant || m?.key?.remoteJid;
const digits = x => String(x||"").split("@")[0].split(":")[0].replace(/\D/g,"");
const isGroup = c => c.chat?.endsWith("@g.us");
const reply = (c,t) => c.sock.sendMessage(c.chat,{text:t},{quoted:c.message});
const adminState = async c => {
  if (!isGroup(c)) return {group:false, sender:false, bot:false};
  const g=await c.sock.groupMetadata(c.chat), s=senderJid(c.message), b=c.sock.user?.id;
  return {group:true, sender:c.owner||g.participants.some(p=>digits(p.id)===digits(s)&&p.admin), bot:g.participants.some(p=>digits(p.id)===digits(b)&&p.admin), metadata:g};
};
const requireGroupAdmin = async c => {
  const a=await adminState(c);
  if(!a.group){await reply(c,"This command only works in a WhatsApp group.");return false;}
  if(!a.sender){await reply(c,"Only group admins can use this command.");return false;}
  return a;
};
async function readLimited(response, maxBytes){\n  if(!response.body)throw new Error("Response has no readable body.");\n  const reader=response.body.getReader(),chunks=[];let size=0;\n  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw new Error("Downloaded file exceeds the size limit.");}chunks.push(Buffer.from(value));}\n  return Buffer.concat(chunks,size);\n}\nconst safeUrl = raw => {
  const u=new URL(raw);
  if(u.protocol!=="https:" || !u.hostname || u.username || u.password) throw new Error("Use a public HTTPS URL.");
  const h=u.hostname.toLowerCase();
  if(h==="localhost" || h.endsWith(".localhost") || h.endsWith(".local") || /^127\.|^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(h) || h==="::1") throw new Error("Private network URLs are not allowed.");
  return u;
};
const categoryCommands = {
  ai:["ask"],
  moderator:["warn","warnings","clearwarn","del"],
  auto:["welcome"],
  owner:["setbotname","ownerinfo"],
  fun:["coinflip","dice","8ball","compliment"],
  game:["trivia","triviaanswer"],
  sticker:["sticker"],
  tools:["calc","base64","decode64","hash","reverse","upper","lower","charcount","wordcount","uuid","timestamp","json"],
  media:["sendimage"],
  system:["memory","node","platform","cpu","serverinfo"],
  ghost:["ephemeral"],
  admin:["announce","lock","unlock"],
  profile:["setbio","setname","getpp"],
  social:["reddit","github"],
  protection:["antiword"],
  stalk:["profilepic"],
  movies:["movie"],
  downloader:["fetchmedia"],
  sports:["nba","football"],
  quote:["quote"],
  search:["search"],
  maker:["poll"]
};
const quizState = new Map();
const warnPath = n => path.resolve(process.env.DATA_DIR||"./data","sessions",String(n),"warnings.json");
function readWarnings(n){try{return JSON.parse(fs.readFileSync(warnPath(n),"utf8"))}catch{return {}}}
function writeWarnings(n,v){const f=warnPath(n);fs.mkdirSync(path.dirname(f),{recursive:true});const tmp=f+".tmp";fs.writeFileSync(tmp,JSON.stringify(v,null,2),{mode:0o600});fs.renameSync(tmp,f);}
function target(c){const info=c.message?.message?.extendedTextMessage?.contextInfo;const mentioned=info?.mentionedJid||[];return mentioned[0]||info?.participant||null;}
function parseMath(source){
  const s=String(source).replace(/\s+/g,"");
  if(!s || s.length>120 || !/^[0-9.+\-*/()%\s]+$/.test(s)) throw new Error("Only numeric arithmetic operators and parentheses are accepted.");
  const tokens=s.match(/\d+(?:\.\d+)?|[()+\-*/%]/g)||[];
  let i=0;
  const primary=()=>{const t=tokens[i++];if(t==="("){const v=expr();if(tokens[i++]!==")")throw new Error("Missing closing parenthesis.");return v;}if(t==="+")return primary();if(t==="-")return -primary();if(t===undefined||!/^\d/.test(t))throw new Error("Invalid expression.");return Number(t);};
  const term=()=>{let v=primary();while(["*","/","%"].includes(tokens[i])){const op=tokens[i++],r=primary();if((op==="/"||op==="%")&&r===0)throw new Error("Division by zero.");v=op==="*"?v*r:op==="/"?v/r:v%r;}return v;};
  const expr=()=>{let v=term();while(tokens[i]==="+"||tokens[i]==="-"){const op=tokens[i++],r=term();v=op==="+"?v+r:v-r;}return v;};
  const result=expr();if(i!==tokens.length||!Number.isFinite(result))throw new Error("Invalid arithmetic expression.");return result;
}

export async function handleCategoryCommand(ctx, category) {
  const command=ctx.command, args=String(ctx.args||"").trim(), prefix=ctx.config.prefix||".";
  if(!(categoryCommands[category]||[]).includes(command)) return false;
  try {
    switch(category) {
      case "ai": {
        if(!args){await reply(ctx,"Usage: "+prefix+"ask Explain computer networking");return true;}
        const available=await json("https://aihorde.net/api/v2/status/models?type=text");\n        const model=(Array.isArray(available)?available:[]).find(x=>Number(x.count)>0);\n        if(!model?.name)throw new Error("No free AI worker is currently available.");\n        const start=await json("https://aihorde.net/api/v2/generate/text/async",{method:"POST",headers:{"Content-Type":"application/json","apikey":"0000000000"},body:JSON.stringify({prompt:args,models:[model.name],params:{max_length:350,temperature:0.7}})});
        if(!start.id) throw new Error(start.message||"AI queue did not accept the request.");
        await reply(ctx,"🤖 Request accepted by the free volunteer AI queue. Waiting for a result…");
        const until=Date.now()+90000;
        while(Date.now()<until){
          await new Promise(r=>setTimeout(r,5000));
          const state=await json("https://aihorde.net/api/v2/generate/text/status/"+encodeURIComponent(start.id),{headers:{apikey:"0000000000"}});
          if(state.done){const answer=state.generations?.[0]?.text;if(!answer)throw new Error("AI completed without returning text.");await reply(ctx,"🤖 *AI answer*\n"+answer.slice(0,6000));return true;}
          if(state.faulted) throw new Error("AI worker failed the request.");
        }
        await reply(ctx,"The AI request is still queued. Please try .ask again later.");
        return true;
      }
      case "moderator": {
        const a=await requireGroupAdmin(ctx);if(!a)return true;
        const targetJid=target(ctx);
        if(command==="del"){
          const key=ctx.message?.message?.extendedTextMessage?.contextInfo?.stanzaId;
          const participant=ctx.message?.message?.extendedTextMessage?.contextInfo?.participant;
          if(!key||!participant){await reply(ctx,"Reply to the message you want to delete, then send "+prefix+"del.");return true;}
          if(!a.bot){await reply(ctx,"Baby MD must be a group admin to delete another member's message.");return true;}
          await ctx.sock.sendMessage(ctx.chat,{delete:{remoteJid:ctx.chat,id:key,participant,fromMe:false}});return true;
        }
        const n=targetJid?digits(targetJid):"";
        if(!n){await reply(ctx,"Mention or reply to the member. Usage: "+prefix+"warn @member [reason]");return true;}
        const data=readWarnings(ctx.number), list=data[n]||[];
        if(command==="warn"){
          list.push({reason:args.replace(/^@\S+\s*/,"")||"No reason supplied",by:digits(senderJid(ctx.message)),at:new Date().toISOString()});data[n]=list;writeWarnings(ctx.number,data);
          await ctx.sock.sendMessage(ctx.chat,{text:"⚠️ @"+n+" has received a warning. Total: "+list.length,mentions:[targetJid]},{quoted:ctx.message});return true;
        }
        if(command==="warnings"){await reply(ctx,"⚠️ Warnings for +"+n+": "+list.length+(list.length?"\n"+list.map((w,i)=>(i+1)+". "+w.reason+" ("+w.at+")").join("\n"):""));return true;}
        if(command==="clearwarn"){delete data[n];writeWarnings(ctx.number,data);await reply(ctx,"Warnings cleared for +"+n+".");return true;}
        return true;
      }
      case "auto": {
        const a=await requireGroupAdmin(ctx);if(!a)return true;
        const v=args.toLowerCase();
        if(!["on","off","status"].includes(v)){await reply(ctx,"Usage: "+prefix+"welcome on|off|status");return true;}
        if(v==="status"){await reply(ctx,"Welcome messages: "+(ctx.config.welcome?"ON":"OFF"));return true;}
        ctx.saveConfig(ctx.number,{welcome:v==="on"});await reply(ctx,"Welcome messages "+(v==="on"?"enabled":"disabled")+" for this linked bot session.");return true;
      }
      case "owner": {
        if(!ctx.owner){await reply(ctx,"Only the owner of this linked WhatsApp account can use this command.");return true;}
        if(command==="ownerinfo"){await reply(ctx,"Baby MD session owner: +"+ctx.number+"\nBot name: "+ctx.config.botName+"\nPrefix: "+prefix+"\nMode: "+ctx.config.mode);return true;}
        if(!args){await reply(ctx,"Usage: "+prefix+"setbotname Baby MD");return true;}
        ctx.saveConfig(ctx.number,{botName:args.slice(0,40)});await reply(ctx,"Bot name updated to "+args.slice(0,40)+".");return true;
      }
      case "fun": {
        if(command==="coinflip"){await reply(ctx,crypto.randomInt(0,2)?"🪙 Heads":"🪙 Tails");return true;}
        if(command==="dice"){await reply(ctx,"🎲 You rolled: "+(crypto.randomInt(1,7)));return true;}
        if(command==="8ball"){if(!args){await reply(ctx,"Ask a question: "+prefix+"8ball Will I succeed?");return true;}const a=["Yes, definitely.","No.","It is likely.","The outlook is unclear.","Ask again later.","Very likely.","Unlikely."];await reply(ctx,"🎱 "+a[crypto.randomInt(a.length)]);return true;}
        const compliments=["You bring good energy wherever you go.","Your effort is worth noticing.","You have a talent for making things happen.","Keep building; your progress matters."];
        await reply(ctx,"✨ "+compliments[crypto.randomInt(compliments.length)]);return true;
      }
      case "game": {
        if(command==="trivia"){
          const d=await json("https://opentdb.com/api.php?amount=1&type=multiple&encode=url3986");const q=d.results?.[0];if(!q)throw new Error("Trivia service returned no question.");
          const choices=[q.correct_answer,...q.incorrect_answers].sort(()=>crypto.randomInt(0,2)?1:-1);
          const decode=s=>decodeURIComponent(s.replace(/\+/g,"%20"));
          quizState.set(ctx.chat,{answers:choices.map(x=>decode(x).toLowerCase()),correct:decode(q.correct_answer).toLowerCase(),expires:Date.now()+120000});
          await reply(ctx,"🧠 *TRIVIA*\n"+decode(q.question)+"\n\n"+choices.map((x,i)=>(i+1)+". "+decode(x)).join("\n")+"\n\nAnswer with "+prefix+"triviaanswer 1-4 (valid for 2 minutes).");return true;
        }
        const state=quizState.get(ctx.chat);if(!state||Date.now()>state.expires){quizState.delete(ctx.chat);await reply(ctx,"There is no active trivia question. Send "+prefix+"trivia.");return true;}
        const n=Number(args);if(!Number.isInteger(n)||n<1||n>4){await reply(ctx,"Usage: "+prefix+"triviaanswer 1-4");return true;}
        const selected=state.answers[n-1];await reply(ctx,selected===state.correct?"✅ Correct answer!":"❌ Not quite. The correct answer was: "+state.correct);quizState.delete(ctx.chat);return true;
      }
      case "sticker": {
        const imageMessage=ctx.message?.message?.imageMessage;
        if(!imageMessage){await reply(ctx,"Send an image with caption "+prefix+"sticker. This handler currently converts image messages only.");return true;}
        const input=await downloadMediaMessage(ctx.message,"buffer",{});
        const output=await sharp(input).resize(512,512,{fit:"contain",background:{r:0,g:0,b:0,alpha:0}}).webp({quality:82}).toBuffer();
        await ctx.sock.sendMessage(ctx.chat,{sticker:output},{quoted:ctx.message});return true;
      }
      case "tools": {
        if(command==="calc"){try{await reply(ctx,"🧮 "+parseMath(args));}catch(e){await reply(ctx,"Calculation error: "+e.message);}return true;}
        if(command==="base64"){await reply(ctx,Buffer.from(args,"utf8").toString("base64"));return true;}
        if(command==="decode64"){try{const b=Buffer.from(args,"base64");if(b.toString("base64").replace(/=+$/,"")!==args.replace(/=+$/,""))throw new Error();await reply(ctx,b.toString("utf8"));}catch{await reply(ctx,"Invalid Base64 input.");}return true;}
        if(command==="hash"){if(!args){await reply(ctx,"Usage: "+prefix+"hash text");return true;}await reply(ctx,crypto.createHash("sha256").update(args).digest("hex"));return true;}
        if(command==="reverse"){await reply(ctx,[...args].reverse().join(""));return true;}
        if(command==="upper"){await reply(ctx,args.toLocaleUpperCase());return true;}
        if(command==="lower"){await reply(ctx,args.toLocaleLowerCase());return true;}
        if(command==="charcount"){await reply(ctx,"Characters: "+[...args].length);return true;}
        if(command==="wordcount"){await reply(ctx,"Words: "+(args.trim()?args.trim().split(/\s+/).length:0));return true;}
        if(command==="uuid"){await reply(ctx,crypto.randomUUID());return true;}
        if(command==="timestamp"){await reply(ctx,"Unix seconds: "+Math.floor(Date.now()/1000)+"\nISO: "+new Date().toISOString());return true;}
        if(command==="json"){try{await reply(ctx,JSON.stringify(JSON.parse(args),null,2).slice(0,6000));}catch{await reply(ctx,"Invalid JSON. Send a valid JSON string after "+prefix+"json.");}return true;}
        return true;
      }
      case "media": {
        if(command!=="sendimage")return false;
        const u=safeUrl(args);const r=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{"user-agent":"BabyMD/2.1"}});if(!r.ok)throw new Error("Image host returned HTTP "+r.status);
        const type=r.headers.get("content-type")||"";if(!type.startsWith("image/"))throw new Error("The URL did not return an image.");
        const buf=await readLimited(r,10*1024*1024);
        await ctx.sock.sendMessage(ctx.chat,{image:buf,caption:"Image fetched from the supplied URL."},{quoted:ctx.message});return true;
      }
      case "system": {
        if(command==="memory"){const m=process.memoryUsage();await reply(ctx,"RSS: "+(m.rss/1048576).toFixed(1)+" MB\nHeap used: "+(m.heapUsed/1048576).toFixed(1)+" MB\nHeap total: "+(m.heapTotal/1048576).toFixed(1)+" MB");return true;}
        if(command==="node"){await reply(ctx,"Node.js: "+process.version+"\nV8: "+process.versions.v8);return true;}
        if(command==="platform"){await reply(ctx,"Platform: "+process.platform+"\nArchitecture: "+process.arch+"\nOS: "+os.type()+" "+os.release());return true;}
        if(command==="cpu"){await reply(ctx,"CPU: "+os.cpus()[0]?.model+"\nLogical cores: "+os.cpus().length+"\nLoad average: "+os.loadavg().map(x=>x.toFixed(2)).join(", "));return true;}
        await reply(ctx,"Server: "+os.hostname()+"\nUptime: "+Math.floor(os.uptime())+" seconds\nNode: "+process.version+"\nPID: "+process.pid);return true;
      }
      case "ghost": {
        const a=await requireGroupAdmin(ctx);if(!a)return true;if(!a.bot){await reply(ctx,"Baby MD must be a group admin to change disappearing messages.");return true;}
        if(!["on","off"].includes(args.toLowerCase())){await reply(ctx,"Usage: "+prefix+"ephemeral on|off");return true;}
        await ctx.sock.groupToggleEphemeral(ctx.chat,args.toLowerCase()==="on"?86400:0);await reply(ctx,"Disappearing messages "+(args.toLowerCase()==="on"?"enabled for 24 hours.":"disabled.") );return true;
      }
      case "admin": {
        const a=await requireGroupAdmin(ctx);if(!a)return true;
        if(command==="announce"){if(!a.bot){await reply(ctx,"Baby MD must be a group admin to change group settings.");return true;}if(!args){await reply(ctx,"Usage: "+prefix+"announce announcement text");return true;}await ctx.sock.groupSettingUpdate(ctx.chat,"announcement");await reply(ctx,"📢 Group set to admins-only.\n"+args);return true;}
        if(!a.bot){await reply(ctx,"Baby MD must be a group admin.");return true;}
        await ctx.sock.groupSettingUpdate(ctx.chat,command==="lock"?"locked":"unlocked");await reply(ctx,command==="lock"?"Group settings locked to admins.":"Group settings unlocked for members.");return true;
      }
      case "profile": {
        if(command==="setbio"){if(!ctx.owner){await reply(ctx,"Only this linked account owner can change its profile status.");return true;}if(!args){await reply(ctx,"Usage: "+prefix+"setbio New status");return true;}await ctx.sock.updateProfileStatus(args.slice(0,139));await reply(ctx,"WhatsApp profile status updated.");return true;}
        if(command==="setname"){if(!ctx.owner){await reply(ctx,"Only this linked account owner can change its profile name.");return true;}if(!args){await reply(ctx,"Usage: "+prefix+"setname New name");return true;}await ctx.sock.updateProfileName(args.slice(0,25));await reply(ctx,"WhatsApp profile name updated.");return true;}
        const who=target(ctx)||ctx.sock.user?.id;if(!who){await reply(ctx,"Mention or reply to a member.");return true;}const url=await ctx.sock.profilePictureUrl(who,"image").catch(()=>null);if(!url){await reply(ctx,"That WhatsApp user has no profile photo visible to this account.");return true;}await ctx.sock.sendMessage(ctx.chat,{image:{url},caption:"Profile photo for @"+digits(who),mentions:[who]},{quoted:ctx.message});return true;
      }
      case "stalk": {
        if(command==="profilepic"){const who=target(ctx)||args.split(/\\s+/)[0];if(!who){await reply(ctx,"Mention or reply to a WhatsApp member. Usage: "+prefix+"profilepic @member");return true;}const jid=who.includes("@")?who:digits(who)+"@s.whatsapp.net";const url=await ctx.sock.profilePictureUrl(jid,"image").catch(()=>null);if(!url){await reply(ctx,"No profile photo is visible to this account.");return true;}await ctx.sock.sendMessage(ctx.chat,{image:{url},caption:"WhatsApp profile photo",mentions:[jid]},{quoted:ctx.message});return true;}
        return false;
      }
      case "social": {
        if(command==="github"){const user=args.split(/\s+/)[0];if(!user){await reply(ctx,"Usage: "+prefix+"github username");return true;}const u=await json("https://api.github.com/users/"+enc(user),{headers:{"accept":"application/vnd.github+json"}});await reply(ctx,"🐙 *GitHub profile*\nLogin: "+u.login+"\nName: "+(u.name||"Not set")+"\nBio: "+(u.bio||"Not set")+"\nPublic repos: "+u.public_repos+"\nFollowers: "+u.followers+"\nFollowing: "+u.following+"\nProfile: "+u.html_url);return true;}
        const q=args.replace(/^reddit\s*/i,"");if(!q){await reply(ctx,"Usage: "+prefix+"reddit search terms");return true;}const d=await json("https://www.reddit.com/search.json?q="+enc(q)+"&limit=5&sort=relevance");const posts=d.data?.children||[];if(!posts.length){await reply(ctx,"No public Reddit results found.");return true;}await reply(ctx,"🔎 *Reddit results*\n"+posts.map((p,i)=>(i+1)+". "+p.data.title+"\nhttps://www.reddit.com"+p.data.permalink).join("\n\n"));return true;
      }
      case "protection": {
        const a=await requireGroupAdmin(ctx);if(!a)return true;const parts=args.split(/\s+/);const action=(parts.shift()||"").toLowerCase();const word=parts.join(" ").trim();const list=[...(ctx.config.blockedWords||[])];
        if(action==="list"){await reply(ctx,"Blocked words: "+(list.length?list.join(", "):"None"));return true;}
        if(!["add","remove"].includes(action)||!word){await reply(ctx,"Usage: "+prefix+"antiword add|remove|list word");return true;}
        const next=action==="add"?[...new Set([...list,word.toLowerCase()])]:list.filter(x=>x!==word.toLowerCase());
        ctx.saveConfig(ctx.number,{blockedWords:next});await reply(ctx,action==="add"?"Blocked word added.":"Blocked word removed.");return true;
      }
      case "movies": {
        if(!args){await reply(ctx,"Usage: "+prefix+"movie title");return true;}
        const d=await json("https://itunes.apple.com/search?term="+enc(args)+"&entity=movie&limit=5");if(!d.results?.length){await reply(ctx,"No matching movie records found.");return true;}
        await reply(ctx,"🎬 *Movie search*\n"+d.results.map((m,i)=>(i+1)+". "+m.trackName+" ("+(m.releaseDate||"").slice(0,4)+")\nGenre: "+(m.primaryGenreName||"Unknown")+"\n"+(m.trackViewUrl||"")).join("\n\n"));return true;
      }
      case "downloader": {
        const u=safeUrl(args);const r=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(20000),headers:{"user-agent":"BabyMD/2.1"}});if(!r.ok)throw new Error("Download failed with HTTP "+r.status);
        const type=r.headers.get("content-type")||"";if(!/^(image|audio|video)\//i.test(type))throw new Error("Only direct image, audio or video file URLs are supported; streaming-site pages are not direct media.");
        const len=Number(r.headers.get("content-length")||0);if(len>15*1024*1024)throw new Error("Media exceeds the 15 MB transfer limit.");
        const buf=await readLimited(r,15*1024*1024);
        const kind=type.startsWith("image/")?"image":type.startsWith("audio/")?"audio":"video";await ctx.sock.sendMessage(ctx.chat,{[kind]:buf,mimetype:type,caption:"Downloaded direct media file."},{quoted:ctx.message});return true;
      }
      case "sports": {
        const sport=command==="nba"?"basketball/nba":"soccer/eng.1";const d=await json("https://site.api.espn.com/apis/site/v2/sports/"+sport+"/scoreboard");const events=d.events||[];if(!events.length){await reply(ctx,"No current scoreboard events are listed by ESPN for this competition.");return true;}
        await reply(ctx,"🏟️ *"+(command==="nba"?"NBA":"English football")+" scoreboard*\n"+events.slice(0,10).map(e=>{const c=e.competitions?.[0],t=c?.competitors||[];return (e.status?.type?.shortDetail||"Scheduled")+"\n"+t.map(x=>(x.team?.displayName||"Team")+" "+(x.score??"")).join(" — ");}).join("\n\n"));return true;
      }
      case "quote": {
        const d=await json("https://dummyjson.com/quotes/random");await reply(ctx,"❝ "+d.quote+" ❞\n— "+d.author);return true;
      }
      case "search": {
        if(!args){await reply(ctx,"Usage: "+prefix+"search topic");return true;}
        const d=await json("https://en.wikipedia.org/w/api.php?action=opensearch&search="+enc(args)+"&limit=5&namespace=0&format=json");const names=d[1]||[],desc=d[2]||[],urls=d[3]||[];if(!names.length){await reply(ctx,"No Wikipedia search results found.");return true;}
        await reply(ctx,"🔎 *Search results*\n"+names.map((n,i)=>(i+1)+". "+n+"\n"+(desc[i]||"")+(urls[i]?"\n"+urls[i]:"")).join("\n\n"));return true;
      }
      case "maker": {
        if(!args.includes("|")){await reply(ctx,"Usage: "+prefix+"poll Question | option 1 | option 2");return true;}
        const [question,...options]=args.split("|").map(x=>x.trim());if(!question||options.length<2||options.length>12||options.some(x=>!x)){await reply(ctx,"A poll needs a question and 2–12 non-empty options.");return true;}
        await ctx.sock.sendMessage(ctx.chat,{poll:{name:question,values:options,selectableCount:1}},{quoted:ctx.message});return true;
      }
      default:return false;
    }
  } catch(error) {
    await reply(ctx,"❌ "+command+" failed: "+(error?.message||"The operation could not be completed."));
    return true;
  }
}

export async function handleProtectionMessage({sock,message,chat,config}) {
  if(!chat?.endsWith("@g.us")||!Array.isArray(config.blockedWords)||!config.blockedWords.length)return false;
  const body=text(message).toLowerCase();if(!body)return false;
  const hit=config.blockedWords.find(w=>w&&body.includes(String(w).toLowerCase()));if(!hit)return false;
  try{const g=await sock.groupMetadata(chat);const bot=g.participants.find(p=>digits(p.id)===digits(sock.user?.id));if(!bot?.admin)return false;await sock.sendMessage(chat,{delete:message.key});await sock.sendMessage(chat,{text:"🚫 A message containing a blocked word was removed."});return true;}catch{return false;}
}

export async function handleWelcomeEvent({sock,update,config}) {
  if(!config.welcome||update.action!=="add")return;
  const chat=update.id;for(const id of update.participants||[]){const name="@"+digits(id);await sock.sendMessage(chat,{text:"🎀 Welcome "+name+"! Please read the group rules.",mentions:[id]});}
}
