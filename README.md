# matrix-clock

A React matrix clock made of 96 small analog faces and 192 CSS-transform-animated hands.

## Install

```sh
npm install matrix-clock react react-dom
```

```tsx
import MatrixClock from 'matrix-clock';
import 'matrix-clock/style.css';

export function Clock() {
  return <MatrixClock width={960} height={360} direction="horizontal" />;
}
```

In Next.js Pages Router, import `matrix-clock/style.css` once in `pages/_app.tsx`.
In App Router, import the stylesheet in the root layout and render the clock inside a client component.
React and React DOM are peer dependencies; the bundle does not include another React copy.

For a full-screen responsive clock, omit dimensions inside a full-height parent:

```tsx
<div style={{ width: '100%', height: '100dvh' }}>
  <MatrixClock />
</div>
```

## Props

| Prop | Default | Purpose |
| --- | --- | --- |
| `width`, `height` | parent size | Optional available size in CSS pixels; when omitted, the parent must have a defined height |
| `direction` | automatic | `horizontal` (16 × 6 faces) or `vertical` (8 × 12 faces) |
| `darkMode` | `false` | Light hands on dark backgrounds |
| `duration` | `3` | Seconds per animation phase, clamped to 0–20; 0 disables animation |
| `lightingAngle` | `0` | Lighting direction in degrees |
| `randomSpread` | `0` | Radial spread of the transition pattern; home uses 5 |
| `animate` | `true` | Disable animation while continuing to update the time |
| `animateShadows` | `false` | Opt into shadow transitions; transform alone is the default |
| `onStatusChanging` | — | Receive `changing` / `done` when animation status changes |

Three animation phases finish at the next minute. Late mounting and restoring a hidden page show the real current minute immediately. The component follows the device's local time zone and resynchronizes after clock changes.

Each of the first two phases independently chooses one of four equally likely transitions:

- Radial straight hands: opposite hands form lines spreading outward from the four central faces.
- Radial symmetric hands: the hands spread symmetrically around each face's radial direction.
- Edge alignment: a random top, right, bottom, or left edge starts a wave by row or column.
- Diagonal alignment: a random corner starts a wave along successive diagonals.

Successive rings, rows, columns, or diagonals start 100 ms apart. In either alignment mode, each delayed face uses its entire movement duration to align both hands clockwise into one shared random straight line with `ease-in-out`. The hands stop at that line without an additional rotation. Clockwise alignment can take a longer route to avoid reversing. The angle and origin stay fixed throughout that phase. Radial patterns retain their position-based angles and `randomSpread` behavior.

All faces share a shorter movement duration so the last batch finishes just before the original phase boundary, allowing up to 32 ms for browser frame timing. Very short or delayed phases compress the stagger to leave time for movement. Matrix hands use native Web Animations on one shared document-timeline epoch, animating CSS transforms without individual timers. The final phase forms the new time synchronously, with no stagger or extra full turns. Standalone `SingleClock` instances retain CSS transitions by default.

The clock is centered on both axes inside its available area, with identical horizontal and vertical spacing. Without an explicit direction, it chooses the horizontal layout for a wide area and the vertical layout otherwise. It has no pause button or automatic reduced-motion override. A semantic `<time>` supplies readable time to assistive technology; decorative faces are hidden from screen readers.

For the home screen's existing appearance:

```tsx
<MatrixClock width={960} height={360} direction="horizontal"
  duration={5} lightingAngle={30} randomSpread={5}
  onStatusChanging={status => console.log(status)} />
```

`SingleClock` and the `MatrixClockProps`, `SingleClockProps`, and `ClockStatus` types are also exported.

## Development

```sh
npm ci
npm test
npm run typecheck
npm run lint
npm run build
npm run dev       # full-screen responsive preview on localhost:6006
npm run storybook # component explorer
```

`matrix-clock` owns the only clock implementation. Applications consume a published version rather than copying source. To release, bump the package version, run the checks, run `npm pack --dry-run`, and publish with `npm publish --access public`. After publishing, update the applications with `npm install matrix-clock@<version> --save-exact`.

Browser layout regression checks: start `npm run dev`, install a Playwright browser (`npx playwright install chromium`), then run `npm run test:layout`. To use installed Chrome, run `PLAYWRIGHT_CHANNEL=chrome npm run test:layout`.

With the same preview server, run `npm run test:motion` (or `PLAYWRIGHT_CHANNEL=chrome npm run test:motion`) to verify the native clockwise alignment, 100 ms batches, shared straight-line endpoints, cleanup, and minute boundaries in both layouts.
