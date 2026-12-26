// What every picture reckons with, and whether the device or the player wants things to keep still (main.js keeps the mark on the page).
export const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const still = () => document.body.classList.contains('still');
