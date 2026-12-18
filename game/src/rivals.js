// rivals.js — the campaign ladder: six open-table duellists of the Ember
// Court, each with a readable personality the player can learn and
// counter, and a signature relic shown on the table. `skill` drives how
// often the rival finds the best card; `nerve` how boldly it bids and
// stokes. `mark` is the portrait monogram that tells rivals apart at a
// glance, beside their suit sigil and ring colour.

export const RIVALS = [
  {
    id: 'pip', name: 'Pip the Kindling', title: 'Apprentice of the Ash Steps',
    life: 20, skill: 0.35, nerve: 0.25, colour: '#ffb35c', sigil: 'ember', mark: 'P',
    relic: 'gilded-purse',
    taunt: 'I bid what I feel. Feelings are never wrong. Mostly.',
    tell: 'Leads his lowest card and forgets trump exists until it bites him.',
  },
  {
    id: 'mara', name: 'Mara Tidecaller', title: 'Keeper of the Ninth Wave',
    life: 24, skill: 0.55, nerve: 0.4, colour: '#2fb7ff', sigil: 'tide', mark: 'M',
    relic: 'tide-charm',
    taunt: 'Every trick returns to the sea, duellist. So will yours.',
    tell: 'Hoards Tide to mend deep, and underbids by one when her hand looks plain.',
  },
  {
    id: 'thorn', name: 'Brother Thorn', title: 'Warden of the Green Ward',
    life: 26, skill: 0.65, nerve: 0.35, colour: '#58d977', sigil: 'thorn', mark: 'B',
    relic: 'thorn-sigil',
    taunt: 'Strike, then. The ward remembers every blow.',
    tell: 'Starts warded, wins cheap Thorn tricks early, then bids exactly.',
  },
  {
    id: 'sella', name: 'Sella Star-Reader', title: 'Cartographer of Falling Light',
    life: 28, skill: 0.75, nerve: 0.6, colour: '#ffd23f', sigil: 'star', mark: 'S',
    relic: 'stoke-forge',
    taunt: 'I have read tonight in the embers. It does not favour you.',
    tell: 'Stokes cheaply and often, and bids one bold when rich.',
  },
  {
    id: 'cinder', name: 'Captain Cindervane', title: 'Champion of the Ember Court',
    life: 30, skill: 0.88, nerve: 0.7, colour: '#ff7a2f', sigil: 'ember', mark: 'C',
    relic: 'crownbrand',
    taunt: 'Seven tricks, seven lessons. You may keep the bruises.',
    tell: 'Saves the Crown of trump for your Crown — her Crown tax bites twice.',
  },
  {
    id: 'oracle', name: 'The Ash Oracle', title: 'Last voice of the Fallen Hearth',
    life: 34, skill: 1, nerve: 0.85, colour: '#c9a7ff', sigil: 'star', mark: '◉',
    relic: 'star-lens',
    taunt: 'I have seen this hand a thousand times. Play it anyway.',
    tell: 'Near-perfect: exact bids, cheapest winning card, stokes only to steal.',
  },
];

export function rivalById(id) {
  return RIVALS.find((r) => r.id === id) ?? RIVALS[0];
}
