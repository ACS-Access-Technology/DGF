// Writes the French SRT from timeline.js (same cues as the burnt-in subtitles). usage: node srt.cjs ../DGF_Subtitles_FR.srt
const fs = require('fs');
const window = {};
eval(fs.readFileSync(__dirname + '/timeline.js', 'utf8'));
const ts = (s) => { const ms = Math.round(s * 1000); const p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
const srt = window.TIMELINE.subtitles.map(([a, b, t], i) => `${i + 1}\n${ts(a)} --> ${ts(b)}\n${t}\n`).join('\n');
fs.writeFileSync(process.argv[2], '\ufeff' + srt);
console.log(window.TIMELINE.subtitles.length, 'cues');
