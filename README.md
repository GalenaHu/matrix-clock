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

## Props

| Prop | Default | Purpose |
| --- | --- | --- |
| `width`, `height` | required | Available size in CSS pixels |
| `direction` | `vertical` | `horizontal` (16 × 6 faces) or `vertical` (8 × 12 faces) |
| `darkMode` | `false` | Light hands on dark backgrounds |
| `duration` | `3` | Seconds per animation phase, clamped to 0–20; 0 disables animation |
| `lightingAngle` | `0` | Lighting direction in degrees |
| `randomSpread` | `0` | Radial spread of the transition pattern; home uses 5 |
| `animate` | `true` | Disable animation while continuing to update the time |
| `animateShadows` | `false` | Opt into shadow transitions; transform alone is the default |
| `showMotionControl` | `true` | Display the pause/resume animation button |
| `onStatusChanging` | — | Receive `changing` / `done` when animation status changes |

Three animation phases finish at the next minute. Late mounting and restoring a hidden page show the real current minute immediately. The component follows the device's local time zone and resynchronizes after clock changes.

`prefers-reduced-motion` disables motion automatically. The pause button stops animation without freezing the clock. A semantic `<time>` supplies readable time to assistive technology; decorative faces are hidden from screen readers.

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
npm run storybook
```

`matrix-clock` owns the only clock implementation. Applications consume a published version rather than copying source. To release, bump the package version, run the checks, run `npm pack --dry-run`, and publish with `npm publish --access public`. After publishing, update the applications with `npm install matrix-clock@<version> --save-exact`.
