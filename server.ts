import express from 'express';
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { INITIAL_ROSTER } from './src/data/rosterData';
import {
  fetchEspnPlayerLiveShots,
  fetchEspnScheduleGames,
  searchEspnNcaaPlayers,
  syncEspnPlayersStats,
  type SchedulePlayerInput,
  type SyncPlayerInput,
} from './src/utils/espnClient';
import {
  buildSeoMetadata,
  buildSitemapXml,
  parseAppPath,
  renderSeoHeadTags,
} from './src/utils/seo';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const KNOWN_PLAYER_IDS = new Set(INITIAL_ROSTER.map((p) => p.id));

function getRequestOrigin(req: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`)
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function injectSeoIntoHtml(htmlTemplate: string, req: express.Request): string {
  const origin = getRequestOrigin(req);
  const parsed = parseAppPath(req.path || '/', KNOWN_PLAYER_IDS);
  const seo = buildSeoMetadata(parsed, origin, INITIAL_ROSTER);
  const seoBlock = `<!-- SEO_HEAD_START -->\n    ${renderSeoHeadTags(seo, origin)}\n    <!-- SEO_HEAD_END -->`;
  return htmlTemplate.replace(
    /<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->/,
    () => seoBlock
  );
}

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', provider: 'ESPN Public NCAA API', timestamp: new Date().toISOString() });
  });

  // Live ESPN 2026-27 sync for watchlist players
  app.post('/api/stats/sync', async (req, res) => {
    try {
      const requested: SyncPlayerInput[] = Array.isArray(req.body?.players)
        ? req.body.players
        : [];
      const result = await syncEspnPlayersStats(requested);
      res.json(result);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to sync ESPN NCAA API',
      });
    }
  });

  // Free Live Search via ESPN Public NCAA API + real 2026-27 stats enrichment
  app.get('/api/ncaa/search', async (req, res) => {
    try {
      const rawQuery = String(req.query.q || '');
      const result = await searchEspnNcaaPlayers(rawQuery);
      res.json(result);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to search ESPN NCAA API',
      });
    }
  });

  // Live ESPN Play-by-Play Shot Coordinates (Full Season + Per-Game Breakdown)
  app.get('/api/espn/player/:espnId/shots', async (req, res) => {
    const espnId = String(req.params.espnId || '');
    const forceRefresh = req.query.refresh === '1';
    const result = await fetchEspnPlayerLiveShots(espnId, forceRefresh);
    res.json(result);
  });

  // Live ESPN NCAA Division I Scoreboard (US Eastern Tip-Off + Matched Monitored Players + Real Boxscores)
  app.post('/api/schedule/games', async (req, res) => {
    try {
      const day = String(req.body?.day || 'today');
      const refresh = Boolean(req.body?.refresh);
      const players: SchedulePlayerInput[] = Array.isArray(req.body?.players)
        ? req.body.players
        : [];
      const result = await fetchEspnScheduleGames({ day, refresh, players });
      res.json(result);
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Failed to load ESPN NCAA schedule',
      });
    }
  });

  // SEO: robots.txt & dynamic XML sitemap covering all sections + all monitored player dossiers
  app.get('/robots.txt', (req, res) => {
    const origin = getRequestOrigin(req);
    res.type('text/plain; charset=utf-8').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = getRequestOrigin(req);
    const xml = buildSitemapXml(origin, INITIAL_ROSTER);
    res.type('application/xml; charset=utf-8').send(xml);
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found' });
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = injectSeoIntoHtml(template, req);
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(transformed);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const prodTemplate = fs.readFileSync(path.join(distPath, 'index.html'), 'utf-8');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found' });
        return;
      }
      const html = injectSeoIntoHtml(prodTemplate, req);
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HoopScope NCAA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
