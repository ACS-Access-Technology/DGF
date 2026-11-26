// Edit decision list of the DGF film (2 minutes): one chapter per module of the DSEPPP document « Compréhension métier et mise en place
// d'un système de suivi intégré » (ACS GROUP, nov. 2026): a card presenting the module, then the platform screen that shows it at work.
// Times in seconds; app coordinates in CSS pixels of a 1920 × 1080 viewport.
// cam: visible rectangle {x, y, w} (height = w × 9/16) inside the page scrolled by `s`. Keyframes are eased (in-out).
// cursor: [{t, x, y, click?}] with t relative to the shot start. `cut` = 0.25 s crossfade instead of 0.6 s.
// Only what the platform really does is said: no claim on SIGOBE, SIGOMAP or any other integration.
(() => {
    const INTRO = 4.5, CARD = 3.5, SOLUTION = 4.6, OUTRO = 14.3;
    const FULL = { x: 256, y: 60, w: 1664 };
    // Closing words chosen by the project owner (24/11/2026), spoken and shown line by line.
    const OUTRO_TEXT = ['Une plateforme numérique intégrée permettant à la DGF', 'de digitaliser, harmoniser et automatiser', 'ses principaux processus métiers pour la bonne gouvernance,', 'le pilotage des projets et programmes,', 'ainsi que la performance institutionnelle.'];
    const zoom = (s1, cam, s0 = 0) => [{ t: 0, s: s0, cam: FULL }, { t: 1, s: s1, cam }];
    const one = (shot, keys) => [{ shot, d: SOLUTION, keys }];

    // intro: what the module does, spoken over its card; solution: what the screen shows. One full sentence each: Piper keeps a natural
    // intonation only on whole sentences (same rule as the CI-ENERGIES film).
    const chapters = [
        {
            num: '01', phase: 'Phase 1 · Avant-projet', title: 'Maturité des projets',
            intro: 'Chaque projet est suivi dès sa préparation.',
            solution: 'Ses études sont versionnées et tracées.',
            label: 'Suivi dès la maturation.',
            shots: [
                { shot: 'm01-project', d: 2.3, keys: zoom(0, { x: 400, y: 60, w: 1420 }) },
                { shot: 'm01-documents', d: 2.3, cut: true, keys: [{ t: 0, s: 0, cam: FULL }, { t: 1, s: 200, cam: { x: 330, y: 160, w: 1500 } }] },
            ],
        },
        {
            num: '02', phase: 'Phase 2 · Démarrage', title: 'Mise en vigueur et conditions préalables',
            intro: 'La mise en vigueur suit les conditions préalables.',
            solution: 'Chaque condition a son responsable, son échéance et son alerte.',
            label: 'Conditions suivies dès la signature.',
            shots: one('m02-conditions', [{ t: 0, s: 0, cam: FULL }, { t: 0.35, s: 0, cam: { x: 400, y: 360, w: 1300 } }, { t: 1, s: 156, cam: { x: 400, y: 293, w: 1400 } }]),
        },
        {
            num: '03', phase: 'Phase 3 · Exécuter · Financer', title: 'Circuit de la dépense',
            intro: 'Chaque dossier de dépense suit son circuit.',
            solution: 'Chaque étape est datée, et tout dépassement de délai est signalé.',
            label: 'Chaque étape horodatée.',
            shots: one('m03-circuit', zoom(68, { x: 400, y: 260, w: 1400 })),
        },
        {
            num: '04', phase: 'Phase 3 · Exécuter · Financer', title: 'Contrepartie de l’État',
            intro: 'La contrepartie de l’État est suivie par projet.',
            solution: 'Les besoins annuels sont rapprochés des crédits inscrits et mobilisés.',
            label: 'Besoins rapprochés du budget.',
            shots: one('m04-counterpart', zoom(0, { x: 400, y: 250, w: 1400 })),
        },
        {
            num: '05', phase: 'Phase 3 · Exécuter · Financer', title: 'Exonérations',
            intro: 'Les exonérations forment un dossier unique.',
            solution: 'Chaque pièce y est suivie, avec un délai maximal.',
            label: 'Un dossier unique, des délais tenus.',
            shots: one('m05-exemptions', zoom(0, { x: 400, y: 240, w: 1400 })),
        },
        {
            num: '06', phase: 'Phase 3 · Exécuter · Contractualiser', title: 'Passation des marchés et ANO',
            intro: 'Chaque marché suit son plan de passation.',
            solution: 'Chaque avis de non-objection est chronométré face au délai convenu.',
            label: 'Chaque ANO chronométré.',
            shots: one('m06-markets', [{ t: 0, s: 0, cam: FULL }, { t: 0.4, s: 0, cam: { x: 400, y: 360, w: 1400 } }, { t: 1, s: 352, cam: { x: 960, y: 400, w: 900 } }]),
        },
        {
            num: '07', phase: 'Phase 3 · Exécuter · Contractualiser', title: 'Suivi des marchés',
            intro: 'Les marchés en difficulté sont repérés tôt.',
            solution: 'Les écarts entre délais prévus et réels révèlent les blocages.',
            label: 'Les blocages repérés tôt.',
            shots: one('m06-markets', [{ t: 0, s: 352, cam: { x: 330, y: 120, w: 1500 } }, { t: 1, s: 352, cam: { x: 400, y: 330, w: 1000 } }]),
        },
        {
            num: '08', phase: 'Phase 3 · Exécuter · Sécuriser', title: 'Échéances et prorogations',
            intro: 'Les échéances des financements sont surveillées.',
            solution: 'L’alerte arrive à temps pour demander la prorogation.',
            label: 'Prorogation demandée à temps.',
            shots: one('m08-project', zoom(0, { x: 400, y: 230, w: 1300 })),
        },
        {
            num: '09', phase: 'Phase 4 · Clôture', title: 'Clôture et capitalisation',
            intro: 'La clôture des projets est préparée à l’avance.',
            solution: 'Elle s’ouvre douze mois avant l’échéance, volet par volet.',
            label: 'Une clôture préparée.',
            shots: one('m09-closure', zoom(0, { x: 400, y: 293, w: 1400 })),
        },
        {
            num: '10', phase: 'Tout au long du projet · Piloter', title: 'Tableau de bord et indicateurs',
            intro: 'Le tableau de bord réunit les indicateurs.',
            solution: 'En un seul clic, l’UGP transmet ses rapports harmonisés à tous les acteurs à qui elle rend compte.',
            label: 'Des rapports harmonisés.',
            shots: [
                { shot: 'm10-dashboard', d: 3.4, keys: zoom(0, { x: 400, y: 250, w: 1440 }) },
                { shot: 'm10-reports', d: 3.4, cut: true, keys: [{ t: 0, s: 0, cam: FULL }, { t: 1, s: 120, cam: { x: 400, y: 200, w: 1380 } }] },
            ],
        },
        {
            num: '11', phase: 'Tout au long du projet · Responsabiliser', title: 'Responsabilisation des acteurs',
            intro: 'Chaque recommandation est suivie.',
            solution: 'Elle a un porteur, une échéance et un statut.',
            label: 'Chaque recommandation a un porteur.',
            shots: one('m11-recos', zoom(200, { x: 400, y: 300, w: 1400 })),
        },
        {
            num: '', phase: 'Tout au long du projet · UGP et DGF', title: 'Courriers des UGP',
            intro: 'Enfin, les UGP envoient leurs courriers en ligne.',
            solution: 'Chaque envoi reçoit un numéro d’arrivée et un accusé de réception.',
            label: 'Les envois des UGP centralisés.',
            shots: [
                {
                    shot: 'm12-ugp-new', d: 3.2, keys: [{ t: 0, s: 0, cam: FULL }, { t: 0.3, s: 0, cam: { x: 1100, y: 70, w: 820 } }, { t: 1, s: 0, cam: { x: 1100, y: 610, w: 820 } }],
                    cursor: [{ t: 1.8, x: 1500, y: 850 }, { t: 2.7, x: 1846, y: 1047 }, { t: 3.0, x: 1846, y: 1047, click: true }],
                },
                { shot: 'm12-register', d: 2.8, keys: [{ t: 0, s: 0, cam: FULL }, { t: 1, s: 300, cam: { x: 330, y: 120, w: 1500 } }] },
            ],
        },
    ];

    const segments = [{ kind: 'intro', start: 0, end: INTRO }];
    const scenes = []; // visual transitions
    const voice = [0]; // one voice clip per chapter: presentation then solution
    const voiceIds = ['00-introduction'];
    const highlights = [];
    // Narration (one line per cue, also burnt-in subtitles). Placeholder times; voice.py re-times every cue on the spoken line.
    const subtitles = [];
    const spread = (lines, a, b) => {
        const total = lines.reduce((n, l) => n + l.length, 0);
        let t = a;
        for (const l of lines) { const d = ((b - a) * l.length) / total; subtitles.push([+t.toFixed(2), +(t + d).toFixed(2), l]); t += d; }
    };
    spread(['Voici les modules de la plateforme, phase après phase.'], 0.4, INTRO - 0.3);

    let t = INTRO;
    chapters.forEach((c, i) => {
        scenes.push(t); voice.push(t); voiceIds.push(c.num ? `${c.num}-module` : '12-courriers-ugp');
        segments.push({ kind: 'module', start: t, end: t + CARD, chapter: c, index: i, total: chapters.length });
        const chapterStart = t;
        t += CARD;
        scenes.push(t);
        const from = t;
        for (const s of c.shots) {
            segments.push({ shot: s.shot, start: t, end: t + s.d, keys: s.keys, cut: s.cut, tag: c.num ? `Module ${c.num} · ${c.title}` : c.title, cursor: s.cursor?.map((k) => ({ ...k, t: t + k.t })) });
            t += s.d;
        }
        highlights.push([from + 0.4, t - 0.3, c.label]);
        spread([c.intro], chapterStart + 0.3, from - 0.2);
        spread([c.solution], from + 0.1, t - 0.3); // voice.py does not start a line before its placeholder time
    });
    scenes.push(t); voice.push(t); voiceIds.push('13-conclusion');
    segments.push({ kind: 'outro', start: t, end: t + OUTRO });
    spread(OUTRO_TEXT, t + 0.3, t + OUTRO - 4.6);

    window.TIMELINE = { duration: t + OUTRO, fps: 30, segments, scenes, voice, voiceIds, highlights, subtitles, outroLines: OUTRO_TEXT };
})();
