// 🚀 Servidor de produção (Render, Koyeb, qualquer hospedagem Node): `npm start`.
// Faz o mesmo que a Vercel fazia: serve o site e as 12 rotas /api, mas num processo só, sempre aquecido
// (sem "cold start" a cada função e sem limite de CPU por mês). Usa o Supabase de verdade (variáveis de ambiente).
// A Vercel continua funcionando com os mesmos arquivos: este servidor só é usado fora dela.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('.', import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2'
};
const COMPRESS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.webmanifest', '.txt']);
const BLOCKED = /^(api|scripts|tests|supabase|node_modules|\.git)$/;
const BLOCKED_FILES = /^(server\.mjs|package(-lock)?\.json|vercel\.json|render\.yaml|\.env.*|\.vercelignore)$/;

// As rotas /api são os mesmos arquivos da Vercel: (req, res) => …
const ROUTES = ['match', 'action', 'rooms', 'profile', 'leaderboard', 'admin', 'config', 'health', 'shop', 'mp-webhook', 'feed', 'market'];
const routes = {};
for (const name of ROUTES) routes['/api/' + name] = (await import(`./api/${name}.js`)).default;

// Arquivos do site ficam na memória (já comprimidos): o site não muda entre um deploy e outro.
const fileCache = new Map();
async function loadFile(file) {
  if (fileCache.has(file)) return fileCache.get(file);
  const st = await stat(file);
  if (!st.isFile()) throw new Error('not a file');
  const raw = await readFile(file);
  const ext = extname(file).toLowerCase();
  const entry = { raw, gz: COMPRESS.has(ext) && raw.length > 1024 ? gzipSync(raw, { level: 6 }) : null, type: MIME[ext] || 'application/octet-stream', ext };
  if (raw.length < 4 * 1024 * 1024) fileCache.set(file, entry);
  return entry;
}
// Mesmos cabeçalhos do vercel.json
function cacheHeader(path) {
  if (path === 'sw.js' || path === 'index.html') return 'no-cache';
  if (/^(js|shared|css)\//.test(path)) return 'public, max-age=0, must-revalidate';
  return 'public, max-age=3600';
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
    const api = routes[url.pathname] || routes[url.pathname.replace(/\/$/, '')];
    if (api) return await api(req, res);
    if (url.pathname.startsWith('/api/')) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"error":"Rota não encontrada."}'); }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }

    let path = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '').split(sep).join('/');
    if (!path || path.endsWith('/')) path += 'index.html';
    const first = path.split('/')[0];
    if (path.includes('..') || BLOCKED.test(first) || BLOCKED_FILES.test(path)) { res.writeHead(404); return res.end('not found'); }
    let f;
    try { f = await loadFile(join(root, path)); } catch {
      if (!extname(path)) { f = await loadFile(join(root, 'index.html')); path = 'index.html'; } // rota sem arquivo → o app
      else { res.writeHead(404); return res.end('not found'); }
    }
    const headers = { 'Content-Type': f.type, 'Cache-Control': cacheHeader(path), Vary: 'Accept-Encoding' };
    if (path === 'sw.js') headers['Service-Worker-Allowed'] = '/';
    const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (gz) headers['Content-Encoding'] = 'gzip';
    const body = gz ? f.gz : f.raw;
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) {
    console.error('[server]', e);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end('{"error":"Erro no servidor."}');
  }
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => console.log(`🎮 PokeMasterHX no ar na porta ${port}`));

// ⏰ Fechamento mensal das Séries (era o Cron da Vercel, dia 1 às 00:05 de Brasília).
// Roda de hora em hora enquanto o servidor está acordado, nos dias 1 a 3 (se ele dormiu na virada do mês).
// Fechar a temporada é idempotente: nunca paga duas vezes.
const { getDb } = await import('./api/_lib/http.js');
const { serieCron } = await import('./api/_lib/series.js');
async function seriesTick() {
  const brt = new Date(Date.now() - 3 * 3600_000);
  if (brt.getUTCDate() > 3) return;
  try {
    const virada = new Date(Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), 1, 3, 10)); // 00:10 de Brasília do dia 1
    const r = await serieCron(await getDb(), virada);
    if (r?.closed) console.log('[séries] temporada fechada:', r.closed);
  } catch (e) { console.error('[séries]', e.message); }
}
setTimeout(seriesTick, 30_000);
setInterval(seriesTick, 60 * 60_000);
