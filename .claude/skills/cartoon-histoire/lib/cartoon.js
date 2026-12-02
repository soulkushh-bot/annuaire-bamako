// Bibliothèque de dessin cartoon en SVG, animée par le temps.
// Chaque fonction renvoie une chaîne SVG. Toutes les animations dépendent
// uniquement de `t` (secondes) : le rendu est déterministe, image par image.
// Canevas : 1080 x 1920 (vertical 9:16).
(function () {
  const W = 1080, H = 1920;
  const INK = "#1b100b";
  const SKIN = "#6b3b22", SKIN_SH = "#4e2915", SKIN_HI = "#8a5233";

  // ---------- outils ----------
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = k => (k = clamp(k), k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const easeOut = k => 1 - Math.pow(1 - clamp(k), 3);
  const easeIn = k => Math.pow(clamp(k), 3);
  function rand(seed) { // pseudo-aléatoire déterministe
    let s = seed * 9301 + 49297;
    return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  }
  const f = n => Math.round(n * 10) / 10; // arrondi pour des chaînes courtes
  const P = pts => pts.map((p, i) => (i ? "L" : "M") + f(p[0]) + " " + f(p[1])).join(" ");
  const stroke = (w = 5) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

  // Courbe lisse passant par des points (Catmull-Rom -> Bézier)
  function smooth(pts, closed = false) {
    const n = pts.length; let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    const get = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + (closed ? "Z" : "");
  }

  // ---------- définitions communes ----------
  function defs() {
    return `<defs>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
      <filter id="softglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>
      <filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter>
      <radialGradient id="sunG"><stop offset="0" stop-color="#fff6c8"/><stop offset=".35" stop-color="#ffd36b"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient>
      <radialGradient id="fireG"><stop offset="0" stop-color="#fff3b0"/><stop offset=".4" stop-color="#ffb02e"/><stop offset="1" stop-color="#e2431b" stop-opacity="0"/></radialGradient>
      <radialGradient id="magicG"><stop offset="0" stop-color="#e9d2ff"/><stop offset=".4" stop-color="#9a4dff"/><stop offset="1" stop-color="#3b0a6b" stop-opacity="0"/></radialGradient>
      <pattern id="bogolan" width="60" height="60" patternUnits="userSpaceOnUse">
        <rect width="60" height="60" fill="#2c3f7a"/>
        <path d="M0 15h60M0 45h60" stroke="#e9dcc0" stroke-width="5" stroke-dasharray="10 8"/>
        <path d="M15 22l8 8-8 8-8-8z" fill="#e9dcc0"/><circle cx="45" cy="30" r="5" fill="#e9dcc0"/>
      </pattern>
      <pattern id="indigo" width="40" height="40" patternUnits="userSpaceOnUse">
        <rect width="40" height="40" fill="#34477e"/><path d="M0 40L40 0" stroke="#2a3866" stroke-width="6"/>
      </pattern>
      <pattern id="ochre" width="50" height="50" patternUnits="userSpaceOnUse">
        <rect width="50" height="50" fill="#c9792e"/><circle cx="12" cy="12" r="5" fill="#8d4a1a"/><circle cx="37" cy="37" r="5" fill="#8d4a1a"/>
      </pattern>
      <pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <path d="M0 0v14" stroke="${INK}" stroke-width="3" opacity=".35"/>
      </pattern>
    </defs>`;
  }

  // ---------- décors ----------
  function sky(stops, extra = "") {
    const id = "sky" + stops.join("").replace(/[^a-z0-9]/gi, "").slice(0, 24);
    const st = stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join("");
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${st}</linearGradient></defs>
      <rect x="-400" y="-400" width="${W + 800}" height="${H + 800}" fill="url(#${id})"/>${extra}`;
  }
  function sun(x, y, r, t = 0) {
    const p = 1 + .03 * Math.sin(t * 1.3);
    return `<circle cx="${x}" cy="${y}" r="${r * 3.2 * p}" fill="url(#sunG)" opacity=".75"/>
      <circle cx="${x}" cy="${y}" r="${r}" fill="#fff1b8"/>`;
  }
  // Collines / dunes : somme de sinus, remplies jusqu'en bas.
  function hills(y, amp, color, seed = 1, outline = true, freq = 1) {
    const r = rand(seed), ph = [r() * 6, r() * 6, r() * 6];
    const pts = [];
    for (let x = -420; x <= W + 420; x += 30) {
      pts.push([x, y + amp * (Math.sin(x / 260 * freq + ph[0]) * .6 + Math.sin(x / 110 * freq + ph[1]) * .25 + Math.sin(x / 47 + ph[2]) * .06)]);
    }
    const d = P(pts) + ` L${W + 420} ${H + 500} L-420 ${H + 500}Z`;
    return `<path d="${d}" fill="${color}" ${outline ? stroke(5) : ""}/>`;
  }
  function baobab(x, y, s = 1, color = "#3a2316") {
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <path d="M-55 0 C-50 -120 -60 -200 -45 -260 L45 -260 C60 -200 50 -120 60 0Z" fill="${color}" ${stroke(6)}/>
      <path d="M-40 -250 C-90 -300 -150 -300 -180 -350 M-20 -255 C-30 -330 -60 -370 -50 -420 M15 -255 C30 -330 70 -360 60 -430 M40 -250 C100 -290 150 -300 190 -340" fill="none" ${stroke(22)} stroke="${color}"/>
      <path d="M-40 -250 C-90 -300 -150 -300 -180 -350 M-20 -255 C-30 -330 -60 -370 -50 -420 M15 -255 C30 -330 70 -360 60 -430 M40 -250 C100 -290 150 -300 190 -340" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round"/>
      ${[[-180, -350], [-50, -420], [60, -430], [190, -340]].map(([a, b]) => `<ellipse cx="${a}" cy="${b}" rx="55" ry="30" fill="#4d5a2a" ${stroke(4)}/>`).join("")}
    </g>`;
  }
  // Case en banco, style soudano-sahélien (pointes de bois "toron", créneaux).
  function mudHouse(x, y, w, h, o = {}) {
    const c = o.color || "#b7652f", sh = o.shade || "#8c4520";
    let tor = "";
    for (let i = 1; i < 4; i++) for (let k = 0; k < 2; k++) {
      const yy = y - h * (0.25 + 0.25 * k) - 10, xx = x - w / 2 + w * i / 4;
      tor += `<path d="M${xx} ${yy}h${k ? 26 : -26}" ${stroke(7)}/>`;
    }
    const pin = [];
    for (let i = 0; i <= 4; i++) pin.push(`<path d="M${x - w / 2 + w * i / 4 - 14} ${y - h} q14 -${h * .22} 28 0z" fill="${c}" ${stroke(4)}/>`);
    const door = o.door === false ? "" : `<path d="M${x - w * .14} ${y} v-${h * .42} q${w * .14} -${w * .18} ${w * .28} 0 v${h * .42}z" fill="#24130b" ${stroke(4)}/>`;
    return `<g>${pin.join("")}
      <path d="M${x - w / 2} ${y} L${x - w / 2 + 8} ${y - h} L${x + w / 2 - 8} ${y - h} L${x + w / 2} ${y}Z" fill="${c}" ${stroke(5)}/>
      <path d="M${x + w * .18} ${y} L${x + w * .2} ${y - h} L${x + w / 2 - 8} ${y - h} L${x + w / 2} ${y}Z" fill="${sh}" opacity=".55"/>
      <path d="M${x + w * .18} ${y} L${x + w * .2} ${y - h} L${x + w / 2 - 8} ${y - h} L${x + w / 2} ${y}Z" fill="url(#hatch)"/>
      ${door}${tor}</g>`;
  }
  // Poussière / particules flottantes
  function dust(t, n = 40, color = "#ffd9a0", seed = 3, area = [0, 0, W, H], speed = 1) {
    const r = rand(seed); let s = "";
    for (let i = 0; i < n; i++) {
      const x0 = area[0] + r() * area[2], y0 = area[1] + r() * area[3], sz = 2 + r() * 6, sp = (10 + r() * 30) * speed, ph = r() * 6;
      const x = x0 + Math.sin(t * .6 + ph) * 30 + t * sp * .6, y = y0 - t * sp * .5 + Math.cos(t * .5 + ph) * 15;
      const yy = ((y - area[1]) % area[3] + area[3]) % area[3] + area[1];
      const xx = ((x - area[0]) % area[2] + area[2]) % area[2] + area[0];
      s += `<circle cx="${f(xx)}" cy="${f(yy)}" r="${f(sz)}" fill="${color}" opacity="${f(.25 + .45 * Math.abs(Math.sin(t + ph)))}"/>`;
    }
    return s;
  }
  function rays(x, y, t, color = "#ffe7a3", n = 14, len = 1500, op = .35, spin = .08) {
    let s = "";
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + t * spin, w = .07;
      s += `<path d="M${x} ${y} L${f(x + Math.cos(a - w) * len)} ${f(y + Math.sin(a - w) * len)} L${f(x + Math.cos(a + w) * len)} ${f(y + Math.sin(a + w) * len)}Z" fill="${color}"/>`;
    }
    return `<g opacity="${op}">${s}</g>`;
  }
  // Silhouettes de foule (rangée), qui bougent légèrement
  function crowd(y, n, t, o = {}) {
    const r = rand(o.seed || 5), color = o.color || "#2a160d", sc = o.scale || 1;
    let s = "";
    for (let i = 0; i < n; i++) {
      const x = (o.x0 ?? -60) + (i + r() * .6) * ((o.width || W + 120) / n);
      const h = (150 + r() * 60) * sc, bob = Math.sin(t * (o.speed || 3) + i * 1.7) * (o.bob ?? 6) * sc;
      const hw = 42 * sc, hr = 26 * sc;
      s += `<g transform="translate(${f(x)} ${f(y + bob)})">
        <path d="M${-hw} 0 L${-hw * .6} ${-h * .78} Q0 ${-h * .86} ${hw * .6} ${-h * .78} L${hw} 0Z" fill="${color}"/>
        <circle cx="0" cy="${f(-h * .78 - hr * .9)}" r="${hr}" fill="${color}"/>
        ${o.arms && i % 3 === 0 ? `<path d="M${hw * .5} ${-h * .7} l${hw * .9} ${-h * .45 + Math.sin(t * 6 + i) * 10 * sc}" stroke="${color}" stroke-width="${14 * sc}" stroke-linecap="round"/>` : ""}
      </g>`;
    }
    return s;
  }

  // ---------- personnages ----------
  // Membre articulé (bras) : épaule -> coude -> main
  function limb(x, y, a1, a2, l1, l2, w, color, hand = SKIN) {
    const ex = x + Math.cos(a1) * l1, ey = y + Math.sin(a1) * l1;
    const hx = ex + Math.cos(a1 + a2) * l2, hy = ey + Math.sin(a1 + a2) * l2;
    return {
      svg: `<path d="M${f(x)} ${f(y)} L${f(ex)} ${f(ey)} L${f(hx)} ${f(hy)}" fill="none" stroke="${INK}" stroke-width="${w + 10}" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M${f(x)} ${f(y)} L${f(ex)} ${f(ey)} L${f(hx)} ${f(hy)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="${f(hx)}" cy="${f(hy)}" r="${w * .62}" fill="${hand}" ${stroke(5)}/>`,
      hand: [hx, hy]
    };
  }

  // Visage : yeux, sourcils (humeur), bouche, rides au trait.
  function face(r, t, o = {}) {
    const mood = o.mood || "calm";
    const blinkPh = (t * (o.blinkRate || .33) + (o.seed || 0) * .37) % 1;
    const blink = blinkPh < .04 ? .1 : 1;
    const look = o.look || 0;
    const ex = r * .36, ey = -r * .06, er = r * .2;
    const brow = { calm: 0, angry: .35, sad: -.35, determined: .22, shock: -.25, proud: .05 }[mood] ?? 0;
    const eyes = [-1, 1].map(sd => `
      <ellipse cx="${f(sd * ex)}" cy="${f(ey)}" rx="${f(er * 1.05)}" ry="${f(er * (mood === "shock" ? 1.15 : .8) * blink)}" fill="#f6ead2" ${stroke(3.5)}/>
      ${blink > .5 ? `<circle cx="${f(sd * ex + look * er * .45)}" cy="${f(ey + er * .05)}" r="${f(er * .5)}" fill="${INK}"/><circle cx="${f(sd * ex + look * er * .45 + er * .18)}" cy="${f(ey - er * .2)}" r="${f(er * .14)}" fill="#fff"/>` : ""}
      <path d="M${f(sd * ex - er * 1.3)} ${f(ey - er * 1.25 - sd * brow * er * -1.2)} L${f(sd * ex + er * 1.3)} ${f(ey - er * 1.25 + sd * brow * er * -1.2)}" ${stroke(r * .11)} transform="scale(1 1)"/>`).join("");
    const mouth = {
      calm: `M${-r * .22} ${r * .5} Q0 ${r * .56} ${r * .22} ${r * .5}`,
      determined: `M${-r * .24} ${r * .52} L${r * .24} ${r * .5}`,
      angry: `M${-r * .26} ${r * .58} Q0 ${r * .44} ${r * .26} ${r * .58}`,
      sad: `M${-r * .22} ${r * .6} Q0 ${r * .46} ${r * .22} ${r * .6}`,
      proud: `M${-r * .26} ${r * .46} Q0 ${r * .62} ${r * .26} ${r * .46}`,
      laugh: `M${-r * .3} ${r * .4} Q0 ${r * .85} ${r * .3} ${r * .4}Z`,
      shock: `M${-r * .1} ${r * .5} a${r * .1} ${r * .14} 0 1 0 ${r * .2} 0 a${r * .1} ${r * .14} 0 1 0 ${-r * .2} 0`
    }[mood === "laugh" ? "laugh" : mood] || "";
    const mfill = (mood === "laugh" || mood === "shock") ? "#3a0d08" : "none";
    const wr = o.old ? `<path d="M${-r * .7} ${-r * .55} q${r * .35} -${r * .12} ${r * .7} 0 M${-r * .55} ${-r * .42} q${r * .25} -${r * .1} ${r * .5} 0 M${r * .05} ${-r * .55} q${r * .3} -${r * .12} ${r * .6} 0" fill="none" ${stroke(3)} opacity=".7"/>` : "";
    return `<g>
      <path d="M${f(-r * .1)} ${f(-r * .02)} Q${f(-r * .2)} ${f(r * .3)} ${f(-r * .02)} ${f(r * .3)} Q${f(r * .14)} ${f(r * .32)} ${f(r * .12)} ${f(r * .24)}" fill="none" ${stroke(3.5)}/>
      <path d="M${f(-r * .78)} ${f(r * .1)} l${f(r * .18)} ${f(r * .1)} M${f(-r * .8)} ${f(r * .22)} l${f(r * .18)} ${f(r * .1)} M${f(r * .62)} ${f(r * .2)} l${f(r * .18)} ${f(-r * .1)} M${f(r * .6)} ${f(r * .32)} l${f(r * .18)} ${f(-r * .1)}" ${stroke(2.5)} opacity=".55"/>
      ${wr}${eyes}
      <path d="${mouth}" fill="${mfill}" ${stroke(r * .08)}/></g>`;
  }

  function head(r, t, o = {}) {
    const skin = o.skin || SKIN;
    let hair = "", top = "";
    switch (o.headwear) {
      case "tuft": top = `<path d="M${-r * .15} ${-r * .95} q${r * .1} -${r * .45} ${r * .35} -${r * .4} q-${r * .12} ${r * .2} -${r * .05} ${r * .4}z" fill="${INK}"/>`; break;
      case "cap": top = `<path d="M${-r * .88} ${-r * .35} Q${-r * .9} ${-r * 1.25} 0 ${-r * 1.3} Q${r * .9} ${-r * 1.25} ${r * .88} ${-r * .35}Z" fill="#b3261e" ${stroke(5)}/><path d="M${-r * .9} ${-r * .38} Q0 ${-r * .52} ${r * .9} ${-r * .38}" fill="none" stroke="#f2c14e" stroke-width="${r * .12}"/>`; break;
      case "helmet": top = `<path d="M${-r * 1.02} ${-r * .15} Q${-r * 1.05} ${-r * 1.35} 0 ${-r * 1.4} Q${r * 1.05} ${-r * 1.35} ${r * 1.02} ${-r * .15} L${r * .8} ${-r * .3} L${-r * .8} ${-r * .3}Z" fill="#2b2b31" ${stroke(6)}/>
          <path d="M${-r * .95} ${-r * 1.0} q-${r * .6} -${r * .35} -${r * .55} -${r * 1.1} q${r * .3} ${r * .6} ${r * .75} ${r * .7}z M${r * .95} ${-r * 1.0} q${r * .6} -${r * .35} ${r * .55} -${r * 1.1} q-${r * .3} ${r * .6} -${r * .75} ${r * .7}z" fill="#e8dcc0" ${stroke(5)}/>
          <circle cx="0" cy="${-r * .85}" r="${r * .2}" fill="#e8dcc0" ${stroke(4)}/><circle cx="${-r * .07}" cy="${-r * .87}" r="${r * .05}" fill="${INK}"/><circle cx="${r * .07}" cy="${-r * .87}" r="${r * .05}" fill="${INK}"/>`; break;
      case "wrap": top = `<path d="M${-r * .92} ${-r * .2} Q${-r * 1.0} ${-r * 1.25} ${r * .1} ${-r * 1.2} Q${r * 1.05} ${-r * 1.1} ${r * .92} ${-r * .2} Q0 ${-r * .55} ${-r * .92} ${-r * .2}Z" fill="${o.wrapColor || "#d4a13a"}" ${stroke(5)}/>`; break;
      case "white": top = `<path d="M${-r * .95} ${-r * .3} Q${-r * .9} ${-r * 1.15} 0 ${-r * 1.15} Q${r * .9} ${-r * 1.15} ${r * .95} ${-r * .3}Z" fill="#f1ebdd" ${stroke(5)}/>`; break;
    }
    if (o.beard) hair = `<path d="M${-r * .78} ${r * .1} Q${-r * .75} ${r * (o.beard === "long" ? 1.6 : 1.05)} 0 ${r * (o.beard === "long" ? 1.9 : 1.18)} Q${r * .75} ${r * (o.beard === "long" ? 1.6 : 1.05)} ${r * .78} ${r * .1} Q${r * .4} ${r * .7} 0 ${r * .68} Q${-r * .4} ${r * .7} ${-r * .78} ${r * .1}Z" fill="${o.beardColor || "#1d120c"}" ${stroke(4)}/>`;
    return `<g>
      <ellipse cx="${-r * .98}" cy="${r * .05}" rx="${r * .16}" ry="${r * .24}" fill="${skin}" ${stroke(4)}/>
      <ellipse cx="${r * .98}" cy="${r * .05}" rx="${r * .16}" ry="${r * .24}" fill="${skin}" ${stroke(4)}/>
      <ellipse cx="0" cy="0" rx="${r}" ry="${r * 1.1}" fill="${skin}" ${stroke(6)}/>
      <path d="M${r * .25} ${-r * 1.0} Q${r * 1.05} ${-r * .6} ${r * .85} ${r * .5} Q${r * .7} ${r * .95} ${r * .2} ${r * 1.08} Q${r * .7} ${r * .3} ${r * .25} ${-r * 1.0}Z" fill="${SKIN_SH}" opacity=".45"/>
      ${face(r, t, o)}${hair}${top}</g>`;
  }

  // Personnage debout. Coordonnées locales : pieds en (0,0), hauteur ~ 420 * s.
  // o: { robe, trim, headwear, beard, mood, kid, hunch, armL:[a1,a2], armR:[a1,a2], hold, necklace, flip }
  function person(x, y, s, t, o = {}) {
    const kid = !!o.kid;
    const br = Math.sin(t * 2.1 + (o.seed || 0)) * 3; // respiration
    const hr = kid ? 52 : 44;
    const bodyH = kid ? 190 : 300, sw = kid ? 46 : 62, hem = kid ? 58 : 92;
    const top = -bodyH - 40;
    const hunchX = o.hunch ? 22 : 0;
    const robe = o.robe || "url(#indigo)";
    let legs = "";
    if (kid || o.legs) legs = `<path d="M-26 ${-40} v38 M26 -40 v38" ${stroke(26)}/><path d="M-26 ${-40} v38 M26 -40 v38" stroke="${SKIN}" stroke-width="16" stroke-linecap="round"/>`;
    const feet = `<ellipse cx="-28" cy="0" rx="24" ry="11" fill="${kid ? SKIN : "#3a2416"}" ${stroke(4)}/><ellipse cx="28" cy="0" rx="24" ry="11" fill="${kid ? SKIN : "#3a2416"}" ${stroke(4)}/>`;
    const body = `<path d="M${-sw + hunchX} ${top + br} Q${-sw - 20} ${top + 120} ${-hem} -36 L${hem} -36 Q${sw + 20} ${top + 120} ${sw + hunchX} ${top + br} Q${hunchX} ${top - 18 + br} ${-sw + hunchX} ${top + br}Z" fill="${robe}" ${stroke(6)}/>
      <path d="M${sw * .3 + hunchX} ${top + 10} Q${sw + 10} ${top + 140} ${hem * .8} -36 L${hem} -36 Q${sw + 20} ${top + 120} ${sw + hunchX} ${top + br}Z" fill="#000" opacity=".22"/>
      ${o.trim ? `<path d="M${-hem + 6} -52 L${hem - 6} -52" stroke="${o.trim}" stroke-width="14"/>` : ""}
      ${o.belt ? `<path d="M${-sw - 8} ${top + bodyH * .45} Q0 ${top + bodyH * .5} ${sw + 8} ${top + bodyH * .45}" fill="none" stroke="${o.belt}" stroke-width="16" ${""}/>` : ""}`;
    const neck = `<rect x="-14" y="${top - 26 + br}" width="28" height="34" fill="${SKIN}" ${stroke(4)}/>`;
    const necklace = o.necklace ? `<path d="M-34 ${top + 6 + br} Q0 ${top + 48 + br} 34 ${top + 6 + br}" fill="none" stroke="#f1e6c8" stroke-width="9" stroke-dasharray="7 6"/>` : "";
    const sh = top + 22 + br;
    const aL = o.armL || [Math.PI * .62, -.3], aR = o.armR || [Math.PI * .38, .3];
    const sleeve = o.sleeve || (o.robe && o.robe.startsWith("#") ? o.robe : "#2f4277");
    const la = limb(-sw + 10 + hunchX, sh, aL[0], aL[1], kid ? 70 : 105, kid ? 62 : 95, kid ? 22 : 28, sleeve);
    const ra = limb(sw - 10 + hunchX, sh, aR[0], aR[1], kid ? 70 : 105, kid ? 62 : 95, kid ? 22 : 28, sleeve);
    const hx = hunchX + (o.hunch ? 18 : 0), hy = top - 26 - hr * 1.05 + br + (o.hunch ? 18 : 0);
    const hd = `<g transform="translate(${hx} ${hy}) rotate(${o.tilt || 0})">${head(hr, t, o)}</g>`;
    const hump = o.hunch ? `<path d="M${-sw + 4} ${top + 30} q-30 -70 30 -86 q40 -8 52 30" fill="${robe}" ${stroke(6)}/>` : "";
    const held = o.hold ? o.hold(ra.hand, la.hand) : "";
    const back = o.holdBehind ? held : "";
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${o.flip ? -s : s} ${s})">
      <ellipse cx="0" cy="4" rx="${hem + 30}" ry="16" fill="#000" opacity=".25"/>
      ${back}${legs}${feet}${o.armsBehind ? la.svg + ra.svg : ""}${hump}${body}${neck}${necklace}${hd}${o.armsBehind ? "" : la.svg + ra.svg}${o.holdBehind ? "" : held}
    </g>`;
  }

  // Enfant assis par terre (jambes devant), coordonnées locales : bassin en (0,0)
  function sittingKid(x, y, s, t, o = {}) {
    const br = Math.sin(t * 2) * 2.5;
    const legs = `<path d="M-10 0 L110 18 L150 16" fill="none" ${stroke(36)}/><path d="M-10 0 L110 18 L150 16" fill="none" stroke="${SKIN}" stroke-width="24" stroke-linecap="round"/>
      <path d="M10 -6 L95 -40 L150 -10" fill="none" ${stroke(36)}/><path d="M10 -6 L95 -40 L150 -10" fill="none" stroke="${SKIN}" stroke-width="24" stroke-linecap="round"/>
      <ellipse cx="158" cy="12" rx="18" ry="22" fill="${SKIN}" ${stroke(4)}/><ellipse cx="156" cy="-12" rx="18" ry="22" fill="${SKIN}" ${stroke(4)}/>`;
    const body = `<path d="M-60 10 Q-70 -110 -40 -170 Q0 -190 40 -170 Q70 -110 60 10Z" fill="url(#indigo)" ${stroke(6)}/>`;
    const la = limb(-36, -150 + br, Math.PI * .58, -.5, 70, 60, 22, "#2f4277");
    const ra = limb(36, -150 + br, Math.PI * .3, .7, 70, 60, 22, "#2f4277");
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <ellipse cx="50" cy="20" rx="150" ry="22" fill="#000" opacity=".25"/>
      ${legs}${body}${la.svg}${ra.svg}
      <rect x="-14" y="${-196 + br}" width="28" height="34" fill="${SKIN}" ${stroke(4)}/>
      <g transform="translate(0 ${-250 + br})">${head(56, t, { ...o, kid: true })}</g></g>`;
  }

  // Cheval en silhouette (pour les plans de bataille)
  // Cheval en silhouette, de profil vers la droite. Sabots en y=0, garrot vers y=-300.
  // Proportions vérifiées : pattes ≈ hauteur du corps, long cou, tête allongée
  // (1re version ratée : pattes courtes + corps fin = « chèvre »).
  function horse(x, y, s, t, color = "#1b0f0a", gallop = 0) {
    const g = Math.sin(t * 9 + gallop);
    const leg = (lx, ly, a, b) => {
      const kx = lx + Math.sin(a) * 70, ky = ly + Math.cos(a) * 70;
      const fx = kx + Math.sin(a + b) * 75, fy = ky + Math.cos(a + b) * 75;
      return `<path d="M${lx} ${ly} L${f(kx)} ${f(ky)} L${f(fx)} ${f(fy)}" fill="none" stroke="${color}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`;
    };
    const bob = Math.abs(g) * -12;
    return `<g transform="translate(${x} ${y + bob}) scale(${s})">
      ${leg(-125, -150, .5 * g, -.6 * Math.max(0, g))}${leg(-95, -150, -.5 * g, -.6 * Math.max(0, -g))}
      ${leg(95, -150, -.55 * g, .6 * Math.max(0, g))}${leg(125, -150, .55 * g, .6 * Math.max(0, -g))}
      <path d="${smooth([[-165, -210], [-140, -285], [-40, -300], [80, -295], [150, -300], [190, -350], [225, -425], [262, -430], [300, -360], [290, -345], [245, -365], [215, -300], [180, -210], [120, -160], [-100, -155], [-160, -175]], true)}" fill="${color}"/>
      <path d="M-160 -270 Q-230 -250 ${f(-250 + g * 10)} -140 Q-215 -210 -158 -225Z" fill="${color}"/>
      <path d="M215 -420 Q170 -380 150 -300 L175 -300 Q195 -370 230 -400Z" fill="${color}"/>
      <path d="M240 -428 l8 -30 l14 28z" fill="${color}"/></g>`;
  }

  // Flèche
  function arrow(x, y, a, len = 300, glow = true) {
    const c = Math.cos(a), sn = Math.sin(a);
    const tx = x + c * len / 2, ty = y + sn * len / 2, bx = x - c * len / 2, by = y - sn * len / 2;
    const px = -sn, py = c;
    return `<g>${glow ? `<path d="M${f(bx)} ${f(by)} L${f(tx)} ${f(ty)}" stroke="#fff4c2" stroke-width="40" stroke-linecap="round" opacity=".35" filter="url(#glow)"/>` : ""}
      <path d="M${f(bx)} ${f(by)} L${f(tx)} ${f(ty)}" ${stroke(14)}/><path d="M${f(bx)} ${f(by)} L${f(tx)} ${f(ty)}" stroke="#a7743c" stroke-width="7" stroke-linecap="round"/>
      <path d="M${f(tx + c * 40)} ${f(ty + sn * 40)} L${f(tx + px * 18)} ${f(ty + py * 18)} L${f(tx - px * 18)} ${f(ty - py * 18)}Z" fill="#f8f2e4" ${stroke(4)}/>
      <path d="M${f(bx)} ${f(by)} l${f(-c * 50 + px * 26)} ${f(-sn * 50 + py * 26)} l${f(c * 30)} ${f(sn * 30)}Z M${f(bx)} ${f(by)} l${f(-c * 50 - px * 26)} ${f(-sn * 50 - py * 26)} l${f(c * 30)} ${f(sn * 30)}Z" fill="#c33" ${stroke(3)}/></g>`;
  }

  // Flammes animées
  function flame(x, y, s, t, seed = 0) {
    const k = Math.sin(t * 11 + seed) * .12, k2 = Math.sin(t * 7 + seed * 2) * .15;
    return `<g transform="translate(${x} ${y}) scale(${s} ${s * (1 + k)})">
      <circle cx="0" cy="-60" r="120" fill="url(#fireG)" opacity=".6"/>
      <path d="M-50 0 Q-70 -70 -20 -110 Q${-10 + k2 * 60} -150 ${10 + k2 * 50} -190 Q30 -120 50 -100 Q70 -50 50 0Z" fill="#f2702a" ${stroke(4)}/>
      <path d="M-25 0 Q-35 -50 0 -80 Q${10 + k2 * 40} -110 15 -130 Q25 -70 30 0Z" fill="#ffd25c"/></g>`;
  }

  window.Cartoon = { W, H, INK, SKIN, lerp, clamp, ease, easeOut, easeIn, rand, f, P, smooth, stroke, defs,
    sky, sun, hills, baobab, mudHouse, dust, rays, crowd, limb, face, head, person, sittingKid, horse, arrow, flame };
})();
