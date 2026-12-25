import { UNIVERSE_THEMES } from "@/lib/themes";
import type { WrappedExperience } from "@/types/wrapped";

function escHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildInteractiveHtmlCapsule(exp: WrappedExperience): string {
  const { analytics, narrative, themeId, privacyShield, sealedGoal2027 } = exp;
  const theme = UNIVERSE_THEMES[themeId];
  const safeClusters = narrative.contentBrainClusters.map((c) => ({
    topic: c.topic,
    summary: c.summary,
    color: c.color,
    ideas: c.nextPostIdeas,
  }));

  const safeContacts = analytics.unseenInbox.topContacts.map((c) => ({
    name: privacyShield ? c.alias : c.name,
    count: c.messageCount,
    reply: c.avgReplyMinutes,
  }));

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(analytics.profile.name)} — LinkedIn Wrapped ${analytics.year} Time Capsule</title>
  <style>
    :root {
      --bg: ${theme.pdfBgHex};
      --card: ${theme.pdfCardHex};
      --accent: ${theme.pdfAccentHex};
      --text: ${theme.pdfTextHex};
      --muted: ${theme.pdfMutedHex};
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 32px 18px 80px;
    }
    .wrap { max-width: 1020px; margin: 0 auto; }
    .top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 28px; }
    .pill {
      display: inline-block; padding: 6px 14px; border-radius: 999px;
      border: 1px solid var(--accent); color: var(--accent); font-size: 12px; font-weight: 700; letter-spacing: 0.08em;
    }
    h1 { font-size: clamp(2rem, 4vw, 3.2rem); line-height: 1.1; margin: 10px 0; }
    .muted { color: var(--muted); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 18px; margin-top: 22px; }
    .card {
      background: var(--card); border: 1px solid rgba(128,128,128,0.25);
      border-radius: 22px; padding: 24px; position: relative; overflow: hidden;
    }
    .holo-wrap { perspective: 1000px; }
    .holo {
      background: linear-gradient(135deg, var(--card), rgba(255,255,255,0.06));
      border: 2px solid var(--accent); border-radius: 24px; padding: 26px;
      transform-style: preserve-3d; transition: transform 0.15s ease-out;
      box-shadow: 0 24px 60px rgba(0,0,0,0.25);
    }
    .stat-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 18px; }
    .stat-box { background: rgba(128,128,128,0.1); border-radius: 14px; padding: 12px; text-align: center; }
    .stat-num { font-size: 1.65rem; font-weight: 800; color: var(--accent); }
    .btn {
      background: var(--accent); color: var(--bg); border: none; border-radius: 999px;
      padding: 10px 18px; font-weight: 700; cursor: pointer; font-size: 14px;
    }
    .chip {
      background: rgba(128,128,128,0.12); color: var(--text); border: 1px solid rgba(128,128,128,0.25);
      padding: 8px 14px; border-radius: 999px; cursor: pointer; font-size: 13px; font-weight: 600;
    }
    .chip.active { background: var(--accent); color: var(--bg); border-color: var(--accent); }
    .letter-box { display: none; margin-top: 14px; border-left: 3px solid var(--accent); padding-left: 16px; }
    .letter-box.open { display: block; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="top">
      <div>
        <span class="pill">INTERACTIVE ${analytics.year} TIME CAPSULE</span>
        <h1>${escHtml(analytics.profile.name)}</h1>
        <p class="muted">${escHtml(analytics.profile.headline)}</p>
      </div>
      <button class="btn" id="soundBtn">Play Ambient Chime</button>
    </div>

    <div class="grid">
      <div class="holo-wrap">
        <div class="holo" id="holoCard">
          <span class="pill">${escHtml(narrative.archetype.rarity.toUpperCase())} CLASS</span>
          <h2 style="margin-top:12px;font-size:1.6rem">${escHtml(narrative.archetype.badgeEmoji)} ${escHtml(narrative.archetype.title)}</h2>
          <p class="muted" style="margin-top:6px">${escHtml(narrative.archetype.subtitle)}</p>
          <div class="stat-row">
            <div class="stat-box"><div class="stat-num">${analytics.totals.posts}</div><div class="muted" style="font-size:12px">Posts</div></div>
            <div class="stat-box"><div class="stat-num">${analytics.totals.reactionsReceived}</div><div class="muted" style="font-size:12px">Reactions</div></div>
            <div class="stat-box"><div class="stat-num">${analytics.totals.commentsGiven}</div><div class="muted" style="font-size:12px">Comments Given</div></div>
          </div>
          <p style="margin-top:16px;font-size:13px"><strong>Arc:</strong> ${escHtml(narrative.archetype.careerArcHeadline)}</p>
          <p style="margin-top:6px;font-size:13px"><strong>Writing Age:</strong> ${narrative.writingAge.age} yrs — ${escHtml(narrative.writingAge.roast)}</p>
        </div>
      </div>

      <div class="card">
        <h3>Hall of Fame &amp; Breakout (${analytics.breakout.multiplier}x)</h3>
        <div style="margin-top:14px;display:grid;gap:12px">
          ${analytics.hallOfFame
            .map(
              (p, i) => `<div style="padding:12px;border-radius:14px;background:rgba(128,128,128,0.09)">
              <strong style="color:var(--accent)">#${i + 1} · ${p.reactions} reactions</strong>
              <p style="font-size:13px;margin-top:4px">${escHtml(p.excerpt)}</p>
            </div>`
            )
            .join("")}
        </div>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <h3>Content Brain Clusters (Interactive)</h3>
        <p class="muted" style="font-size:13px;margin-top:4px">Click a 2026 topic to unlock tailored 2027 ideas:</p>
        <div id="clusterChips" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px"></div>
        <div id="clusterPanel" style="margin-top:16px;padding:14px;border-radius:14px;background:rgba(128,128,128,0.09)"></div>
      </div>

      <div class="card">
        <h3>Unseen Inbox &amp; Sealed 2027 Letter</h3>
        <p class="muted" style="font-size:13px;margin-top:4px">${analytics.unseenInbox.totalDMs} DMs · ${analytics.unseenInbox.medianReplyMinutes}m median reply · ${analytics.totals.connectionsAdded} new connections</p>
        <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px">
          ${safeContacts.map((c) => `<span class="chip">${escHtml(c.name)} (${c.count})</span>`).join("")}
        </div>
        <div style="margin-top:18px">
          <button class="btn" id="envelopeBtn">Open 2026 Letter</button>
          <div class="letter-box" id="letterBox">
            <p><strong>${escHtml(narrative.letter.salutation)}</strong></p>
            ${narrative.letter.paragraphs.map((p) => `<p style="margin-top:8px;font-size:14px">${escHtml(p)}</p>`).join("")}
            <p style="margin-top:10px;color:var(--accent)"><strong>${escHtml(narrative.letter.signOff)}</strong></p>
          </div>
        </div>
        <div style="margin-top:18px;padding:12px;border-radius:14px;border:1px dashed var(--accent)">
          <div style="font-size:11px;font-weight:700;color:var(--accent)">SEALED 2027 GOAL</div>
          <div style="margin-top:4px">${escHtml(sealedGoal2027 || "Keep shipping explainable work in public.")}</div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const card = document.getElementById('holoCard');
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = 'rotateY(' + (x * 16) + 'deg) rotateX(' + (-y * 16) + 'deg)';
    });
    card.addEventListener('mouseleave', () => { card.style.transform = 'rotateY(0deg) rotateX(0deg)'; });

    const clusters = ${JSON.stringify(safeClusters)};
    const chipsEl = document.getElementById('clusterChips');
    const panelEl = document.getElementById('clusterPanel');
    function selectCluster(idx) {
      const c = clusters[idx];
      if (!c) return;
      Array.from(chipsEl.children).forEach((el, i) => el.classList.toggle('active', i === idx));
      panelEl.innerHTML = '<strong style="color:var(--accent)">' + c.topic + '</strong><p style="font-size:13px;margin:4px 0 10px">' + c.summary + '</p>' +
        c.ideas.map((it) => '<div style="margin-top:8px;font-size:13px">• <em>' + it.hook + '</em></div>').join('');
    }
    clusters.forEach((c, idx) => {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = c.topic;
      b.onclick = () => selectCluster(idx);
      chipsEl.appendChild(b);
    });
    selectCluster(0);

    document.getElementById('envelopeBtn').onclick = () => {
      document.getElementById('letterBox').classList.toggle('open');
    };
    document.getElementById('soundBtn').onclick = () => {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + i * 0.06 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.06 + 0.35);
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.06); o.stop(ctx.currentTime + i * 0.06 + 0.4);
      });
    };
  </script>
</body>
</html>`;
}
