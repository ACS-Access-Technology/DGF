// Groups the narration of timeline.js by scene into voice/clips.json (input of voice.ps1 and of the renderer).
const fs = require('fs');
const path = require('path');
const window = {};
eval(fs.readFileSync(path.join(__dirname, 'timeline.js'), 'utf8'));
const bounds = window.TIMELINE.voice ? [...window.TIMELINE.voice, window.TIMELINE.duration] : [0, ...window.TIMELINE.scenes, window.TIMELINE.duration];
const clips = bounds.slice(0, -1).map((from, i) => {
    const cues = window.TIMELINE.subtitles.filter(([a]) => a >= from && a < bounds[i + 1]);
    return { id: window.TIMELINE.voiceIds?.[i] ?? `scene-${i + 1}`, start: cues[0][0], end: bounds[i + 1] - 0.3, cues: cues.map((c) => c[2]), at: cues.map((c) => c[0]) };
});
fs.mkdirSync(path.join(__dirname, 'voice'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'voice', 'clips.json'), JSON.stringify({ clips }, null, 2));
console.log(clips.map((c) => `${c.id} ${c.start}-${c.end}`).join('\n'));
