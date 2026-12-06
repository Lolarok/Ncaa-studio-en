import type { PlayerProfile } from '../types/basketball';

export type AppRoute =
  | 'watchlist'
  | 'schedule'
  | 'leaderboard'
  | 'bigboard'
  | 'feed'
  | 'compare'
  | 'api-search'
  | 'dossier'
  | 'traffic';

export interface ParsedRoute {
  route: AppRoute;
  playerId?: string;
  compareAId?: string;
  compareBId?: string;
  isCanonical: boolean;
}

export interface SeoMetadata {
  title: string;
  description: string;
  canonicalPath: string;
  ogType: 'website' | 'profile';
  noIndex?: boolean;
  jsonLd: Record<string, unknown>;
}

export const STATIC_ROUTE_PATHS: Record<Exclude<AppRoute, 'dossier'>, string> = {
  watchlist: '/',
  schedule: '/schedule',
  leaderboard: '/rankings',
  bigboard: '/big-board',
  feed: '/feed',
  compare: '/compare',
  'api-search': '/search',
  traffic: '/traffic',
};

const PATH_TO_STATIC_ROUTE: Record<string, Exclude<AppRoute, 'dossier'>> = {
  '/': 'watchlist',
  '/watchlist': 'watchlist',
  '/schedule': 'schedule',
  '/rankings': 'leaderboard',
  '/leaderboard': 'leaderboard',
  '/big-board': 'bigboard',
  '/feed': 'feed',
  '/compare': 'compare',
  '/search': 'api-search',
  '/traffic': 'traffic',
};

export function buildPlayerPath(playerId: string): string {
  return `/players/${encodeURIComponent(playerId)}`;
}

export function buildComparePath(playerAId?: string, playerBId?: string): string {
  if (playerAId && playerBId) {
    return `/compare/${encodeURIComponent(playerAId)}/${encodeURIComponent(playerBId)}`;
  }
  return '/compare';
}

export function buildRoutePath(
  route: AppRoute,
  opts?: { playerId?: string; compareAId?: string; compareBId?: string }
): string {
  if (route === 'dossier' && opts?.playerId) {
    return buildPlayerPath(opts.playerId);
  }
  if (route === 'compare' && opts?.compareAId && opts?.compareBId) {
    return buildComparePath(opts.compareAId, opts.compareBId);
  }
  if (route === 'dossier') return '/';
  return STATIC_ROUTE_PATHS[route];
}

export function parseAppPath(pathname: string, knownPlayerIds?: Set<string>): ParsedRoute {
  const cleanPath =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.replace(/\/+$/, '') : pathname || '/';

  const staticHit = PATH_TO_STATIC_ROUTE[cleanPath.toLowerCase()];
  if (staticHit) {
    return {
      route: staticHit,
      isCanonical: cleanPath === STATIC_ROUTE_PATHS[staticHit],
    };
  }

  // Player dossier route: /players/:playerId
  const playerMatch = cleanPath.match(/^\/players\/([^/]+)$/i);
  if (playerMatch) {
    let playerId = '';
    try {
      playerId = decodeURIComponent(playerMatch[1]).trim();
    } catch {
      playerId = playerMatch[1].trim();
    }
    if (playerId && (!knownPlayerIds || knownPlayerIds.has(playerId))) {
      return {
        route: 'dossier',
        playerId,
        isCanonical: cleanPath === buildPlayerPath(playerId),
      };
    }
    // Keep playerId so client custom Firestore players can resolve once loaded
    if (playerId && /^[a-zA-Z0-9_-]{2,128}$/.test(playerId)) {
      return {
        route: 'dossier',
        playerId,
        isCanonical: true,
      };
    }
  }

  // Compare pair route: /compare/:idA/:idB (canonical) or /compare/:a-vs-:b (alias)
  const compareSlashMatch = cleanPath.match(/^\/compare\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)$/i);
  if (compareSlashMatch) {
    const a = compareSlashMatch[1];
    const b = compareSlashMatch[2];
    return {
      route: 'compare',
      compareAId: a,
      compareBId: b,
      isCanonical: cleanPath === buildComparePath(a, b),
    };
  }

  const compareVsMatch = cleanPath.match(/^\/compare\/([a-zA-Z0-9_-]+)-vs-([a-zA-Z0-9_-]+)$/i);
  if (compareVsMatch) {
    const a = compareVsMatch[1];
    const b = compareVsMatch[2];
    return {
      route: 'compare',
      compareAId: a,
      compareBId: b,
      isCanonical: false,
    };
  }

  return {
    route: 'watchlist',
    isCanonical: false,
  };
}

