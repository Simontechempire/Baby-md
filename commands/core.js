import { handleFreeApiCommand } from "./freeapi.js";
import { handleGroupCommand } from "./group.js";
import { handleAntiLinkCommand } from "./antilink.js";
import { handleExtendedCommand, buildExtendedMenu } from "./registry.js";

const formatDuration = ms => {
 const s=Math.max(0,Math.floor(ms/1000)),d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60),r=s%60;
 return [d?d+"d":"",h?h+"h":"",m?m+"m":"",r+"s"].filter(Boolean).join(" ");
};
export async function handleCoreCommand(ctx) {
 const {sock,message,chat,number,config,owner,command,args,startedAt,saveConfig}=ctx;
 const prefix=config.prefix, reply=t=>sock.sendMessage(chat,{text:t},{quoted:message});
 if(await handleGroupCommand(ctx)) return true;
 if(await handleExtendedCommand(ctx)) return true;
 if(await handleFreeApiCommand(ctx)) return true;
 switch(command) {
  case "ping": await reply(config.botName+"\nPong!"); return true;
  case "menu": case "help": case "allmenu": {
   const general="*GENERAL*\n"+prefix+"ping\n"+prefix+"alive / status\n"+prefix+"menu / help / allmenu\n"+prefix+"owner / runtime / uptime / jid\n"+prefix+"groupinfo / admins\n"+prefix+"weather / currency / translate / country\n"+prefix+"wiki / joke / advice / fact / numberfact\n"+prefix+"dog / cat / qr\n"+prefix+"antilink on|off|status\n"+prefix+"members / membercount / groupid / groupowner\n"+prefix+"tagall / hidetag / grouplink / revoke\n"+prefix+"setsubject / setdescription / open / close\n"+prefix+"promote / demote / kick / add / leave";
   await reply("🎀 *"+config.botName+" — COMMAND MENU*\n\n"+general+"\n\n"+buildExtendedMenu(prefix)+"\n\n*SESSION SETTINGS*\n"+prefix+"status\n"+prefix+"prefix !\n"+prefix+"mode public|private\n\nOwner: +"+number+"\nPrefix: "+prefix+" | Mode: "+config.mode);
   return true;
  }
  case "alive": case "status":
   await reply("🎀 "+config.botName+"\nConnection: "+(sock.user?"Connected":"Connecting")+"\nSession: +"+number+"\nPrefix: "+prefix+"\nMode: "+config.mode); return true;
  case "owner": await reply("Session owner: wa.me/"+number+"\nThis account has its own independent bot instance."); return true;
  case "runtime": case "uptime": await reply("⏱️ Uptime: "+formatDuration(Date.now()-startedAt)); return true;
  case "jid": await reply("Chat ID: "+chat); return true;
  case "groupinfo": {
   if(!chat.endsWith("@g.us")){await reply("This command only works in groups.");return true}
   const g=await sock.groupMetadata(chat);
   await reply("👥 *"+g.subject+"*\nMembers: "+g.participants.length+"\nAdmins: "+g.participants.filter(p=>p.admin).length+"\nGroup ID: "+chat);return true;
  }
  case "admins": {
   if(!chat.endsWith("@g.us")){await reply("This command only works in groups.");return true}
   const g=await sock.groupMetadata(chat),admins=g.participants.filter(p=>p.admin);
   await sock.sendMessage(chat,{text:"👑 *Group admins*\n"+admins.map((p,i)=>(i+1)+". @"+p.id.split("@")[0]).join("\n"),mentions:admins.map(p=>p.id)},{quoted:message});return true;
  }
  case "antilink": {
   if(!chat.endsWith("@g.us")){await reply("This command only works in groups.");return true}
   const metadata=await sock.groupMetadata(chat),senderJid=message.key.participant||message.key.remoteJid;
   const num=jid=>String(jid||"").split("@")[0].split(":")[0].replace(/\D/g,"");
   const senderIsAdmin=owner||metadata.participants.some(p=>num(p.id)===num(senderJid)&&Boolean(p.admin));
   const botIsAdmin=metadata.participants.some(p=>num(p.id)===num(sock.user?.id)&&Boolean(p.admin));
   return await handleAntiLinkCommand({sock,message,chat,args,config,saveConfig,senderIsAdmin,botIsAdmin});
  }
  case "prefix":
   if(!owner){await reply("Only this linked account owner can change its prefix.");return true}
   if(!args||args.length>3||/\s/.test(args)){await reply("Usage: "+prefix+"prefix !");return true}
   saveConfig(number,{prefix:args});await reply("Prefix changed to "+args+". Only this session is affected.");return true;
  case "mode":
   if(!owner){await reply("Only this linked account owner can change its mode.");return true}
   if(!["public","private"].includes(args.toLowerCase())){await reply("Usage: "+prefix+"mode public OR "+prefix+"mode private");return true}
   saveConfig(number,{mode:args.toLowerCase()});await reply("Mode changed to "+args.toLowerCase()+". Only this session is affected.");return true;
  default:return false;
 }
}
