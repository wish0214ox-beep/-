# Security policy

- Never commit API keys, passwords, cookies, access tokens, or private personal documents.
- MyAI stores provider keys only in sessionStorage. This is a convenience for the current browser tab, not a secure secret vault.
- Treat all prompts, uploaded documents, model outputs, and search results as untrusted content.
- Do not expose an unauthenticated local model server to the public internet.
- Report a suspected vulnerability privately to the repository owner rather than publishing secrets or exploit data in an issue.
