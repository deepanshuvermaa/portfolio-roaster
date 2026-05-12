# Deployment — Portfolio Roaster

## Deploy to Railway (Recommended)

1. Push code to GitHub
2. Go to https://railway.app → New Project → Deploy from GitHub repo
3. Add environment variables:
   - `GROQ_API_KEY` (free at https://console.groq.com) OR `OPENAI_API_KEY`
   - `PORT=3000`
4. Railway auto-detects Node.js, runs `npm install` + `npm start`
5. Get your `.railway.app` URL

## Local Development
```bash
cp .env.example .env
npm install
npm start
```

## Why Railway?
Express server required for fetching portfolio URLs server-side (CORS) and calling AI APIs.
