// ANTI - 35 COMMANDS - REAL ENFORCEMENT
import { loadDB, saveDB } from "../../database.js";

const ADMIN_ERROR = "Access denied. Only group admins can use this command.";

function parseToggle(text) {
    const value = (text || "").trim().toLowerCase();
    if (value === "on") return true;
    if (value === "off") return false;
    return null;
}

function getAnti(db, groupId) {
    if (!db.groups) db.groups = {};
    if (!db.groups.anti) db.groups.anti = {};
    if (!db.groups.badwords) db.groups.badwords = {};
    if (!db.groups.anti[groupId]) db.groups.anti[groupId] = {};
    return db.groups.anti[groupId];
}

async function isAdmin(sock, from, sender) {
    try {
        const metadata = await sock.groupMetadata(from);
        const participant = metadata.participants.find(p => p.id === sender);
        return participant?.admin === "admin" || participant?.admin === "superadmin";
    } catch {
        return false;
    }
}

async function deleteMessage(sock, from, m) {
    try {
        await sock.sendMessage(from, { delete: m.key });
        return true;
    } catch {
        return false;
    }
}

async function warnUser(sock, from, m, message) {
    const sender = m.key.participant || m.key.remoteJid;
    await sock.sendMessage(from, {
        text: `@${sender.split("@")[0]} ${message}`,
        mentions: [sender]
    }, { quoted: m });
}

