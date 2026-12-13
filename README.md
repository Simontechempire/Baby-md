# Baby MD — Multi-device

Each linked phone number runs as an independent bot instance. Authentication, socket, prefix, mode and connection status are isolated by number.

## Deploy
- Node.js 20+
- Build/install: npm install
- Start: npm start
- Attach a persistent disk and set DATA_DIR to its mount path.
- Keep a single running replica using that DATA_DIR. Do not share one auth directory across replicas.

Optional settings: MAX_SESSIONS (default 50), LOG_LEVEL (default warn).

## Pairing
Open the dashboard, enter a full international phone number (digits only), and request a code. In WhatsApp open Linked devices → Link a device → Link with phone number.

API: POST /api/pair with JSON {"number":"234..."}; legacy GET /code?number=234... is supported.

## Isolation
Each number stores its auth data in DATA_DIR/sessions/NUMBER/auth and its settings in DATA_DIR/sessions/NUMBER/config.json. A new pairing never borrows another user's socket or credentials.

The linked number owns its own bot instance. Its prefix and mode changes affect only that instance. Public mode accepts commands from chats; private mode accepts commands only from the linked number.

## Commands
- .ping
- .menu
- .status
- .prefix ! — owner only, this session only
- .mode public or .mode private — owner only, this session only

WhatsApp can disconnect linked devices or change pairing rules. Persistent storage prevents routine redeploys from erasing saved credentials, but cannot guarantee WhatsApp uptime.
