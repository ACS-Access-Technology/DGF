---
name: dgf-design
description: DGF « Registre » visual identity — tokens, components, layout and chart rules. Use for any DGF page, component, colour, typography or chart change.
---

# DGF « Registre » UI rules

Full spec: `docs/project/DESIGN_SYSTEM.md`. Code: `resources/css/app.css`, `resources/js/components/dgf/registre.tsx`, `resources/js/lib/dgf.ts`.

## Must
- Page = `AppLayout` > container `mx-auto max-w-[1400px] px-4 py-5 md:px-6` > `PageHead` > content in `Section` panels.
- Headline figures = `LedgerStrip` (never big KPI cards). Lifecycle = `LifecycleThread`. Financial execution = `ExecutionBar`. Rankings = `RankedBars`. Statuses = `StatusPill`. Empty = `Empty`. Demo data visible = `DemoNotice`.
- Colours via `dgf-*` tokens only. Orange text = `text-dgf-orange-ink`; green text = `text-dgf-green-ink`. Primary button: `bg-dgf-orange text-dgf-ink hover:bg-dgf-orange-deep`.
- Amounts with `money()` / `moneyShort()` + « FCFA » or the original currency; dates with `date()`; numbers in `.dgf-num` (tabular).
- Every coloured meaning also carries text or an icon. Every bar carries its value.
- Mobile 390 px: no horizontal page scroll; tables scroll inside their panel.
- Type props of each page (no `any` in new code).

## Must not
- Gradients, glows, glass, dark hero, drop-shadow stacks, rounded-2xl cards, giant numbers in cards.
- White text on `#F47F00` (2.66:1, fails AA).
- Orange and green as two series of the same chart (fails CVD). One axis per chart.
- DGPSP look (green sidebar, Inter) or CI-ENERGIES look (aurora, module gradients, electric blue).
- Hard-coded business figures in components: everything comes from the controller props.

## Check
`npm run build`, then screenshot the page at 1440 and 390 px and look at it before calling it done.
