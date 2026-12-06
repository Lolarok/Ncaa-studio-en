import { PlayerPercentiles, PlayerProfile } from '../types/basketball';
import { formatSigned } from './analytics';

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportWatchlistCsv(
  players: PlayerProfile[],
  percentilesMap: Record<string, PlayerPercentiles>,
  label = 'watchlist'
) {
  const headers = [
    'Player',
    'College',
    'Conference',
    'Pos',
    'Class',
    'Height',
    'Weight (lbs)',
    'Country',
    'International',
    'Draft 2027 Rank',
    'GP',
    'MIN',
    'PTS',
    'REB',
    'AST',
    'STL',
    'BLK',
    'TS%',
    'eFG%',
    'USG%',
    'ORtg',
    'DRtg',
    'BPM',
    'OBPM',
    'DBPM',
    'AST%',
    'TOV%',
    'Rim%',
    'Mid%',
    '3P%',
    '3PAr',
    'FTr',
    'On/Off Net Diff',
    'BPM Percentile',
  ];

  const rows = players.map((p) => {
    const pct = percentilesMap[p.id];
    return [
      p.name,
      p.team,
      p.conference,
      p.position,
      p.classYear,
      p.height,
      p.weight,
      p.country,
      p.isInternational ? 'Yes' : 'No',
      p.draftRank ?? '',
      p.gp,
      p.min.toFixed(1),
      p.pts.toFixed(1),
      p.reb.toFixed(1),
      p.ast.toFixed(1),
      p.stl.toFixed(1),
      p.blk.toFixed(1),
      p.tsPct.toFixed(1),
      p.efgPct.toFixed(1),
      p.usgPct.toFixed(1),
      p.ortg.toFixed(1),
      p.drtg.toFixed(1),
      p.bpm.toFixed(1),
      p.obpm.toFixed(1),
      p.dbpm.toFixed(1),
      p.astPct.toFixed(1),
      p.tovPct.toFixed(1),
      p.rimPct.toFixed(1),
      p.midPct.toFixed(1),
      p.threePct.toFixed(1),
      p.threePAr.toFixed(1),
      p.ftr.toFixed(1),
      p.onOff.netDiff.toFixed(1),
      pct ? `${pct.bpm}th` : '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Add UTF-8 BOM for seamless Excel / Numbers international character support
  const csv = `\uFEFF${headers.map(escapeCsvCell).join(',')}\n${rows.join('\n')}`;
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerDownload(csv, `hoopscope-ncaa-${label}-${dateStamp}.csv`, 'text/csv;charset=utf-8;');
}

export function exportPlayerDossierReport(player: PlayerProfile, pct: PlayerPercentiles) {
  const dateStr = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: '2-digit',
    year: 'numeric',
  });

  const zoneLines = player.shotZones
    .map(
      (z) =>
        `| ${z.label} | ${z.makes}/${z.attempts} | ${z.attempts > 0 ? `${z.fgPct.toFixed(1)}%` : '—'} | ${z.freqPct.toFixed(1)}% | ${z.attempts > 0 ? `${formatSigned(z.diffVsAvg)}%` : '—'} |`
    )
    .join('\n');

  const md = `# Scouting Dossier — ${player.name}
**Generated:** ${dateStr} · **Season:** NCAA Division I 2026–27 (ESPN Live)
**College:** ${player.team} (${player.conference}) · **Role:** ${player.roleLabel} (${player.position}) · **Class:** ${player.classYear}
**Measurables:** ${player.height} / ${player.weight} lbs · **Country:** ${player.country}${player.hometown ? ` (${player.hometown})` : ''}${player.draftRank ? ` · **2027 Big Board:** #${player.draftRank}` : ''}

---

## 1. Boxscore & Advanced Metrics (${player.gp} GP · ${player.min.toFixed(1)} MIN)
- **Per-Game Averages:** ${player.pts.toFixed(1)} PTS · ${player.reb.toFixed(1)} REB · ${player.ast.toFixed(1)} AST · ${player.stl.toFixed(1)} STL · ${player.blk.toFixed(1)} BLK
- **Efficiency:** TS% ${player.tsPct.toFixed(1)}% (${pct.tsPct}th pct) · eFG% ${player.efgPct.toFixed(1)}% · 3PAr ${player.threePAr.toFixed(1)}% · FTr ${player.ftr.toFixed(1)}%
- **Usage & Playmaking:** USG% ${player.usgPct.toFixed(1)}% (${pct.usgPct}th pct) · AST% ${player.astPct.toFixed(1)}% (${pct.astPct}th pct) · TOV% ${player.tovPct.toFixed(1)}% (${pct.tovPct}th pct)
- **Impact:** BPM ${formatSigned(player.bpm)} (${pct.bpm}th pct) · OBPM ${formatSigned(player.obpm)} · DBPM ${formatSigned(player.dbpm)} · ORtg ${player.ortg.toFixed(1)} · DRtg ${player.drtg.toFixed(1)}

## 2. On / Off Court Splits
- **ON Court:** ORtg ${player.onOff.onOrtg.toFixed(1)} · DRtg ${player.onOff.onDrtg.toFixed(1)} · Net ${formatSigned(player.onOff.onNet)}
- **OFF Court:** ORtg ${player.onOff.offOrtg.toFixed(1)} · DRtg ${player.onOff.offDrtg.toFixed(1)} · Net ${formatSigned(player.onOff.offNet)}
- **On/Off Net Differential:** ${formatSigned(player.onOff.netDiff)} (${pct.netDiff}th pct)

## 3. Shot Distribution (${player.shotsSource === 'pbp' ? 'Live ESPN Play-by-Play' : 'Season Shot Profile'})
| Zone | FGM/A | FG% | Freq% | vs D1 Avg |
| --- | ---: | ---: | ---: | ---: |
${zoneLines}
`;

  const slug = player.id.replace(/[^a-z0-9-]/gi, '');
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerDownload(md, `dossier-${slug}-${dateStamp}.md`, 'text/markdown;charset=utf-8;');
}
