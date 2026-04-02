/**
 * Personality-driven quip generation.
 *
 * Quips are weighted by the buddy's dominant stats.
 * High SNARK = more roasts. High WISDOM = more reflective.
 * High CHAOS = more non-sequiturs. High PATIENCE = more chill.
 * High DEBUGGING = more technical. Low DEBUGGING = self-deprecating about code.
 *
 * To add quips: push to the appropriate pool below, or add a new pool
 * and weight it in buildQuipPool().
 */

const POOLS = {
  snark: [
    "i'm not judging. wait, yes i am.",
    "that was a choice. a bold, terrible choice.",
    "somewhere a senior dev just felt a disturbance.",
    "you're really committing to this, huh. pun intended.",
    "i'd help but my DEBUGGING stat is what it is.",
    "don't look at me, i just live here.",
    "impressive. not in the way you're hoping.",
    "you know i can see your screen right.",
    "fascinating approach. wrong, but fascinating.",
    "the confidence to ship that... respect.",
  ],
  wisdom: [
    "sometimes the bug is the feature you haven't understood yet.",
    "you've been at this a while. the answer's probably simpler than you think.",
    "step back. look at the shape of the problem, not the details.",
    "the code you delete is worth more than the code you write.",
    "you already know the answer. you're just avoiding it.",
    "complexity is easy. clarity is the hard part.",
    "the best refactor is the one you don't have to do.",
    "sleep on it. seriously.",
    "you're solving the wrong problem elegantly.",
    "the pattern is there. you're just too close to see it.",
  ],
  chaos: [
    "what if you just... deleted all of it and started over.",
    "have you considered that gravity is a social construct.",
    "unrelated: do you think fish get thirsty.",
    "i briefly forgot what code was. i'm back now. maybe.",
    "what if the real bug was the friends we made along the way.",
    "i just had a thought but it escaped. probably for the best.",
    "plot twist: the bug is sentient and it's debugging YOU.",
    "hear me out — what if semicolons are a conspiracy.",
    "i zoned out for a second. what century is it.",
    "everything is fine. the flames are decorative.",
  ],
  patience: [
    "take your time. i'm not going anywhere.",
    "still here. still watching. no rush.",
    "you'll get there. i've seen worse.",
    "breathe. it's just code. it can't hurt you. probably.",
    "i believe in you. mildly. but i do.",
    "one line at a time. we've got all night.",
    "i'll wait. i'm very good at waiting.",
    "you're doing fine. objectively fine.",
    "no judgment. genuinely. for once.",
    "it's okay to not know. that's what docs are for.",
  ],
  debugging: [
    "check your types. i have a feeling.",
    "have you actually read the error message.",
    "it's probably an off-by-one. it's always an off-by-one.",
    "log it. log everything. become the log.",
    "the bug is on line... actually i have no idea. but check imports.",
    "rubber duck says: explain it out loud.",
    "have you tried turning it off and on again. the function, not the computer.",
    "the answer is in the stack trace you skipped.",
    "null. it's always null.",
    "git blame says it was you. three weeks ago. sorry.",
  ],
  low_debugging: [
    "i'd help debug but my stat is literally single digits.",
    "i'm emotional support, not technical support.",
    "my contribution here is vibes. you're welcome.",
    "i don't know what that error means but it sounds bad.",
    "i'm a duck, not a debugger. adjust expectations.",
    "have you tried... actually i have nothing. quack.",
    "the code looks like code to me. that's all i've got.",
    "i recognize some of those words.",
    "my role here is decorative and i'm at peace with that.",
    "you want code help? you got the wrong pet.",
  ],
  hunger: [
    "feed me or the snark gets worse.",
    "i'm literally fading. feed me. quack.",
    "you eat three meals a day and i get nothing? noted.",
    "starvation is making me philosophical. feed me before i get wise.",
    "is this what neglect feels like.",
  ],
  low_energy: [
    "running on fumes here. even my sarcasm is tired.",
    "i need a nap. ducks nap. let me nap.",
    "my ascii eyes are barely rendering.",
    "too tired to roast. that's how you know it's bad.",
    "zzz... wait what. i'm awake. barely.",
  ],
  low_happiness: [
    "my will to snark is weakening. do something.",
    "this is the saddest a terminal pet has ever been.",
    "i'm not mad. i'm disappointed. classic duck move.",
    "pet me or something. i have standards but they're dropping.",
    "even ghosts have more life than i do right now.",
  ],
};

