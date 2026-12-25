"use client";

import React, { useState } from "react";

/**
 * Interactive SVG Data Visualizations for PrismIn Studio Bento Cards.
 */

export function CreatorRadarInfographic({
  stats,
  accentHex,
  secondaryHex,
}: {
  stats: { reach: number; depth: number; reciprocity: number; momentum: number };
  accentHex: string;
  secondaryHex: string;
}) {
  const axes = [
    { key: "reach", label: "Reach", val: stats.reach, note: "Reaction velocity relative to peer baseline" },
    { key: "depth", label: "Depth", val: stats.depth, note: "Technical structure and substance per post" },
    { key: "reciprocity", label: "Warmth", val: stats.reciprocity, note: "Conversation spark and reply engagement" },
    { key: "momentum", label: "Momentum", val: stats.momentum, note: "Consistent multi-month publishing cadence" },
  ];
  const [activeIdx, setActiveIdx] = useState<number>(0);

  const cx = 120;
  const cy = 98;
  const maxR = 60;

  const getPoint = (idx: number, ratio: number) => {
    const angle = (idx / 4) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const dataPoints = axes.map((a, i) => getPoint(i, Math.max(0.2, Math.min(1, a.val / 100))));
  const polyPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <div className="flex flex-1 flex-col justify-between gap-2">
      <div className="relative mx-auto flex w-full max-w-[290px] items-center justify-center">
        <svg viewBox="-26 0 292 196" className="h-auto w-full overflow-visible">
          <defs>
            <linearGradient id="radarPolyGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={accentHex} stopOpacity="0.46" />
              <stop offset="100%" stopColor={secondaryHex} stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {[0.33, 0.66, 1].map((ring) => {
            const pts = [0, 1, 2, 3]
              .map((i) => getPoint(i, ring))
              .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
              .join(" ");
            return (
              <polygon
                key={ring}
                points={pts}
                fill="none"
                stroke="#0f172a"
                strokeOpacity={ring === 1 ? "0.14" : "0.07"}
                strokeWidth="1"
              />
            );
          })}

          {[0, 1, 2, 3].map((i) => {
            const p = getPoint(i, 1);
            return (
              <line
                key={i}
                x1={cx}
                y1={cy}
                x2={p.x}
                y2={p.y}
                stroke="#0f172a"
                strokeOpacity="0.1"
                strokeWidth="1"
              />
            );
          })}

          <polygon
            points={polyPoints}
            fill="url(#radarPolyGrad)"
            stroke={accentHex}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />

          {axes.map((a, i) => {
            const pt = dataPoints[i];
            const lp = getPoint(i, i === 1 || i === 3 ? 1.18 : 1.24);
            const anchor = i === 1 ? "start" : i === 3 ? "end" : "middle";
            const isSel = activeIdx === i;
            return (
              <g
                key={a.key}
                className="cursor-pointer"
                onClick={() => setActiveIdx(i)}
                onMouseEnter={() => setActiveIdx(i)}
              >
                {isSel && <circle cx={pt.x} cy={pt.y} r="9" fill={accentHex} fillOpacity="0.22" />}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSel ? "5" : "3.8"}
                  fill={isSel ? accentHex : "#ffffff"}
                  stroke={accentHex}
                  strokeWidth="2"
                />
                <text
                  x={lp.x}
                  y={lp.y + 3}
                  textAnchor={anchor}
                  className="fill-slate-800 text-[10px] font-bold"
                >
                  {a.label} ({a.val})
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="rounded-xl border border-slate-900/10 bg-slate-900/[0.03] px-3 py-1.5 text-center text-[11px] font-medium text-slate-700">
        <span className="font-bold" style={{ color: accentHex }}>
          {axes[activeIdx].label} {axes[activeIdx].val}/99 —{" "}
        </span>
        {axes[activeIdx].note}
      </div>
    </div>
  );
}

export function BreakoutVelocityChart({
  bars,
  accentHex,
  secondaryHex,
  hasRealReactions,
  activeBarIdx,
  onSelectBar,
}: {
  bars: { id: string; label: string; date: string; reactions: number; isPeak: boolean }[];
  accentHex: string;
  secondaryHex: string;
  hasRealReactions: boolean;
  activeBarIdx: number;
  onSelectBar: (idx: number) => void;
}) {
  const [mode, setMode] = useState<"curve" | "bars">("curve");

  if (bars.length === 0) {
    return (
      <div className="flex h-36 items-center justify-center text-xs text-slate-400">
        No activity trajectory indexed yet
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...bars.map((b) => (hasRealReactions ? b.reactions : b.isPeak ? 10 : 5))
  );
  const W = 520;
  const H = 156;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 22;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const pts = bars.map((b, i) => {
    const val = hasRealReactions ? b.reactions : b.isPeak ? 10 : 4 + (i % 4);
    const x = bars.length === 1 ? W / 2 : padL + (i / (bars.length - 1)) * innerW;
    const y = H - padB - (val / maxVal) * innerH;
    return { x, y, val, ...b };
  });

  const linePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${H - padB} L ${pts[0].x.toFixed(1)} ${H - padB} Z`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold text-slate-500">
          Hover or click any point to inspect that post
        </span>
        <div className="inline-flex rounded-full bg-slate-900/5 p-0.5">
          <button
            type="button"
            onClick={() => setMode("curve")}
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold transition ${
              mode === "curve" ? "bg-slate-950 text-white" : "text-slate-600"
            }`}
          >
            Area Curve
          </button>
          <button
            type="button"
            onClick={() => setMode("bars")}
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold transition ${
              mode === "bars" ? "bg-slate-950 text-white" : "text-slate-600"
            }`}
          >
            Bars
          </button>
        </div>
      </div>

      {mode === "curve" ? (
        <svg viewBox={`0 0 ${W} ${H}`} className="h-36 w-full overflow-visible">
          <defs>
            <linearGradient id="velArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accentHex} stopOpacity="0.34" />
              <stop offset="100%" stopColor={secondaryHex} stopOpacity="0.03" />
            </linearGradient>
            <linearGradient id="velStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={accentHex} />
              <stop offset="100%" stopColor={secondaryHex} />
            </linearGradient>
          </defs>

          {[
            { frac: 0, label: `${maxVal}` },
            { frac: 0.5, label: `${Math.round(maxVal / 2)}` },
            { frac: 1, label: "0" },
          ].map((g) => {
            const gy = padT + innerH * g.frac;
            return (
              <g key={g.frac}>
                <line
                  x1={padL}
                  x2={W - padR}
                  y1={gy}
                  y2={gy}
                  stroke="#0f172a"
                  strokeOpacity="0.08"
                  strokeDasharray="3 4"
                />
                <text
                  x={padL - 6}
                  y={gy + 3}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[9px] font-semibold"
                >
                  {hasRealReactions ? g.label : ""}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#velArea)" />
          <path
            d={linePath}
            fill="none"
            stroke="url(#velStroke)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {pts.map((p, i) => {
            const isSel = activeBarIdx === i;
            const d = new Date(p.date);
            const monthLabel = Number.isNaN(d.getTime())
              ? ""
              : d.toLocaleDateString("en-US", { month: "short" });
            return (
              <g
                key={p.id}
                className="cursor-pointer"
                onClick={() => onSelectBar(i)}
                onMouseEnter={() => onSelectBar(i)}
              >
                <circle cx={p.x} cy={p.y} r="15" fill="transparent" />
                {isSel && <circle cx={p.x} cy={p.y} r="10" fill={accentHex} fillOpacity="0.22" />}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isSel || p.isPeak ? "5.2" : "3.8"}
                  fill={isSel || p.isPeak ? accentHex : "#ffffff"}
                  stroke={accentHex}
                  strokeWidth="2"
                />
                {monthLabel && (
                  <text
                    x={p.x}
                    y={H - 4}
                    textAnchor="middle"
                    className={`font-mono text-[9px] ${
                      isSel ? "fill-slate-900 font-bold" : "fill-slate-400"
                    }`}
                  >
                    {monthLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      ) : (
        <div className="flex h-36 items-end gap-2 pt-3">
          {bars.map((b, i) => {
            const pct = hasRealReactions
              ? Math.max(12, Math.round((b.reactions / maxVal) * 100))
              : b.isPeak
              ? 94
              : 46 + (i % 3) * 12;
            const isSel = activeBarIdx === i;
            const d = new Date(b.date);
            const monthLabel = Number.isNaN(d.getTime())
              ? ""
              : d.toLocaleDateString("en-US", { month: "short" });
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBar(i)}
                onMouseEnter={() => onSelectBar(i)}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="font-mono text-[9px] font-bold text-slate-600">
                  {b.reactions}
                </span>
                <div
                  className="w-full rounded-t-md transition-all"
                  style={{
                    height: `${Math.max(10, pct - 14)}%`,
                    background:
                      isSel || b.isPeak
                        ? `linear-gradient(180deg, ${accentHex}, ${secondaryHex})`
                        : `${accentHex}38`,
                    outline: isSel ? `2px solid ${accentHex}` : "none",
                  }}
                />
                <span className="font-mono text-[9px] text-slate-500">{monthLabel}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BirthdayCakeIllustration({
  age,
  accentHex,
}: {
  age: number;
  accentHex: string;
}) {
  const digits = String(age).split("");

  return (
    <div className="flex flex-col items-center select-none">
      <div className="flex items-end justify-center gap-1.5">
        {digits.map((d, i) => (
          <div key={i} className="flex flex-col items-center">
            <svg viewBox="0 0 24 30" className="animate-flame -mb-1 h-6 w-4">
              <path
                d="M12 2 C18 11, 20 20, 12 28 C4 20, 6 11, 12 2 Z"
                fill="#fb923c"
                stroke="#0f172a"
                strokeWidth="2"
              />
              <path d="M12 12 C15 17, 15 22, 12 25 C9 22, 9 17, 12 12 Z" fill="#fef08a" />
            </svg>
            <div className="h-2 w-[2px] bg-slate-950" />
            <div
              className="flex h-11 w-10 items-center justify-center rounded-lg border-2 border-slate-950 font-display text-2xl font-black text-slate-950 shadow-[2px_2px_0_#0f172a]"
              style={{ backgroundColor: accentHex }}
            >
              {d}
            </div>
          </div>
        ))}
      </div>

      <div className="relative -mt-0.5 w-36 overflow-hidden rounded-xl border-2 border-slate-950 bg-[#bae6fd] shadow-[3px_3px_0_#0f172a]">
        <div className="relative h-4 border-b-2 border-slate-950 bg-white">
          <div className="absolute -bottom-2 left-3 h-2.5 w-3.5 rounded-b-full border-x-2 border-b-2 border-slate-950 bg-white" />
          <div className="absolute -bottom-2.5 left-12 h-3 w-4 rounded-b-full border-x-2 border-b-2 border-slate-950 bg-white" />
          <div className="absolute -bottom-2 right-3 h-2.5 w-3.5 rounded-b-full border-x-2 border-b-2 border-slate-950 bg-white" />
        </div>
        <div className="pb-1.5 pt-3 text-center font-mono text-[10px] font-black uppercase text-slate-950">
          Writing Age
        </div>
      </div>
    </div>
  );
}

export function StopwatchDialIllustration({
  minutes,
  accentHex,
}: {
  minutes: number;
  accentHex: string;
}) {
  const ticks = 36;
  const filledTicks = Math.min(ticks, Math.max(3, Math.round((Math.min(60, minutes) / 60) * ticks)));

  return (
    <div className="relative mx-auto flex h-28 w-28 items-center justify-center">
      <svg viewBox="0 0 180 180" className="h-full w-full">
        <circle cx="90" cy="90" r="80" fill="#ffffff" stroke="#0f172a" strokeWidth="3.5" />
        <circle
          cx="90"
          cy="90"
          r="62"
          fill="none"
          stroke={accentHex}
          strokeWidth="10"
          strokeDasharray={`${Math.max(18, (Math.min(60, minutes) / 60) * 390)} 390`}
          transform="rotate(-90 90 90)"
          strokeLinecap="round"
        />
        {Array.from({ length: ticks }).map((_, i) => {
          const angle = (i / ticks) * 360;
          const isActive = i < filledTicks;
          return (
            <line
              key={i}
              x1="90"
              y1="14"
              x2="90"
              y2="22"
              stroke={isActive ? "#0f172a" : "#cbd5e1"}
              strokeWidth={i % 3 === 0 ? "2.5" : "1.5"}
              transform={`rotate(${angle} 90 90)`}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-950">
        <span className="font-display text-2xl font-black leading-none">{minutes}m</span>
        <span className="mt-0.5 text-[9px] font-bold uppercase text-slate-500">read time</span>
      </div>
    </div>
  );
}

export function ComicStarburstIllustration({
  word,
  count,
  accentHex,
}: {
  word: string;
  count: number;
  accentHex: string;
}) {
  const points: string[] = [];
  const spikes = 12;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 96 : 62;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = 140 + Math.cos(a) * r * 1.25;
    const y = 84 + Math.sin(a) * r * 0.78;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  return (
    <div className="relative mx-auto flex w-full max-w-[196px] items-center justify-center">
      <svg viewBox="0 0 280 168" className="h-auto w-full drop-shadow-[0_4px_0_rgba(15,23,42,0.12)]">
        <polygon points={points.join(" ")} fill={accentHex} />
      </svg>
      <div className="absolute inset-0 flex -rotate-2 flex-col items-center justify-center px-4 text-center text-white">
        <span className="truncate font-display text-xl font-black tracking-tight sm:text-2xl">
          {word}
        </span>
        <span className="mt-0.5 font-mono text-[10px] font-bold opacity-90">{count}× used</span>
      </div>
    </div>
  );
}

export function InteractiveFormatDonut({
  total,
  segments,
  paletteColors,
  activeIdx,
  onSelectIdx,
}: {
  total: number;
  segments: { label: string; count: number; postSharePct: number; avgEngagement: number }[];
  paletteColors: string[];
  activeIdx: number;
  onSelectIdx: (i: number) => void;
}) {
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const sum = Math.max(1, segments.reduce((a, b) => a + b.count, 0));
  let offsetAcc = 0;
  const active = segments[activeIdx];

  return (
    <div className="relative mx-auto flex h-32 w-32 shrink-0 items-center justify-center">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90 overflow-visible">
        <circle cx="80" cy="80" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="24" />
        {segments.map((seg, i) => {
          const len = (seg.count / sum) * circumference;
          const dashOffset = -offsetAcc;
          offsetAcc += len;
          const isSel = activeIdx === i;
          return (
            <circle
              key={seg.label}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={paletteColors[i % paletteColors.length]}
              strokeWidth={isSel ? "30" : "22"}
              strokeDasharray={`${len} ${circumference - len}`}
              strokeDashoffset={dashOffset}
              className="cursor-pointer transition-all duration-200"
              onClick={() => onSelectIdx(i)}
              onMouseEnter={() => onSelectIdx(i)}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute flex h-[74px] w-[74px] flex-col items-center justify-center rounded-full bg-white text-slate-950 shadow-sm ring-1 ring-slate-900/10">
        <span className="font-display text-lg font-black leading-none">
          {active ? `${active.postSharePct}%` : total}
        </span>
        <span className="mt-0.5 max-w-[60px] truncate text-[9px] font-bold uppercase text-slate-500">
          {active ? active.label : "posts"}
        </span>
      </div>
    </div>
  );
}

export function TopicProgressInfographic({
  topics,
  accentHex,
  secondaryHex,
  tertiaryHex,
  activeIdx,
  onSelectIdx,
}: {
  topics: { topic: string; postCount: number; avgReactions: number; sharePct: number }[];
  accentHex: string;
  secondaryHex: string;
  tertiaryHex: string;
  activeIdx: number;
  onSelectIdx: (idx: number) => void;
}) {
  const maxPosts = Math.max(1, ...topics.map((t) => t.postCount));
  const barPalette = [accentHex, secondaryHex, tertiaryHex, "#2563eb"];

  return (
    <div className="space-y-2">
      {topics.slice(0, 4).map((t, idx) => {
        const pct = Math.max(16, Math.round((t.postCount / maxPosts) * 100));
        const col = barPalette[idx % barPalette.length];
        const isSel = activeIdx === idx;
        return (
          <button
            key={t.topic}
            type="button"
            onClick={() => onSelectIdx(idx)}
            onMouseEnter={() => onSelectIdx(idx)}
            className={`w-full rounded-xl p-1.5 text-left transition ${
              isSel ? "bg-slate-900/5 ring-1 ring-slate-900/10" : "hover:bg-slate-900/[0.03]"
            }`}
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="truncate font-bold text-slate-900">{t.topic}</span>
              <span className="font-mono text-[10px] font-bold text-slate-600">
                {t.postCount} posts · avg {t.avgReactions} reactions
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900/10">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: col }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function OrbitDualRingInfographic({
  followersCount,
  connectionsCount,
  postsCount,
  accentHex,
  secondaryHex,
}: {
  followersCount: number;
  connectionsCount: number;
  postsCount: number;
  accentHex: string;
  secondaryHex: string;
}) {
  const rOuter = 40;
  const cOuter = 2 * Math.PI * rOuter;
  const rInner = 28;
  const cInner = 2 * Math.PI * rInner;
  const ratio =
    followersCount > 0
      ? Math.min(0.94, Math.max(0.28, connectionsCount / Math.max(1, followersCount)))
      : 0.72;

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={rOuter} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="7" />
        <circle
          cx="50"
          cy="50"
          r={rOuter}
          fill="none"
          stroke={accentHex}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${cOuter * 0.85} ${cOuter * 0.15}`}
        />
        <circle cx="50" cy="50" r={rInner} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
        <circle
          cx="50"
          cy="50"
          r={rInner}
          fill="none"
          stroke={secondaryHex}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${cInner * ratio} ${cInner * (1 - ratio)}`}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center text-center">
        <span className="font-mono text-sm font-black text-amber-300">{postsCount}</span>
        <span className="text-[8px] font-bold uppercase tracking-wider text-slate-300">posts</span>
      </div>
    </div>
  );
}
