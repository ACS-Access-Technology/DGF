// DGF POC demo — frame-accurate compositor, music synthesis, H.264/AAC encoding (WebCodecs) and MP4 muxing.
// Runs in Google Chrome, served by render.cjs. No external service, no third-party library.
/* global TIMELINE, CIV */
const W = 1920, H = 1080, K = 2; // output size, capture pixel ratio
const T = window.TIMELINE;
const FPS = T.fps, FRAMES = Math.round(T.duration * FPS);
const INK = '#273142', ORANGE = '#E98735', ORANGE_SOFT = '#F19A50', GREEN = '#27865B';

const canvas = document.createElement('canvas');
canvas.width = W; canvas.height = H;
document.body.append(canvas);
const ctx = canvas.getContext('2d', { alpha: false });
const vp = new OffscreenCanvas(W * K, H * K); // scrolled viewport of an app shot, at capture resolution
const vctx = vp.getContext('2d');

// ------------------------------------------------------------------ easing and helpers
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const lerp = (a, b, x) => a + (b - a) * x;
const span = (t, a, b) => clamp((t - a) / (b - a));

// ------------------------------------------------------------------ assets
const images = {};
async function loadImage(name, url) {
    const blob = await (await fetch(url)).blob();
    images[name] = await createImageBitmap(blob);
}
const shotCache = new Map(); // name -> ImageBitmap (at most 4 kept)
async function shot(name) {
    if (shotCache.has(name)) return shotCache.get(name);
    const blob = await (await fetch(`/shots/${name}.png`)).blob();
    const bmp = await createImageBitmap(blob);
    shotCache.set(name, bmp);
    while (shotCache.size > 4) {
        const [old, b] = shotCache.entries().next().value;
        b.close(); shotCache.delete(old);
    }
    return bmp;
}
let META = {};

async function loadAssets() {
    for (const [family, url, weight] of [['Public Sans', '/fonts/public-sans.woff2', '100 900'], ['Source Serif', '/fonts/source-serif.woff2', '200 900']]) {
        const f = new FontFace(family, `url(${url})`, { weight });
        await f.load(); document.fonts.add(f);
    }
    await loadImage('intro', '/brand/slides/jour-plateau-aerien.jpg');
    await loadImage('outro', '/brand/slides/nuit-pont-ado.jpg');
    await loadImage('logo', '/brand/dgf.png');
    META = await (await fetch('/shots/shots.json')).json();
    await loadVoice();
}

