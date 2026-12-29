# VOVA AI — Telegram bot + Mini App

A Node.js Telegram bot and responsive Mini App starter.

## Features
- Telegram bot with /start and a Mini App launch button.
- Mobile-first Mini App with animated visual elements and prompt cards.
- Telegram Mini App initData verification on the server.
- AI chat through the OpenAI Responses API when OPENAI_API_KEY is configured.
- Simple local JSON chat history and a health endpoint.

## Deploy on FadeHost
1. Create a Node.js service using Node.js 20 or newer.
2. Set the working directory / root directory to `ai-assistant-miniapp` if deploying this monorepo.
3. Install dependencies with `npm install`; start command: `npm start`.
4. Add environment variables: `BOT_TOKEN`, `WEBAPP_URL`, `ADMIN_ID`, and optionally `OPENAI_API_KEY` and `OPENAI_MODEL`.
5. Set `WEBAPP_URL` to the public HTTPS URL of this service. Configure the same URL as the bot's Telegram Mini App URL in BotFather if required by your setup.
6. Restart/redeploy the service.

## Important
- Never commit real tokens or API keys. Put them only in FadeHost environment variables.
- Keep `ALLOW_DEV_AUTH=false` in production. Telegram initData is verified server-side.
- Attach a persistent disk/volume for the `data` folder before relying on chat history; ephemeral containers can lose local files.
- This is the first MVP foundation. Payments, subscriptions, admin dashboard, and durable database are not implemented yet.
- Without OPENAI_API_KEY, the chat intentionally replies in demo mode.
