# Baby MD — Multi-device WhatsApp bot

Baby MD runs one independent bot instance per linked WhatsApp number.

## Deploy
- Node.js 20 or newer.
- Install dependencies: `npm install`.
- Start: `npm start`.
- Attach persistent storage and set `DATA_DIR` to its mount path.
- Run one application replica against that data directory. Do not run multiple replicas against the same Baileys auth files.
- Configure `MAX_SESSIONS` to set the session limit (default 50).

## Pair
Open the dashboard, enter the phone number in international format (digits only), and request a pairing code. On the corresponding phone, open WhatsApp → Linked devices → Link a device → Link with phone number.

API: `POST /api/pair` with JSON `{"number":"234..." }`. The legacy `GET /code?number=234...` route is supported.

## Session isolation
Each linked number has its own directory:
`DATA_DIR/sessions/NUMBER/auth` for Baileys credentials and `DATA_DIR/sessions/NUMBER/config.json` for settings.

The phone number that completes pairing owns that bot instance. Prefix and mode changes are saved only to that number's configuration. Pairing another number creates a different socket and auth directory; it does not replace existing sockets.

## Commands
- `.ping` — connection test
- `.menu` — command list
- `.alive` / `.status` — connection and settings
- `.owner` — linked account owner
- `.runtime` — process uptime
- `.jid` — current chat ID
- `.groupinfo` — group details
- `.admins` — group administrators
- `.antilink on|off|status` — delete non-admin link messages in groups (Baby MD must be admin)
- `.members`, `.membercount`, `.groupid`, `.groupowner` — group information
- `.tagall`, `.hidetag` — mention group members (admin only)
- `.grouplink`, `.revoke` — create or revoke the group invite link (admin only)
- `.setsubject`, `.setdescription`, `.open`, `.close` — group settings (admin only)
- `.promote`, `.demote`, `.kick`, `.add`, `.leave` — group membership actions (admin only)
- `.prefix !` — change this session's prefix (owner only)
- `.mode public` / `.mode private` — change this session's mode (owner only)

## Notes
Persistent storage is necessary to retain sessions across redeployments. WhatsApp can independently disconnect linked devices or change pairing limits; uninterrupted uptime cannot be guaranteed. The command set is intentionally limited to implemented features rather than advertising fake commands.


## Implemented free API commands
- `.weather Lagos` — Open-Meteo forecast and geocoding (free non-commercial use; fair use).
- `.currency 100 USD NGN` — Frankfurter exchange-rate lookup.
- `.translate en|fr Hello` — MyMemory translation.
- `.country Nigeria` — REST Countries information.
- `.wiki topic` — Wikipedia page summary.
- `.joke` — JokeAPI two-part joke.
- `.advice` — Advice Slip.
- `.fact` — random fact service.
- `.numberfact 42` — number trivia.
- `.dog` / `.cat` — fetch and send a random animal image.
- `.qr text` — generate and send a QR image.

These commands call their public services at runtime. Free services can impose fair-use limits or become temporarily unavailable; the handler reports request failures instead of returning fabricated results.
