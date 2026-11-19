---
name: dgf-visual-redesign
description: Redesign the DGF application's visual experience when the current UI looks plain, unattractive, generic, or split into two panels. Create an original orange-and-white institutional identity, especially an immersive single-canvas login/entry screen with a refined project-financing model as its background, while preserving all existing functionality.
---

# DGF Visual Redesign Skill

## Mission

Improve the visual quality of the DGF project so that it feels like a distinctive, premium institutional platform for public-project financing and portfolio governance in Côte d'Ivoire.

The current visual result is not attractive enough. Do not make superficial colour changes. Rethink the composition, hierarchy, visual storytelling, spacing, typography, background treatment, component appearance and responsive behaviour.

The DGF interface must be original. Previous POCs may be inspected for engineering lessons and quality benchmarks, but their layouts, backgrounds, colour systems, card arrangements and visual identity must not be copied.

## When this skill applies

Use this skill when asked to:
- Improve or redesign the DGF application's visual appearance.
- Redesign the login, authentication, welcome or entry screen.
- Replace a split-screen or two-column hero layout.
- Introduce a project-financing model or financing-flow background.
- Make the interface more premium, modern, attractive, coherent or distinctive.
- Fix inconsistent styling, weak hierarchy, oversized cards, empty layouts or generic dashboard aesthetics.

## 1. Inspect before changing anything

1. Inspect the current repository and identify the frontend stack actually in use.
2. Locate the active login/authentication page, application shell, shared layouts, design tokens, stylesheets and reusable components.
3. Trace the current route and component composition. Do not edit an unused or obsolete login component.
4. Inspect the existing UI in the browser when browser tooling is available. Check desktop and mobile sizes.
5. Identify the exact reason the current design feels unattractive: split composition, weak background, poor hierarchy, excessive empty space, inconsistent spacing, generic cards, typography, colour misuse or other issues.
6. Review existing DGF requirements and any supplied logo or approved visual assets. Never invent an official DGF logo.
7. Preserve the existing authentication flow, form fields, validation, error handling, password visibility, remember-me behaviour, accessibility and route destinations.

Before implementation, briefly state the current design problems and the visual direction to be applied. Then implement the redesign; do not stop at recommendations or a mood board.

## 2. Core visual direction

Create an original visual language described as:

**Institutional Financial Editorial — a clear, confident, contemporary interface built around public-project financing flows.**

The design should communicate:
- Public-sector credibility.
- Financing governance and accountability.
- Strategic portfolio oversight.
- Financial structure and project execution.
- Modern, dependable digital administration.

Avoid a generic banking website, crypto dashboard, stock-trading terminal, fintech landing-page clone or generic AI-generated SaaS template.

### Colour system

Orange and white must dominate. Green is a supporting accent only.

Use these initial tokens unless the repository already contains an approved DGF palette:

```css
:root {
  --dgf-orange: #F47F00;
  --dgf-orange-deep: #D96F00;
  --dgf-orange-soft: #FFF1E3;
  --dgf-white: #FFFFFF;
  --dgf-warm-white: #FFFCF8;
  --dgf-green: #009A44;
  --dgf-green-soft: #EAF6EF;
  --dgf-ink: #202733;
  --dgf-muted: #687386;
  --dgf-border: #E8EAF0;
}
```

Rules:
- Use white and warm-white surfaces for the form and application workspace.
- Use orange for identity, key actions, selected states and visual emphasis.
- Use green sparingly for positive states, validated items and supporting data accents.
- Do not paint large areas solid orange or green without a clear compositional reason.
- Do not use the three colours as literal flag stripes across the page.
- Maintain readable contrast for all text and controls.

## 3. Replace the split-screen presentation

### Mandatory composition rule

Do not use a conventional 50/50 split-screen login composition.

Do not create:
- A left-side image and right-side login form.
- Two equal vertical panels.
- A half-page marketing panel beside a half-page form.
- A large empty colour block used only to balance a form.

Instead, use **one continuous, full-viewport visual canvas**. The background must extend across the entire screen, with the login form placed as a floating overlay within the same visual scene.

### Preferred composition: immersive single-canvas entry screen

Build the screen in layers:

1. **Full-screen financing-model backdrop:** one continuous, carefully art-directed visual spanning the entire viewport.
2. **Brand identification:** a compact DGF typographic lockup in a safe top corner, using an existing approved logo only if supplied.
3. **Optional contextual heading:** a short institutional title and one concise supporting sentence, integrated into the canvas rather than occupying a separate panel.
4. **Floating authentication surface:** a refined white or warm-white card placed over the background, preferably near the centre or slightly off-centre according to visual balance.
5. **Small footer metadata:** institutional context or a discreet security note, only when useful and supported by the project.

