# Security policy

- Never commit API keys, passwords, cookies, access tokens, or private personal documents.
- MyAI stores provider keys only in sessionStorage. This is a convenience for the current browser tab, not a secure secret vault.
- Treat all prompts, uploaded documents, model outputs, and search results as untrusted content.
- Do not expose an unauthenticated local model server to the public internet.
- Report a suspected vulnerability privately to the repository owner rather than publishing secrets or exploit data in an issue.

- The optional Mem0 key is held in sessionStorage and sent directly from the browser to Mem0 because GitHub Pages has no backend proxy. It is not a server-side secret; use a dedicated key and trusted devices only.
- Mem0 cloud memory is opt-in. Only manually saved memories (or memories explicitly synced by the user) are sent to Mem0; queries retrieve matching records for the configured memory user ID.
- Deleting a local memory does not delete the corresponding Mem0 cloud record. Manage cloud records in the Mem0 account/dashboard.
- A server-side proxy with authentication is required to keep Mem0 API credentials out of the browser.
