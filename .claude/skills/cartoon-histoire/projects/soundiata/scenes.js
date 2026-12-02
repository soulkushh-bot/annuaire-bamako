// Scènes de « Soundiata Keïta ». Chaque scène : (t, d) -> SVG.
// t = temps local de la scène (s), d = durée de la scène.
(function () {
  const C = window.Cartoon;
  const { W, H, sky, sun, hills, mudHouse, baobab, dust, rays, crowd, person, sittingKid, horse, arrow, flame, ease, easeOut, clamp, lerp, stroke, rand, f } = C;
  const PI = Math.PI;

  // Barre de fer : de (x1,y1) à (x2,y2), qui peut plier (bend en px)
  function rod(x1, y1, x2, y2, bend = 0) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    const cx = mx - dy / L * bend, cy = my + dx / L * bend;
    const d = `M${f(x1)} ${f(y1)} Q${f(cx)} ${f(cy)} ${f(x2)} ${f(y2)}`;
    return `<path d="${d}" fill="none" ${stroke(30)}/><path d="${d}" fill="none" stroke="#5d6470" stroke-width="20" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#aab3c0" stroke-width="5" stroke-linecap="round" transform="translate(-4 -4)"/>`;
  }

  function sparks(x, y, t, n = 26, seed = 9) {
    const r = rand(seed); let s = "";
    for (let i = 0; i < n; i++) {
      const life = 1.2 + r() * .8, ph = r() * life, k = ((t + ph) % life) / life;
      const a = -PI / 2 + (r() - .5) * 1.6, v = 300 + r() * 400;
      const px = x + Math.cos(a) * v * k, py = y + Math.sin(a) * v * k + 380 * k * k;
      s += `<circle cx="${f(px)}" cy="${f(py)}" r="${f(5 * (1 - k) + 1)}" fill="#ffd36b" opacity="${f(1 - k)}"/>`;
    }
    return s;
  }

  function kora(x, y, s, t) {
    return `<g transform="translate(${x} ${y}) scale(${s}) rotate(-18)">
      <path d="M0 -40 L0 -330" ${stroke(18)}/><path d="M0 -40 L0 -330" stroke="#6b3d1e" stroke-width="9"/>
      <circle cx="0" cy="40" r="80" fill="#c98d44" ${stroke(6)}/><circle cx="0" cy="40" r="28" fill="#5a3214" ${stroke(4)}/>
      ${[-12, -4, 4, 12].map((dx, i) => `<path d="M${dx} 30 L${dx * .3} -320" stroke="#f3e7c7" stroke-width="2" transform="translate(${f(Math.sin(t * 30 + i) * .8)} 0)"/>`).join("")}</g>`;
  }

  const S = {};

  // 1 — L'enfant qui rampe
  S.crawlingChild = (t, d) => {
    return sky(["#3b1d4a", "#c4502c", "#f6a54b", "#f8d58a"]) + sun(820, 640, 90, t)
      + hills(980, 50, "#8c4a2a", 2) + mudHouse(150, 1080, 260, 230) + mudHouse(880, 1060, 220, 200, { color: "#a95a2a" }) + baobab(640, 1030, .7)
      + `<rect x="-400" y="1060" width="${W + 800}" height="1300" fill="#c98a4f"/><path d="M-400 1060h${W + 800}" ${stroke(5)}/>`
      + crowd(1210, 6, t, { seed: 11, scale: .7, color: "#5a2f1a", speed: 7, bob: 10, x0: 60, width: 1000 })
      + `<ellipse cx="540" cy="1560" rx="700" ry="70" fill="#b47640"/>`
      + dust(t, 30, "#ffe3b0", 4, [0, 1150, W, 700], .6)
      + sittingKid(450, 1500, 1.75, t, { headwear: "tuft", mood: t > d * .45 ? "determined" : "sad", look: 0, seed: 1 });
  };

  // 2 — Le village se moque
  S.mockedVillage = (t, d) => {
    const point = (sd, i) => [PI + (sd < 0 ? 0.2 : -0.2) + Math.sin(t * 5 + i) * .08, 0];
    return sky(["#2c1a46", "#a8442e", "#f29a4a"]) + sun(250, 760, 70, t)
      + hills(1000, 40, "#7d4026", 7)
      + mudHouse(110, 1200, 300, 320) + mudHouse(940, 1190, 300, 300, { color: "#a95a2a" }) + mudHouse(540, 1080, 220, 180, { color: "#9c512a" })
      + `<rect x="-400" y="1180" width="${W + 800}" height="1200" fill="#c48650"/><path d="M-400 1180h${W + 800}" ${stroke(5)}/>`
      // Femmes moqueuses devant les cases
      + person(150, 1290, .82, t, { robe: "url(#ochre)", sleeve: "#c9792e", headwear: "wrap", wrapColor: "#2f6b4f", mood: "laugh", armR: [-.3 + Math.sin(t * 6) * .1, -.2], seed: 2 })
      + person(930, 1290, .82, t, { robe: "#8e2f3a", headwear: "wrap", wrapColor: "#e2b13c", mood: "laugh", flip: true, armR: [-.25 + Math.sin(t * 5) * .1, -.2], seed: 3 })
      + crowd(1260, 5, t, { seed: 3, scale: .55, color: "#4b2616", speed: 6, bob: 8, x0: 300, width: 480 })
      // Sogolon et l'enfant
      + person(430, 1690, 1.25, t, { robe: "url(#ochre)", sleeve: "#c9792e", headwear: "wrap", wrapColor: "#6b2c1a", mood: "sad", hunch: true, necklace: true, armR: [PI * .2, .6], seed: 4, tilt: 8 })
      + sittingKid(610, 1700, 1.15, t, { headwear: "tuft", mood: "sad", look: -1, seed: 5 })
      + dust(t, 24, "#ffe3b0", 8, [0, 1200, W, 700], .5);
  };

  // 3 — La barre de fer
  S.ironRod = (t, d) => {
    const k = easeOut(t / (d * .7));
    const rx = lerp(-260, 120, k);
    return sky(["#1d1230", "#5a2a3a", "#b4532e"])
      + `<rect x="-400" y="1150" width="${W + 800}" height="1300" fill="#7a4a2f"/><path d="M-400 1150h${W + 800}" ${stroke(5)}/>`
      + `<circle cx="120" cy="1080" r="330" fill="url(#fireG)" opacity="${f(.55 + .1 * Math.sin(t * 9))}"/>`
      + mudHouse(120, 1160, 280, 260, { color: "#6e3a22", door: false })
      + flame(120, 1150, 1.1, t, 1) + sparks(120, 1060, t)
      + crowd(1250, 9, t, { seed: 21, scale: .75, color: "#2a160d", speed: 2, bob: 3 })
      // Les forgerons portent la barre
      + person(rx + 120, 1620, 1.0, t, { robe: "#5a3a26", legs: true, beard: true, mood: "determined", headwear: "white", armR: [.25, -.15], armL: [.15, .1], seed: 6 })
      + person(rx + 430, 1640, 1.0, t, { robe: "#4a2f20", legs: true, mood: "determined", armR: [.25, -.15], armL: [.15, .1], seed: 7 })
      + rod(rx - 60, 1330, rx + 640, 1300, 6)
      + sittingKid(830, 1720, 1.0, t, { headwear: "tuft", mood: "determined", look: -1, seed: 8 });
  };

  // 4 — Il se lève
  S.standsUp = (t, d) => {
    const up = easeOut((t - .4) / 1.6);
    const bend = 140 * ease((t - .3) / 1.4);
    const sc = lerp(.55, 1.15, up);
    return sky(["#2a1238", "#d1562b", "#ffc66b"])
      + rays(540, 900, t, "#fff0b0", 16, 1700, .18 + .25 * up, .12)
      + `<circle cx="540" cy="880" r="${f(260 + 120 * up)}" fill="url(#sunG)" opacity="${f(.5 + .4 * up)}"/>`
      + `<rect x="-400" y="1350" width="${W + 800}" height="1200" fill="#b06f3c"/><path d="M-400 1350h${W + 800}" ${stroke(5)}/>`
      + crowd(1400, 7, t, { seed: 31, scale: .9, color: "#3a1d10", speed: 1.5, bob: 3, arms: true })
      + person(540, 1640, sc, t, { kid: true, robe: "url(#indigo)", headwear: "tuft", mood: up > .5 ? "proud" : "determined", look: 0, seed: 9,
          armR: [-PI * .3, -.2], armL: [-PI * .15, -.35],
          hold: h1 => rod(h1[0] + 4, 10, h1[0] - 6, h1[1] - 190, bend) })
      + crowd(1900, 6, t, { seed: 32, scale: 1.6, color: "#160b06", speed: 1, bob: 2 })
      + dust(t, 40, "#fff0c0", 12, [0, 900, W, 900], 1.4);
  };

  // 5 — Le roi sorcier
  S.sorcererKing = (t, d) => {
    const pulse = .5 + .5 * Math.sin(t * 3);
    return `<rect x="-400" y="-400" width="${W + 800}" height="${H + 800}" fill="#1a1016"/>`
      // fenêtre en arc : ciel rouge et villages en feu
      + `<g><clipPath id="win"><path d="M300 1150 V600 Q540 330 780 600 V1150Z"/></clipPath>
        <g clip-path="url(#win)">${sky(["#3a0a0a", "#b3261e", "#ff7b2e"])}${hills(1000, 40, "#3a1410", 4, false)}
        ${flame(380, 1010, .5, t, 1)}${flame(560, 990, .7, t, 2)}${flame(720, 1020, .45, t, 3)}</g>
        <path d="M300 1150 V600 Q540 330 780 600 V1150Z" fill="none" ${stroke(14)}/></g>`
      + `<path d="M-400 1500 H${W + 400} V2400 H-400Z" fill="#2a1a20"/><path d="M-400 1500 H${W + 400}" ${stroke(6)}/>`
      // trône
      + `<path d="M330 1560 V1000 Q540 900 750 1000 V1560Z" fill="#3b2a2a" ${stroke(7)}/>`
      + [360, 720].map(x => `<circle cx="${x}" cy="1010" r="34" fill="#e8dcc0" ${stroke(5)}/>`).join("")
      + `<circle cx="540" cy="1150" r="${f(330 + 40 * pulse)}" fill="url(#magicG)" opacity="${f(.45 + .25 * pulse)}"/>`
      + person(540, 1640, 1.45, t, { robe: "#151218", sleeve: "#151218", headwear: "helmet", beard: true, mood: "angry", seed: 10, belt: "#7a2bd1",
          armL: [PI * .75, -.6], armR: [PI * .25, .6] })
      + [[-60, 1215], [0, 1245], [60, 1215]].map(([dx, y], i) => `<circle cx="${540 + dx}" cy="${y}" r="16" fill="#c28bff" opacity="${f(.6 + .4 * Math.sin(t * 5 + i))}" filter="url(#glow)"/><circle cx="${540 + dx}" cy="${y}" r="10" fill="#efe0ff"/>`).join("")
      + dust(t, 50, "#b981ff", 14, [100, 700, 880, 1000], 1.2);
  };

  // 6 — L'armée à Kirina
  S.armyKirina = (t, d) => {
    let riders = "";
    for (let i = 0; i < 9; i++) {
      const x = ((i * 190 + t * 160) % 1900) - 400, y = 1270 + (i % 3) * 22;
      riders += horse(x, y, .55, t, "#2b130b", i) + `<g transform="translate(${f(x + 8)} ${f(y - 165 + Math.sin(t * 9 + i) * 4)}) scale(.55)"><path d="M-30 0 L-20 -110 Q0 -125 20 -110 L30 0Z" fill="#2b130b"/><circle cx="0" cy="-140" r="26" fill="#2b130b"/><path d="M10 -100 l50 -170" stroke="#2b130b" stroke-width="7"/><path d="M60 -270 l50 18 l-48 22z" fill="#b3261e"/></g>`;
    }
    const hx = lerp(380, 600, ease(t / d));
    return sky(["#4a1f3d", "#e0632b", "#ffc35c", "#ffe2a0"]) + sun(560, 980, 210, t)
      + hills(1150, 40, "#7a3d25", 12, false) + hills(1250, 30, "#5c2c1a", 13)
      + riders
      + `<path d="M-400 1330 Q540 1300 ${W + 400} 1330 V2400 H-400Z" fill="#3d1d10"/>`
      + `<ellipse cx="${f(hx - 300)}" cy="1640" rx="420" ry="120" fill="#c8915a" opacity=".55" filter="url(#softglow)"/>`
      // Héros au premier plan, plus grand, en contre-jour
      + horse(hx, 1760, 1.45, t, "#140905", 0)
      + `<g transform="translate(${f(hx + 30)} ${f(1760 - 430 + Math.sin(t * 9) * 8)}) scale(1.45)">
          <path d="M-38 0 L-26 -130 Q0 -146 26 -130 L38 0Z" fill="#140905"/><circle cx="0" cy="-168" r="32" fill="#140905"/>
          <path d="M-32 -190 Q0 -240 32 -190Z" fill="#b3261e"/>
          <path d="M20 -120 l120 -150" stroke="#140905" stroke-width="14" stroke-linecap="round"/></g>`
      + dust(t, 60, "#ffd8a0", 15, [0, 1300, W, 600], 3);
  };

  // 7 — La flèche
  S.arrow = (t, d) => {
    const hit = d * .5, k = clamp(t / hit);
    const ax = lerp(-150, 720, easeOut(k * .8 + k * .2)), ay = lerp(1300, 1140, k);
    const after = Math.max(0, t - hit);
    const fade = clamp(1 - after / 2.2);
    let shards = "";
    if (after > 0) {
      const r = rand(77);
      for (let i = 0; i < 40; i++) {
        const a = r() * PI * 2, v = 200 + r() * 700, dd = after * v;
        shards += `<path d="M${f(760 + Math.cos(a) * dd)} ${f(1160 + Math.sin(a) * dd + after * after * 120)} l14 -22 l12 20z" fill="${i % 2 ? "#c28bff" : "#fff2c4"}" opacity="${f(clamp(1 - after / 2))}"/>`;
      }
    }
    const flash = after > 0 ? clamp(1 - after / .5) : 0;
    return `<rect x="-400" y="-400" width="${W + 800}" height="${H + 800}" fill="#140b1e"/>`
      + rays(760, 1160, t, "#7d3fd0", 12, 1600, .18, -.05)
      + `<g opacity="${f(fade)}">
          <circle cx="760" cy="1160" r="${f(360 * fade)}" fill="url(#magicG)" opacity=".6"/>
          ${person(780, 1700, 1.5, t, { robe: "#151218", sleeve: "#151218", headwear: "helmet", beard: true, mood: after > 0 ? "shock" : "angry", seed: 10, flip: true, armL: [PI * .8, -.5], armR: [PI * .2, .5] })}</g>`
      + (after > 0 ? `<circle cx="760" cy="1160" r="${f(900 * (1 - fade) + 100)}" fill="none" stroke="#e9d2ff" stroke-width="${f(30 * fade)}" opacity="${f(fade)}"/>` : "")
      + (t < hit + .05 ? arrow(ax, ay, -.18, 320) : "")
      + `<g transform="translate(${f(lerp(-150, 720, k) - 120)} ${f(lerp(1300, 1140, k) + 38)})" opacity="${t < hit ? 1 : 0}"><circle r="14" fill="#fff" ${stroke(4)}/></g>`
      + shards + dust(t, 40, "#c9a2ff", 17, [0, 600, W, 1200], .8)
      + `<rect x="-400" y="-400" width="${W + 800}" height="${H + 800}" fill="#fff" opacity="${f(flash * .85)}"/>`;
  };

  // 8 — Mansa
  S.mansa = (t, d) => {
    let people = "";
    const r = rand(88);
    for (let i = 0; i < 160; i++) {
      const x = r() * (W + 400) - 200, y = 1500 + r() * 420, sc = .12 + (y - 1500) / 420 * .14;
      people += `<g transform="translate(${f(x)} ${f(y + Math.sin(t * 4 + i) * 3)}) scale(${f(sc)})"><path d="M-40 0 L-25 -130 Q0 -140 25 -130 L40 0Z" fill="#3a1a10"/><circle cy="-160" r="28" fill="#3a1a10"/>${i % 4 === 0 ? `<path d="M20 -110 l40 ${f(-60 + Math.sin(t * 8 + i) * 25)}" stroke="#3a1a10" stroke-width="14" stroke-linecap="round"/>` : ""}</g>`;
    }
    return sky(["#2a1a4a", "#b2452f", "#f39a45", "#fbd389"]) + sun(840, 980, 120, t)
      + hills(1250, 50, "#8a4c2c", 21, false)
      + mudHouse(120, 1420, 180, 160, { color: "#8f4d28" }) + mudHouse(930, 1430, 200, 170, { color: "#8f4d28" }) + baobab(320, 1400, .5, "#4a2a18")
      + `<rect x="-400" y="1420" width="${W + 800}" height="1000" fill="#a86a3c"/>`
      + people
      // colline du roi
      + `<path d="M-400 1260 Q200 1100 700 1180 Q900 1220 ${W + 400} 1300 V900 H-400Z" fill="none"/>`
      + `<path d="M-300 1600 C-50 1330 150 1270 540 1275 C850 1280 1000 1380 1300 1600Z" fill="#6b3a1f" ${stroke(6)}/>`
      + person(420, 1260, .95, t, { robe: "url(#bogolan)", sleeve: "#2c3f7a", headwear: "cap", beard: true, mood: "proud", necklace: true, belt: "#e2b13c", seed: 12,
          armR: [-PI * .1, -.9], armL: [PI * .62, -.2],
          hold: h => rod(h[0], h[1] - 240, h[0], h[1] + 240, 0) })
      + person(660, 1290, .78, t, { robe: "#f1ebdd", sleeve: "#f1ebdd", headwear: "white", beard: "long", beardColor: "#f4f1ea", old: true, mood: "proud", seed: 13,
          armL: [PI * .45, -.9], armR: [PI * .3, -1.2 + Math.sin(t * 8) * .1],
          hold: (a, b) => kora((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 30, .75, t) })
      + dust(t, 30, "#ffe6b0", 19, [0, 1000, W, 900], .5);
  };

  window.SCENES = S;
})();
