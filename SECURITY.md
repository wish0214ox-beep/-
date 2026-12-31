# Security policy

- Never commit API keys, passwords, cookies, access tokens, or private personal documents.
- MyAI stores provider, search, and Mem0 API keys in browser localStorage so they survive closing and reopening tabs. localStorage is not encrypted or a secure secret vault; keys can be exposed to scripts running on the same origin, browser extensions, or anyone with access to the device/browser profile. Use only trusted personal devices.
- Treat all prompts, uploaded documents, model outputs, and search results as untrusted content.
- Do not expose an unauthenticated local model server to the public internet.
- Report a suspected vulnerability privately to the repository owner rather than publishing secrets or exploit data in an issue.

- The optional Mem0 key is held in localStorage so it persists across tab closures, and is sent directly from the browser to Mem0 because GitHub Pages has no backend proxy. It is not encrypted or a server-side secret; use a dedicated key and trusted devices only.
- Mem0 cloud memory is opt-in. Only manually saved memories (or memories explicitly synced by the user) are sent to Mem0; queries retrieve matching records for the configured memory user ID.
- Deleting a local memory does not delete the corresponding Mem0 cloud record. Manage cloud records in the Mem0 account/dashboard.
- A server-side proxy with authentication is required to keep Mem0 API credentials out of the browser.

- The settings page provides a "Clear this device API keys" action. Clearing local keys does not revoke them with the provider; revoke compromised keys in the provider dashboard.
