import { Easing } from "react-native-reanimated";

/** design/handoff.md: cubic-bezier(.2,.8,.2,1) */
export const easeStandard = Easing.bezier(0.2, 0.8, 0.2, 1);

/** design/handoff.md: cubic-bezier(.2,.9,.3,1.3) — overshoot “spring” */
export const easeSpring = Easing.bezier(0.2, 0.9, 0.3, 1.3);

/** Welcome card cycle: cubic-bezier(.4,0,.2,1) */
export const easeCycle = Easing.bezier(0.4, 0, 0.2, 1);

/**
 * Emil Kowalski (emil-design-eng) — strong ease-out for enter / press feedback.
 * Prefer over weak CSS defaults for occasional UI.
 */
export const easeOutStrong = Easing.bezier(0.23, 1, 0.32, 1);

/** On-screen morph / move */
export const easeInOutStrong = Easing.bezier(0.77, 0, 0.175, 1);

/** iOS-like sheet / drawer curve */
export const easeDrawer = Easing.bezier(0.32, 0.72, 0, 1);

/** Snap-back when a gesture fails the threshold — fast settle */
export const SPRING_SNAP = { damping: 22, stiffness: 320, mass: 0.8 } as const;

/** Card fly-off after commit — slight bounce only on fling release */
export const SPRING_FLY = { damping: 20, stiffness: 180, mass: 0.9 } as const;

/** Press scale feedback (<150ms feel via high stiffness) */
export const SPRING_PRESS = { damping: 18, stiffness: 400, mass: 0.6 } as const;

/** Gyro / breath parallax — design tokens spring.parallax */
export const SPRING_PARALLAX = { damping: 24, stiffness: 180, mass: 1 } as const;

/** Gentle sheet / drawer settle */
export const SPRING_GENTLE = { damping: 24, stiffness: 180, mass: 0.9 } as const;

export const DURATION = {
  /** Occasional delight only — Discover fly-off */
  flyOff: 280,
  /** Onboarding / RI enter */
  enter: 280,
  barFill: 420,
  welcomeCycle: 7200,
  /** Sheets */
  sheet: 500,
  /** Micro press / chip */
  press: 120,
  stagger: 35,
  wordMask: 40,
  scoreSweep: 650,
} as const;
