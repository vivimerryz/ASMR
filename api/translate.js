const { getKey, invalidateKey } = require('../keygen.cjs');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async function translate(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use the language button in the app.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return res.status(400).json({ error: 'Translation request was not valid.' }); } }
  const { language, phrases } = body || {};
  if (typeof language !== 'string' || !language.trim() || language.length > 80 || !Array.isArray(phrases) || phrases.length > 250 || phrases.some(x => typeof x !== 'string' || x.length > 300)) {
    return res.status(400).json({ error: 'Please choose a language and try again.' });
  }
  if (language === 'en') return res.status(200).json({ translations: Object.fromEntries(phrases.map(x => [x, x])) });
  try {
    const prompt = `Translate each user-interface phrase into ${language}. Use your language knowledge. Preserve meaning, friendliness, punctuation where natural, and all placeholders or symbols such as →, ↗, ★, ☆, [PICK:id]. Return only a valid JSON object mapping every exact input phrase to its translation. Do not add commentary.`;
    const notes = fs.readFileSync(path.join(process.cwd(), 'NOTES.md'), 'utf8');
    const model = notes.match(/OpenAI model:\s*`([^`]+)`/)?.[1];
    if (!model) throw new Error('The AI model is not configured.');
    const payload = JSON.stringify({ model, store: false, max_output_tokens: 5000, input: [
      { role: 'system', content: prompt },
      { role: 'user', content: JSON.stringify(phrases) },
    ] });
    const send = key => fetch('https://api.openai.com/v1/responses', { method: 'POST', signal: AbortSignal.timeout(45000), headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: payload });
    let key = await getKey();
    let response = await send(key);
    if (response.status === 401) { invalidateKey(); key = await getKey(); response = await send(key); }
    if (!response.ok) throw new Error('The translator could not respond. Try again in a moment.');
    const data = await response.json();
    const raw = (data.output || []).flatMap(x => x.content || []).filter(x => x.type === 'output_text').map(x => x.text).join('').trim();
    const translations = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    if (!translations || typeof translations !== 'object' || Array.isArray(translations)) throw new Error('The translation reply was not valid.');
    return res.status(200).json({ translations });
  } catch (error) {
    console.error('Translation request failed:', error?.message || error);
    return res.status(502).json({ error: error?.message || 'Translation is temporarily unavailable.' });
  }
};
