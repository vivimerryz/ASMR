const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const askAI = require('./openai-request.cjs');
const port = 8790;
let busy = false;
function allowedOrigin(req) {
  const origin = req.headers.origin;
  if (origin === `http://localhost:${port}` || origin === `http://127.0.0.1:${port}`) return true;
  if (!process.env.VERCEL || !origin) return false;
  try {
    const parsed = new URL(origin);
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    return parsed.protocol === 'https:' && parsed.host === host;
  } catch {
    return false;
  }
}
const files = { '/audio/haircut.wav':['audio/haircut.wav','audio/wav'], '/audio/light-brushing.ogg':['audio/light-brushing.ogg','audio/ogg'], '/audio/keyboard-scratching.wav':['audio/keyboard-scratching.wav','audio/wav'], '/audio/squishy-fruit.wav':['audio/squishy-fruit.wav','audio/wav'], '/audio/cracker-chewing.wav':['audio/cracker-chewing.wav','audio/wav'], '/audio/crunchy-eating.wav':['audio/crunchy-eating.wav','audio/wav'], '/audio/rain-on-trash-cans.wav':['audio/rain-on-trash-cans.wav','audio/wav'], '/images/needoh-squishy.png':['images/needoh-squishy.png','image/png'], '/images/coconut-oil-ball.png':['images/coconut-oil-ball.png','image/png'], '/images/dumpling-squishy.png':['images/dumpling-squishy.png','image/png'], '/images/butter-squishy.png':['images/butter-squishy.png','image/png'], '/favicon.svg':['favicon.svg','image/svg+xml'], '/': ['index.html','text/html'], '/app.js':['app.js','text/javascript'], '/storage.js':['storage.js','text/javascript'], '/sounds.js':['sounds.js','text/javascript'], '/resources.js':['resources.js','text/javascript'], '/style.css':['style.css','text/css'] };
http.createServer(async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  if (req.method === 'GET' && files[req.url]) {
    const [file,type] = files[req.url];
    res.writeHead(200, {'Content-Type':type + '; charset=utf-8'});
    return res.end(fs.readFileSync(path.join(__dirname,'web',file)));
  }
  if (req.method === 'POST' && req.url === '/api/translate') {
    const json = (status,data) => {res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
    if (!allowedOrigin(req)) return json(403,{error:'Open the app from its own website, then try again.'});
    try {
      let raw = ''; for await (const chunk of req) {raw += chunk; if (raw.length > 20000) return json(413,{error:'Please translate a shorter page.'});}
      req.body = JSON.parse(raw);
      const res = { setHeader(){}, status(code){this.code=code;return this;}, json(data){json(this.code||200,data);} };
      return await require('./api/translate.js')(req,res);
    } catch { return json(400,{error:'Translation request was not valid.'}); }
  }
  if (req.method !== 'POST' || req.url !== '/api/calm') { res.writeHead(404); return res.end('Not found'); }
  const json = (status,data) => {res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  const fail = (status,message,fix) => { console.error(fix); json(status,{error:{message,fix}}); };
  if (!allowedOrigin(req)) return fail(403,'This request could not be checked.','Open the app from its own website, then try again.');
  if (busy) return fail(429,'Please wait for the current reply.','Wait for the current AI reply to finish.');
  try {
    let body = ''; for await (const chunk of req) {body += chunk; if (body.length > 8000) return fail(413,'Please write a shorter message.','Write a shorter check-in and try again.');}
    const {message, choices, previousRecommendation, language} = JSON.parse(body);
    if (typeof message !== 'string' || !message.trim() || message.length > 500) return fail(400,'Please type a feeling, up to 500 characters.','Type a short check-in and try again.');
    if (!Array.isArray(choices) || choices.length > 30 || choices.some(c => !c || typeof c.id !== 'string' || typeof c.name !== 'string' || typeof c.type !== 'string')) return fail(400,'Please refresh and try again.','Refresh the app and try again.');
    busy = true;
    try {json(200,await askAI(message.trim(),choices,previousRecommendation,language||'English'));} finally {busy=false;}
  } catch (error) {
    fail(502,error?.message || 'The AI could not answer just now.',error?.fix || 'Check the MindDo settings in .env and your internet connection, then try again.');
  }
}).listen(port,'127.0.0.1',()=>console.log(`ASMR Stress Reliever: http://localhost:${port}`));