The card should be compact and purposeful, not a second page panel. Use a sensible desktop width (approximately 400–460 px), clear internal spacing and responsive sizing. Keep the entire composition visually balanced at common laptop resolutions.

A centred floating card is the default. A slightly offset card is acceptable only when the background composition makes that placement clearly more balanced. Do not recreate a hidden two-column layout by placing all artwork on one side and all form content on the other.

### Alternative single-canvas treatments

When a centred card would feel too conventional, choose one of these single-scene treatments:
- A compact floating login panel over a full-screen financial-flow illustration.
- A vertically stacked composition with brand, title and login card aligned on one central axis.
- A softly elevated form surface floating over an edge-to-edge abstract financing map.

Choose one direction and execute it consistently. Do not combine multiple competing layouts.

## 4. Financing model as the background subject

The background must visibly evoke a **public-project financing model**, not generic money imagery.

Use the DGF business context to create a sophisticated financing-flow illustration. A suitable conceptual flow is:

**Funding sources → Financing agreements → Programmes / Projects → Commitments and disbursements → Project results**

Possible visual elements:
- Funding sources and partner nodes.
- State counterpart funding.
- Financing agreements.
- Project or programme nodes.
- Allocation paths and subtle connecting lines.
- Planned versus realised funding bars.
- A restrained timeline of disbursements.
- A light geographical or portfolio reference to Côte d'Ivoire, only if it improves the composition.
- Small chart fragments, financial ratios or allocation shapes used as decorative visual structure.

The backdrop may use a Sankey-inspired flow, a layered financial architecture diagram, a portfolio-allocation network or a custom editorial data illustration.

### Accuracy and integrity rules

- Use concepts supported by the DGF specifications: financing partners, agreements, State counterpart funding, PTBA, commitments, disbursements, deadlines and project portfolios.
- Do not invent real DGF financial values, donor names, project names, official statistics or actual allocation percentages.
- Do not display fabricated amounts as if they were institutional data.
- If sample figures are essential to the artwork, make them abstract, unreadable or clearly labelled as illustrative demonstration data.
- Prefer abstract labels, small category names and non-numeric visual cues over invented precise figures.
- Do not use piles of banknotes, coins, handshakes, generic office stock photos or unrelated skyscrapers as the main background.

### Background implementation options

Choose the highest-quality option available in the project environment:

1. Use a supplied, approved DGF-related image or graphic if one exists and is suitable.
2. If an image-generation tool is available through the authorised development workflow, create an original, wide-format financing-flow artwork tailored to this screen. Do not use an unrelated stock image.
3. Otherwise, create a carefully composed custom SVG illustration with subtle CSS layering, gradients, paths, nodes, chart fragments and low-opacity annotations.

A custom SVG is preferred over a large collection of arbitrary CSS shapes when it gives better control and sharper rendering.

Keep the artwork lightweight. Optimise any image asset and avoid excessive blur filters, large videos or expensive animation.

### Background treatment and legibility

The illustration must remain visible enough to establish the concept but quiet enough to keep the form readable.

Use a combination of:
- Warm white translucent veil.
- Gentle orange-tinted illumination.
- Very subtle depth and blur only where necessary.
- Controlled opacity on lines, nodes and labels.
- Soft shadow behind the authentication surface.

Do not wash the entire illustration into an invisible blur. Do not let background lines cross through form text or controls. Use masks, gradients or positioning to preserve a calm reading zone behind the form while keeping the image continuous across the viewport.

## 5. Authentication surface design

The login panel must feel integrated with the backdrop, not pasted onto a generic template.

Requirements:
- White or warm-white surface.
- Restrained border and soft, natural shadow.
- Carefully considered corner radius, consistent with the existing design system.
- Clear title and concise explanatory copy.
- Distinctive orange primary action.
- Well-designed inputs with clear focus states.
- Password visibility control where supported.
- Validation and authentication errors displayed elegantly.
- Loading and disabled states.
- Keyboard accessibility and visible focus indicators.

Do not add unnecessary fields or alter authentication behaviour to improve appearance.

Keep the form hierarchy simple:

1. DGF identity.
2. Welcome or sign-in heading.
3. One short supporting sentence.
4. Existing authentication fields.
5. Primary sign-in action.
6. Existing secondary account or support actions, if present and functional.

Do not add fake security certifications, fake ministry approvals, decorative legal statements or unsupported official claims.

## 6. Typography, spacing and component quality

- Use the font already bundled with the application when it is appropriate; otherwise select a clean, highly legible modern sans-serif already available in the project.
- Create a clear type scale for page title, section title, field label, helper text and metadata.
- Use consistent spacing tokens.
- Avoid excessive uppercase labels and overly small text.
- Keep button heights, input heights, radii, focus rings and icon sizes consistent.
- Use the icon library already installed; do not mix unrelated icon styles.
- Use restrained motion for focus, hover and entry transitions.
- Respect `prefers-reduced-motion`.

