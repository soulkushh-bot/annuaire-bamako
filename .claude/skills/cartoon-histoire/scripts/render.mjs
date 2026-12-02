#!/usr/bin/env node
// Rendu image par image avec Chromium (Playwright) -> ffmpeg.
//
//   node render.mjs <projet> <build> --preview 1.5,8,20   -> PNG de contrôle
//   node render.mjs <projet> <build> [--fps 30] [--workers 3]  -> build/video.mp4
//
// Le projet contient scenes.js ; build contient timeline.json, voice.wav, music.wav.
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// `import "playwright"` échoue en ESM quand Playwright est installé globalement :
// require() suit NODE_PATH / les dossiers globaux, import non.
const { chromium } = createRequire(import.meta.url)("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const [project, build] = process.argv.slice(2, 4).map(p => path.resolve(p));
const arg = (name, def) => { const i = process.argv.indexOf("--" + name); return i > 0 ? process.argv[i + 1] : def; };
const fps = +arg("fps", 30), workers = +arg("workers", 3), preview = arg("preview", null);

const tl = JSON.parse(fs.readFileSync(path.join(build, "timeline.json"), "utf8"));
const html = fs.readFileSync(path.join(here, "stage.html"), "utf8")
  .replace("/*__LIB__*/", () => fs.readFileSync(path.join(here, "../lib/cartoon.js"), "utf8"))
  .replace("/*__SCENES__*/", () => fs.readFileSync(path.join(project, "scenes.js"), "utf8"))
  .replace("/*__TIMELINE__*/null", () => JSON.stringify(tl));

async function newPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  return { page, errors };
}

async function renderRange(browser, from, to, out) {
  const { page, errors } = await newPage(browser);
  const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = from; i < to; i++) {
    await page.evaluate(t => window.renderAt(t), i / fps);
    if (errors.length) throw new Error(`Erreur JS à t=${(i / fps).toFixed(2)} s : ${errors[0]}`);
    const buf = await page.screenshot({ type: "jpeg", quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  await new Promise((res, rej) => ff.on("close", c => c ? rej(new Error("ffmpeg " + c)) : res()));
  await page.close();
}

const browser = await chromium.launch();
try {
  if (preview) {
    const { page, errors } = await newPage(browser);
    fs.mkdirSync(path.join(build, "preview"), { recursive: true });
    for (const s of preview.split(",")) {
      const t = +s;
      await page.evaluate(t => window.renderAt(t), t);
      if (errors.length) throw new Error(`Erreur JS à t=${t} : ${errors[0]}`);
      const file = path.join(build, "preview", `t${t.toFixed(1).padStart(5, "0")}.png`);
      await page.screenshot({ path: file });
      console.log(file);
    }
  } else {
    const total = Math.ceil(tl.total * fps);
    const chunk = Math.ceil(total / workers);
    const parts = [];
    const t0 = Date.now();
    await Promise.all(Array.from({ length: workers }, (_, w) => {
      const out = path.join(build, `part${w}.mp4`); parts.push(out);
      return renderRange(browser, w * chunk, Math.min(total, (w + 1) * chunk), out);
    }));
    console.log(`${total} images en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    fs.writeFileSync(path.join(build, "parts.txt"), parts.map(p => `file '${p}'`).join("\n"));
    execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", path.join(build, "parts.txt"), "-c", "copy", path.join(build, "silent.mp4")]);
    // Mixage : voix devant, musique dessous qui baisse quand la voix parle (sidechain).
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", path.join(build, "silent.mp4"), "-i", path.join(build, "voice.wav"), "-i", path.join(build, "music.wav"),
      "-filter_complex",
      "[2]volume=0.55[m];[1]asplit[v1][v2];[m][v2]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[md];" +
      "[v1][md]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]",
      "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", path.join(build, "video.mp4")]);
    console.log("vidéo :", path.join(build, "video.mp4"));
  }
} finally { await browser.close(); }
