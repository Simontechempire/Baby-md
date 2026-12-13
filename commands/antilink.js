const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s]+|(?:chat\.whatsapp\.com\/)[A-Za-z0-9]+/i;

const jidNumber = jid => String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");

export async function handleAntiLink({ sock, message, chat, number, config }) {
  if (!chat?.endsWith("@g.us") || !config.antiLink) return false;

  const content = message.message?.ephemeralMessage?.message
    || message.message?.viewOnceMessageV2?.message
    || message.message;
  const text = content?.conversation
    || content?.extendedTextMessage?.text
    || content?.imageMessage?.caption
    || content?.videoMessage?.caption
    || content?.documentMessage?.caption
    || "";

  if (!URL_PATTERN.test(text)) return false;

  const senderJid = message.key.participant || message.key.remoteJid;
  const sender = jidNumber(senderJid);
  if (sender === number) return false;

  let metadata;
  try {
    metadata = await sock.groupMetadata(chat);
  } catch {
    return false;
  }

  const participant = metadata.participants.find(p => jidNumber(p.id) === sender);
  const senderIsAdmin = Boolean(participant?.admin);
  if (senderIsAdmin) return false;

  const botJid = sock.user?.id;
  const botNumber = jidNumber(botJid);
  const botParticipant = metadata.participants.find(p => jidNumber(p.id) === botNumber);
  if (!botParticipant?.admin) {
    await sock.sendMessage(chat, {
      text: "Anti-link is enabled, but Baby MD must be a group admin to remove messages."
    });
    return false;
  }

  try {
    await sock.sendMessage(chat, { delete: message.key });
    await sock.sendMessage(chat, {
      text: "🚫 @"+sender+" links are not allowed in this group. Your message was removed.",
      mentions: [senderJid]
    });
    return true;
  } catch {
    return false;
  }
}

export async function handleAntiLinkCommand({ sock, message, chat, args, config, saveConfig, senderIsAdmin, botIsAdmin }) {
  const reply = text => sock.sendMessage(chat, { text }, { quoted: message });

  if (!chat?.endsWith("@g.us")) {
    await reply("This command only works in a WhatsApp group.");
    return true;
  }

  if (!senderIsAdmin) {
    await reply("Only group admins can change anti-link protection.");
    return true;
  }

  if (!botIsAdmin) {
    await reply("Make Baby MD a group admin before configuring anti-link protection.");
    return true;
  }

  const action = String(args || "").trim().toLowerCase();
  if (action === "on") {
    saveConfig(config.number, { antiLink: true });
    await reply("✅ Anti-link protection is now ON for this group session. Non-admin link messages will be deleted.");
    return true;
  }

  if (action === "off") {
    saveConfig(config.number, { antiLink: false });
    await reply("Anti-link protection is now OFF for this bot session.");
    return true;
  }

  if (action === "status") {
    await reply("Anti-link protection: "+(config.antiLink ? "ON" : "OFF")+"\nThis setting belongs only to the linked Baby MD session.");
    return true;
  }

  await reply("Usage: "+config.prefix+"antilink on\n"+config.prefix+"antilink off\n"+config.prefix+"antilink status");
  return true;
}
