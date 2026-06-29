# Snake 2.5D Visual Design

## Goal

Make the current 2D Canvas snake game read closer to the provided mobile snake reference: rocky ground, dense candy/ball bodies, a forward-following camera, and a richer HUD.

## Scope

First pass only changes rendering, camera feel, entity density, and HUD. It keeps the current grid movement, AI, collision, scoring, growth, and phase rules.

## Design

- Background: replace the dark sci-fi grid with a warm cracked-earth field drawn in Canvas, with subtle vignette and texture.
- Camera: keep following the player, but bias the camera ahead of the snake and slightly upward on screen to create a forward 2.5D feel.
- Snake rendering: draw each segment as a glossy sphere with shadow, highlights, scale depth, and larger level text. Keep existing head/tail image fallback but make procedural body visuals dominant.
- Food rendering: draw smaller glossy candy balls and increase count so the field feels dense.
- HUD: add stage label, progress bar, leaderboard, pause button, and bottom skill buttons for speed/power.
- Controls: keep current touch joystick behavior. Bottom buttons are visual only in this pass unless existing speed behavior maps naturally in a follow-up pass.

## Files

- `js/main.js`: density, camera bias, background, HUD draw call order.
- `js/snake/index.js`: sphere body, level label, crown/head polish.
- `js/snake/food.js`: candy ball look and smaller visual footprint.
- `js/runtime/gameinfo.js`: mobile-game HUD.

## Verification

No npm/test harness exists in this project. Verify with static syntax inspection and by opening the project in WeChat DevTools for runtime rendering.
