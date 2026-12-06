import React, { useMemo, useState } from 'react';
import {
  MinutesThreshold,
  PlayerPercentiles,
  PlayerProfile,
  Position,
} from '../types/basketball';
import { formatSigned, getPercentileColorClass } from '../utils/analytics';
import { buildPlayerPath, isPlainLeftClick } from '../utils/seo';
import { BarChart3, Crosshair, Star } from 'lucide-react';

interface LeaderboardViewProps {
  players: PlayerProfile[];
  percentilesMap: Record<string, PlayerPercentiles>;
  minMinutes: MinutesThreshold;
  onChangeMinMinutes: (val: MinutesThreshold) => void;
  shortlist: string[];
  onToggleShortlist: (playerId: string) => void;
  onSelectPlayer: (playerId: string) => void;
}

type LeaderboardMetricKey =
  | 'bpm'
  | 'netDiff'
  | 'tsPct'
  | 'pts'
  | 'usgPct'
  | 'obpm'
  | 'dbpm'
  | 'ortg'
  | 'astPct'
  | 'tovPct'
  | 'threePAr'
  | 'rimPct'
  | 'threePct';

interface MetricDef {
  key: LeaderboardMetricKey;
  label: string;
  description: string;
  getValue: (p: PlayerProfile) => number;
  format: (v: number) => string;
  pctKey?: keyof PlayerPercentiles;
  invert?: boolean;
}

const METRICS: MetricDef[] = [
  {
    key: 'bpm',
    label: 'BPM',
    description: 'Overall Box Plus/Minus per 100 possessions',
    getValue: (p) => p.bpm,
    format: (v) => formatSigned(v),
    pctKey: 'bpm',
  },
  {
    key: 'netDiff',
    label: 'On/Off Net',
    description: 'Team Net Rating differential on-court vs off-court',
    getValue: (p) => p.onOff.netDiff,
    format: (v) => formatSigned(v),
    pctKey: 'netDiff',
  },
  {
    key: 'tsPct',
    label: 'TS%',
    description: 'True Shooting Percentage (overall scoring efficiency)',
    getValue: (p) => p.tsPct,
    format: (v) => `${v.toFixed(1)}%`,
    pctKey: 'tsPct',
  },
  {
    key: 'pts',
    label: 'PTS',
    description: 'Points scored per game',
    getValue: (p) => p.pts,
    format: (v) => v.toFixed(1),
    pctKey: 'pts',
  },
  {
    key: 'usgPct',
    label: 'USG%',
    description: 'Percentage of team possessions used while on the floor',
    getValue: (p) => p.usgPct,
    format: (v) => `${v.toFixed(1)}%`,
    pctKey: 'usgPct',
  },
  {
    key: 'obpm',
    label: 'OBPM',
    description: 'Estimated offensive impact per 100 possessions',
    getValue: (p) => p.obpm,
    format: (v) => formatSigned(v),
    pctKey: 'obpm',
  },
  {
    key: 'dbpm',
    label: 'DBPM',
    description: 'Estimated defensive impact per 100 possessions',
    getValue: (p) => p.dbpm,
    format: (v) => formatSigned(v),
    pctKey: 'dbpm',
  },
  {
    key: 'ortg',
    label: 'ORtg',
    description: 'Points produced per 100 individual possessions',
    getValue: (p) => p.ortg,
    format: (v) => v.toFixed(1),
    pctKey: 'ortg',
  },
  {
    key: 'astPct',
    label: 'AST%',
    description: 'Percentage of teammate field goals assisted',
    getValue: (p) => p.astPct,
    format: (v) => `${v.toFixed(1)}%`,
    pctKey: 'astPct',
  },
  {
    key: 'tovPct',
    label: 'TOV%',
    description: 'Turnover percentage per play used (lower is better)',
    getValue: (p) => p.tovPct,
    format: (v) => `${v.toFixed(1)}%`,
    pctKey: 'tovPct',
    invert: true,
  },
  {
    key: 'threePAr',
    label: '3PAr',
    description: 'Share of field goal attempts taken from three-point range',
    getValue: (p) => p.threePAr,
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    key: 'rimPct',
    label: 'Rim%',
    description: 'Field goal finishing percentage at the rim',
    getValue: (p) => p.rimPct,
    format: (v) => `${v.toFixed(1)}%`,
    pctKey: 'rimPct',
  },
  {
    key: 'threePct',
    label: '3P%',
    description: 'Three-point shooting percentage',
    getValue: (p) => p.threePct,
    format: (v) => `${v.toFixed(1)}%`,
    pctKey: 'threePct',
  },
];

