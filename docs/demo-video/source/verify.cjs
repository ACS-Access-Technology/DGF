// Checks the rendered MP4 in Chrome: duration, size, decodable frames at given times, audio track.
// usage: node verify.cjs <video.mp4> <out-dir>
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const [file, out] = process.argv.slice(2);
(async () => {
    const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
    const p = await b.newPage();
    const html = path.join(out, 'check.html');
    fs.mkdirSync(out, { recursive: true });
    const url = (f) => encodeURI('file:///' + path.resolve(f).split(path.sep).join('/'));
    fs.writeFileSync(html, `<video id=v muted preload=auto style="width:960px;height:540px;display:block" src="${url(file)}"></video><canvas id=c width=960 height=540></canvas>`);
    await p.goto(url(html));
    const info = await p.evaluate(async () => {
        const v = document.getElementById('v');
        if (v.error) throw new Error('video error ' + v.error.code);
        if (v.readyState < 1) await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('video error ' + v.error?.code)); });
        v.playbackRate = 16; await v.play(); await new Promise((r) => setTimeout(r, 3000)); v.pause();
        const audio = { decodedBytes: v.webkitAudioDecodedByteCount, videoBytes: v.webkitVideoDecodedByteCount, played: +v.currentTime.toFixed(1) };
        return { duration: v.duration, width: v.videoWidth, height: v.videoHeight, audio };
    });
    console.log(JSON.stringify(info));
    fs.mkdirSync(out, { recursive: true });
    for (const t of [1, 12, 30, 45, 57, 65, 75, 86]) {
        await p.evaluate(async (t) => { const v = document.getElementById('v'); v.currentTime = t; await new Promise((r) => (v.onseeked = r)); }, t);
        await p.locator('#v').screenshot({ path: path.join(out, `check-${t}.png`) });
    }
    await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
