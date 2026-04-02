import { useState, useEffect, useRef, useCallback } from "react";
import { getSpeciesArt } from "./species.js";
import {
  getIdleQuip,
  getStatusQuip,
  getFeedResponse,
  getPetResponse,
  getPlayResponse,
  buildSystemPrompt,
} from "./personality.js";
import DEFAULT_CONFIG from "../buddy.config.example.json";

/**
 * Load buddy config. In production, replace buddy.config.example.json
 * with your own buddy.config.json (copy the example and edit it).
 *
 * You can also fetch this from a URL or read it from localStorage
 * if you want dynamic config — see README for details.
 */
function useConfig() {
  const [config, setConfig] = useState(null);
  useEffect(() => {
    const validate = (cfg) => {
      if (!cfg || typeof cfg !== "object") return DEFAULT_CONFIG;
      if (!cfg.name || !cfg.species || !cfg.rarity || !cfg.personality) return DEFAULT_CONFIG;
      if (!cfg.stats || typeof cfg.stats !== "object") return DEFAULT_CONFIG;
      if (!Object.values(cfg.stats).every((v) => typeof v === "number")) return DEFAULT_CONFIG;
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

// --- UI Components ---

function DuckSprite({ species, mood, isPetting }) {
  const key = isPetting ? "love" : mood;
  const lines = getSpeciesArt(species, key);
  return (
    <pre
      style={{
        fontFamily: "var(--font-mono)",
        fontSize: "16px",
        lineHeight: "1.3",
        color: "var(--color-sprite)",
        margin: 0,
        textAlign: "center",
        transition: "transform 0.3s ease",
        transform: isPetting ? "scale(1.08)" : "scale(1)",
        userSelect: "none",
      }}
    >
      {lines.join("\n")}
    </pre>
  );
}

function SpeechBubble({ text, visible }) {
  return (
    <div
      style={{
        background: "var(--color-bubble-bg)",
        border: "1px solid var(--color-bubble-border)",
        borderRadius: "12px",
        padding: "12px 16px",
        maxWidth: "280px",
        margin: "0 auto",
        fontFamily: "var(--font-mono)",
        fontSize: "13px",
        lineHeight: "1.5",
        color: "var(--color-text)",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(8px)",
        transition: "opacity 0.4s ease, transform 0.4s ease",
        minHeight: "20px",
        position: "relative",
      }}
    >
      {text}
      <div
        style={{
          position: "absolute",
          bottom: "-6px",
          left: "50%",
          transform: "translateX(-50%) rotate(45deg)",
          width: "10px",
          height: "10px",
          background: "var(--color-bubble-bg)",
          borderRight: "1px solid var(--color-bubble-border)",
          borderBottom: "1px solid var(--color-bubble-border)",
        }}
      />
    </div>
  );
}

function StatBar({ value, max = 100 }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div
      style={{
        width: "100%",
        height: "8px",
        background: "var(--color-bar-bg)",
        borderRadius: "4px",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: `${pct}%`,
          height: "100%",
          background:
            pct > 60
              ? "var(--color-bar-high)"
              : pct > 30
              ? "var(--color-bar-mid)"
              : "var(--color-bar-low)",
          borderRadius: "4px",
          transition: "width 0.6s ease, background 0.6s ease",
        }}
      />
    </div>
  );
}

function BuddyStatRow({ label, value, max = 100 }) {
  const filled = Math.max(0, Math.min(10, Math.round((value / max) * 10)));
  const bar = "█".repeat(filled) + "░".repeat(10 - filled);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        fontFamily: "var(--font-mono)",
        fontSize: "11px",
        color: "var(--color-dim)",
      }}
    >
      <span style={{ width: "78px", textAlign: "right", letterSpacing: "0.5px" }}>
        {label}
      </span>
      <span style={{ letterSpacing: "1px", color: "var(--color-bar-text)" }}>{bar}</span>
      <span style={{ width: "24px", textAlign: "right", color: "var(--color-text)" }}>
        {value}
      </span>
    </div>
  );
}

function ActionButton({ children, onClick, disabled, accent }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        flex: 1,
        padding: "14px 8px",
        border: accent
          ? "1px solid var(--color-accent)"
          : "1px solid var(--color-border)",
        borderRadius: "10px",
        background: accent ? "var(--color-accent-bg)" : "var(--color-raised)",
        color: accent ? "var(--color-accent)" : "var(--color-text)",
        fontFamily: "var(--font-mono)",
        fontSize: "12px",
        fontWeight: 600,
        letterSpacing: "0.5px",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.4 : 1,
        transition: "all 0.2s ease",
        textTransform: "uppercase",
        userSelect: "none",
      }}
    >
      {children}
    </button>
  );
}