const RANKABLE_METRICS = METRICS.filter((m) => Boolean(m.pctKey));

const SCATTER_PRESETS: Array<{
  id: string;
  label: string;
  xKey: LeaderboardMetricKey;
  yKey: LeaderboardMetricKey;
  quadTopRight: string;
  quadTopLeft: string;
  quadBottomRight: string;
  quadBottomLeft: string;
}> = [
  {
    id: 'efficiency-volume',
    label: 'Volume vs Efficiency',
    xKey: 'usgPct',
    yKey: 'tsPct',
    quadTopRight: 'High Volume · High Efficiency',
    quadTopLeft: 'Low Volume · High Efficiency',
    quadBottomRight: 'High Volume · Low Efficiency',
    quadBottomLeft: 'Complementary Role',
  },
  {
    id: 'two-way',
    label: 'Two-Way Impact (OBPM / DBPM)',
    xKey: 'obpm',
    yKey: 'dbpm',
    quadTopRight: 'Two-Way Elite',
    quadTopLeft: 'Defensive Specialist',
    quadBottomRight: 'Offensive Engine',
    quadBottomLeft: 'Developmental',
  },
  {
    id: 'shooting-profile',
    label: '3PT Shooting Profile',
    xKey: 'threePAr',
    yKey: 'threePct',
    quadTopRight: 'High-Volume Sniper',
    quadTopLeft: 'Selective Shooter',
    quadBottomRight: 'High Volume · Streaky %',
    quadBottomLeft: 'Interior / Slasher',
  },
  {
    id: 'playmaking',
    label: 'Playmaking vs Turnovers',
    xKey: 'astPct',
    yKey: 'tovPct',
    quadTopRight: 'High AST% · High Risk',
    quadTopLeft: 'Low AST% · High TOV%',
    quadBottomRight: 'Clean Playmaking (High AST · Low TOV)',
    quadBottomLeft: 'Low On-Ball Creation',
  },
];

