// Pairing and reconnection are managed per phone number in index.js.
// No shared global socket or shared authentication directory is used.
export const sessionModel = "one-socket-and-auth-directory-per-linked-number";
