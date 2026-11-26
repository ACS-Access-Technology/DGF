// Captures the still states of the running POC used by the demo video (1920 × 1080, full-page when the camera scrolls).
// usage: node capture.cjs <out-dir> [only-shot-name]
// Requires the POC served on http://127.0.0.1:8000 with DGF_DEMO_LOGIN=true (local only) and playwright-core.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:8000';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const [out, only] = process.argv.slice(2);

// Development-only marker hidden in the recording (CDC: show it outside production; it is not business content).
const HIDE_DEV = () => {
    const hide = () => document.querySelectorAll('header span, header div').forEach((el) => {
        if (el.children.length === 0 && el.textContent.trim() === 'DEV') el.style.visibility = 'hidden';
    });
    new MutationObserver(hide).observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', hide);
};

const shots = [
    // name, profile, path, optional action, fullPage — one or two real screens per business module (DSEPPP document, nov. 2026)
    ['m01-project', 'chef.projet@dgf.demo', '/projets/14', null, true],                       // 01 maturité : projet en maturation
    ['m01-documents', 'archiviste@dgf.demo', '/documents', null, true],                       // 01 études versionnées
    ['m02-conditions', 'chef.projet@dgf.demo', '/projets/11#conditions', null, true],        // 02 conditions préalables
    ['m03-circuit', 'chef.projet@dgf.demo', '/projets/circuit-depense', null, true],          // 03 circuit de la dépense
    ['m04-counterpart', 'chef.projet@dgf.demo', '/exonerations', async (p) => clickText(p, 'Contrepartie'), true], // 04
    ['m05-exemptions', 'chef.projet@dgf.demo', '/exonerations', null, true],                  // 05 exonérations
    ['m06-markets', 'chef.projet@dgf.demo', '/marches', null, true],                          // 06 passation et ANO / 07 suivi
    ['m08-alerts', 'dg@dgf.demo', '/alertes', null, true],                                    // 08 échéances
    ['m08-deadlines', 'dg@dgf.demo', '/dashboard', async (p) => { await p.getByText('Échéances et projets').first().click(); await p.waitForTimeout(900); }, true],
    ['m09-closure', 'directeur@dgf.demo', '/projets/12#cloture', null, true],              // 09 clôture
    ['m10-dashboard', 'dg@dgf.demo', '/dashboard', null, true],                               // 10 tableau de bord
    ['m10-indicators', 'dg@dgf.demo', '/indicateurs', null, true],
    ['m10-reports', 'directeur@dgf.demo', '/rapports', null, true],
    ['m11-recos', 'chef.projet@dgf.demo', '/missions', async (p) => clickText(p, 'Recommandations'), true], // 11 responsabilisation
    ['m08-project', 'chef.projet@dgf.demo', '/projets/3', null, true],               // 08 date limite proche, prorogation
    ['m12-ugp-new', 'ugp@dgf.demo', '/courriers', async (p) => {
        await p.getByRole('button', { name: /Nouveau courrier/ }).first().click(); await p.waitForTimeout(800);
        const form = p.locator('form[aria-labelledby], [role=dialog] form').first();
        await form.getByLabel('Objet').fill('Rapport trimestriel d’avancement — 3e trimestre');
        await form.getByLabel('Projet concerné').selectOption({ index: 1 });
        await form.getByLabel('Priorité').selectOption('haute');
        await form.getByLabel('Texte ou résumé').fill('Transmission du rapport trimestriel d’avancement physique et financier du projet, avec le PTBA actualisé.');
        await p.waitForTimeout(300);
    }, false], // courriers UGP
    ['m12-register', 'assistant@dgf.demo', '/courriers', null, true],
    ['m12-detail', 'directeur@dgf.demo', '/courriers/3', null, true],
];

async function clickText(page, text) {
    await page.getByRole('tab', { name: new RegExp(text) }).first().click().catch(async () => {
        await page.getByRole('button', { name: new RegExp(text) }).first().click();
    });
    await page.waitForTimeout(900);
}

(async () => {
    fs.mkdirSync(out, { recursive: true });
    const browser = await chromium.launch({ executablePath: CHROME, headless: true });
    const sessions = {};
    const meta = {};
    for (const [name, email, url, action, full, targets] of shots) {
        if (only && only !== name) continue;
        if (!sessions[email]) {
            const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'fr-FR' });
            await ctx.addInitScript(HIDE_DEV);
            const page = await ctx.newPage();
            await page.goto(BASE + '/login');
            const xsrf = decodeURIComponent((await ctx.cookies()).find((c) => c.name === 'XSRF-TOKEN').value);
            const res = await page.request.post(BASE + '/connexion-directe', { form: { email }, headers: { 'X-XSRF-TOKEN': xsrf } });
            if (res.status() >= 400) throw new Error(`login ${email}: ${res.status()}`);
            sessions[email] = page;
        }
        const page = sessions[email];
        const errors = [];
        page.removeAllListeners('pageerror');
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(BASE + url, { waitUntil: 'networkidle' });
        await page.waitForTimeout(1600); // count-up animations settle
        if (action) await action(page);
        await page.mouse.move(1919, 1079);
        const file = path.join(out, `${name}.png`);
        // Retina capture (DPR 2) keeps text sharp when the camera zooms; tall pages are clipped to 2400 CSS px.
        const height = Math.min(full ? await page.evaluate(() => document.documentElement.scrollHeight) : 1080, 2400);
        await page.screenshot({ path: file, fullPage: full, clip: { x: 0, y: 0, width: 1920, height } });
        const boxes = {};
        for (const [key, locate] of Object.entries(targets ?? {})) {
            boxes[key] = await locate(page).boundingBox().catch(() => null);
        }
        meta[name] = { height, boxes, errors };
        console.log(name, height, errors.length ? 'ERRORS ' + errors.join(' | ') : 'ok');
    }
    const metaFile = path.join(out, 'shots.json');
    const prev = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
    fs.writeFileSync(metaFile, JSON.stringify({ ...prev, ...meta }, null, 2));
    await browser.close();
})().catch((e) => {
    console.error(e);
    process.exit(1);
});