// Voice-over clips (voice/clips.json + scene-N.wav from voice.ps1). Subtitles of a scene are re-timed on its real spoken length.
let VOICE = null;
async function loadVoice() {
    const manifest = await fetch('/voice/clips.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!manifest) return;
    const dec = new OfflineAudioContext(1, 1, 48000);
    const clips = [];
    for (const c of manifest.clips) {
        const res = await fetch(`/voice/${c.id}.wav`);
        if (!res.ok) return; // incomplete set: render without voice
        const buffer = await dec.decodeAudioData(await res.arrayBuffer());
        clips.push({ ...c, buffer, duration: buffer.duration });
    }
    for (const c of clips) {
        const total = c.cues.reduce((a, q) => a + q.length, 0);
        let at = c.start;
        // voice.py measured when each line is spoken: show it from its first word until the next line starts
        const cues = c.timing ? c.cues.map((q, i) => [c.timing[i][0], i === c.cues.length - 1 ? c.timing[i][1] + 0.35 : c.timing[i + 1][0], q]) : c.cues.map((q, i) => {
            const d = (c.duration * q.length) / total;
            const cue = [+at.toFixed(2), +(i === c.cues.length - 1 ? c.start + c.duration + 0.25 : at + d).toFixed(2), q];
            at += d;
            return cue;
        });
        T.subtitles = T.subtitles.filter(([a]) => !(a >= c.start - 0.01 && a < c.end)).concat(cues);
        if (c.start + c.duration > c.end + 0.3) console.warn(`${c.id}: voix de ${c.duration.toFixed(1)} s pour une fenêtre de ${(c.end - c.start).toFixed(1)} s`);
    }
    T.subtitles.sort((a, b) => a[0] - b[0]);
    VOICE = clips;
}

// ------------------------------------------------------------------ Côte d'Ivoire outline (from resources/js/components/dgf/geo-ci.ts)
const civRings = (() => {
    const rings = [];
    for (const part of CIV.split('Z').filter((p) => p.trim())) {
        const pts = [...part.matchAll(/[ML]\s*([\d.]+)\s+([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
        if (pts.length) rings.push(pts);
    }
    return rings;
})();
const civMain = civRings.reduce((a, b) => (b.length > a.length ? b : a));
const civLen = (() => { let L = [0]; for (let i = 1; i < civMain.length; i++) L.push(L[i - 1] + Math.hypot(civMain[i][0] - civMain[i - 1][0], civMain[i][1] - civMain[i - 1][1])); return L; })();

function drawCiv(cx, cy, height, progress, fillAlpha) {
    const xs = civMain.map((p) => p[0]), ys = civMain.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const sc = height / (maxY - minY);
    const X = (x) => cx + (x - (minX + maxX) / 2) * sc, Y = (y) => cy + (y - (minY + maxY) / 2) * sc;
    if (fillAlpha > 0) {
        ctx.beginPath(); civMain.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath();
        ctx.fillStyle = `rgba(255,255,255,${fillAlpha})`; ctx.fill();
    }
    const total = civLen[civLen.length - 1] * progress;
    ctx.beginPath();
    for (let i = 0; i < civMain.length; i++) {
        if (civLen[i] > total) {
            const k = (total - civLen[i - 1]) / (civLen[i] - civLen[i - 1]);
            ctx.lineTo(X(lerp(civMain[i - 1][0], civMain[i][0], k)), Y(lerp(civMain[i - 1][1], civMain[i][1], k)));
            break;
        }
        i ? ctx.lineTo(X(civMain[i][0]), Y(civMain[i][1])) : ctx.moveTo(X(civMain[i][0]), Y(civMain[i][1]));
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    return { X, Y };
}

// ------------------------------------------------------------------ backgrounds (photos with slow camera)
function drawPhoto(img, t0, t1, t, from = 1.08, to = 1.18, panX = 0) {
    const k = lerp(from, to, span(t, t0, t1));
    const s = Math.max(W / img.width, H / img.height) * k;
    const w = img.width * s, h = img.height * s;
    ctx.drawImage(img, (W - w) / 2 + panX * span(t, t0, t1), (H - h) / 2, w, h);
}

// ------------------------------------------------------------------ text helpers
function text(str, x, y, { size = 40, weight = 600, family = 'Public Sans', color = '#fff', align = 'left', alpha = 1, spacing = 0, shadow = 0 } = {}) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = `${weight} ${size}px "${family}"`;
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    if (spacing) ctx.letterSpacing = `${spacing}px`;
    if (shadow) { ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = shadow; ctx.shadowOffsetY = 2; }
    ctx.fillText(str, x, y);
    ctx.restore();
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
// official colour logo, always on a white plate so it keeps its colours on dark footage
function drawLogo(x, y, w, alpha) {
    const h = (w * images.logo.height) / images.logo.width, p = w * 0.06;
    ctx.save(); ctx.globalAlpha = alpha; ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 18;
    roundRect(x - p, y - p, w + 2 * p, h + 2 * p, 14); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowBlur = 0;
    ctx.drawImage(images.logo, x, y, w, h); ctx.restore();
}

// ------------------------------------------------------------------ scenes
function drawIntro(t) {
    drawPhoto(images.intro, 0, segs[0].end + 0.5, t, 1.1, 1.2, -40);
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(34,20,10,0.92)'); g.addColorStop(0.55, 'rgba(60,30,10,0.62)'); g.addColorStop(1, 'rgba(60,30,10,0.35)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.72, H * 0.55, 50, W * 0.72, H * 0.55, 700);
    glow.addColorStop(0, 'rgba(233,135,53,0.35)'); glow.addColorStop(1, 'rgba(233,135,53,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

    // Country outline drawn progressively, with project nodes (illustrative, no data)
    const p = easeOut(span(t, 0.4, 3.6));
    const { X, Y } = drawCiv(1500, 545, 680, p, 0.1 * span(t, 3.0, 4.2));
    const nodes = [[1020, 640], [1180, 420], [900, 300], [1250, 250], [1110, 560], [960, 470], [1300, 600]];
    const abidjan = [1265, 690];
    nodes.forEach(([x, y], i) => {
        const a = span(t, 3.2 + i * 0.22, 3.6 + i * 0.22);
        if (!a) return;
        ctx.strokeStyle = `rgba(255,255,255,${0.35 * a})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(X(abidjan[0]), Y(abidjan[1]));
        ctx.quadraticCurveTo((X(abidjan[0]) + X(x)) / 2, Math.min(Y(abidjan[1]), Y(y)) - 60, X(abidjan[0]) + (X(x) - X(abidjan[0])) * a, Y(abidjan[1]) + (Y(y) - Y(abidjan[1])) * a);
        ctx.stroke();
        ctx.fillStyle = i % 3 === 2 ? GREEN : ORANGE_SOFT;
        ctx.beginPath(); ctx.arc(X(x), Y(y), 7 * a, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${0.9 * a})`; ctx.lineWidth = 2; ctx.stroke();
    });
    const ab = span(t, 3.0, 3.5);
    if (ab) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X(abidjan[0]), Y(abidjan[1]), 9 * ab, 0, Math.PI * 2); ctx.fill(); }

    // Identity and headline
    const la = easeOut(span(t, 0.5, 1.4));
    drawLogo(140, 120 - 10 * (1 - la), 190, la);
    text('DIRECTION GÉNÉRALE DES FINANCEMENTS · CÔTE D’IVOIRE', 140, 440, { size: 22, weight: 700, color: ORANGE_SOFT, spacing: 3, alpha: easeOut(span(t, 1.0, 1.8)) });
    const h1 = easeOut(span(t, 1.4, 2.4)), h2 = easeOut(span(t, 1.8, 2.8));
    text('Le financement public,', 140, 540 + 24 * (1 - h1), { size: 76, weight: 700, family: 'Source Serif', alpha: h1, shadow: 12 });
    text('au cœur du développement.', 140, 632 + 24 * (1 - h2), { size: 76, weight: 700, family: 'Source Serif', alpha: h2, shadow: 12 });
    const bar = easeOut(span(t, 2.6, 3.6));
    const lg = ctx.createLinearGradient(140, 0, 140 + 260, 0);
    lg.addColorStop(0, ORANGE); lg.addColorStop(0.5, '#fff'); lg.addColorStop(1, GREEN);
    ctx.fillStyle = lg; ctx.fillRect(140, 672, 260 * bar, 5);
    const sub = easeOut(span(t, 2.8, 3.8));
    text('Plateforme numérique de gestion et de suivi', 140, 728, { size: 30, weight: 500, alpha: sub, color: 'rgba(255,255,255,0.9)' });
    text('des projets et programmes de l’État', 140, 770, { size: 30, weight: 500, alpha: sub, color: 'rgba(255,255,255,0.9)' });
}

// Chapter opener: the module, its phase and what it does.
function drawModule(seg, t) {
    const c = seg.chapter, lt = t - seg.start;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#1B2230'); g.addColorStop(1, '#2C3648');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.8, H * 0.32, 40, W * 0.8, H * 0.32, 900);
    glow.addColorStop(0, 'rgba(233,135,53,0.30)'); glow.addColorStop(1, 'rgba(233,135,53,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = 0.22; drawCiv(1530 - 14 * span(t, seg.start, seg.end), 560, 700, 1, 0.05); ctx.restore();
    if (c.num) text(c.num, 1530, 820, { size: 520, weight: 800, family: 'Source Serif', align: 'center', color: 'rgba(233,135,53,0.17)' });

    drawLogo(140, 92, 150, easeOut(span(lt, 0, 0.6)));
    // chapter progress
    for (let i = 0; i < seg.total; i++) {
        const x = 1800 - (seg.total - i) * 56;
        ctx.fillStyle = i < seg.index ? 'rgba(255,255,255,0.55)' : i === seg.index ? ORANGE : 'rgba(255,255,255,0.16)';
        roundRect(x, 118, 44, 6, 3); ctx.fill();
    }
    const a1 = easeOut(span(lt, 0.15, 0.85)), a2 = easeOut(span(lt, 0.35, 1.05)), a3 = easeOut(span(lt, 0.7, 1.4)), a4 = easeOut(span(lt, 0.9, 1.7));
    text((c.num ? `MODULE ${c.num} · ${c.phase}` : c.phase).toUpperCase(), 140, 340 + 16 * (1 - a1), { size: 24, weight: 700, color: ORANGE_SOFT, spacing: 3, alpha: a1 });
    text(c.title, 140, 436 + 22 * (1 - a2), { size: c.title.length > 30 ? 66 : 80, weight: 700, family: 'Source Serif', alpha: a2, shadow: 10 });
    ctx.save(); ctx.globalAlpha = a3;
    ctx.font = '800 22px "Public Sans"'; ctx.letterSpacing = '3px';
    const lw = ctx.measureText('LE MODULE').width + 44;
    roundRect(140, 486, lw, 44, 22); ctx.fillStyle = ORANGE; ctx.fill();
    ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.fillText('LE MODULE', 162, 509);
    ctx.restore();
    ctx.font = '600 52px "Source Serif"';
    wrap(c.intro, 1040).forEach((l, i) => text(l, 140, 620 + i * 70 + 18 * (1 - a4), { size: 52, weight: 600, family: 'Source Serif', color: 'rgba(255,255,255,0.94)', alpha: a4 }));
}

// Module reminder on the demonstration shots.
function drawTag(seg, t) {
    const a = easeOut(span(t, seg.start + 0.2, seg.start + 0.8)) * (1 - span(t, seg.end - 0.3, seg.end));
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = '700 24px "Public Sans"';
    const w = ctx.measureText(seg.tag).width + 64;
    ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 18;
    roundRect(40, 34, w, 52, 26); ctx.fillStyle = 'rgba(27,34,48,0.90)'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.fillStyle = ORANGE; ctx.beginPath(); ctx.arc(64, 60, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(seg.tag, 84, 61);
    ctx.restore();
}

function drawOutro(t) {
    const O = OUTRO_AT;
    drawPhoto(images.outro, O, T.duration + 0.5, t, 1.08, 1.16, 30);
    ctx.fillStyle = 'rgba(14,16,22,0.62)'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(260, 900, 40, 260, 900, 1100);
    g.addColorStop(0, 'rgba(233,135,53,0.42)'); g.addColorStop(1, 'rgba(233,135,53,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    const OL = T.duration - O, k = (OL - 6) / T.outroLines.length; // lines revealed along the narration, then the signature
    const out = easeOut(span(t, O + OL - 4.6, O + OL - 4.1));
    const lines = T.outroLines.map((s, i, all) => [s, i === all.length - 1 ? ORANGE_SOFT : '#fff']);
    lines.forEach(([s, c], i) => {
        const a = easeOut(span(t, O + 0.3 + i * k, O + 0.9 + i * k)) * (1 - out);
        text(s, 160, 330 + i * 86 - 30 * out + 20 * (1 - a), { size: 54, weight: 700, family: 'Source Serif', color: c, alpha: a, shadow: 14 });
    });

    const f = easeOut(span(t, O + OL - 4.2, O + OL - 3.4));
    if (f > 0) {
        drawLogo(W / 2 - 115, 300 - 12 * (1 - f), 230, f);
        text('PLATEFORME NUMÉRIQUE DE GESTION ET DE SUIVI DES PROJETS', W / 2, 560 + 14 * (1 - f), { size: 46, weight: 700, align: 'center', spacing: 4, alpha: f, shadow: 10 });
        const lg = ctx.createLinearGradient(W / 2 - 180, 0, W / 2 + 180, 0);
        lg.addColorStop(0, ORANGE); lg.addColorStop(0.5, '#fff'); lg.addColorStop(1, GREEN);
        ctx.globalAlpha = f; ctx.fillStyle = lg; ctx.fillRect(W / 2 - 180 * f, 600, 360 * f, 4); ctx.globalAlpha = 1;
        text('Direction Générale des Financements — Côte d’Ivoire', W / 2, 668, { size: 34, weight: 500, align: 'center', alpha: easeOut(span(t, O + OL - 3.8, O + OL - 3.0)), color: 'rgba(255,255,255,0.9)' });
    }
    text('Photographies : Wikimedia Commons — Le Plateau (CC0) ; Edison McCullen (CC BY 4.0)', W - 40, H - 30, { size: 16, weight: 500, align: 'right', color: 'rgba(255,255,255,0.6)' });
}

// App shot with scroll (s), camera rectangle and pinned chrome (sidebar + header) when scrolled.
function frameState(seg, t) {
    const lt = span(t, seg.start, seg.end);
    const ks = seg.keys;
    let a = ks[0], b = ks[ks.length - 1];
    for (let i = 0; i < ks.length - 1; i++) if (lt >= ks[i].t && lt <= ks[i + 1].t) { a = ks[i]; b = ks[i + 1]; break; }
    const x = a === b ? 1 : ease(clamp((lt - a.t) / (b.t - a.t)));
    const maxS = Math.max(0, (META[seg.shot]?.height ?? 1080) - 1080);
    const s = clamp(lerp(a.s, b.s, x), 0, maxS);
    let w = lerp(a.cam.w, b.cam.w, x);
    w = Math.min(w, W);
    const h = (w * 9) / 16;
    const cam = { x: clamp(lerp(a.cam.x, b.cam.x, x), 0, W - w), y: clamp(lerp(a.cam.y, b.cam.y, x), 0, H - h), w, h };
    return { s, cam };
}

function drawApp(seg, t, bmp) {
    const { s, cam } = frameState(seg, t);
    vctx.fillStyle = '#F8F7F4'; vctx.fillRect(0, 0, W * K, H * K);
    vctx.drawImage(bmp, 0, s * K, W * K, H * K, 0, 0, W * K, H * K);
    if (s > 0) {
        vctx.drawImage(bmp, 0, 0, 256 * K, H * K, 0, 0, 256 * K, H * K); // sidebar
        vctx.drawImage(bmp, 256 * K, 0, (W - 256) * K, 58 * K, 256 * K, 0, (W - 256) * K, 58 * K); // header
    }
    ctx.drawImage(vp, cam.x * K, cam.y * K, cam.w * K, cam.h * K, 0, 0, W, H);
    // gentle vignette for a filmed feeling
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,16,12,0.16)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    if (seg.cursor) drawCursor(seg, t, cam);
}

function drawCursor(seg, t, cam) {
    const keys = seg.cursor;
    if (t < keys[0].t - 0.25 || t > keys[keys.length - 1].t + 0.6) return;
    let x = keys[0].x, y = keys[0].y;
    for (let i = 0; i < keys.length - 1; i++) {
        if (t >= keys[i].t && t <= keys[i + 1].t) {
            const k = ease((t - keys[i].t) / (keys[i + 1].t - keys[i].t));
            x = lerp(keys[i].x, keys[i + 1].x, k); y = lerp(keys[i].y, keys[i + 1].y, k);
        } else if (t > keys[i + 1].t) { x = keys[i + 1].x; y = keys[i + 1].y; }
    }
    const sx = ((x - cam.x) * W) / cam.w, sy = ((y - cam.y) * H) / cam.h;
    const alpha = Math.min(span(t, keys[0].t - 0.25, keys[0].t), 1 - span(t, keys[keys.length - 1].t + 0.2, keys[keys.length - 1].t + 0.6));
    let press = 1;
    for (const k of keys.filter((k) => k.click)) {
        const d = t - k.t;
        if (d >= 0 && d < 0.6) {
            const r = easeOut(d / 0.6);
            ctx.strokeStyle = `rgba(233,135,53,${0.9 * (1 - r)})`; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(sx, sy, 10 + 34 * r, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = `rgba(233,135,53,${0.22 * (1 - r)})`; ctx.fill();
        }
        if (d > -0.12 && d < 0.18) press = 0.86;
    }
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(sx, sy); ctx.scale(1.25 * press, 1.25 * press);
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 22); ctx.lineTo(5.5, 17); ctx.lineTo(9.5, 26); ctx.lineTo(13, 24.5); ctx.lineTo(9, 15.8); ctx.lineTo(16, 15.8); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
}

// ------------------------------------------------------------------ overlays
function drawHighlight(t) {
    for (const [a, b, s] of T.highlights) {
        if (t < a || t > b) continue;
        const i = easeOut(span(t, a, a + 0.5)), o = span(t, b - 0.35, b);
        const al = i * (1 - o);
        ctx.font = '700 46px "Source Serif"';
        const tw = ctx.measureText(s).width;
        const x = 72 - 40 * (1 - i), y = 770, h = 92, w = tw + 84;
        ctx.save(); ctx.globalAlpha = al;
        ctx.shadowColor = 'rgba(39,49,66,0.28)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
        roundRect(x, y, w, h, 22); ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill();
        ctx.shadowColor = 'transparent';
        roundRect(x, y, 10, h, [22, 0, 0, 22]); ctx.fillStyle = ORANGE; ctx.fill();
        ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.fillText(s, x + 46, y + h / 2 + 2);
        ctx.restore();
    }
}

function wrap(str, max) {
    const words = str.split(' '); const lines = []; let line = '';
    for (const w of words) { const c = line ? line + ' ' + w : w; if (ctx.measureText(c).width > max && line) { lines.push(line); line = w; } else line = c; }
    lines.push(line); return lines;
}
function drawSubtitle(t) {
    if (t >= OUTRO_AT) return; // the closing words are already written on screen
    if (segs.some((g) => g.kind === 'module' && t >= g.start && t < g.end)) return; // so is the module card's sentence
    const cue = T.subtitles.find(([a, b]) => t >= a && t < b);
    if (!cue) return;
    const [a, b, s] = cue;
    const al = Math.min(span(t, a, a + 0.18), 1 - span(t, b - 0.18, b));
    ctx.save(); ctx.globalAlpha = al;
    ctx.font = '600 36px "Public Sans"';
    const lines = wrap(s, 1720);
    const lh = 48, bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 56, bh = lines.length * lh + 26;
    const bx = (W - bw) / 2, by = H - 56 - bh;
    roundRect(bx, by, bw, bh, 18); ctx.fillStyle = 'rgba(17,22,30,0.80)'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, by + 13 + lh / 2 + i * lh + 1));
    ctx.restore();
}
// ------------------------------------------------------------------ frame
const segs = T.segments;
const OUTRO_AT = segs.find((s) => s.kind === 'outro').start;
async function prepare(t) {
    for (const seg of segs) if (seg.shot && t >= seg.start - 1 && t <= seg.end + 0.1) await shot(seg.shot);
}
function drawSeg(seg, t) {
    if (seg.kind === 'intro') return drawIntro(t);
    if (seg.kind === 'outro') return drawOutro(t);
    if (seg.kind === 'module') return drawModule(seg, t);
    drawApp(seg, t, shotCache.get(seg.shot));
    if (seg.tag) drawTag(seg, t);
}
async function drawFrame(t) {
    await prepare(t);
    const i = segs.findIndex((s) => t >= s.start && t < s.end);
    const cur = segs[i === -1 ? segs.length - 1 : i];
    const prev = i > 0 ? segs[i - 1] : null;
    const sceneCut = T.scenes.includes(cur.start);
    const D = cur.cut ? 0.25 : sceneCut ? 0.8 : 0.6;
    const k = span(t, cur.start, cur.start + D);
    if (prev && k < 1) {
        drawSeg(prev, Math.min(t, prev.end - 0.001));
        ctx.save(); ctx.globalAlpha = ease(k);
        if (sceneCut) { const z = lerp(1.05, 1, ease(k)); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); }
        drawSeg(cur, t); ctx.restore();
    } else drawSeg(cur, t);
    drawHighlight(t);
    drawSubtitle(t);
    if (t > T.duration - 1.2) { ctx.fillStyle = `rgba(0,0,0,${ease(span(t, T.duration - 1.2, T.duration - 0.05))})`; ctx.fillRect(0, 0, W, H); }
    if (t < 0.5) { ctx.fillStyle = `rgba(0,0,0,${1 - span(t, 0, 0.5)})`; ctx.fillRect(0, 0, W, H); }
}

// ------------------------------------------------------------------ music (synthesised, royalty-free by construction)
async function renderAudio(voice) {
    const SR = 48000, dur = T.duration;
    const ac = new OfflineAudioContext(2, SR * dur, SR);
    const master = ac.createGain(); master.gain.value = 0.9;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp).connect(ac.destination);
    const music = ac.createGain(); music.connect(master);
    const bed = voice || VOICE ? 0.3 : 0.75;
    music.gain.setValueAtTime(0, 0); music.gain.linearRampToValueAtTime(bed, 1.6);
    music.gain.setValueAtTime(bed, dur - 5); music.gain.linearRampToValueAtTime(0, dur - 0.3);

    // reverb from a generated impulse
    const ir = ac.createBuffer(2, SR * 2.8, SR);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
    const rev = ac.createConvolver(); rev.buffer = ir; const revG = ac.createGain(); revG.gain.value = 0.38; rev.connect(revG).connect(music);
    const dry = ac.createGain(); dry.gain.value = 0.8; dry.connect(music);
    const bus = (node) => { node.connect(dry); node.connect(rev); };

    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const bpm = 96, beat = 60 / bpm, bar = beat * 4;
    // C – G/B – Am7 – Fmaj7, two bars each
    const prog = [[48, [60, 64, 67, 72]], [47, [59, 62, 67, 71]], [45, [57, 60, 64, 67]], [41, [57, 60, 64, 65]]];
    const chordLen = bar * 2;

    for (let t0 = 0, n = 0; t0 < dur; t0 += chordLen, n++) {
        const [root, notes] = prog[n % prog.length];
        // pad
        for (const m of notes) for (const det of [-6, 5]) {
            const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
            const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 0.3;
            const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.018, t0 + 1.4); g.gain.setValueAtTime(0.018, t0 + chordLen - 0.6); g.gain.linearRampToValueAtTime(0, t0 + chordLen + 0.9);
            o.connect(f).connect(g); bus(g); o.start(t0); o.stop(t0 + chordLen + 1);
        }
        if (t0 < 6.5 || t0 > OUTRO_AT + 4) continue;
        // bass
        for (let b = 0; b < 4; b++) {
            const tb = t0 + b * beat * 2;
            const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = hz(root - 12);
            const g = ac.createGain(); g.gain.setValueAtTime(0, tb); g.gain.linearRampToValueAtTime(0.16, tb + 0.03); g.gain.exponentialRampToValueAtTime(0.001, tb + beat * 1.9);
            o.connect(g).connect(dry); o.start(tb); o.stop(tb + beat * 2);
        }
        // arpeggio (soft plucks), eighth notes
        const arp = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[3] + 12, notes[2] + 12, notes[1] + 12, notes[2] + 12, notes[3] + 12];
        for (let e = 0; e < 16; e++) {
            const te = t0 + (e * beat) / 2;
            const m = arp[e % arp.length];
            for (const [type, mul, vol] of [['triangle', 1, 0.05], ['sine', 2, 0.015]]) {
                const o = ac.createOscillator(); o.type = type; o.frequency.value = hz(m) * mul;
                const g = ac.createGain(); g.gain.setValueAtTime(0, te); g.gain.linearRampToValueAtTime(vol * (e % 4 === 0 ? 1.25 : 1), te + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, te + 0.7);
                o.connect(g); bus(g); o.start(te); o.stop(te + 0.75);
            }
        }
        // soft pulse
        if (t0 > 18 && t0 < OUTRO_AT) for (let b = 0; b < 8; b++) {
            const tb = t0 + b * beat;
            const o = ac.createOscillator(); o.frequency.setValueAtTime(110, tb); o.frequency.exponentialRampToValueAtTime(45, tb + 0.18);
            const g = ac.createGain(); g.gain.setValueAtTime(0.12, tb); g.gain.exponentialRampToValueAtTime(0.001, tb + 0.25);
            o.connect(g).connect(dry); o.start(tb); o.stop(tb + 0.3);
        }
    }
    // transitions (filtered noise swells) and clicks
    const noise = ac.createBuffer(1, SR * 2, SR); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    for (const ts of T.scenes) {
        const src = ac.createBufferSource(); src.buffer = noise;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(400, ts - 0.6); f.frequency.exponentialRampToValueAtTime(3500, ts + 0.15);
        const g = ac.createGain(); g.gain.setValueAtTime(0, ts - 0.6); g.gain.linearRampToValueAtTime(0.06, ts); g.gain.linearRampToValueAtTime(0, ts + 0.5);
        src.connect(f).connect(g); g.connect(master); src.start(ts - 0.6); src.stop(ts + 0.6);
    }
    for (const seg of segs) for (const k of (seg.cursor ?? []).filter((k) => k.click)) {
        const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(1800, k.t); o.frequency.exponentialRampToValueAtTime(900, k.t + 0.04);
        const g = ac.createGain(); g.gain.setValueAtTime(0.07, k.t); g.gain.exponentialRampToValueAtTime(0.0005, k.t + 0.06);
        o.connect(g).connect(master); o.start(k.t); o.stop(k.t + 0.08);
    }
    if (voice) { const v = ac.createBufferSource(); v.buffer = await ac.decodeAudioData(voice); v.connect(master); v.start(0); }
    if (VOICE) {
        // light voice processing: rumble cut, presence lift, gentle compression
        const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90;
        const pres = ac.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 3200; pres.gain.value = 2.5; pres.Q.value = 0.9;
        const vc = ac.createDynamicsCompressor(); vc.threshold.value = -24; vc.ratio.value = 2.5;
        const vg = ac.createGain(); vg.gain.value = 1.15;
        hp.connect(pres).connect(vc).connect(vg).connect(master);
        for (const c of VOICE) { const src = ac.createBufferSource(); src.buffer = c.buffer; src.connect(hp); src.start(c.start); }
    }
    return ac.startRendering();
}

