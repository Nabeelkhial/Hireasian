/** Motion tokens from design/tokens/tokens.json — shared Web + Expo. */

export const easing = {
  standard: "cubic-bezier(.2,.8,.2,1)",
  spring: "cubic-bezier(.2,.9,.3,1.3)",
  exit: "cubic-bezier(.4,0,1,1)",
  enter: "cubic-bezier(0.22, 1, 0.36, 1)",
  drawer: "cubic-bezier(0.32, 0.72, 0, 1)",
} as const;

export const duration = {
  instant: 80,
  press: 150,
  control: 250,
  flyOff: 320,
  step: 420,
  enter: 450,
  meter: 900,
  stagger: 35,
  wordMask: 40,
  scoreSweep: 650,
} as const;

/** Reanimated / Framer-compatible spring configs */
export const spring = {
  snappy: { stiffness: 320, damping: 22, mass: 0.8 },
  gentle: { stiffness: 180, damping: 24, mass: 0.9 },
  press: { stiffness: 400, damping: 18, mass: 0.6 },
  /** Gyro / cursor parallax damping */
  parallax: { stiffness: 180, damping: 24, mass: 1 },
} as const;

export type SpringToken = keyof typeof spring;
