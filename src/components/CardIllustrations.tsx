"use client";

import React from "react";

/**
 * Handcrafted SVG illustrations inspired by bright editorial / neo-pop card design.
 */

export function StackedCardFanIllustration() {
  return (
    <div className="relative mx-auto flex h-56 w-64 items-center justify-center select-none">
      {/* Back Left Pink Card */}
      <div className="absolute h-48 w-36 -rotate-12 -translate-x-5 rounded-2xl border-2 border-slate-950 bg-[#f9a8d4] shadow-[3px_3px_0_#0f172a]" />
      {/* Back Right Lavender Card */}
      <div className="absolute h-48 w-36 rotate-6 translate-x-4 translate-y-1 rounded-2xl border-2 border-slate-950 bg-[#d8b4fe] shadow-[3px_3px_0_#0f172a]" />
      {/* Front Warm Amber Gold Mini Wrapped Card */}
      <div className="relative z-10 flex h-52 w-40 -rotate-2 flex-col justify-between rounded-2xl border-2 border-slate-950 bg-[#fde047] p-3 text-slate-950 shadow-[4px_4px_0_#0f172a]">
        <div>
          <div className="flex items-center justify-between text-[7px] font-bold uppercase tracking-wider text-slate-800">
            <span>LinkedIn</span>
            <span>01 / 12</span>
          </div>
          <div className="mt-1 text-center font-sans text-sm font-black tracking-tight">
            2026 Wrapped
          </div>
          <div className="mt-1 rounded-full bg-[#eab308] py-0.5 text-center text-[8px] font-bold">
            Sienna Brooks
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-slate-950 bg-white text-sm font-black">
            SB
          </div>
          <div className="flex-1 space-y-1.5 text-[6px] font-bold">
            <div>
              <div className="flex justify-between">
                <span>Quick read</span>
                <span>Deep dive</span>
              </div>
              <div className="mt-0.5 h-1.5 w-full rounded-full bg-amber-200">
                <div className="h-full w-3/4 rounded-full bg-amber-600" />
              </div>
            </div>
            <div>
              <div className="flex justify-between">
                <span>Wordy</span>
                <span>Visual</span>
              </div>
              <div className="mt-0.5 h-1.5 w-full rounded-full bg-amber-200">
                <div className="h-full w-4/5 rounded-full bg-amber-600" />
              </div>
            </div>
            <div>
              <div className="flex justify-between">
                <span>Jargon</span>
                <span>Plain</span>
              </div>
              <div className="mt-0.5 h-1.5 w-full rounded-full bg-amber-200">
                <div className="h-full w-1/2 rounded-full bg-amber-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Tiny dot grid */}
        <div className="grid grid-cols-12 gap-[2px] opacity-60">
          {Array.from({ length: 24 }).map((_, i) => (
            <div
              key={i}
              className={`h-1 w-1 rounded-[1px] ${
                i % 5 === 0 || i % 7 === 0 ? "bg-amber-700" : "bg-amber-300"
              }`}
            />
          ))}
        </div>

        <div className="flex justify-between border-t border-dashed border-slate-900/30 pt-1 text-center">
          <div>
            <div className="text-[10px] font-black">24</div>
            <div className="text-[6px] font-semibold">posts</div>
          </div>
          <div>
            <div className="text-[10px] font-black">4.8k</div>
            <div className="text-[6px] font-semibold">reactions</div>
          </div>
          <div>
            <div className="text-[10px] font-black">312</div>
            <div className="text-[6px] font-semibold">comments</div>
          </div>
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
  const ticks = 48;
  const filledTicks = Math.min(ticks, Math.max(3, Math.round((Math.min(60, minutes) / 60) * ticks)));

  return (
    <div className="relative mx-auto flex h-48 w-48 items-center justify-center">
      <svg viewBox="0 0 200 200" className="h-full w-full">
        <circle cx="100" cy="100" r="90" fill="#ffffff" stroke="#0f172a" strokeWidth="4" />
        {/* Colored progress arc */}
        <circle
          cx="100"
          cy="100"
          r="70"
          fill="none"
          stroke={accentHex}
          strokeWidth="12"
          strokeDasharray={`${Math.max(18, (Math.min(60, minutes) / 60) * 440)} 440`}
          transform="rotate(-90 100 100)"
          strokeLinecap="butt"
        />
        {/* Radial ticks */}
        {Array.from({ length: ticks }).map((_, i) => {
          const angle = (i / ticks) * 360;
          const isActive = i < filledTicks;
          return (
            <line
              key={i}
              x1="100"
              y1="16"
              x2="100"
              y2="25"
              stroke={isActive ? "#0f172a" : "#475569"}
              strokeWidth={i % 4 === 0 ? "2.5" : "1.5"}
              transform={`rotate(${angle} 100 100)`}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-950">
        <span className="font-sans text-5xl font-black leading-none">{minutes}</span>
        <span className="mt-1 text-xs font-semibold text-slate-600">
          min to read<br />all your posts
        </span>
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
  // 14-point crisp starburst polygon
  const points: string[] = [];
  const spikes = 14;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 112 : 68;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = 160 + Math.cos(a) * r * 1.28;
    const y = 105 + Math.sin(a) * r * 0.85;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }

  return (
    <div className="relative mx-auto flex w-full max-w-[320px] items-center justify-center">
      <svg viewBox="0 0 320 210" className="h-auto w-full drop-shadow-[0_4px_0_rgba(15,23,42,0.12)]">
        <polygon points={points.join(" ")} fill={accentHex} />
      </svg>
      <div className="absolute inset-0 flex -rotate-3 flex-col items-center justify-center px-6 text-center text-slate-950">
        <span className="font-sans text-4xl font-black tracking-tight sm:text-5xl">
          {word}
        </span>
        <span className="mt-1 text-sm font-bold text-slate-900">{count} times!</span>
      </div>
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
    <div className="relative mx-auto flex w-full max-w-[260px] flex-col items-center pt-2 select-none">
      {/* Numeric Candles */}
      <div className="flex items-end justify-center gap-2">
        {digits.map((d, i) => (
          <div key={i} className="flex flex-col items-center">
            {/* Animated Flame */}
            <svg viewBox="0 0 28 36" className="animate-flame -mb-1 h-8 w-6">
              <path
                d="M14 2 C22 14, 24 24, 14 33 C4 24, 6 14, 14 2 Z"
                fill="#fb923c"
                stroke="#0f172a"
                strokeWidth="2"
              />
              <path d="M14 14 C18 20, 18 26, 14 30 C10 26, 10 20, 14 14 Z" fill="#fef08a" />
            </svg>
            <div className="h-3 w-[2.5px] bg-slate-950" />
            <div
              className="flex h-16 w-14 items-center justify-center rounded-xl border-[3px] border-slate-950 font-sans text-4xl font-black text-slate-950 neo-shadow"
              style={{ backgroundColor: accentHex }}
            >
              {d}
            </div>
          </div>
        ))}
      </div>

      {/* Frosting Cake Base */}
      <div className="relative -mt-1 w-56 overflow-hidden rounded-2xl border-[3px] border-slate-950 bg-[#bae6fd] neo-shadow">
        <div className="relative h-6 border-b-[3px] border-slate-950 bg-white">
          <div className="absolute -bottom-3 left-4 h-4 w-5 rounded-b-full border-x-[3px] border-b-[3px] border-slate-950 bg-white" />
          <div className="absolute -bottom-4 left-16 h-5 w-6 rounded-b-full border-x-[3px] border-b-[3px] border-slate-950 bg-white" />
          <div className="absolute -bottom-2.5 right-14 h-3.5 w-5 rounded-b-full border-x-[3px] border-b-[3px] border-slate-950 bg-white" />
          <div className="absolute -bottom-3.5 right-4 h-4 w-5 rounded-b-full border-x-[3px] border-b-[3px] border-slate-950 bg-white" />
        </div>
        <div className="pb-2.5 pt-5 text-center font-sans text-sm font-black text-slate-950">
          years old
        </div>
        <div className="h-2.5 w-full" style={{ backgroundColor: accentHex }} />
      </div>
    </div>
  );
}

export function DonutFormatIllustration({
  total,
  segments,
  paletteColors,
}: {
  total: number;
  segments: { label: string; count: number }[];
  paletteColors: string[];
}) {
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const sum = Math.max(1, segments.reduce((a, b) => a + b.count, 0));
  let offsetAcc = 0;

  return (
    <div className="relative mx-auto flex h-48 w-48 items-center justify-center">
      <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
        <circle cx="90" cy="90" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="36" />
        {segments.map((seg, i) => {
          const len = (seg.count / sum) * circumference;
          const dashOffset = -offsetAcc;
          offsetAcc += len;
          return (
            <circle
              key={seg.label}
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke={paletteColors[i % paletteColors.length]}
              strokeWidth="36"
              strokeDasharray={`${len} ${circumference - len}`}
              strokeDashoffset={dashOffset}
            />
          );
        })}
      </svg>
      <div className="absolute flex h-20 w-20 flex-col items-center justify-center rounded-full bg-white text-slate-950 shadow-sm ring-2 ring-slate-900/10">
        <span className="font-sans text-2xl font-black leading-none">{total}</span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">posts</span>
      </div>
    </div>
  );
}

export function BreakoutAreaSparkline({
  bars,
  accentHex,
  secondaryHex,
  hasRealReactions,
}: {
  bars: { id: string; label: string; reactions: number; isPeak?: boolean }[];
  accentHex: string;
  secondaryHex: string;
  hasRealReactions: boolean;
}) {
  if (bars.length === 0) return null;
  const maxVal = Math.max(1, ...bars.map((b) => (hasRealReactions ? b.reactions : b.isPeak ? 10 : 5)));
  const W = 320;
  const H = 96;
  const padX = 14;
  const padY = 14;
  const innerW = W - padX * 2;
  const innerH = H - padY * 2;

  const pts = bars.map((b, i) => {
    const val = hasRealReactions ? b.reactions : b.isPeak ? 10 : 4 + (i % 3);
    const x = bars.length === 1 ? W / 2 : padX + (i / (bars.length - 1)) * innerW;
    const y = H - padY - (val / maxVal) * innerH;
    return { x, y, val, isPeak: Boolean(b.isPeak), label: b.label };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${H - padY} L ${pts[0].x.toFixed(1)} ${H - padY} Z`;

  return (
    <div className="w-full overflow-hidden">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-24 w-full overflow-visible">
        <defs>
          <linearGradient id="breakoutAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.45" />
            <stop offset="100%" stopColor={secondaryHex} stopOpacity="0.04" />
          </linearGradient>
          <linearGradient id="breakoutLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={accentHex} />
            <stop offset="100%" stopColor={secondaryHex} />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#breakoutAreaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="url(#breakoutLineGrad)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.map((p, i) => (
          <g key={i}>
            {p.isPeak && (
              <circle cx={p.x} cy={p.y} r="9" fill={accentHex} fillOpacity="0.22" />
            )}
            <circle
              cx={p.x}
              cy={p.y}
              r={p.isPeak ? "4.8" : "3"}
              fill={p.isPeak ? accentHex : "#ffffff"}
              stroke={accentHex}
              strokeWidth="2"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function TopicProgressInfographic({
  topics,
  accentHex,
  secondaryHex,
  textMuted,
}: {
  topics: { topic: string; postCount: number; avgReactions: number }[];
  accentHex: string;
  secondaryHex: string;
  textMuted: string;
}) {
  const maxPosts = Math.max(1, ...topics.map((t) => t.postCount));
  const barPalette = [accentHex, secondaryHex, "#0ea5e9", "#10b981"];

  return (
    <div className="space-y-2">
      {topics.slice(0, 4).map((t, idx) => {
        const pct = Math.max(18, Math.round((t.postCount / maxPosts) * 100));
        const col = barPalette[idx % barPalette.length];
        return (
          <div key={t.topic} className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="truncate font-bold">{t.topic}</span>
              <span className="font-mono text-[10px] font-bold" style={{ color: textMuted }}>
                {t.postCount} posts · avg {t.avgReactions}♥
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/10">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, backgroundColor: col }}
              />
            </div>
          </div>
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
  const rOuter = 44;
  const cOuter = 2 * Math.PI * rOuter;
  const rInner = 31;
  const cInner = 2 * Math.PI * rInner;
  const ratio = followersCount > 0 ? Math.min(0.95, Math.max(0.25, connectionsCount / Math.max(1, followersCount))) : 0.72;

  return (
    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
      <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90">
        <circle cx="56" cy="56" r={rOuter} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
        <circle
          cx="56"
          cy="56"
          r={rOuter}
          fill="none"
          stroke={accentHex}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${cOuter * 0.84} ${cOuter * 0.16}`}
        />
        <circle cx="56" cy="56" r={rInner} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="7" />
        <circle
          cx="56"
          cy="56"
          r={rInner}
          fill="none"
          stroke={secondaryHex}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${cInner * ratio} ${cInner * (1 - ratio)}`}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center text-center">
        <span className="font-mono text-sm font-black text-amber-300">{postsCount}p</span>
        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-300">2026</span>
      </div>
    </div>
  );
}