// ------------------------------------------------------------------ MP4 muxer (ISO BMFF, moov first)
const enc = new TextEncoder();
function u32(n) { return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; }
function u16(n) { return [(n >>> 8) & 255, n & 255]; }
function box(type, ...parts) {
    const body = parts.flatMap((p) => (p instanceof Uint8Array ? Array.from(p) : p));
    return [...u32(body.length + 8), ...enc.encode(type), ...body];
}
const full = (type, v, f, ...parts) => box(type, [v, ...u32(f).slice(1)], ...parts);
const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].flatMap(u32);

function trak({ id, handler, timescale, samples, dur, entry, width = 0, height = 0, offsets, sync }) {
    const durMs = Math.round((dur / timescale) * 1000);
    const deltas = []; for (const s of samples) { const last = deltas[deltas.length - 1]; if (last && last[1] === s.delta) last[0]++; else deltas.push([1, s.delta]); }
    const stbl = box('stbl',
        full('stsd', 0, 0, u32(1), entry),
        full('stts', 0, 0, u32(deltas.length), ...deltas.map(([c, d]) => [...u32(c), ...u32(d)])),
        ...(sync ? [full('stss', 0, 0, u32(sync.length), ...sync.map((n) => u32(n)))] : []),
        full('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1)),
        full('stsz', 0, 0, u32(0), u32(samples.length), ...samples.map((s) => u32(s.data.byteLength))),
        full('stco', 0, 0, u32(offsets.length), ...offsets.map((o) => u32(o))),
    );
    const media = handler === 'vide' ? full('vmhd', 0, 1, [0, 0, 0, 0, 0, 0, 0, 0]) : full('smhd', 0, 0, [0, 0, 0, 0]);
    return box('trak',
        full('tkhd', 0, 3, u32(0), u32(0), u32(id), u32(0), u32(durMs), [0, 0, 0, 0, 0, 0, 0, 0], u16(0), u16(0), u16(handler === 'soun' ? 0x0100 : 0), u16(0), MATRIX, u32(width << 16), u32(height << 16)),
        box('mdia',
            full('mdhd', 0, 0, u32(0), u32(0), u32(timescale), u32(dur), u16(0x55c4), u16(0)),
            full('hdlr', 0, 0, u32(0), enc.encode(handler), u32(0), u32(0), u32(0), enc.encode(handler === 'vide' ? 'VideoHandler\0' : 'SoundHandler\0')),
            box('minf', media, box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl),
        ),
    );
}
function descr(tag, bytes) { return [tag, 0x80, 0x80, 0x80, bytes.length, ...bytes]; }

function mux(video, audio) {
    const avc1 = box('avc1', [0, 0, 0, 0, 0, 0], u16(1), new Array(16).fill(0), u16(W), u16(H), u32(0x00480000), u32(0x00480000), u32(0), u16(1), new Array(32).fill(0), u16(0x18), u16(0xffff), box('avcC', video.description));
    const asc = Array.from(audio.description);
    const esds = full('esds', 0, 0, descr(3, [...u16(2), 0, ...descr(4, [0x40, 0x15, 0, 0, 0, ...u32(192000), ...u32(192000), ...descr(5, asc)]), ...descr(6, [2])]));
    const mp4a = box('mp4a', [0, 0, 0, 0, 0, 0], u16(1), u32(0), u32(0), u16(2), u16(16), u16(0), u16(0), u32(48000 << 16), esds);
    const ftyp = box('ftyp', enc.encode('isom'), u32(0x200), enc.encode('isomiso2avc1mp41'));
    const vDur = video.samples.reduce((a, s) => a + s.delta, 0), aDur = audio.samples.reduce((a, s) => a + s.delta, 0);
    const sync = video.samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean);
    const build = (vOff, aOff) => box('moov',
        full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(Math.round(T.duration * 1000)), u32(0x00010000), u16(0x0100), new Array(10).fill(0), MATRIX, new Array(24).fill(0), u32(3)),
        trak({ id: 1, handler: 'vide', timescale: 30000, samples: video.samples, dur: vDur, entry: avc1, width: W, height: H, offsets: vOff, sync }),
        trak({ id: 2, handler: 'soun', timescale: 48000, samples: audio.samples, dur: aDur, entry: mp4a, offsets: aOff }),
    );
    const zeros = (n) => new Array(n).fill(0);
    const moovSize = build(zeros(video.samples.length), zeros(audio.samples.length)).length;
    let pos = ftyp.length + moovSize + 8;
    const vOff = video.samples.map((s) => { const o = pos; pos += s.data.byteLength; return o; });
    const aOff = audio.samples.map((s) => { const o = pos; pos += s.data.byteLength; return o; });
    const moov = build(vOff, aOff);
    const mdatSize = pos - ftyp.length - moov.length;
    const out = new Uint8Array(pos);
    out.set(ftyp, 0); out.set(moov, ftyp.length); out.set(u32(mdatSize), ftyp.length + moov.length); out.set(enc.encode('mdat'), ftyp.length + moov.length + 4);
    let p = ftyp.length + moov.length + 8;
    for (const s of [...video.samples, ...audio.samples]) { out.set(s.data, p); p += s.data.byteLength; }
    return out;
}