Do not add decorative cards around every individual item. Use visual grouping only where it improves comprehension.

## 7. Apply the design carefully across the application

This skill is primarily intended to redesign the entry/login experience and other visual areas explicitly requested by the user.

Do not apply the large financing-model background behind dense administrative pages, data tables or forms. Those workspaces must remain calm, readable and efficient.

For internal application pages:
- Preserve a clean white/warm-white working canvas.
- Use orange for active navigation, primary actions and selected visual emphasis.
- Use green as a semantic success accent.
- Keep tables compact, legible and well aligned.
- Avoid oversized KPI blocks and repetitive cards.
- Prioritise real information density and meaningful hierarchy.
- Give dashboards visual character through composition, charts and typography, not decorative clutter.

Keep shared design tokens and reusable components consistent across login, dashboards and modules.

## 8. Responsive and accessibility requirements

Desktop:
- Keep the background full-bleed and composed for wide screens.
- Keep the authentication surface at a readable fixed maximum width.
- Avoid an awkward empty half-screen.

Tablet:
- Reposition and resize the form without introducing a split layout.
- Preserve the financing illustration as a continuous background.

Mobile:
- Use a single vertical composition.
- Keep the form easy to reach and fully usable.
- Crop or simplify the background illustration rather than squeezing the desktop composition.
- Ensure inputs and buttons have comfortable touch targets.
- Prevent horizontal overflow.

Accessibility:
- Ensure sufficient text contrast.
- Provide labels for form fields.
- Preserve keyboard navigation.
- Use semantic headings and landmarks.
- Provide visible focus indicators.
- Do not communicate status through colour alone.

## 9. Functional preservation — non-negotiable

A visual redesign must not break application behaviour.

Preserve:
- Existing routes and navigation destinations.
- Authentication requests and backend integration.
- CSRF handling.
- Form submission.
- Validation and error responses.
- Password visibility behaviour.
- Remember-me functionality, where implemented.
- Loading and disabled states.
- Existing role-based redirects.
- Responsive behaviour and accessibility.

Do not replace working application logic with static HTML, placeholder controls or decorative mockups.
Do not remove components or fields simply because they complicate the design.
Do not hardcode credentials or bypass authentication.

## 10. Implementation workflow

1. Inspect the active entry/login route and all components it uses.
2. Inspect the current styles and identify conflicting global rules.
3. Capture or describe the current desktop and mobile composition if browser tooling is available.
4. Define the new single-canvas visual concept before coding.
5. Build or select the financing-model background asset.
6. Implement the new composition using reusable components and existing framework conventions.
7. Refactor only the styling and structure required for the redesign; preserve business logic.
8. Verify the page at desktop, tablet and mobile breakpoints.
9. Test the complete authentication flow, including success, validation errors, loading and keyboard interaction.
10. Inspect the result in the browser and refine spacing, contrast, proportions, positioning and visual balance.
11. Remove obsolete styles introduced by the previous split layout when safe to do so.
12. Document the visual decisions and asset location in `docs/design/DGF_VISUAL_DIRECTION.md`.

Do not declare the redesign finished based only on code inspection. Use browser verification when the environment provides it. If browser tooling is unavailable, state that limitation and run all relevant frontend checks.

## 11. Acceptance checklist

The redesign is acceptable only when all applicable conditions are met:

- [ ] The page no longer uses a 50/50 split-screen or two-panel composition.
- [ ] A single continuous full-viewport canvas is used.
- [ ] The background clearly evokes a public-project financing model.
- [ ] The background uses relevant financing concepts rather than generic money imagery.
- [ ] Orange and white dominate; green remains complementary.
- [ ] The login surface is visually integrated and remains highly readable.
- [ ] The result looks original and does not copy previous POCs.
- [ ] The design has a strong visual hierarchy and feels professionally art-directed.
- [ ] No invented institutional financial data is presented as real.
- [ ] Authentication and all existing interactions still work.
- [ ] Desktop, tablet and mobile layouts are usable.
- [ ] No horizontal overflow or broken layout is present.
- [ ] Accessibility and reduced-motion behaviour have been considered.
- [ ] The final visual result has been browser-verified when tooling is available.

## 12. Final instruction

Do not simply describe what could be improved. Make the redesign in the actual DGF project.

Prioritise the entry/login screen first: remove the split-screen design and replace it with a visually compelling, single-canvas composition featuring an original public-project financing model as the full-screen background and a refined floating authentication panel.

Keep the design original, institutional, attractive, restrained and technically sound. Preserve all existing functionality.
