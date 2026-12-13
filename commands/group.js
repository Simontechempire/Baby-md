const digits = value => String(value || "").replace(/\D/g, "");
const jid = value => value.includes("@") ? value : digits(value) + "@s.whatsapp.net";
const getTargets = (message, args) => {
  const mentioned = message.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  if (mentioned.length) return [...new Set(mentioned)];
  const quoted = message.message?.extendedTextMessage?.contextInfo?.participant;
  if (quoted && !args.trim()) return [quoted];
  return [...new Set(args.split(/[\s,]+/).map(digits).filter(n => n.length >= 7 && n.length <= 15).map(n => n + "@s.whatsapp.net"))];
};

export async function handleGroupCommand(ctx) {
  const { sock, message, chat, command, args, owner } = ctx;
  const supported = new Set(["members","membercount","groupid","groupowner","tagall","hidetag","grouplink","revoke","setsubject","setdescription","open","close","promote","demote","kick","add","leave"]);
  if (!supported.has(command)) return false;
  const reply = text => sock.sendMessage(chat, { text }, { quoted: message });
  if (!chat.endsWith("@g.us")) {
    await reply("This command only works in WhatsApp groups.");
    return true;
  }

  const metadata = await sock.groupMetadata(chat);
  const senderJid = message.key.participant || message.key.remoteJid;
  const senderAdmin = owner || metadata.participants.some(p => digits(p.id) === digits(senderJid) && p.admin);
  const botAdmin = metadata.participants.some(p => digits(p.id) === digits(sock.user?.id) && p.admin);
  const adminOnly = new Set(["tagall","hidetag","grouplink","revoke","setsubject","setdescription","open","close","promote","demote","kick","add","leave"]);
  if (adminOnly.has(command) && !senderAdmin) {
    await reply("Only group admins can use this command.");
    return true;
  }
  const botAdminOnly = new Set(["revoke","setsubject","setdescription","open","close","promote","demote","kick","add","leave"]);
  if (botAdminOnly.has(command) && !botAdmin && command !== "leave") {
    await reply("Make Baby MD a group admin before using this command.");
    return true;
  }

  switch (command) {
    case "members": {
      const members = metadata.participants;
      await sock.sendMessage(chat, {
        text: "👥 *GROUP MEMBERS*\nTotal: "+members.length+"\n\n"+members.map((p,i)=>(i+1)+". @"+digits(p.id)).join("\n"),
        mentions: members.map(p=>p.id)
      }, { quoted: message });
      return true;
    }
    case "membercount":
      await reply("Group member count: "+metadata.participants.length);
      return true;
    case "groupid":
      await reply("Group JID: "+chat);
      return true;
    case "groupowner":
      await reply("Group creator: "+(metadata.owner ? "@"+digits(metadata.owner) : "Not available"),);
      return true;
    case "tagall":
    case "hidetag": {
      const members = metadata.participants.map(p=>p.id);
      const text = args.trim() || (command === "tagall" ? "Attention everyone." : " ");
      await sock.sendMessage(chat, { text: (command === "tagall" ? "📢 *TAG ALL*\n" : "")+text, mentions: members }, { quoted: message });
      return true;
    }
    case "grouplink": {
      const code = await sock.groupInviteCode(chat);
      await reply("https://chat.whatsapp.com/"+code);
      return true;
    }
    case "revoke": {
      const code = await sock.groupRevokeInvite(chat);
      await reply("Group invite link revoked. New link:\nhttps://chat.whatsapp.com/"+code);
      return true;
    }
    case "setsubject":
      if (!args.trim()) { await reply("Usage: "+ctx.config.prefix+"setsubject New group name"); return true; }
      await sock.groupUpdateSubject(chat, args.trim());
      await reply("Group name updated.");
      return true;
    case "setdescription":
      if (!args.trim()) { await reply("Usage: "+ctx.config.prefix+"setdescription New group description"); return true; }
      await sock.groupUpdateDescription(chat, args.trim());
      await reply("Group description updated.");
      return true;
    case "open":
      await sock.groupSettingUpdate(chat, "not_announcement");
      await reply("Group is now open: all members can send messages.");
      return true;
    case "close":
      await sock.groupSettingUpdate(chat, "announcement");
      await reply("Group is now announcement-only: admins can send messages.");
      return true;
    case "promote":
    case "demote":
    case "kick":
    case "add": {
      const targets = getTargets(message, args);
      if (!targets.length) { await reply("Mention users, reply to a message, or provide phone numbers with country codes."); return true; }
      const action = command === "kick" ? "remove" : command;
      if (command === "add") {
        const result = await sock.groupParticipantsUpdate(chat, targets, "add");
        await reply("Add request processed: "+JSON.stringify(result));
      } else {
        await sock.groupParticipantsUpdate(chat, targets, action);
        await reply("Group member action completed: "+command+".");
      }
      return true;
    }
    case "leave":
      await reply("Baby MD is leaving this group.");
      await sock.groupLeave(chat);
      return true;
    default:
      return false;
  }
}