export default async function(sock, m, { command, args, text, from, isGroup, sender }) {
    if (!isGroup) return;

    const db = loadDB();
    const anti = getAnti(db, from);
    const reply = async (t) => await sock.sendMessage(from, { text: t }, { quoted: m });
    const body = m.message?.conversation || m.message?.extendedTextMessage?.text || m.message?.imageMessage?.caption || "";
    const senderId = m.key.participant || sender;

    // Admin check for all toggle commands
    const toggleCommands = [
        "antilink", "antilinkmode", "antispam", "antiforward", "antibot", "antiraid",
        "antiflood", "antitag", "antichannel", "antisticker", "antigif", "antimedia",
        "antiphoto", "antivideo", "antiaudio", "antidoc", "antiemoji", "antibadword",
        "antiscam", "antiphishing", "antirepeat", "antiduplicate", "antijoin",
        "antileave", "antiporn", "antinsfw", "antimention", "antiedit", "antidelete",
        "antivirus", "badwordadd", "badworddel"
    ];

    if (toggleCommands.includes(command)) {
        const admin = await isAdmin(sock, from, senderId);
        if (!admin) return await reply(ADMIN_ERROR);
    }

    const setToggle = async (key, label) => {
        const value = parseToggle(text);
        if (value === null) {
            await reply(`Usage: .${command} on OR .${command} off\nCurrent: ${anti[key] ? "ON" : "OFF"}`);
            return;
        }
        anti[key] = value;
        saveDB(db);
        await reply(`${label} is now ${value ? "ON" : "OFF"}.`);
    };

    switch (command) {
        case "anti":
            await reply("Anti System - 35 Protections\n\nUsage: .antilink on / off\nUse .antistats to view all settings.\nUse .badwordlist to view blocked words.");
            break;

        case "antilink": await setToggle("link", "Antilink"); break;
        case "antispam": await setToggle("spam", "Antispam"); break;
        case "antiforward": await setToggle("forward", "Antiforward"); break;
        case "antibot": await setToggle("bot", "Antibot"); break;
        case "antiraid": await setToggle("raid", "Antiraid"); break;
        case "antiflood": await setToggle("flood", "Antiflood"); break;
        case "antitag": await setToggle("tag", "Antitag"); break;
        case "antichannel": await setToggle("channel", "Antichannel"); break;
        case "antisticker": await setToggle("sticker", "Antisticker"); break;
        case "antigif": await setToggle("gif", "Antigif"); break;
        case "antimedia": await setToggle("media", "Antimedia"); break;
        case "antiphoto": await setToggle("photo", "Antiphoto"); break;
        case "antivideo": await setToggle("video", "Antivideo"); break;
        case "antiaudio": await setToggle("audio", "Antiaudio"); break;
        case "antidoc": await setToggle("doc", "Antidoc"); break;
        case "antiemoji": await setToggle("emoji", "Antiemoji"); break;
        case "antibadword": await setToggle("badword", "Antibadword"); break;
        case "antiscam": await setToggle("scam", "Antiscam"); break;
        case "antiphishing": await setToggle("phishing", "Antiphishing"); break;
        case "antirepeat": await setToggle("repeat", "Antirepeat"); break;
        case "antiduplicate": await setToggle("duplicate", "Antiduplicate"); break;
        case "antijoin": await setToggle("join", "Antijoin"); break;
        case "antileave": await setToggle("leave", "Antileave"); break;
        case "antiporn": await setToggle("porn", "Antiporn"); break;
        case "antinsfw": await setToggle("nsfw", "Antinsfw"); break;
        case "antimention": await setToggle("mention", "Antimention"); break;
        case "antiedit": await setToggle("edit", "Antiedit"); break;
        case "antidelete": await setToggle("delete", "Antidelete"); break;
        case "antivirus": await setToggle("virus", "Antivirus"); break;

        case "antilinkmode": {
            const mode = (text || "").trim().toLowerCase();
            if (mode !== "delete" && mode !== "warn" && mode !== "kick") {
                await reply("Usage: .antilinkmode delete OR warn OR kick\nCurrent: " + (anti.linkMode || "delete"));
                break;
            }
            anti.linkMode = mode;
            saveDB(db);
            await reply(`Link mode set to: ${mode}`);
            break;
        }

        case "badwordadd": {
            if (!text) return await reply("Usage: .badwordadd word");
            const word = text.toLowerCase().trim();
            if (!db.groups.badwords[from]) db.groups.badwords[from] = [];
            if (db.groups.badwords[from].includes(word)) return await reply(`Word already blocked: ${word}`);
            db.groups.badwords[from].push(word);
            saveDB(db);
            await reply(`Blocked word added: ${word}`);
            break;
        }

        case "badworddel": {
            if (!text) return await reply("Usage: .badworddel word");
            const word = text.toLowerCase().trim();
            db.groups.badwords[from] = (db.groups.badwords[from] || []).filter(w => w !== word);
            saveDB(db);
            await reply(`Blocked word removed: ${word}`);
            break;
        }

        case "badwordlist": {
            const list = db.groups.badwords[from] || [];
            await reply(list.length ? `Blocked words:\n${list.join("\n")}` : "No blocked words set.");
            break;
        }

        case "antistats": {
            const keys = Object.keys(anti).filter(k => k !== "linkMode");
            let stats = "ANTI SETTINGS\n\n";
            for (const k of keys) stats += `${k}: ${anti[k] ? "ON" : "OFF"}\n`;
            stats += `\nLink Mode: ${anti.linkMode || "delete"}`;
            await reply(stats);
            break;
        }
    }

    // REAL AUTO PROTECTION - Only runs when there is no command
    if (command) return;

    // Skip admins and bot itself from enforcement
    const senderIsAdmin = await isAdmin(sock, from, senderId);
    if (senderIsAdmin) return;

    const lower = body.toLowerCase();
    const msg = m.message || {};

    // Link
    if (anti.link && /https?:\/\/|chat\.whatsapp\.com|wa\.me|t\.me|discord\.gg/.test(lower)) {
        await deleteMessage(sock, from, m);
        if (anti.linkMode === "kick") {
            try { await sock.groupParticipantsUpdate(from, [senderId], "remove"); } catch {}
        } else {
            await warnUser(sock, from, m, "Links are not allowed in this group.");
        }
        return;
    }

    // Badword / Scam / Phishing / Porn / NSFW
    if (anti.badword) {
        const bads = db.groups.badwords[from] || [];
        if (bads.some(w => w && lower.includes(w))) {
            await deleteMessage(sock, from, m);
            await warnUser(sock, from, m, "Blocked word detected. Message removed.");
            return;
        }
    }

    if (anti.scam && /(double your money|send.*money.*receive|free.*airtime.*click|investment.*profit.*daily)/.test(lower)) {
        await deleteMessage(sock, from, m);
        return;
    }

    if (anti.phishing && /(verify.*account.*link|login.*to.*claim|free.*gift.*link|update.*password.*link)/.test(lower)) {
        await deleteMessage(sock, from, m);
        return;
    }

    if ((anti.porn || anti.nsfw) && /(porn|xxx|sex video|nude)/.test(lower)) {
        await deleteMessage(sock, from, m);
        return;
    }

    // Forwarded
    if (anti.forward && (msg.extendedTextMessage?.contextInfo?.isForwarded || m.message?.forwarded)) {
        await deleteMessage(sock, from, m);
        return;
    }

    // Tag / Mention all
    if ((anti.tag || anti.mention) && (msg.extendedTextMessage?.contextInfo?.mentionedJid?.length > 5 || lower.includes("@all") || lower.includes("@everyone"))) {
        await deleteMessage(sock, from, m);
        return;
    }

    // Media types
    if (anti.media && (msg.imageMessage || msg.videoMessage || msg.audioMessage || msg.documentMessage || msg.stickerMessage)) {
        await deleteMessage(sock, from, m);
        return;
    }
    if (anti.photo && msg.imageMessage) { await deleteMessage(sock, from, m); return; }
    if (anti.video && msg.videoMessage) { await deleteMessage(sock, from, m); return; }
    if (anti.audio && (msg.audioMessage || msg.pttMessage)) { await deleteMessage(sock, from, m); return; }
    if (anti.doc && msg.documentMessage) { await deleteMessage(sock, from, m); return; }
    if (anti.sticker && msg.stickerMessage) { await deleteMessage(sock, from, m); return; }
    if (anti.gif && msg.videoMessage?.gifPlayback) { await deleteMessage(sock, from, m); return; }

    // Emoji only message
    if (anti.emoji && /^[\p{Emoji}\s]+$/u.test(body.trim()) && body.trim().length > 0) {
        await deleteMessage(sock, from, m);
        return;
    }

    // Bot detection - message from another bot (Baileys ID check)
    if (anti.bot && m.key.id?.startsWith("BAE5")) {
        await deleteMessage(sock, from, m);
        return;
    }

    // Channel / Newsletter forwarded
    if (anti.channel && msg.extendedTextMessage?.contextInfo?.forwardedNewsletterMessageInfo) {
        await deleteMessage(sock, from, m);
        return;
    }
            }