export function isPlainLeftClick(event: {
  defaultPrevented: boolean;
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

function normalizeOrigin(origin: string): string {
  return origin.replace(/\/+$/, '');
}

export function buildSeoMetadata(
  parsed: ParsedRoute,
  origin: string,
  players: PlayerProfile[]
): SeoMetadata {
  const base = normalizeOrigin(origin);
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const totalCount = players.length;
  const internationalCount = players.filter((p) => p.isInternational).length;

  const webAppNode = {
    '@type': 'WebApplication',
    name: 'HoopScope NCAA',
    url: `${base}/`,
    applicationCategory: 'SportsApplication',
    operatingSystem: 'All',
    inLanguage: 'en',
    description: `Advanced NCAA Division I 2026–27 scouting & analytics platform tracking ${totalCount} players (${internationalCount} active NCAA Internationals and ESPN Top 100 NBA Draft 2027 prospects) with xFG% shot charts, 5-Axis Skill DNA, and US Eastern (ET) schedules.`,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  if (parsed.route === 'dossier' && parsed.playerId) {
    const player = playerMap.get(parsed.playerId);
    if (player) {
      const canonicalPath = buildPlayerPath(player.id);
      const roleTag = player.isInternational
        ? `NCAA D1 International Prospect (${player.country})`
        : player.draftRank
          ? `2027 NBA Draft Prospect (#${player.draftRank})`
          : 'NCAA Division I Prospect';
      const title = `${player.name} (${player.team}) — NCAA Stats, xFG% & Scouting | HoopScope`;
      const description = `${roleTag} at ${player.team} (${player.conference}). 2026–27 Season: ${player.pts.toFixed(1)} PTS, ${player.reb.toFixed(1)} REB, ${player.ast.toFixed(1)} AST, ${player.tsPct.toFixed(1)}% TS, xFG% Shot Chart & 5-Axis Skill DNA.`;

      return {
        title,
        description,
        canonicalPath,
        ogType: 'profile',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Person',
              name: player.name,
              description,
              url: `${base}${canonicalPath}`,
              jobTitle: `NCAA Division I Basketball Player (${player.roleLabel})`,
              height: player.height,
              ...(player.country ? { nationality: player.country } : {}),
              memberOf: {
                '@type': 'SportsTeam',
                name: player.team,
                sport: 'Basketball',
              },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'NCAA Watchlist', item: `${base}/` },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: player.name,
                  item: `${base}${canonicalPath}`,
                },
              ],
            },
          ],
        },
      };
    }
  }

  if (parsed.route === 'compare') {
    const pA = parsed.compareAId ? playerMap.get(parsed.compareAId) : undefined;
    const pB = parsed.compareBId ? playerMap.get(parsed.compareBId) : undefined;
    if (pA && pB) {
      const canonicalPath = buildComparePath(pA.id, pB.id);
      return {
        title: `${pA.name} vs ${pB.name} — 1v1 NCAA Comparison | HoopScope`,
        description: `2026–27 NCAA 1v1 comparison between ${pA.name} (${pA.team}) and ${pB.name} (${pB.team}): 5-Axis Skill DNA Radar, xFG%, TS%, BPM, On/Off splits, and archetypes.`,
        canonicalPath,
        ogType: 'website',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            webAppNode,
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
                { '@type': 'ListItem', position: 2, name: '1v1 Compare', item: `${base}/compare` },
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: `${pA.name} vs ${pB.name}`,
                  item: `${base}${canonicalPath}`,
                },
              ],
            },
          ],
        },
      };
    }

    return {
      title: '1v1 NCAA Prospect Comparison & 5-Axis DNA Radar | HoopScope',
      description:
        'Compare any two NCAA Division I prospects head-to-head across 5-Axis Skill DNA, Shot Quality xFG%, percentiles, BPM, and On/Off court splits.',
      canonicalPath: '/compare',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [webAppNode],
      },
    };
  }

  if (parsed.route === 'schedule') {
    return {
      title: 'NCAA Schedule (ET) & Nightly Boxscore Recap | HoopScope',
      description:
        'US Eastern Time (ET) tip-off schedules, live scores, and nightly boxscores for NCAA Division I Internationals and 2027 NBA Draft prospects.',
      canonicalPath: '/schedule',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          webAppNode,
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${base}/` },
              { '@type': 'ListItem', position: 2, name: 'Schedule & Recap', item: `${base}/schedule` },
            ],
          },
        ],
      },
    };
  }

  if (parsed.route === 'leaderboard') {
    const topPlayers = [...players]
      .sort((a, b) => b.bpm - a.bpm)
      .slice(0, 15)
      .map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: `${p.name} (${p.team})`,
        url: `${base}${buildPlayerPath(p.id)}`,
      }));

    return {
      title: 'Percentile Rankings & 2D Scatter Lab NCAA 2026–27 | HoopScope',
      description:
        'Explore percentile rankings and interactive 2D scatter plots for PTS, TS%, BPM, On/Off Net Diff, and defense across NCAA Division I Internationals and Draft 2027 prospects.',
      canonicalPath: '/rankings',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          webAppNode,
          {
            '@type': 'ItemList',
            name: 'Top NCAA Prospects by BPM — HoopScope 2026–27',
            itemListElement: topPlayers,
          },
        ],
      },
    };
  }

  if (parsed.route === 'bigboard') {
    return {
      title: '2027 NBA Draft Big Board & Internationals Tiers | HoopScope',
      description:
        'Build, save, and share your 5-tier 2027 NBA Draft Big Board and NCAA Division I Internationals ranking alongside community consensus.',
      canonicalPath: '/big-board',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [webAppNode],
      },
    };
  }

  if (parsed.route === 'feed') {
    return {
      title: 'Scouting Feed & Film Room NCAA | HoopScope',
      description:
        'Read the latest community scouting reports, draft grades, and film clips for NCAA Division I Internationals and 2027 Draft prospects.',
      canonicalPath: '/feed',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [webAppNode],
      },
    };
  }

  if (parsed.route === 'api-search') {
    return {
      title: 'Live ESPN NCAA Division I Player Search | HoopScope',
      description:
        'Search any active NCAA Division I player via the live ESPN API and add them directly to the shared scouting watchlist.',
      canonicalPath: '/search',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [webAppNode],
      },
    };
  }

  if (parsed.route === 'traffic') {
    return {
      title: 'Traffic & Analytics (Admin Only) | HoopScope NCAA',
      description: 'Private site traffic analytics restricted to the HoopScope NCAA administrator.',
      canonicalPath: '/traffic',
      ogType: 'website',
      noIndex: true,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [webAppNode],
      },
    };
  }

  // Default Home / Watchlist
  return {
    title: 'HoopScope NCAA — International Scouting & Advanced Analytics 2026–27',
    description: `2026–27 NCAA Division I scouting for ${internationalCount} International prospects & ESPN Top 100 2027 NBA Draft prospects: percentiles, xFG% Shot Charts, 5-Axis DNA, and ET schedule.`,
    canonicalPath: '/',
    ogType: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        webAppNode,
        {
          '@type': 'ItemList',
          name: '2026–27 NCAA Prospects Watchlist',
          numberOfItems: totalCount,
          itemListElement: players.slice(0, 20).map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${p.name} (${p.team})`,
            url: `${base}${buildPlayerPath(p.id)}`,
          })),
        },
      ],
    },
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderSeoHeadTags(seo: SeoMetadata, origin: string): string {
  const base = normalizeOrigin(origin);
  const canonicalUrl = `${base}${seo.canonicalPath}`;
  const safeJsonLd = JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c');

  return [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    ...(seo.noIndex ? [`<meta name="robots" content="noindex, nofollow" />`] : []),
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="HoopScope NCAA" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta property="og:type" content="${seo.ogType}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
    `<script id="hoopscope-jsonld" type="application/ld+json">${safeJsonLd}</script>`,
  ].join('\n    ');
}

