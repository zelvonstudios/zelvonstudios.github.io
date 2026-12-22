# Zelvon AI secure service

The chat interface is in `src/AskAI.jsx`. It provides basic website help and uses live AI when `VITE_ZELVON_AI_ENDPOINT` is configured.

## Connect live AI without Firebase
1. Create/sign in to Cloudflare (ask a parent/guardian to help with account setup if needed).
2. Create a Worker and paste `worker.js`.
3. Enable the Workers AI binding named **AI** in the Worker settings.
4. Deploy the Worker and copy its HTTPS URL.
5. Add a GitHub Actions repository variable named `VITE_ZELVON_AI_ENDPOINT` with that URL, and ensure the Pages build exposes it as an environment variable.
6. Redeploy the website.

The AI binding keeps provider credentials out of public website code. Never put secret API keys in React files or public repository variables. Workers AI availability and limits depend on the Cloudflare account and current plan.