// --- Tamagotchi stat labels ---

const VITAL_META = {
  hunger:    { icon: "◆", low: "starving",  mid: "peckish",   high: "stuffed" },
  happiness: { icon: "♥", low: "seething",   mid: "tolerant",  high: "smugly content" },
  energy:    { icon: "⚡", low: "comatose",  mid: "awake-ish", high: "chaotic" },
};

function getStatusLabel(stat, value) {
  const m = VITAL_META[stat];
  if (value > 65) return m.high;
  if (value > 35) return m.mid;
  return m.low;
}

// --- Main App ---

export default function App() {
  const config = useConfig();
  const [hunger, setHunger] = useState(70);
  const [happiness, setHappiness] = useState(60);
  const [energy, setEnergy] = useState(80);
  const [speech, setSpeech] = useState("");
  const [speechVisible, setSpeechVisible] = useState(false);
  const [isPetting, setIsPetting] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [cooldowns, setCooldowns] = useState({ feed: false, pet: false, play: false });
  const inputRef = useRef(null);
  const quipTimerRef = useRef(null);
  const revealTimerRef = useRef(null);
  const cooldownTimersRef = useRef({});
  const petTimerRef = useRef(null);

  const getMood = useCallback(() => {
    const avg = (hunger + happiness + energy) / 3;
    if (avg > 65) return "happy";
    if (avg > 35) return "neutral";
    return "sad";
  }, [hunger, happiness, energy]);

  // Show a speech bubble, then schedule an idle quip after it fades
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

  // Initial greeting
  useEffect(() => {
    if (config) {
      say(`...oh great, you opened the app. hi. i'm ${config.name}.`);
    }
  }, [config, say]);

  // Stat decay every 10s
  useEffect(() => {
    const id = setInterval(() => {
      setHunger((v) => Math.max(0, v - (1 + Math.random() * 1.5)));
      setHappiness((v) => Math.max(0, v - (0.5 + Math.random())));
      setEnergy((v) => Math.max(0, v - (0.8 + Math.random())));
    }, 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      Object.values(cooldownTimersRef.current).forEach(clearTimeout);
      if (petTimerRef.current) clearTimeout(petTimerRef.current);
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
      if (quipTimerRef.current) clearTimeout(quipTimerRef.current);
    };
  }, []);

  // Low-stat warnings
  useEffect(() => {
    if (!config) return;
    for (const [stat, val] of [["hunger", hunger], ["energy", energy], ["happiness", happiness]]) {
      if (val < 15 && Math.random() < 0.15) {
        const q = getStatusQuip(stat, val);
        if (q) say(q);
        break;
      }
    }
  }, [hunger, energy, happiness, config, say]);

  const startCooldown = (action) => {
    if (cooldownTimersRef.current[action]) clearTimeout(cooldownTimersRef.current[action]);
    setCooldowns((c) => ({ ...c, [action]: true }));
    cooldownTimersRef.current[action] = setTimeout(
      () => setCooldowns((c) => ({ ...c, [action]: false })),
      3000
    );
  };

  const handleFeed = () => {
    if (cooldowns.feed) return;
    setHunger((v) => Math.min(100, v + 25));
    setEnergy((v) => Math.min(100, v + 5));
    say(getFeedResponse());
    startCooldown("feed");
  };

  const handlePet = () => {
    if (cooldowns.pet) return;
    setIsPetting(true);
    setHappiness((v) => Math.min(100, v + 15));
    say(getPetResponse());
    startCooldown("pet");
    if (petTimerRef.current) clearTimeout(petTimerRef.current);
    petTimerRef.current = setTimeout(() => setIsPetting(false), 2500);
  };

  const handlePlay = () => {
    if (cooldowns.play) return;
    setHappiness((v) => Math.min(100, v + 20));
    setEnergy((v) => Math.max(0, v - 10));
    setHunger((v) => Math.max(0, v - 8));
    say(getPlayResponse());
    startCooldown("play");
  };

  const handleTalk = async () => {
    if (!chatInput.trim() || isLoading || !config) return;
    const msg = chatInput.trim();

    if (msg.length > 2000) {
      say("that's a lot of words. keep it under 2000 characters, champ.");
      return;
    }

    setChatInput("");
    setIsLoading(true);
    say("...", 30000);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const moodContext = `Current mood: ${getMood()}. Hunger: ${getStatusLabel("hunger", hunger)}. Happiness: ${getStatusLabel("happiness", happiness)}. Energy: ${getStatusLabel("energy", energy)}.`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: `${buildSystemPrompt(config)}\n\nCurrent state: ${moodContext}`,
          messages: [{ role: "user", content: msg }],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }

      const data = await response.json();
      const reply =
        data.content?.[0]?.text || "...quack. something broke. typical.";
      say(reply, 10000);
    } catch (err) {
      if (err.name === "AbortError") {
        say("i got bored waiting for a response. try again maybe.", 6000);
      } else {
        say("look, even my speech bubble is broken. classic.", 6000);
      }
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
    }
  };

  if (!config) {
    return (
      <div style={{ color: "#7a756e", fontFamily: "monospace", padding: "40px", textAlign: "center" }}>
        hatching...
      </div>
    );
  }

  return (
    <div
      style={{
        "--font-mono": "'IBM Plex Mono', 'SF Mono', 'Fira Code', monospace",
        "--color-bg": "#1a1a1f",
        "--color-raised": "#222228",
        "--color-text": "#e8e4df",
        "--color-dim": "#7a756e",
        "--color-sprite": "#d4c9a8",
        "--color-accent": "#c9a84c",
        "--color-accent-bg": "rgba(201, 168, 76, 0.08)",
        "--color-bar-bg": "#2a2a30",
        "--color-bar-high": "#7a9e6a",
        "--color-bar-mid": "#c9a84c",
        "--color-bar-low": "#b85c4a",
        "--color-bar-text": "#5a5650",
        "--color-bubble-bg": "#262630",
        "--color-bubble-border": "#3a3a44",
        "--color-border": "#3a3a44",
        minHeight: "100vh",
        background: "var(--color-bg)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "20px 16px",
        fontFamily: "var(--font-mono)",
        boxSizing: "border-box",
        width: "100%",
        maxWidth: "420px",
        margin: "0 auto",
      }}
    >
      <style>{`
        @font-face { font-family: 'IBM Plex Mono'; font-style: normal; font-weight: 400; font-display: swap; src: url('/fonts/ibm-plex-mono-400.woff2') format('woff2'); }
        @font-face { font-family: 'IBM Plex Mono'; font-style: normal; font-weight: 500; font-display: swap; src: url('/fonts/ibm-plex-mono-500.woff2') format('woff2'); }
        @font-face { font-family: 'IBM Plex Mono'; font-style: normal; font-weight: 600; font-display: swap; src: url('/fonts/ibm-plex-mono-600.woff2') format('woff2'); }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        input:focus { outline: none; }
        button:active:not(:disabled) { transform: scale(0.96) !important; }
        @keyframes float-up {
          0% { opacity: 1; transform: translateX(-50%) translateY(0); }
          100% { opacity: 0; transform: translateX(-50%) translateY(-30px); }
        }
      `}</style>

      {/* Header */}
      <div
        style={{
          width: "100%",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: "16px",
        }}
      >
        <div>
          <div style={{ fontSize: "18px", fontWeight: 600, color: "var(--color-text)", letterSpacing: "-0.5px" }}>
            {config.name.toUpperCase()}
          </div>
          <div style={{ fontSize: "10px", color: "var(--color-dim)", letterSpacing: "1.5px", marginTop: "2px" }}>
            {config.rarity.toUpperCase()} {config.species.toUpperCase()}
            {config.shiny ? " · SHINY" : ""}
            {config.stats.SNARK ? ` · SNARK ${config.stats.SNARK}` : ""}
          </div>
        </div>
        <button
          onClick={() => setShowCard(!showCard)}
          style={{
            background: "none",
            border: "1px solid var(--color-border)",
            borderRadius: "6px",
            padding: "4px 10px",
            color: "var(--color-dim)",
            fontFamily: "var(--font-mono)",
            fontSize: "10px",
            cursor: "pointer",
            letterSpacing: "1px",
          }}
        >
          {showCard ? "CLOSE" : "CARD"}
        </button>
      </div>

      {/* Buddy Stat Card */}
      {showCard && (
        <div
          style={{
            width: "100%",
            background: "#1e1e24",
            border: "1px solid var(--color-border)",
            borderRadius: "12px",
            padding: "16px",
            marginBottom: "16px",
          }}
        >
          <div style={{ fontSize: "10px", color: "var(--color-dim)", letterSpacing: "1.5px", marginBottom: "12px" }}>
            BUDDY STATS
          </div>
          {Object.entries(config.stats).map(([key, val]) => (
            <BuddyStatRow key={key} label={key} value={val} />
          ))}
          <div
            style={{
              marginTop: "12px",
              paddingTop: "12px",
              borderTop: "1px solid var(--color-border)",
              fontSize: "11px",
              color: "var(--color-dim)",
              lineHeight: "1.6",
              fontStyle: "italic",
            }}
          >
            "{config.personality}"
          </div>
        </div>
      )}

      {/* Tamagotchi Vitals */}
      <div style={{ width: "100%", display: "flex", gap: "16px", marginBottom: "24px" }}>
        {[
          ["hunger", hunger],
          ["happiness", happiness],
          ["energy", energy],
        ].map(([key, val]) => (
          <div key={key} style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
              <span style={{ fontSize: "9px", color: "var(--color-dim)", letterSpacing: "1.5px", textTransform: "uppercase" }}>
                {VITAL_META[key].icon} {key}
              </span>
              <span style={{ fontSize: "9px", color: "var(--color-dim)" }}>{Math.round(val)}</span>
            </div>
            <StatBar value={val} />
            <div style={{ fontSize: "8px", color: "var(--color-dim)", marginTop: "3px", textAlign: "center" }}>
              {getStatusLabel(key, val)}
            </div>
          </div>
        ))}
      </div>

      {/* Speech Bubble */}
      <div
        style={{
          width: "100%",
          minHeight: "80px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: "16px",
        }}
      >
        <SpeechBubble text={speech} visible={speechVisible} />
      </div>

      {/* Sprite */}
      <div style={{ padding: "20px", marginBottom: "24px", position: "relative" }}>
        {isPetting && (
          <div
            style={{
              position: "absolute",
              top: "0",
              left: "50%",
              transform: "translateX(-50%)",
              color: "var(--color-bar-low)",
              fontSize: "18px",
              animation: "float-up 2.5s ease forwards",
            }}
          >
            ♥ ♥ ♥
          </div>
        )}
        <DuckSprite species={config.species} mood={getMood()} isPetting={isPetting} />
      </div>

      {/* Actions */}
      <div style={{ width: "100%", display: "flex", gap: "8px", marginBottom: "16px" }}>
        <ActionButton onClick={handleFeed} disabled={cooldowns.feed}>Feed</ActionButton>
        <ActionButton onClick={handlePet} disabled={cooldowns.pet}>Pet</ActionButton>
        <ActionButton onClick={handlePlay} disabled={cooldowns.play}>Play</ActionButton>
        <ActionButton
          onClick={() => {
            setChatOpen(!chatOpen);
            setTimeout(() => inputRef.current?.focus(), 100);
          }}
          accent
        >
          Talk
        </ActionButton>
      </div>

      {/* Chat */}
      {chatOpen && (
        <div style={{ width: "100%", display: "flex", gap: "8px", marginBottom: "16px" }}>
          <input
            ref={inputRef}
            aria-label={`Message to ${config.name}`}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleTalk()}
            placeholder={`say something to ${config.name.toLowerCase()}...`}
            disabled={isLoading}
            style={{
              flex: 1,
              padding: "12px 14px",
              background: "var(--color-raised)",
              border: "1px solid var(--color-border)",
              borderRadius: "10px",
              color: "var(--color-text)",
              fontFamily: "var(--font-mono)",
              fontSize: "13px",
            }}
          />
          <button
            aria-label="Send message"
            onClick={handleTalk}
            disabled={isLoading || !chatInput.trim()}
            style={{
              padding: "12px 16px",
              background: "var(--color-accent-bg)",
              border: "1px solid var(--color-accent)",
              borderRadius: "10px",
              color: "var(--color-accent)",
              fontFamily: "var(--font-mono)",
              fontSize: "12px",
              fontWeight: 600,
              cursor: isLoading ? "wait" : "pointer",
              opacity: isLoading || !chatInput.trim() ? 0.4 : 1,
            }}
          >
            {isLoading ? "..." : "→"}
          </button>
        </div>
      )}

      {/* Footer */}
      <div
        style={{
          marginTop: "auto",
          paddingTop: "24px",
          fontSize: "9px",
          color: "var(--color-dim)",
          letterSpacing: "1px",
          textAlign: "center",
          opacity: 0.5,
        }}
      >
        {config.name.toUpperCase()} · {config.rarity.toUpperCase()}{" "}
        {config.species.toUpperCase()} · ID-LOCKED
        {config.stats.SNARK ? ` · SNARK ${config.stats.SNARK}` : ""}
        {config.stats.DEBUGGING != null ? ` · DEBUGGING ${config.stats.DEBUGGING}` : ""}
      </div>
    </div>
  );
}