export function applyClientSeo(seo: SeoMetadata, origin: string): void {
  if (typeof document === 'undefined') return;
  const base = normalizeOrigin(origin);
  const canonicalUrl = `${base}${seo.canonicalPath}`;

  document.title = seo.title;

  const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
    let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('name', 'description', seo.description);
  const robotsEl = document.head.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
  if (seo.noIndex) {
    setMeta('name', 'robots', 'noindex, nofollow');
  } else if (robotsEl) {
    robotsEl.remove();
  }
  setMeta('property', 'og:site_name', 'HoopScope NCAA');
  setMeta('property', 'og:locale', 'en_US');
  setMeta('property', 'og:type', seo.ogType);
  setMeta('property', 'og:url', canonicalUrl);
  setMeta('property', 'og:title', seo.title);
  setMeta('property', 'og:description', seo.description);
  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'twitter:title', seo.title);
  setMeta('name', 'twitter:description', seo.description);

  let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);

  let ldScript = document.getElementById('hoopscope-jsonld') as HTMLScriptElement | null;
  if (!ldScript) {
    ldScript = document.createElement('script');
    ldScript.id = 'hoopscope-jsonld';
    ldScript.type = 'application/ld+json';
    document.head.appendChild(ldScript);
  }
  ldScript.textContent = JSON.stringify(seo.jsonLd);
}

export function buildSitemapXml(origin: string, players: PlayerProfile[]): string {
  const base = normalizeOrigin(origin);
  const today = new Date().toISOString().slice(0, 10);

  const staticEntries: Array<{ path: string; changefreq: string; priority: string }> = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/schedule', changefreq: 'hourly', priority: '0.9' },
    { path: '/rankings', changefreq: 'daily', priority: '0.9' },
    { path: '/big-board', changefreq: 'daily', priority: '0.8' },
    { path: '/feed', changefreq: 'daily', priority: '0.8' },
    { path: '/compare', changefreq: 'weekly', priority: '0.8' },
    { path: '/search', changefreq: 'weekly', priority: '0.7' },
  ];

  const playerEntries = players.map((p) => ({
    path: buildPlayerPath(p.id),
    changefreq: 'daily',
    priority: p.isInternational || (p.draftRank && p.draftRank <= 20) ? '0.85' : '0.75',
  }));

  const urls = [...staticEntries, ...playerEntries]
    .map(
      (entry) =>
        `  <url>\n    <loc>${escapeHtml(`${base}${entry.path}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
