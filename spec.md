# Runsheet Flow — Website Specification

## Brand

- Name: Runsheet Flow
- Tagline: Make Your Business Flow.
- Positioning: Practical automation systems for HVAC, plumbing, and home-service businesses.
- Primary offer: 24/7 AI Voice Receptionist + Instant Calendar Booking & Tech Dispatch.
- Supporting services: AI voice receptionist, calendar booking and tech dispatch, CRM and lead follow-up, workflow automation, and conversion-focused websites.

## Audience

Local US HVAC, plumbing, electrical, and home-service owners and operators.

## Visuals & Brand Assets

- Keep the official Runsheet Flow logo (`assets/runsheet-flow-horizontal.webp`) in the header with `object-fit: contain` and original proportions; do not redraw, recolor, distort, or apply AI-style treatments to the logo.
- Keep the main hero visual (`assets/hero-business-in-motion.png`) visible in the hero section.
- Reserve clean media slots (`FUTURE IMAGE SLOT · 01`, `02`, `03`) in the Field-Report Visual & Service section so additional photos, UI captures, or workflow visuals can be added later without redesigning the layout.

## Aesthetic Direction & Palette

- Combined layout direction: Editorial Broadsheet (hairline rules and clean typographic hierarchy) + Field-Report Visual Slots (main hero image and reserved future image slots) + Dispatch Ledger (numbered scenario rows, live detail sheet, ROI estimate, and direct intake).
- Avoid generic SaaS card grids, floating clutter, 3D libraries, neon glow, or build steps.
- Palette:
  - Background: `#07090D`
  - Surface: `#0D1117`
  - Elevated surface: `#131923`
  - Border: `#1F2733`
  - Primary text: `#F1F5F9`
  - Muted text: `#94A3B8`
  - Accents: `#A3E635` (lime) and `#00E5FF` (cyan)

## Typography

- Display: `Manrope`
- Body: `DM Sans`

## Page Structure

1. Sticky header with logo, navigation links, and primary CTA
2. Hero section with headline, primary/secondary actions, and main dispatch visual
3. Dispatch Ledger (`01 // DISPATCH LEDGER`) with interactive call scenarios and stage breakdown
4. Visual & Service Slots (`02 // VISUAL & SERVICE SLOTS`) with reserved slots for future uploaded images
5. Bottom split (`03 // MISSED-CALL ESTIMATE` + `04 // DIRECT INTAKE`) with interactive ROI calculator and HubSpot-connected contact form
6. Footer with tagline and dynamic copyright year

## Core Interactions & Integrations

- Responsive mobile navigation (`#mobile-toggle` / `#nav-menu`).
- Interactive dispatch ledger rows (`emergency`, `overflow`, `maintenance`) updating code, timing, title, summary, and step breakdown.
- Interactive ROI calculator using `missed calls per week × 4.33 × average job value × 45%`.
- Direct intake form (`#contact`) posting JSON to `WEBHOOK_URL` in `app.js` with fields `name`, `business`, `email`, `service`, `notes`, and `source: "Runsheet Flow website"` for Make.com → HubSpot CRM.

## Motion, Accessibility & Trust Rules

- Motion easing: `cubic-bezier(0.22, 1, 0.36, 1)` and honor `prefers-reduced-motion`.
- Keyboard-accessible controls, visible `:focus-visible` outlines, semantic headings, and explicit `<label>` elements.
- Clearly label simulated scenarios and illustrative ROI estimates; never invent fake testimonials or store private API keys/credentials in browser code.
- Plain HTML, CSS, and JavaScript with no build step; keep project files as `index.html`, `style.css`, `app.js`, and `spec.md`.