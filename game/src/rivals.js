// rivals.js — the campaign ladder: six open-table glasshouse duellists,
// each with a readable personality the player can learn and counter, and a
// signature relic shown on the table. `skill` drives how often the rival
// finds the best card; `nerve` how boldly it bids and grafts.

export const RIVALS = [
  {
    id: 'pip', name: 'Pip the Sprout', title: 'Apprentice of the Glasshouse',
    life: 20, skill: 0.35, nerve: 0.25, colour: '#e8762d', sigil: 'ember',
    relic: 'gilded-purse',
    taunt: 'I bid what I feel. Feelings are never wrong. Mostly.',
    tell: 'Leads his lowest card and forgets trump exists until it bites him.',
  },
  {
    id: 'mara', name: 'Mara Raincaller', title: 'Keeper of the Ninth Shower',
    life: 24, skill: 0.55, nerve: 0.4, colour: '#2e9fd8', sigil: 'tide',
    relic: 'tide-charm',
    taunt: 'Every trick returns to the rain barrel, duellist. So will yours.',
    tell: 'Hoards Rain to water deep, and underbids by one when her hand looks plain.',
  },
  {
    id: 'thorn', name: 'Brother Fern', title: 'Warden of the Green Ward',
    life: 26, skill: 0.65, nerve: 0.35, colour: '#3da35d', sigil: 'thorn',
    relic: 'thorn-sigil',
    taunt: 'Strike, then. The roots remember every blow.',
    tell: 'Starts warded, wins cheap Fern tricks early, then bids exactly.',
  },
  {
    id: 'sella', name: 'Sella Bloom-Reader', title: 'Cartographer of Opening Petals',
    life: 28, skill: 0.75, nerve: 0.6, colour: '#d94f7a', sigil: 'star',
    relic: 'stoke-forge',
    taunt: 'I have read today in the pollen. It does not favour you.',
    tell: 'Grafts cheaply and often, and bids one bold when rich.',
  },
  {
    id: 'cinder', name: 'Captain Verdane', title: 'Champion of the Verdant Vault',
    life: 30, skill: 0.88, nerve: 0.7, colour: '#e8762d', sigil: 'ember',
    relic: 'crownbrand',
    taunt: 'Seven tricks, seven lessons. You may keep the bruises.',
    tell: 'Saves the Crown of trump for your Crown — her Crown tax bites twice.',
  },
  {
    id: 'oracle', name: 'The Glass Oracle', title: 'Last voice of the First Greenhouse',
    life: 34, skill: 1, nerve: 0.85, colour: '#7d5ba6', sigil: 'star',
    relic: 'star-lens',
    taunt: 'I have seen this hand a thousand times. Play it anyway.',
    tell: 'Near-perfect: exact bids, cheapest winning card, grafts only to steal.',
  },
];

export function rivalById(id) {
  return RIVALS.find((r) => r.id === id) ?? RIVALS[0];
}
