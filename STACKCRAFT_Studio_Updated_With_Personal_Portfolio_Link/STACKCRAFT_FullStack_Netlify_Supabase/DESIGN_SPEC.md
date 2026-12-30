# STACKCRAFT website — design specification

## Brand
- Name: STACKCRAFT
- Tagline: BUILD. CREATE. INNOVATE.
- Positioning: Independent digital studio for software, websites, design and practical business systems.
- Audience: Businesses, organisations, founders, startups and individuals.
- Logo: Existing geometric SC monogram and STACKCRAFT wordmark asset retained.

## Design direction
Hybrid editorial minimalism + contemporary digital studio. The visual language should feel deliberate, tactile and technically capable, not like a generic SaaS landing-page template.

### Colour roles
- `#F5F6F2` warm off-white: primary editorial canvas.
- `#101827` deep navy: dark narrative / process sections and footer.
- `#2563EB` brand blue: primary actions, links and emphasis.
- `#0EA5E9` sky blue: secondary accent.
- `#22D3EE` electric cyan: restrained technical highlight, mostly on dark surfaces.
- `#EAF2FF` cool white: supporting brand colour.

### Typography
- Manrope: display headings and brand wordmark treatment.
- DM Sans: body copy and interface labels.
- DM Mono: indices, section labels, project metadata and small technical details.
- Georgia: occasional editorial italic accent, used sparingly.

### Layout rules
- 1220px maximum content width with responsive gutters.
- Editorial asymmetry in hero and feature sections; consistent grid and baseline rhythm.
- Flat edges and fine rules over excessive rounded cards and glass effects.
- One clear primary action per page section.
- Concept work is visibly labelled as concept work; no fabricated clients, testimonials or results.

## Page architecture and wireframe intent

### Home `/`
1. Global header with logo, service/work/about/pricing navigation and primary inquiry CTA.
2. Split editorial hero: large headline and explanation on left; custom CSS interface illustration on right.
3. Blue capabilities ticker.
4. Numbered service index with concise outcomes.
5. Light split feature section explaining the problem-first approach.
6. Dark four-step project process.
7. Selected concept studies, clearly labelled.
8. Editorial principle statement.
9. High-contrast inquiry CTA and full footer.

### Services `/services.html`
1. Editorial page hero.
2. Numbered service details: software, web, brand, media and automation.
3. Dark CTA encouraging a requirements conversation.

### Selected work `/work.html`
1. Portfolio statement explaining the work shown.
2. Concept study grid for operations software, commerce, brand, web and automation.
3. Explicit concept-only labels and portfolio publishing policy.

### About `/about.html`
1. Studio positioning and audience.
2. Dark point-of-view section.
3. Three operating principles: clarity, craft and ownership.
4. CTA for prospective clients.

### Pricing `/pricing.html`
1. Starting-price introduction.
2. Full website and software rate lists.
3. Creative/media/support service cards.
4. Exact 40/30/30 payment milestones and project conditions.

### Inquiry `/inquiry.html`
1. Clear explanation of what happens after submission.
2. Structured inquiry form with company, contact, email, phone, service, budget and project description.
3. Inline success/error states and reference number after successful API response.
4. Existing backend endpoint retained: `POST /api/inquiries`.

### Privacy and terms
Starter pages included. Business-specific identity, contact details, retention practices and legal review must be completed before launch.

### Admin `/admin`
Existing admin dashboard and API are carried forward, rather than represented as a completed client portal. Admin authentication, inquiry management, project conversion, milestone/payment records and contract metadata remain part of the backend starter.

## Motion system
- Scroll reveal via IntersectionObserver.
- Continuous service ticker.
- Floating hero interface composition and orbit marker.
- Magnetic primary CTA on pointer devices.
- Respect `prefers-reduced-motion` and disable pointer effects on touch devices.

## Functional requirements
- Navigation works on desktop and mobile.
- Inquiry form validates required fields and calls the existing API.
- Loading, success and error states are visible and announced to assistive technology.
- No claims of payment, signing or project submission success without API confirmation.
- Admin and inquiry routes remain separate from public marketing pages.