const MIN_THRESHOLDS: Array<{ value: MinutesThreshold; label: string }> = [
  { value: 0, label: 'All' },
  { value: 10, label: '≥ 10 MIN' },
  { value: 18, label: '≥ 18 MIN' },
];

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  players,
  percentilesMap,
  minMinutes,
  onChangeMinMinutes,
  shortlist,
  onToggleShortlist,
  onSelectPlayer,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'scatter'>('table');
  const [selectedMetric, setSelectedMetric] = useState<LeaderboardMetricKey>('bpm');
  const [groupFilter, setGroupFilter] = useState<'all' | 'international' | 'draft2027' | 'shortlist'>('all');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');

  // Scatter plot state
  const [xAxisKey, setXAxisKey] = useState<LeaderboardMetricKey>('usgPct');
  const [yAxisKey, setYAxisKey] = useState<LeaderboardMetricKey>('tsPct');
  const [hoveredPlayerId, setHoveredPlayerId] = useState<string | null>(null);

  const shortlistSet = useMemo(() => new Set(shortlist), [shortlist]);
  const metricDef = METRICS.find((m) => m.key === selectedMetric) || METRICS[0];
  const xMetric = METRICS.find((m) => m.key === xAxisKey) || METRICS[4];
  const yMetric = METRICS.find((m) => m.key === yAxisKey) || METRICS[2];

  const countries = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const p of players) {
      const c = p.country || 'USA';
      countMap.set(c, (countMap.get(c) || 0) + 1);
    }
    return Array.from(countMap.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([country, count]) => ({ country, count }));
  }, [players]);

  const activePreset = SCATTER_PRESETS.find(
    (pr) => pr.xKey === xAxisKey && pr.yKey === yAxisKey
  );

  const filteredPlayers = useMemo(() => {
    return players.filter((p) => {
      if (p.min < minMinutes) return false;
      if (groupFilter === 'international' && !p.isInternational) return false;
      if (groupFilter === 'draft2027' && !p.draftRank) return false;
      if (groupFilter === 'shortlist' && !shortlistSet.has(p.id)) return false;
      if (posFilter !== 'ALL' && p.position !== posFilter) return false;
      if (countryFilter !== 'ALL' && p.country !== countryFilter) return false;
      return true;
    });
  }, [players, minMinutes, groupFilter, posFilter, countryFilter, shortlistSet]);

  const rankedPlayers = useMemo(() => {
    return [...filteredPlayers].sort((a, b) => {
      const diff = metricDef.getValue(b) - metricDef.getValue(a);
      return metricDef.invert ? -diff : diff;
    });
  }, [filteredPlayers, metricDef]);

  // Scatter plot geometry (SVG 780 x 430)
  const scatterData = useMemo(() => {
    const padL = 62;
    const padR = 28;
    const padT = 28;
    const padB = 48;
    const width = 780;
    const height = 430;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    if (filteredPlayers.length === 0) {
      return {
        width,
        height,
        padL,
        padR,
        padT,
        padB,
        plotW,
        plotH,
        xMin: 0,
        xMax: 100,
        yMin: 0,
        yMax: 100,
        meanX: 50,
        meanY: 50,
        meanPxX: padL + plotW / 2,
        meanPxY: padT + plotH / 2,
        points: [] as Array<{
          player: PlayerProfile;
          xVal: number;
          yVal: number;
          cx: number;
          cy: number;
          isShortlisted: boolean;
        }>,
      };
    }

    const xs = filteredPlayers.map((p) => xMetric.getValue(p));
    const ys = filteredPlayers.map((p) => yMetric.getValue(p));
    const rawXMin = Math.min(...xs);
    const rawXMax = Math.max(...xs);
    const rawYMin = Math.min(...ys);
    const rawYMax = Math.max(...ys);

    const xSpan = Math.max(1, rawXMax - rawXMin);
    const ySpan = Math.max(1, rawYMax - rawYMin);
    const xMin = rawXMin - xSpan * 0.08;
    const xMax = rawXMax + xSpan * 0.08;
    const yMin = rawYMin - ySpan * 0.08;
    const yMax = rawYMax + ySpan * 0.08;

    const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
    const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;

    const toPxX = (v: number) => padL + ((v - xMin) / (xMax - xMin)) * plotW;
    const toPxY = (v: number) => padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

    const points = filteredPlayers.map((p) => {
      const xVal = xMetric.getValue(p);
      const yVal = yMetric.getValue(p);
      return {
        player: p,
        xVal,
        yVal,
        cx: toPxX(xVal),
        cy: toPxY(yVal),
        isShortlisted: shortlistSet.has(p.id),
      };
    });

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      xMin,
      xMax,
      yMin,
      yMax,
      meanX,
      meanY,
      meanPxX: toPxX(meanX),
      meanPxY: toPxY(meanY),
      points,
    };
  }, [filteredPlayers, xMetric, yMetric, shortlistSet]);

  const hoveredPoint = useMemo(
    () => scatterData.points.find((pt) => pt.player.id === hoveredPlayerId) || null,
    [scatterData.points, hoveredPlayerId]
  );

  // Label top standout dots in scatter without clutter
  const labeledIds = useMemo(() => {
    const ids = new Set<string>();
    const pts = scatterData.points;
    if (pts.length === 0) return ids;
    const byCombined = [...pts].sort(
      (a, b) =>
        (b.xVal - scatterData.meanX) / Math.max(1, scatterData.xMax - scatterData.xMin) +
        (b.yVal - scatterData.meanY) / Math.max(1, scatterData.yMax - scatterData.yMin) -
        ((a.xVal - scatterData.meanX) / Math.max(1, scatterData.xMax - scatterData.xMin) +
          (a.yVal - scatterData.meanY) / Math.max(1, scatterData.yMax - scatterData.yMin))
    );
    byCombined.slice(0, 6).forEach((pt) => ids.add(pt.player.id));
    pts.filter((pt) => pt.isShortlisted).slice(0, 5).forEach((pt) => ids.add(pt.player.id));
    return ids;
  }, [scatterData]);

  return (
    <div className="space-y-6">
      <div className="bg-[#121822] border border-white/8 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-wide text-white">
              {viewMode === 'table' ? 'Percentile Rankings' : '2D Scouting Scatter Plot'}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {viewMode === 'table'
                ? `${metricDef.description} · ${filteredPlayers.length} qualifying players`
                : `Quadrant map ${xMetric.label} vs ${yMetric.label} · click any point to open the Dossier`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle: Rankings vs 2D Scatter */}
            <div className="inline-flex bg-[#0A0E14] p-1 rounded-lg border border-white/8">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'table' ? 'bg-[#F97316] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Rankings
              </button>
              <button
                type="button"
                onClick={() => setViewMode('scatter')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'scatter' ? 'bg-[#F97316] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                2D Scatter
              </button>
            </div>

            {/* Minutes Threshold Selector (Anti-Noise) */}
            <div className="inline-flex bg-[#0A0E14] p-1 rounded-lg border border-white/8">
              {MIN_THRESHOLDS.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => onChangeMinMinutes(t.value)}
                  className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap ${
                    minMinutes === t.value
                      ? 'bg-[#192231] text-orange-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Group + Position + Country Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-[#0A0E14] p-1 rounded-lg border border-white/8 overflow-x-auto max-w-full">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'international', label: 'Internationals' },
                  { id: 'draft2027', label: 'Draft 2027' },
                  { id: 'shortlist', label: `★ Shortlist (${shortlist.length})` },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroupFilter(g.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    groupFilter === g.id ? 'bg-[#192231] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="inline-flex bg-[#0A0E14] p-1 rounded-lg border border-white/8">
              {(['ALL', 'G', 'F', 'C'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPosFilter(pos)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    posFilter === pos ? 'bg-[#192231] text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {pos === 'ALL' ? 'Pos' : pos}
                </button>
              ))}
            </div>

            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              aria-label="Filter by country"
              className="bg-[#0A0E14] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#F97316]"
            >
              <option value="ALL">All Countries ({players.length})</option>
              {countries.map(({ country, count }) => (
                <option key={country} value={country}>
                  {country} ({count})
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs font-mono-tabular text-slate-400">
            Percentile cohort: {minMinutes > 0 ? `≥ ${minMinutes} MIN` : 'all minutes'} ·{' '}
            <strong className="text-slate-200">{filteredPlayers.length}</strong> shown
          </span>
        </div>

        {/* Mode-Specific Controls */}
        {viewMode === 'table' ? (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {RANKABLE_METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setSelectedMetric(m.key)}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  selectedMetric === m.key
                    ? 'bg-[#F97316]/15 border-[#F97316] text-orange-300'
                    : 'bg-[#0A0E14] border-white/8 text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/8">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {SCATTER_PRESETS.map((pr) => {
                const isActive = pr.xKey === xAxisKey && pr.yKey === yAxisKey;
                return (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => {
                      setXAxisKey(pr.xKey);
                      setYAxisKey(pr.yKey);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#F97316]/15 border-[#F97316] text-orange-300'
                        : 'bg-[#0A0E14] border-white/8 text-slate-400 hover:text-white'
                    }`}
                  >
                    {pr.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label className="text-slate-400">X-Axis</label>
              <select
                value={xAxisKey}
                onChange={(e) => setXAxisKey(e.target.value as LeaderboardMetricKey)}
                className="bg-[#0A0E14] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#F97316]"
              >
                {METRICS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
              <label className="text-slate-400 ml-1">Y-Axis</label>
              <select
                value={yAxisKey}
                onChange={(e) => setYAxisKey(e.target.value as LeaderboardMetricKey)}
                className="bg-[#0A0E14] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#F97316]"
              >
                {METRICS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* MODE 1: RANKED TABLE */}
      {viewMode === 'table' && (
        <div className="bg-[#121822] border border-white/8 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-[#0E141E] text-slate-400">
                  <th className="py-3 pl-3 pr-1 w-8 font-medium" aria-label="Shortlist" />
                  <th className="text-right py-3 px-2 w-10 font-medium">#</th>
                  <th className="text-left py-3 px-3 font-medium">Player</th>
                  <th className="text-left py-3 px-3 font-medium">College · Conf</th>
                  <th className="text-right py-3 px-3 font-medium">MIN</th>
                  <th className="text-right py-3 px-3 font-medium text-white">{metricDef.label}</th>
                  <th className="text-left py-3 px-4 font-medium w-64">Cohort Percentile</th>
                  <th className="text-right py-3 px-3 font-medium">Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {rankedPlayers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No players match the selected filters or minutes threshold.
                    </td>
                  </tr>
                ) : (
                  rankedPlayers.map((p, idx) => {
                    const rawVal = metricDef.getValue(p);
                    const pctKey = metricDef.pctKey || 'bpm';
                    const pctVal = percentilesMap[p.id]?.[pctKey] ?? 50;
                    const style = getPercentileColorClass(pctVal);
                    const isStarred = shortlistSet.has(p.id);

                    return (
                      <tr
                        key={p.id}
                        onClick={() => onSelectPlayer(p.id)}
                        className="hover:bg-white/5 cursor-pointer transition-colors"
                      >
                        <td
                          className="py-2.5 pl-3 pr-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleShortlist(p.id);
                          }}
                        >
                          <button
                            type="button"
                            aria-label={isStarred ? 'Remove from shortlist' : 'Add to shortlist'}
                            className="p-1 text-slate-500 hover:text-amber-400 transition-colors"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                isStarred ? 'fill-amber-400 text-amber-400' : ''
                              }`}
                            />
                          </button>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-tabular text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <a
                            href={buildPlayerPath(p.id)}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isPlainLeftClick(e)) return;
                              e.preventDefault();
                              onSelectPlayer(p.id);
                            }}
                            className="font-semibold text-slate-100 hover:text-orange-400 transition-colors"
                          >
                            {p.name}
                          </a>
                          <div className="text-[11px] text-slate-400">
                            {p.position} · {p.classYear}
                            {p.isInternational ? ` · ${p.country}` : ''}
                            {p.draftRank ? ` · #${p.draftRank}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-300">
                          {p.team} <span className="text-slate-500">· {p.conference}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-400">
                          {p.min.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular text-sm font-semibold text-white">
                          {metricDef.format(rawVal)}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="flex-1 h-2 bg-[#0A0E14] rounded-full overflow-hidden border border-white/6">
                              <div
                                className={`h-full rounded-full ${style.bar}`}
                                style={{ width: `${Math.max(4, pctVal)}%` }}
                              />
                            </div>
                            <span className={`font-mono-tabular font-semibold w-9 text-right ${style.text}`}>
                              {pctVal}th
                            </span>
                          </div>
                        </td>
                        <td className={`py-2.5 px-3 text-right font-medium ${style.text}`}>
                          {style.tierLabel}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODE 2: INTERACTIVE 2D QUADRANT SCATTER PLOT */}
      {viewMode === 'scatter' && (
        <div className="bg-[#121822] border border-white/8 rounded-xl p-5 space-y-4">
          {filteredPlayers.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No players match the selected filters or minutes threshold.
            </div>
          ) : (
            <>
              <div className="relative bg-[#0A0E14] border border-white/8 rounded-xl p-3 overflow-x-auto">
                <svg
                  viewBox={`0 0 ${scatterData.width} ${scatterData.height}`}
                  className="w-full min-w-[600px] h-auto select-none"
                  role="img"
                  aria-label={`Scatter plot ${xMetric.label} vs ${yMetric.label}`}
                >
                  {/* Plot Background */}
                  <rect
                    x={scatterData.padL}
                    y={scatterData.padT}
                    width={scatterData.plotW}
                    height={scatterData.plotH}
                    fill="#0E141E"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="1"
                  />

                  {/* Subtle Grid Ticks (4 steps) */}
                  {[0.25, 0.5, 0.75].map((frac) => {
                    const gx = scatterData.padL + scatterData.plotW * frac;
                    const gy = scatterData.padT + scatterData.plotH * frac;
                    return (
                      <g key={frac} stroke="rgba(255,255,255,0.04)" strokeWidth="1">
                        <line
                          x1={gx}
                          y1={scatterData.padT}
                          x2={gx}
                          y2={scatterData.padT + scatterData.plotH}
                        />
                        <line
                          x1={scatterData.padL}
                          y1={gy}
                          x2={scatterData.padL + scatterData.plotW}
                          y2={gy}
                        />
                      </g>
                    );
                  })}

                  {/* Cohort Mean Crosshairs */}
                  <line
                    x1={scatterData.meanPxX}
                    y1={scatterData.padT}
                    x2={scatterData.meanPxX}
                    y2={scatterData.padT + scatterData.plotH}
                    stroke="rgba(248, 250, 252, 0.28)"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />
                  <line
                    x1={scatterData.padL}
                    y1={scatterData.meanPxY}
                    x2={scatterData.padL + scatterData.plotW}
                    y2={scatterData.meanPxY}
                    stroke="rgba(248, 250, 252, 0.28)"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />

                  {/* Quadrant Corner Labels */}
                  {activePreset && (
                    <g fill="rgba(148, 163, 184, 0.55)" fontSize="10" fontWeight="500">
                      <text
                        x={scatterData.padL + scatterData.plotW - 8}
                        y={scatterData.padT + 16}
                        textAnchor="end"
                      >
                        {activePreset.quadTopRight}
                      </text>
                      <text x={scatterData.padL + 8} y={scatterData.padT + 16} textAnchor="start">
                        {activePreset.quadTopLeft}
                      </text>
                      <text
                        x={scatterData.padL + scatterData.plotW - 8}
                        y={scatterData.padT + scatterData.plotH - 8}
                        textAnchor="end"
                      >
                        {activePreset.quadBottomRight}
                      </text>
                      <text
                        x={scatterData.padL + 8}
                        y={scatterData.padT + scatterData.plotH - 8}
                        textAnchor="start"
                      >
                        {activePreset.quadBottomLeft}
                      </text>
                    </g>
                  )}

                  {/* Axis Numeric Labels */}
                  {[0, 0.5, 1].map((frac) => {
                    const xVal = scatterData.xMin + (scatterData.xMax - scatterData.xMin) * frac;
                    const yVal = scatterData.yMax - (scatterData.yMax - scatterData.yMin) * frac;
                    const pxX = scatterData.padL + scatterData.plotW * frac;
                    const pxY = scatterData.padT + scatterData.plotH * frac;
                    return (
                      <g key={frac} fill="#94A3B8" fontSize="10" className="font-mono">
                        <text x={pxX} y={scatterData.padT + scatterData.plotH + 16} textAnchor="middle">
                          {xMetric.format(xVal)}
                        </text>
                        <text
                          x={scatterData.padL - 8}
                          y={pxY + 3}
                          textAnchor="end"
                        >
                          {yMetric.format(yVal)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Axis Titles */}
                  <text
                    x={scatterData.padL + scatterData.plotW / 2}
                    y={scatterData.height - 8}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="11.5"
                    fontWeight="600"
                  >
                    {xMetric.label} (Avg: {xMetric.format(scatterData.meanX)})
                  </text>
                  <text
                    x={16}
                    y={scatterData.padT + scatterData.plotH / 2}
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="11.5"
                    fontWeight="600"
                    transform={`rotate(-90 16 ${scatterData.padT + scatterData.plotH / 2})`}
                  >
                    {yMetric.label} (Avg: {yMetric.format(scatterData.meanY)})
                  </text>

                  {/* Player Points */}
                  {scatterData.points.map((pt) => {
                    const isHovered = hoveredPlayerId === pt.player.id;
                    const fill = pt.player.isInternational
                      ? '#38BDF8'
                      : pt.player.draftRank
                        ? '#F97316'
                        : '#A855F7';
                    const lastName = pt.player.name.split(' ').slice(-1)[0];
                    const showLabel = isHovered || labeledIds.has(pt.player.id);

                    return (
                      <g
                        key={pt.player.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredPlayerId(pt.player.id)}
                        onMouseLeave={() => setHoveredPlayerId(null)}
                        onClick={() => onSelectPlayer(pt.player.id)}
                      >
                        {pt.isShortlisted && (
                          <circle
                            cx={pt.cx}
                            cy={pt.cy}
                            r={isHovered ? 10 : 8}
                            fill="none"
                            stroke="#FBBF24"
                            strokeWidth="1.6"
                          />
                        )}
                        <circle
                          cx={pt.cx}
                          cy={pt.cy}
                          r={isHovered ? 6.8 : 4.8}
                          fill={fill}
                          fillOpacity={isHovered ? 1 : 0.85}
                          stroke={isHovered ? '#FFFFFF' : '#0A0E14'}
                          strokeWidth={isHovered ? 2 : 1.2}
                        />
                        {showLabel && (
                          <text
                            x={pt.cx}
                            y={pt.cy - 9}
                            textAnchor="middle"
                            fill={isHovered ? '#FFFFFF' : '#CBD5E1'}
                            fontSize={isHovered ? '11' : '9.5'}
                            fontWeight={isHovered ? '700' : '500'}
                            pointerEvents="none"
                          >
                            {lastName}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Footer Readout & Legend */}
              <div className="flex flex-wrap items-center justify-between gap-4 text-xs px-1">
                {hoveredPoint ? (
                  <div className="flex flex-wrap items-center gap-3 text-slate-200">
                    <span className="font-semibold text-white">{hoveredPoint.player.name}</span>
                    <span className="text-slate-400">
                      {hoveredPoint.player.team} · {hoveredPoint.player.position} ·{' '}
                      {hoveredPoint.player.min.toFixed(1)} MIN
                    </span>
                    <span className="font-mono-tabular text-orange-300">
                      {xMetric.label}: {xMetric.format(hoveredPoint.xVal)}
                    </span>
                    <span className="font-mono-tabular text-emerald-300">
                      {yMetric.label}: {yMetric.format(hoveredPoint.yVal)}
                    </span>
                    <span className="text-slate-500">· Click to open Dossier</span>
                  </div>
                ) : (
                  <div className="text-slate-400">
                    Hover a dot to inspect player · dashed lines = active cohort averages
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" /> Internationals
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F97316] inline-block" /> Draft 2027
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full border-2 border-amber-400 inline-block" /> Shortlist
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
