# Baby MD — Multi-device WhatsApp bot

Baby MD runs an independent Baileys session and command configuration for each linked WhatsApp number.

## Deploy
- Node.js 20 or newer.
- Install dependencies: `npm install`.
- Start: `npm start`.
- Attach persistent storage and set `DATA_DIR` to its mount path.
- Run one application replica against that data directory. Do not run multiple replicas against the same Baileys auth files.
- Configure `MAX_SESSIONS` to set the session limit (default 50).

## Pair
Open the dashboard, enter the phone number in international format (digits only), and request a pairing code. On the corresponding phone, open WhatsApp → Linked devices → Link a device → Link with phone number.

API: `POST /api/pair` with JSON `{"number":"234..."}`.

## Commands
Send `.menu`, `.help`, or `.allmenu` to receive the generated command menu. The current implementation contains approximately 95 distinct command names across the core, group, free API, and category handlers; this is an initial working batch, not the requested 800-command target.

### Core and group
`.ping`, `.alive`, `.status`, `.owner`, `.runtime`, `.uptime`, `.jid`, `.groupinfo`, `.admins`, `.members`, `.membercount`, `.groupid`, `.groupowner`, `.tagall`, `.hidetag`, `.grouplink`, `.revoke`, `.setsubject`, `.setdescription`, `.open`, `.close`, `.promote`, `.demote`, `.kick`, `.add`, `.leave`.

### Free API
`.weather`, `.currency`, `.translate`, `.country`, `.wiki`, `.joke`, `.advice`, `.fact`, `.numberfact`, `.dog`, `.cat`, `.qr`.

### Category handlers
- AI: `.ask` — anonymous AI Horde volunteer queue; availability and wait time depend on online workers.
- Moderator: `.warn`, `.warnings`, `.clearwarn`, `.del`.
- Auto: `.welcome on|off|status` — per-session welcome messages.
- Owner: `.setbotname`, `.ownerinfo`.
- Fun and games: `.coinflip`, `.dice`, `.8ball`, `.compliment`, `.trivia`, `.triviaanswer`.
- Sticker: `.sticker` — send an image with the command in its caption.
- Tools: `.calc`, `.base64`, `.decode64`, `.hash`, `.reverse`, `.upper`, `.lower`, `.charcount`, `.wordcount`, `.uuid`, `.timestamp`, `.json`.
- Media and downloader: `.sendimage HTTPS_URL`, `.fetchmedia HTTPS_URL` (direct public HTTPS media files only; size-limited).
- System: `.memory`, `.node`, `.platform`, `.cpu`, `.serverinfo`.
- Ghost: `.ephemeral on|off` (group disappearing-message setting).
- Admin: `.announce`, `.lock`, `.unlock`.
- Profile: `.setbio`, `.setname`, `.getpp`; Stalk: `.profilepic`.
- Social: `.reddit`, `.github`; Movies: `.movie`; Sports: `.nba`, `.football`.
- Protection: `.antiword add|remove|list`; Quote: `.quote`; Search: `.search`; Maker: `.poll`.

## Security and operational notes
Group administration commands check the caller's admin role and, where required, the bot's admin role. Anti-link and blocked-word deletion require the bot to be a group admin. Warning data and session settings are stored under the persistent data directory. Direct media downloads reject private/local URL patterns, redirects, non-media content, and files above the configured limits.

Public APIs can rate-limit or become unavailable. AI Horde may have no available workers. The bot reports service errors instead of fabricating results. Some WhatsApp operations depend on account permissions, group settings, and current Baileys/WhatsApp compatibility. Persistent storage is required to retain linked sessions.

The requested 800 distinct working commands are not complete yet. This repository currently contains the first implementation batch; remaining commands should be added only when their handlers and required services are genuinely implemented.
