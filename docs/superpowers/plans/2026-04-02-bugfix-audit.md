# Bug Fix Audit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 5 confirmed bugs and 3 minor issues found during secondary code audit of pocket-buddy.

**Architecture:** All changes are in `src/App.jsx`. Bugs 1-5 are priority (memory leaks, crashes, structural errors). Bugs 6-8 are minor polish (layout, accessibility). No new files created. No test framework is set up — verification is manual via `npm run build` and browser inspection.

**Tech Stack:** React 18, Vite 8

---

## File Map

- Modify: `src/App.jsx` (all 8 fixes)

---

### Task 1: Fix memory leak — uncleared reveal timeout in `say()`

**Files:**
- Modify: `src/App.jsx:210-241`

**Bug:** `say()` creates a 300ms `setTimeout` at line 224 that is never stored or cleared. Rapid calls to `say()` (e.g., feeding then petting quickly) create orphan timeouts that overwrite the current speech bubble.

- [ ] **Step 1: Add a ref for the reveal timer**

At line 211, after `const quipTimerRef = useRef(null);`, add:

```jsx
const revealTimerRef = useRef(null);
```

- [ ] **Step 2: Store and clear the reveal timeout in `say()`**

Replace lines 221-241:

```jsx
const say = useCallback(
  (text, duration = 6000) => {
    setSpeechVisible(false);
    if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    revealTimerRef.current = setTimeout(() => {
      setSpeech(text);
      setSpeechVisible(true);
    }, 300);

    if (quipTimerRef.current) clearTimeout(quipTimerRef.current);
    quipTimerRef.current = setTimeout(() => {
      setSpeechVisible(false);
      if (config) {
        quipTimerRef.current = setTimeout(() => {
          setSpeech(getIdleQuip(config.stats));
          setSpeechVisible(true);
        }, 8000 + Math.random() * 12000);
      }
    }, duration);
  },
  [config]
);
```

- [ ] **Step 3: Verify build**

Run: `cd ~/pocket-buddy && npm run build`
Expected: Build succeeds with no errors.

- [ ] **Step 4: Commit**

```bash
git add src/App.jsx
git commit -m "fix: clear reveal timeout in say() to prevent memory leak"
```

---

### Task 2: Fix crash — BuddyStatRow throws RangeError on stats > 100

**Files:**
- Modify: `src/App.jsx:125-127`

**Bug:** `"░".repeat(10 - filled)` throws `RangeError: Invalid count value` when `filled > 10` (which happens when a config stat exceeds 100). `String.prototype.repeat()` rejects negative arguments.

- [ ] **Step 1: Clamp the filled value**

Replace lines 125-127:

```jsx
function BuddyStatRow({ label, value, max = 100 }) {
  const filled = Math.max(0, Math.min(10, Math.round((value / max) * 10)));
  const bar = "█".repeat(filled) + "░".repeat(10 - filled);
```

- [ ] **Step 2: Verify build**

Run: `cd ~/pocket-buddy && npm run build`
Expected: Build succeeds.

- [ ] **Step 3: Commit**

```bash
git add src/App.jsx
git commit -m "fix: clamp BuddyStatRow bar to prevent RangeError on out-of-bounds stats"
```

---

### Task 3: Fix crash — add config validation in useConfig()

**Files:**
- Modify: `src/App.jsx:20-30`

**Bug:** If `/buddy.config.json` returns valid JSON but with missing fields (no `stats`, no `name`, etc.), the app crashes at `Object.entries(config.stats)` (line 459), `config.name.toUpperCase()` (line 418), and `getIdleQuip(config.stats)` (line 234).

- [ ] **Step 1: Add validation to useConfig**

Replace lines 20-30:

```jsx
function useConfig() {
  const [config, setConfig] = useState(null);
  useEffect(() => {
    const validate = (cfg) => {
      if (!cfg || typeof cfg !== "object") return DEFAULT_CONFIG;
      if (!cfg.name || !cfg.species || !cfg.rarity || !cfg.personality) return DEFAULT_CONFIG;
      if (!cfg.stats || typeof cfg.stats !== "object") return DEFAULT_CONFIG;
      return cfg;
    };

    fetch("/buddy.config.json")
      .then((r) => (r.ok ? r.json() : DEFAULT_CONFIG))
      .then((cfg) => validate(cfg))
      .then(setConfig)
      .catch(() => setConfig(DEFAULT_CONFIG));
  }, []);
  return config;
}
```

- [ ] **Step 2: Verify build**

Run: `cd ~/pocket-buddy && npm run build`
Expected: Build succeeds.

- [ ] **Step 3: Commit**

```bash
git add src/App.jsx
git commit -m "fix: validate config shape to prevent crashes on malformed buddy.config.json"
```

---

### Task 4: Fix leak — cooldown timers not cleaned up on unmount

**Files:**
- Modify: `src/App.jsx:209-211, 272-275`

**Bug:** `startCooldown()` at line 274 creates a `setTimeout` without storing its ID. If the component unmounts during the 3s cooldown, the callback fires on an unmounted component. Same issue with the petting timeout at line 291.

- [ ] **Step 1: Add a ref for cooldown and petting timers, plus cleanup effect**

