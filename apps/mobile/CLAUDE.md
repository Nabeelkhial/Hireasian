You are building OpenJobClaw, an Expo (SDK 58) + expo-router mobile app in apps/mobile.

Rules:
1. Reuse before writing: components/ui (Button, Icon, ScoreRing, MatchPill, StatusPill, SegmentedControl, DataState,
   Skeleton, OfflineBanner), components/dashboard (Card, SectionHead, WeekBars, Funnel, Meter), components/motion
   (PressScale, CountUp, MorphIcon, Magnetic, DragList, Shimmer, EnterUp), components/nav/TabBar.
2. Colors only from useThemeColors() / @hireasian/tokens. One accent (jade) per screen. One dark hero (#14171A) max per screen.
3. Icons only from components/ui/Icon (SVG). Never expo-symbols for visible UI (it renders nothing on web).
4. Motion: Reanimated only, transform + opacity only (exception: absolutely positioned childless pills/bars).
   Tokens from lib/motion/easing. Every animation respects useReducedMotion().
5. Every data screen renders loading (structural skeleton), empty, error (with Retry), offline and signed-out states
   through DataState. Errors appear next to the action that failed.
   Error copy goes through userFacingApiError(e, "Couldn't load X. Try again.") from lib/apiErrors: it hides
   5xx text ("Internal error") and fetch failures. Never render e.message directly.
6. Touch targets >= 44x44 (hitSlop if the visual is smaller). Text never below 12px. Tabular numbers for data.
7. Copy: short, specific, no em dashes. Fit scores are "fit" or "match", never "chance of being hired".
8. After each screen: run tsc --noEmit, then show me the file list you changed.

Visual reference: design/screens-v2/manifest.json. Before changing a screen, open its PNG(s) and motion strip(s)
listed there and match them. Status "target" = build exactly as shown. Other statuses: follow the prompt id
in the doc and the note in the manifest.
