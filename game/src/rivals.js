// rivals.js — the campaign ladder: six open-table duellists, each with a
// readable personality the player can learn and counter. `skill` drives how
// often the rival finds the best card; `nerve` how boldly it bids and stokes.

export const RIVALS = [
  {
    id: 'pip', name: 'Pip the Kindling', title: 'Apprentice of the Ash Steps',
    life: 20, skill: 0.35, nerve: 0.25, colour: '#ffb35c', sigil: 'ember',
    taunt: 'I bid what I feel. Feelings are never wrong. Mostly.',
    tell: 'Leads his lowest card and forgets trump exists until it bites him.',
  },
  {
    id: 'mara', name: 'Mara Tidecaller', title: 'Keeper of the Ninth Wave',
    life: 24, skill: 0.55, nerve: 0.4, colour: '#2fb7ff', sigil: 'tide',
    taunt: 'Every trick returns to the sea, duellist. So will yours.',
    tell: 'Hoards Tide to mend, and underbids by one when her hand looks plain.',
  },
  {
    id: 'thorn', name: 'Brother Thorn', title: 'Warden of the Green Ward',
    life: 26, skill: 0.65, nerve: 0.35, colour: '#58d977', sigil: 'thorn',
    taunt: 'Strike, then. The ward remembers every blow.',
    tell: 'Wins cheap Thorn tricks early to stack wards, then bids exactly.',
  },
  {
    id: 'sella', name: 'Sella Star-Reader', title: 'Cartographer of Falling Light',
    life: 28, skill: 0.75, nerve: 0.6, colour: '#ffd23f', sigil: 'star',
    taunt: 'I have read tonight in the embers. It does not favour you.',
    tell: 'Counts embers, stokes Star tricks, and bids one bold when rich.',
  },
  {
    id: 'cinder', name: 'Captain Cindervane', title: 'Champion of the Ember Court',
    life: 30, skill: 0.88, nerve: 0.7, colour: '#ff7a2f', sigil: 'ember',
    taunt: 'Seven tricks, seven lessons. You may keep the bruises.',
    tell: 'Saves the Crown of trump for your Crown, and punishes greedy bids.',
  },
  {
    id: 'oracle', name: 'The Ash Oracle', title: 'Last voice of the Fallen Hearth',
    life: 34, skill: 1, nerve: 0.85, colour: '#c9a7ff', sigil: 'star',
    taunt: 'I have seen this hand a thousand times. Play it anyway.',
    tell: 'Near-perfect: exact bids, cheapest winning card, stokes only to steal.',
  },
];

export function rivalById(id) {
  return RIVALS.find((r) => r.id === id) ?? RIVALS[0];
}
