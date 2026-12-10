# 03 Motion and animation

10/10 means motion that explains what happened (where a card went, what changed), feels physical
and fast, never blocks input, and disappears for users who ask for reduced motion.

## What 10 looks like
- Reanimated only, transform and opacity only, tokens from `lib/motion/easing`.
- Every gesture interruptible (springs), 60fps on an iPhone in the simulator's performance HUD.
- Every animation has a reduced-motion path via `useReducedMotion()`.
- Enter, exit and state changes for lists, toasts, sheets and status pills; no layout jumps.

## How to look
1. grep `Animated.`, `withTiming`, `withSpring`, `LayoutAnimation`, `Animated.timing` (old API) and
   check each against the rules above.
2. Record the swipe, undo, status change and sheet open in the simulator; look frame by frame for
   jank or jumps.
3. Toggle Reduce Motion and repeat.

## Open gaps
- Done 2026-12-09: swipe toast text fades in (180 ms, easeOutStrong, off under reduced motion) when the
  server answer replaces it. Not seen on device.
- Status changes in Applied (queued -> Finish on site) appear without transition.

## Don't
- Don't add motion for decoration. Every animation must answer "what just happened?".
