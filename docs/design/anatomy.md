# TripNest — Design Anatomy (Booking.com-inspired web)

Fictional brand **TripNest**. Layout/density/colors echo the reference product's web anatomy
without copying logos, photos, or artwork. All imagery is CSS-gradient placeholders.

## Anatomy

- **Header (dark blue, 64px):** logo mark + wordmark left; nav (Stays, Trip planner, TripNest Miles,
  List your property / Partner hub) center-right; wishlist/trips icon buttons + avatar menu when
  signed in; Register/Sign in buttons when signed out. Mobile: horizontal pill nav under header.
- **Demo strip:** thin amber-tinted bar under header: "Demo experience — payments are simulated…".
- **Hero (home):** brand-blue panel, large headline, then the signature search box: yellow
  (`--search-accent`) rounded container holding white fields — destination, check-in, check-out,
  guests/rooms popover, blue Search button. Trust pills below.
- **Content column:** max-width 1152px (6xl), 16px gutters, 14px base type.
- **Property cards (list rows):** 240px gradient thumb left, name (brand blue, bold) + gold stars +
  location, 2-line description, amenity badges, review score box (dark blue square, rounded
  bottom-left) + label + count left, price right ("1 night, N guests", bold price, "+ taxes and
  fees", blue "See availability" button). Heart button top-right of card body.
- **Search page:** brand-blue search panel on top; left filter sidebar (256px, sticky card:
  Traveling-with pills, type checkboxes, price range, stars, review score, facilities scroll list,
  free-cancellation checkbox, Apply button); results column with count + sort select.
- **Property detail:** back link, title + stars + address, score box right; gallery grid
  (2fr + stacked pair) of gradients; About card (facilities grid, check-in/out/cancellation);
  price-calendar card; room cards (selected = 2px accent border) with capacity/beds/size,
  cancellation badge + computed detail, price block + Select button; reviews with category
  averages; sticky booking sidebar (dates, guests/rooms selects, price estimate, Reserve).
- **Booking page:** two columns — guest details + simulated payment cards left, sticky price
  summary card (gradient header, line-item breakdown, cancellation note) right.
- **Trips:** booking cards with gradient thumb, status badge, dates, confirmation code,
  cancellation assessment line, Modify/Cancel/Review actions; modals for modify + review.
- **Partner hub:** left rail (240px) with nav; dashboard stat cards; property grid; room manager
  with modal form.
- **Footer:** dark blue, 4 columns, disclaimer line.

## Tokens (app/globals.css, CSS vars → Tailwind @theme inline)

| Token | Value | Use |
|---|---|---|
| --brand | #003580 | Header, score boxes, headings links |
| --brand-dark | #00224f | Footer, loyalty hero |
| --brand-light | #1a4f9c | Header hover |
| --accent | #0071c5 | Buttons, links, focus rings |
| --accent-dark | #005999 | Button hover |
| --search-accent | #febb02 | Search box container, progress |
| --bg-app / --bg-panel / --bg-subtle / --bg-hover | #f5f5f5 / #fff / #f0f6fc / #eef3f8 | Surfaces |
| --text-primary/secondary/muted | #1a1a1a / #4d4d4d / #6b6b6b | Type levels |
| --border-subtle/strong | #e0e0e0 / #bdbdbd | Card/input borders |
| --success / --danger / --warning (+ -bg) | green/red/amber families | Status |
| --score / --score-text | #003580 / #fff | Review score squares |
| --gold (+bg/dark/border) | #c8a415 family | Loyalty |
| --star | #f5a623 | Star icons |
| --heat-low (+text) | #e8f3e0 / #3d6b1e | Price heatmap cheapest |
| radii | 4 / 6 / 10px | sm/md/lg |
| shadows | card 0 1px 4px rgba(0,0,0,.12); pop 0 8px 28px rgba(0,0,0,.22) | Cards, menus/modals |

Separation mechanism: white cards + 1px subtle borders + soft shadow on grey app background —
matching the reference's flat, bordered-card look. No raw hex in components (gradients for
property covers are data, stored per-property).

## Typography & density

System sans stack; 14px base, 13px secondary, 12px micro-labels; headings 20–36px bold.
Compact-comfortable density: 16–20px card padding, 8–12px gaps, 40px inputs, 32–48px buttons.

## Icons

Inline SVG set (components/icons), 24px grid, 1.8px stroke, round caps, currentColor.
Sizes 14/16/20/24. No emoji as UI icons. Logo: simple geometric house/roof mark.

## Motion & states

120–160ms ease-out fades/slides (tn-animate-in), hover one-step background shifts,
active:scale-[0.98] press feedback, skeleton shimmer mirroring final geometry,
prefers-reduced-motion collapses animation. Focus-visible: 2px accent outline + offset.

## Responsive

≥1024px: full sidebars/rails. 768–1023px: stacking columns, sticky cards unstick.
<768px: single column, pill nav, full-width search fields, touch targets ≥40px.
