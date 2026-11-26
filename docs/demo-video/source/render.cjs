// Renders the 90-second demo video in Google Chrome (WebCodecs H.264 + AAC, MP4 muxed in the page).
// usage:
//   node render.cjs still <shots-dir> <out-dir> <t1> [t2 …]   → JPEG previews at the given times
//   node render.cjs video <shots-dir> <out.mp4>               → final MP4
// Voice-over: `node clips.cjs` then `python voice.py` (Piper, French voice fr_FR-siwis-medium, offline) → voice/*.wav, picked up automatically.
// Optional: put a narrated voiceover.wav (90 s, aligned on DGF_Subtitles_FR.srt) next to this file; music is then lowered.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const ROOT = path.resolve(HERE, '../../..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const [mode, shotsDir, out, ...times] = process.argv.slice(2);

const assets = path.join(ROOT, 'public/build/assets');
const font = (prefix) => path.join(assets, fs.readdirSync(assets).find((f) => f.startsWith(prefix) && f.endsWith('.woff2')));
const civ = fs.readFileSync(path.join(ROOT, 'resources/js/components/dgf/geo-ci.ts'), 'utf8').match(/export const CIV = '([^']+)'/)[1];

function fileFor(url) {
    const p = decodeURIComponent(new URL(url).pathname);
    if (p === '/' || p === '/studio.html') return path.join(HERE, 'studio.html');
    if (p === '/timeline.js' || p === '/studio.js') return path.join(HERE, p.slice(1));
    if (p === '/voiceover.wav') return path.join(HERE, 'voiceover.wav');
    if (p.startsWith('/voice/')) return path.join(HERE, 'voice', p.slice(7));
    if (p.startsWith('/shots/')) return path.join(shotsDir, p.slice(7));
    if (p.startsWith('/brand/')) return path.join(ROOT, 'public', p);
    if (p === '/fonts/public-sans.woff2') return font('public-sans-latin-wght-normal');
    if (p === '/fonts/source-serif.woff2') return font('source-serif-4-latin-wght-normal');
    return null;
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.wav': 'audio/wav' };

(async () => {
    const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('console', (m) => console.log('[page]', m.text()));
    page.on('pageerror', (e) => console.log('[error]', e.message));
    await page.route('https://studio.local/**', (route) => {
        const f = fileFor(route.request().url());
        if (!f || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
        route.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] ?? 'application/octet-stream' });
    });
    await page.addInitScript((c) => { window.CIV = c; }, civ);
    await page.goto('https://studio.local/');
    const init = await page.evaluate(() => window.studio.init());
    console.log('init', JSON.stringify(init));
    if (init.voiceClips) {
        // subtitles were re-timed on the spoken narration: keep the SRT in sync
        const ts = (x) => { const ms = Math.round(x * 1000); const q = (n, l = 2) => String(n).padStart(l, '0'); return `${q(Math.floor(ms / 3600000))}:${q(Math.floor(ms / 60000) % 60)}:${q(Math.floor(ms / 1000) % 60)},${q(ms % 1000, 3)}`; };
        const subs = await page.evaluate(() => window.studio.subtitles());
        const NL = String.fromCharCode(10);
        fs.writeFileSync(path.join(HERE, '..', 'DGF_Subtitles_FR.srt'), String.fromCharCode(0xfeff) + subs.map(([a, b, t], i) => [i + 1, `${ts(a)} --> ${ts(b)}`, t, ''].join(NL)).join(NL));
    }

    if (mode === 'still') {
        fs.mkdirSync(out, { recursive: true });
        for (const t of times) {
            const data = await page.evaluate((x) => window.studio.still(Number(x)), t);
            const file = path.join(out, `still-${String(t).padStart(5, '0')}.jpg`);
            fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
            console.log(file);
        }
    } else {
        await page.exposeFunction('studioLog', (m) => console.log(new Date().toISOString().slice(11, 19), m));
        const started = Date.now();
        const size = await page.evaluate(() => window.studio.render((m) => window.studioLog(m)));
        const fd = fs.openSync(out, 'w');
        const step = 8 * 1024 * 1024;
        for (let i = 0; i < size; i += step) fs.writeSync(fd, Buffer.from(await page.evaluate(([a, b]) => window.studio.chunk(a, b), [i, step]), 'base64'));
        fs.closeSync(fd);
        console.log(`written ${out} (${(size / 1048576).toFixed(1)} MB) in ${Math.round((Date.now() - started) / 1000)} s`);
    }
    await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
