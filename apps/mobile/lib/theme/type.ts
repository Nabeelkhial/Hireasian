import { fontSize, radius } from "@hireasian/tokens";

/** "15px" → 15: React Native wants numbers; the tokens package is CSS-first. */
const px = <T extends Record<string, string>>(o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, parseFloat(v)])) as { [K in keyof T]: number };

/** Type scale (packages/tokens fontSize): label 12 · small 13 · body 15 · lead 16 · heading 20 · title 24 · headline 30 · display 34. */
export const fontSizes = px(fontSize);
/** Radius scale: sm 8 · button/input 14 · card 20 · swipeCard 24 · panel 28 · tag 999 (pill / circle). */
export const radii = px(radius);