After line 211 (`const quipTimerRef = useRef(null);`), and the new `revealTimerRef` from Task 1, add:

```jsx
const cooldownTimersRef = useRef({});
const petTimerRef = useRef(null);
```

Then, after the stat decay `useEffect` (after line 258), add a cleanup effect:

```jsx
useEffect(() => {
  return () => {
    Object.values(cooldownTimersRef.current).forEach(clearTimeout);
    if (petTimerRef.current) clearTimeout(petTimerRef.current);
    if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    if (quipTimerRef.current) clearTimeout(quipTimerRef.current);
  };
}, []);
```

- [ ] **Step 2: Update startCooldown to store timer IDs**

Replace lines 272-275:

```jsx
const startCooldown = (action) => {
  if (cooldownTimersRef.current[action]) clearTimeout(cooldownTimersRef.current[action]);
  setCooldowns((c) => ({ ...c, [action]: true }));
  cooldownTimersRef.current[action] = setTimeout(
    () => setCooldowns((c) => ({ ...c, [action]: false })),
    3000
  );
};
```

- [ ] **Step 3: Update handlePet to store petting timer ID**

Replace line 291:

```jsx
    setTimeout(() => setIsPetting(false), 2500);
```

with:

```jsx
    if (petTimerRef.current) clearTimeout(petTimerRef.current);
    petTimerRef.current = setTimeout(() => setIsPetting(false), 2500);
```

- [ ] **Step 4: Verify build**

Run: `cd ~/pocket-buddy && npm run build`
Expected: Build succeeds.

- [ ] **Step 5: Commit**

```bash
git add src/App.jsx
git commit -m "fix: store and clean up cooldown/petting timers to prevent unmount leaks"
```

---

### Task 5: Fix structure — move setIsLoading(false) into finally block

**Files:**
- Modify: `src/App.jsx:348-351`

**Bug:** `setIsLoading(false)` at line 351 is outside the `finally` block. While it currently executes in all paths, this is structurally fragile — any future early return or thrown error after `finally` would leave the loading state stuck.

- [ ] **Step 1: Move setIsLoading into finally**

Replace lines 348-351:

```jsx
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
    }
```

(Remove the standalone `setIsLoading(false);` that was on line 351.)

- [ ] **Step 2: Verify build**

Run: `cd ~/pocket-buddy && npm run build`
Expected: Build succeeds.

- [ ] **Step 3: Commit**

```bash
git add src/App.jsx
git commit -m "fix: move setIsLoading into finally block for reliable cleanup"
```

---

### Task 6: Fix layout — add width: 100% to root div

**Files:**
- Modify: `src/App.jsx:389`

**Bug:** The root div has `maxWidth: "420px"` but no explicit `width`, so on screens narrower than 420px it may not fill the viewport.

- [ ] **Step 1: Add width property**

At line 389, replace:

```jsx
        maxWidth: "420px",
```

with:

```jsx
        width: "100%",
        maxWidth: "420px",
```

- [ ] **Step 2: Verify build**

Run: `cd ~/pocket-buddy && npm run build`
Expected: Build succeeds.

- [ ] **Step 3: Commit**

```bash
git add src/App.jsx
git commit -m "fix: add width 100% to root div for narrow viewports"
```

---

### Task 7: Fix accessibility — add aria-labels to chat input and send button

**Files:**
- Modify: `src/App.jsx:553-588`

**Bug:** The chat input and send button have no `aria-label`, making them inaccessible to screen readers.

- [ ] **Step 1: Add aria-label to the input**

At line 553, add the `aria-label` prop to the input element. Replace:

```jsx
          <input
            ref={inputRef}
            value={chatInput}
```

with:

```jsx
          <input
            ref={inputRef}
            aria-label={`Message to ${config.name}`}
            value={chatInput}
```

- [ ] **Step 2: Add aria-label to the send button**

At line 571, add `aria-label` to the button. Replace:

```jsx
          <button
            onClick={handleTalk}
```

with:

```jsx
          <button
            aria-label="Send message"
            onClick={handleTalk}
```

- [ ] **Step 3: Verify build**

Run: `cd ~/pocket-buddy && npm run build`
Expected: Build succeeds.

- [ ] **Step 4: Commit**

```bash
git add src/App.jsx
git commit -m "fix: add aria-labels to chat input and send button for accessibility"
```

---

### Task 8: Final verification

- [ ] **Step 1: Full build**

Run: `cd ~/pocket-buddy && npm run build`
Expected: Build succeeds, no warnings.

- [ ] **Step 2: Start dev server and browser test**

Run: `cd ~/pocket-buddy && npm run dev`

Verify in browser at `http://localhost:3000`:
- App loads with buddy greeting
- Feed/Pet/Play buttons work, cooldowns apply and reset
- Speech bubbles appear and transition correctly (rapid clicks should not cause flicker)
- CARD button shows stat bars (no crash even if stats are unusual values)
- Talk button opens input, send button is accessible
- Layout fills width on mobile viewport (use Chrome DevTools responsive mode)

- [ ] **Step 3: Check for React warnings**

Open browser console. Verify:
- No "Can't perform a React state update on an unmounted component" warnings
- No `RangeError` exceptions
- No uncaught promise rejections
