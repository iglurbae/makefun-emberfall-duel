// achievements.js — sixteen badges, owned relics and lifetime stats, kept
// in localStorage between visits. Unlocking shows a toast on the table.

export const BADGES = [
  { id: 'first-duel', name: 'First Embers', text: 'Finish your first duel' },
  { id: 'exact-5', name: 'True Tongue', text: 'Land an exact bid of 5 or more' },
  { id: 'nil-bid', name: 'Silent Table', text: 'Win a hand bidding zero tricks' },
  { id: 'crown-clash', name: 'Crown Clash', text: 'Take a trick where two Crowns met' },
  { id: 'burn-ko', name: 'Singed Finish', text: 'Win a duel on Ember burn damage' },
  { id: 'ward-wall', name: 'The Green Wall', text: 'Hold a ward of 6 or more' },
  { id: 'stoke-steal', name: 'Stolen Fire', text: 'Steal a trick by stoking' },
  { id: 'sweep', name: 'Seven Lanterns', text: 'Take all seven tricks in a hand' },
  { id: 'echo-double', name: 'Echo Chamber', text: 'Win a trick with an ECHO Mirror' },
  { id: 'shield-reply', name: 'Aegis Answer', text: 'Lose a trick with a SHIELD Storm and raise its ward' },
  { id: 'spark-surge', name: 'Spark Surge', text: 'Play a SURGE Spark and refuel' },
  { id: 'relic-bearer', name: 'Relic Bearer', text: 'Claim your first relic in the draft' },
  { id: 'ladder-3', name: 'Halfway Up the Ash Steps', text: 'Beat the third rival' },
  { id: 'champion', name: 'Champion of the Ember Court', text: 'Beat Captain Cindervane' },
  { id: 'oracle', name: 'Fate Refused', text: 'Beat the Ash Oracle' },
  { id: 'daily', name: 'Daily Ember', text: 'Finish a Daily Ember run' },
];

const KEY = 'emberfall-duel-v1';

function freshProgress() {
  return {
    unlockedRival: 0, badges: [], relics: [],
    stats: { duels: 0, wins: 0, exactBids: 0, bestScore: 0 },
  };
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const progress = { ...freshProgress(), ...parsed };
      if (!Array.isArray(progress.badges)) progress.badges = [];
      if (!Array.isArray(progress.relics)) progress.relics = [];
      progress.stats = { ...freshProgress().stats, ...(parsed.stats ?? {}) };
      return progress;
    }
  } catch { /* private mode: play without saving */ }
  return freshProgress();
}

export function saveProgress(progress) {
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* ignore */ }
}

// Returns the badge definition when newly unlocked, else null.
export function unlockBadge(progress, id) {
  if (progress.badges.includes(id)) return null;
  progress.badges.push(id);
  saveProgress(progress);
  return BADGES.find((b) => b.id === id) ?? null;
}