// ------------------------------------------------------------------ public API (driven by render.cjs)
window.studio = {
    async init() { await loadAssets(); return { frames: FRAMES, civPoints: civMain.length, voiceClips: VOICE ? VOICE.map((c) => `${c.id} ${c.duration.toFixed(1)}s/${(c.end - c.start).toFixed(1)}s`) : null }; },
    subtitles() { return T.subtitles; },
    async still(t) { await drawFrame(t); return canvas.toDataURL('image/jpeg', 0.88); },
    async render(log) {
        const voice = await fetch('/voiceover.wav').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
        // video
        const vSamples = []; let vDesc = null; let lastTs = -1;
        const ve = new VideoEncoder({
            output: (chunk, meta) => {
                if (meta?.decoderConfig?.description) vDesc = new Uint8Array(meta.decoderConfig.description);
                if (chunk.timestamp <= lastTs) throw new Error('B-frames are not supported by this muxer');
                lastTs = chunk.timestamp;
                const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
                vSamples.push({ data, key: chunk.type === 'key', delta: 1000 });
            },
            error: (e) => { throw e; },
        });
        ve.configure({ codec: 'avc1.640028', width: W, height: H, bitrate: 12_000_000, framerate: FPS, latencyMode: 'quality', avc: { format: 'avc' } });
        for (let f = 0; f < FRAMES; f++) {
            await drawFrame(f / FPS);
            const frame = new VideoFrame(canvas, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
            ve.encode(frame, { keyFrame: f % (FPS * 2) === 0 });
            frame.close();
            while (ve.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 2));
            if (f % 150 === 0) log(`frame ${f}/${FRAMES}`);
        }
        await ve.flush(); ve.close();
        // audio
        log('audio');
        const buf = await renderAudio(voice);
        const aSamples = []; let aDesc = null;
        const ae = new AudioEncoder({
            output: (chunk, meta) => {
                if (meta?.decoderConfig?.description) aDesc = new Uint8Array(meta.decoderConfig.description);
                const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
                aSamples.push({ data, delta: 1024 });
            },
            error: (e) => { throw e; },
        });
        ae.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 });
        const L = buf.getChannelData(0), R = buf.getChannelData(1);
        for (let i = 0; i < L.length; i += 1024) {
            const n = Math.min(1024, L.length - i);
            const planar = new Float32Array(n * 2); planar.set(L.subarray(i, i + n), 0); planar.set(R.subarray(i, i + n), n);
            const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / 48000) * 1e6), data: planar });
            ae.encode(ad); ad.close();
        }
        await ae.flush(); ae.close();
        if (!aDesc) aDesc = new Uint8Array([0x11, 0x90]); // AAC-LC, 48 kHz, stereo
        aSamples.length = Math.min(aSamples.length, Math.floor((T.duration * 48000) / 1024)); // container ends at 90.000 s
        log(`mux ${vSamples.length} video, ${aSamples.length} audio samples, voice: ${voice ? 'wav' : VOICE ? VOICE.length + ' clips' : 'no'}`);
        window.__mp4 = mux({ samples: vSamples, description: vDesc }, { samples: aSamples, description: aDesc });
        return window.__mp4.byteLength;
    },
    chunk(i, size) { const s = window.__mp4.subarray(i, i + size); let b = ''; for (let k = 0; k < s.length; k += 0x8000) b += String.fromCharCode(...s.subarray(k, k + 0x8000)); return btoa(b); },
};
