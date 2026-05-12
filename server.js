import express from 'express';
import fetch from 'node-fetch';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());
app.use(express.static(__dirname));

// Rate limiting: 1 req/IP/min
const rateMap = new Map();
function rateLimit(req, res, next) {
  const ip = req.ip;
  const now = Date.now();
  if (rateMap.has(ip) && now - rateMap.get(ip) < 60000) {
    return res.status(429).json({ error: 'Rate limited. Try again in a minute.' });
  }
  rateMap.set(ip, now);
  next();
}

app.post('/api/roast', rateLimit, async (req, res) => {
  const { url, serious } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

  try {
    // Fetch portfolio HTML
    const response = await fetch(url, { headers: { 'User-Agent': 'PortfolioRoaster/1.0' } });
    if (!response.ok) return res.status(400).json({ error: 'Could not fetch that URL' });
    const html = await response.text();
    const text = html.replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4000);

    // Call AI
    const apiKey = process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY;
    if (!apiKey) return res.status(500).json({ error: 'API key not configured' });

    const isGroq = !process.env.OPENAI_API_KEY && process.env.GROQ_API_KEY;
    const baseUrl = isGroq ? 'https://api.groq.com/openai/v1' : 'https://api.openai.com/v1';
    const model = isGroq ? 'llama-3.1-70b-versatile' : 'gpt-4o-mini';

    const tone = serious
      ? 'You are a senior UX consultant providing professional, constructive feedback.'
      : 'You are a brutally honest portfolio critic. Be witty and savage but helpful.';

    const prompt = `${tone}

Analyze this developer portfolio text and return JSON only (no markdown):
{
  "overall_score": <1-100>,
  "roast_summary": "<2-3 sentence ${serious ? 'professional summary' : 'roast'}>",
  "sections": [
    {"name": "Design", "score": <1-100>, "roast": "<comment>", "fix": "<suggestion>"},
    {"name": "Content", "score": <1-100>, "roast": "<comment>", "fix": "<suggestion>"},
    {"name": "UX", "score": <1-100>, "roast": "<comment>", "fix": "<suggestion>"},
    {"name": "Mobile", "score": <1-100>, "roast": "<comment>", "fix": "<suggestion>"},
    {"name": "CTA", "score": <1-100>, "roast": "<comment>", "fix": "<suggestion>"}
  ]
}

Portfolio text:
${text}`;

    const aiRes = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.8 })
    });

    const aiData = await aiRes.json();
    if (!aiRes.ok) return res.status(500).json({ error: 'AI API error' });

    const content = aiData.choices[0].message.content;
    const json = JSON.parse(content.replace(/```json?\n?/g, '').replace(/```/g, '').trim());
    res.json(json);
  } catch (e) {
    res.status(500).json({ error: e.message || 'Something went wrong' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