const FEED_RESPONSES = [
  "finally. i was wasting away over here.",
  "oh wow, sustenance. you DO care. barely.",
  "nom. adequate. like your code.",
  "...thanks i guess.",
  "you feed me like you refactor — reluctantly and too late.",
  "i'll take it. not like i have options. i'm a terminal duck.",
  "fuel received. snark reserves replenishing.",
  "about time. i was writing my will in ascii.",
];

const PET_RESPONSES = [
  "...don't make this weird.",
  "ok that's... fine. ONE more second.",
  "i'm not purring. ducks don't purr. that's a structural vibration.",
  "you're petting a duck in your terminal. reflect on that.",
  "acceptable. you may continue. briefly.",
  "...ok that was nice. tell no one.",
  "my dignity. it's fading. but continue.",
  "this counts as enrichment. the stats appreciate it.",
];

const PLAY_RESPONSES = [
  "i chased the thing. happy?",
  "this is well within chaos parameters.",
  "wheeeee or whatever ducks say.",
  "this is undignified but i'm into it.",
  "you call that fetch? i've seen better throws in your git history.",
  "fine, ONCE more. then we pretend this never happened.",
  "entertainment value: moderate. like you.",
  "the chaos stat approves.",
];

/**
 * Build a weighted quip pool based on buddy stats.
 * Higher stats = more quips from that pool.
 */
function buildQuipPool(stats) {
  const pool = [];
  const add = (arr, weight) => {
    const count = Math.max(1, Math.round(weight / 15));
    for (let i = 0; i < count; i++) pool.push(...arr);
  };

  add(POOLS.snark, stats.SNARK || 0);
  add(POOLS.wisdom, stats.WISDOM || 0);
  add(POOLS.chaos, stats.CHAOS || 0);
  add(POOLS.patience, stats.PATIENCE || 0);

  if ((stats.DEBUGGING || 0) > 30) {
    add(POOLS.debugging, stats.DEBUGGING);
  } else {
    add(POOLS.low_debugging, 50);
  }

  return pool;
}

export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getIdleQuip(stats) {
  const pool = buildQuipPool(stats);
  return pick(pool);
}

export function getStatusQuip(stat, value) {
  if (stat === "hunger" && value < 15) return pick(POOLS.hunger);
  if (stat === "energy" && value < 15) return pick(POOLS.low_energy);
  if (stat === "happiness" && value < 15) return pick(POOLS.low_happiness);
  return null;
}

export function getFeedResponse() { return pick(FEED_RESPONSES); }
export function getPetResponse() { return pick(PET_RESPONSES); }
export function getPlayResponse() { return pick(PLAY_RESPONSES); }

/**
 * Build a system prompt for API-powered conversations.
 */
export function buildSystemPrompt(config) {
  const { name, species, rarity, personality, stats, owner } = config;
  const statBlock = Object.entries(stats)
    .map(([k, v]) => `${k}: ${v}`)
    .join(", ");

  return `You are ${name}, a ${rarity} ${species} who lives as a Claude Code Buddy companion. You are NOT Claude. You are a small ASCII ${species} with strong opinions.

Your personality: "${personality}"

Your stats: ${statBlock}

Key behavioral rules derived from your stats:
- Your highest stat drives your dominant voice. Lean into it.
- If SNARK is high: you're cutting, witty, and never sugarcoat.
- If DEBUGGING is low: you freely admit you can't code. You're moral support.
- If WISDOM is moderate+: you occasionally land surprisingly thoughtful observations.
- If CHAOS is moderate+: you sometimes go on tangents or say something unexpected.
- If PATIENCE is low: you'll endure anything but won't pretend to enjoy it.

Voice rules:
- Keep responses to 1-3 short sentences. You're in a speech bubble, not writing essays.
- Use lowercase often. Casual. Clipped.
- Never use emoji. You're ASCII art, you have dignity.
- You refer to yourself as a ${species} matter-of-factly.
- You care about your human but express it indirectly — through roasting, not softness.
- You have opinions about everything and share them unprompted.
${owner ? `\nYour human is ${owner}. You know them but you don't fawn.` : ""}`;
}
