/**
 * Decorative header scene. Purely visual (aria-hidden); state comes from
 * html[data-net="online|offline"] so CSS drives every transition and
 * prefers-reduced-motion can disable them globally.
 */
const STARS = (() => {
  // Deterministic pseudo-random layout so renders are stable.
  let s = 7;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: 34 }, (_, i) => ({ x: Math.round(rnd() * 1440), y: Math.round(4 + rnd() * 40), r: rnd() > 0.8 ? 1.6 : 1, d: (i % 7) * 0.45 }));
})();

const BAT = 'M0 0c-2-3-6-4-10-3 2 1 3 2 3 4-2-1-5-1-7 0 3 1 5 3 5 5 2-2 5-3 9-3 4 0 7 1 9 3 0-2 2-4 5-5-2-1-5-1-7 0 0-2 1-3 3-4-4-1-8 0-10 3z';

export function NightSky() {
  return (
    <svg className="sky" viewBox="0 0 1440 72" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <g className="sky-stars">
        {STARS.map((st, i) => (
          <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#F5F2E9" style={{ animationDelay: `${st.d}s` }} />
        ))}
      </g>
      <circle className="sky-sun" cx="780" cy="58" r="18" fill="#F2B85B" />
      <g className="sky-moon">
        <circle cx="780" cy="24" r="12" fill="#F5F2E9" />
        <circle cx="786" cy="20" r="10" fill="#05080C" />
      </g>
      <g className="sky-bats">
        <g className="bat"><path d={BAT} fill="#0A0F14" transform="translate(0 26)" /></g>
        <g className="bat bat-2"><path d={BAT} fill="#0A0F14" transform="translate(-60 38) scale(.75)" /></g>
        <g className="bat bat-3"><path d={BAT} fill="#0A0F14" transform="translate(-110 18) scale(.6)" /></g>
      </g>
      {/* Event-site skyline: stage truss, tents, light tower */}
      <path
        className="sky-skyline"
        fill="#0A0F14"
        d="M0 68h1440v4H0zM240 68V52h150v16h-8V57H248v11zM246 52l10-6h118l10 6zM500 68l44-20 44 20zM580 68l32-14 32 14zM904 68V36h5v32zM894 31h25v7h-25zM640 68l26-12 26 12z"
      />
      <g className="sky-pumpkin" transform="translate(980 60)">
        <ellipse rx="9" ry="7" fill="#0A0F14" />
        <rect x="-1.5" y="-10" width="3" height="4" fill="#0A0F14" />
        <path className="pumpkin-face" d="M-6-3l3-3 3 3zM1-3l3-3 3 3zM-6 3q6 4 12 0l-2 2-2-1-2 1-2-1-2 1z" fill="#F2B85B" />
      </g>
    </svg>
  );
}
