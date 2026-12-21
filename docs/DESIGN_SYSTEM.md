# Design system

## Visual language

The existing interface is retained: white surfaces, soft gray canvas, purple/indigo primary actions, rounded cards, subtle borders, and restrained shadows.

## Components and layout

- Shared `.button` variants, icon buttons, `.card`, `.stat-card`, badges and modal styles
- Fixed desktop sidebar, compact topbar, and an off-canvas mobile sidebar
- Responsive breakpoints at 1000px and 640px
- Form labels remain visible; validation/error/success states use text in addition to color
- Recharts visualizations are lazy-loaded to avoid inflating the initial route bundle

## Accessibility

Interactive controls have accessible names, form inputs have visible labels, errors use `role=alert`, and status messages use `role=status`. Prefer native buttons, selects and forms for keyboard behavior.
