# Snake 2.5D Visual Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the existing Canvas snake visuals into a first-pass 2.5D mobile snake presentation without changing core rules.

**Architecture:** Keep the current class boundaries. `Main` owns world density, camera, and background; `Snake` owns snake appearance; `Food` owns candy/ball rendering; `GameInfo` owns screen-space HUD.

**Tech Stack:** WeChat Mini Game JavaScript, Canvas 2D API.

---

### Task 1: Scene And Camera

**Files:**
- Modify: `js/main.js`

- [ ] Increase food count enough to create visual density.
- [ ] Bias the camera in front of the player heading.
- [ ] Replace the dark grid background with a cracked earth procedural background.

### Task 2: Snake 2.5D Rendering

**Files:**
- Modify: `js/snake/index.js`

- [ ] Render body segments as glossy overlapping balls.
- [ ] Add stronger shadow and highlight treatment.
- [ ] Change score text to `Lv####` style.
- [ ] Keep crown and player head embellishments.

### Task 3: Candy Food Rendering

**Files:**
- Modify: `js/snake/food.js`

- [ ] Reduce food visual radius.
- [ ] Draw glossy colored balls with stripes and shadow.
- [ ] Keep existing color and spawn behavior.

### Task 4: HUD

**Files:**
- Modify: `js/runtime/gameinfo.js`

- [ ] Replace minimal score/restart UI with pause, level, progress, leaderboard, and skill buttons.
- [ ] Keep restart touch handling available in the top-right button area.

### Task 5: Verification

**Files:**
- Read: modified files

- [ ] Run a syntax-oriented static check where possible.
- [ ] Report that runtime visual verification still needs WeChat DevTools because this repo has no browser/npm runner.
