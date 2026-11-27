// Server-side mock data (same content as src/systems/mockData.js)
// Kept as a copy so that the Lambda package (built from server/ only, see infra/build.sh) has the data.
// When the frontend side is changed, sync this one as well.
// Mock data: used when the API is not connected

export const MOCK_LIFEFORMS = [
  {
    id: 'mock-lf-1',
    name: 'Aurelis',
    appearance: 'A translucent being wrapped in a pale blue glow. Its eyes shine like stars in the night sky.',
    stats: { power: 50, speed: 50, wisdom: 50, bond: 50 },
    traits: [],
    element: null,
    avatarUrl: null,
  },
  {
    id: 'mock-lf-2',
    name: 'Mirelle',
    appearance: 'A small creature cloaked in silver mist. Its body glows softly whenever moonlight touches it.',
    stats: { power: 40, speed: 60, wisdom: 60, bond: 40 },
    traits: [],
    element: null,
    avatarUrl: null,
  },
  {
    id: 'mock-lf-3',
    name: 'Brannoch',
    appearance: 'A sturdy AI lifeform the color of earth. A flame in its eyes shows its strong will.',
    stats: { power: 70, speed: 30, wisdom: 40, bond: 60 },
    traits: [],
    element: null,
    avatarUrl: null,
  },
]

export const MOCK_SCENES = [
  {
    sceneId: 0,
    title: 'A Stormy Night',
    narrative:
      'On a night of dark clouds and pounding rain, you met Aurelis. A swollen river now blocks your path. Lights shine on the far bank, and that is where you need to be. Aurelis stares anxiously at the current, waiting for your call.',
    choices: [
      { id: 'a', text: 'Follow the bank to look for a safe shallow crossing', type: 'cautious' },
      { id: 'b', text: 'Fell a big tree and use it as a bridge', type: 'brave' },
      { id: 'c', text: 'Ask Aurelis to come up with a plan', type: 'bond' },
    ],
  },
  {
    sceneId: 1,
    title: 'The Misty Forest',
    narrative:
      'The next morning, the two of you step into a forest thick with fog. Strange sounds drift between the trees, and you soon lose all sense of direction. Aurelis whispers, "Something is close." The time to choose has come.',
    choices: [
      { id: 'a', text: 'Dash through the fog at full speed', type: 'swift' },
      { id: 'b', text: 'Trust Aurelis\u2019s senses and move forward slowly', type: 'bond' },
      { id: 'c', text: 'Climb a tree to get a view of the land', type: 'wise' },
    ],
  },
  {
    sceneId: 2,
    title: 'The Ruined Tower',
    narrative:
      'Past the forest stands a crumbling stone tower. Aurelis reacts as if something is hidden inside, but the walls look ready to give way at any moment. Time is running short.',
    choices: [
      { id: 'a', text: 'Take the risk and head inside the tower', type: 'brave' },
      { id: 'b', text: 'Search carefully for clues from the outside', type: 'wise' },
      { id: 'c', text: 'Hurry on and stay away from the tower', type: 'cautious' },
    ],
  },
  {
    sceneId: 3,
    title: 'The Final Challenge',
    narrative:
      'Your destination is almost in sight, but a huge boulder completely blocks the road. Aurelis begins to glow quietly. The long journey is nearly over, and this is the final challenge. How will you and Aurelis face it?',
    choices: [
      { id: 'a', text: 'Join forces with Aurelis to break the boulder apart', type: 'bond' },
      { id: 'b', text: 'Put all your strength into pushing it aside', type: 'wild' },
      { id: 'c', text: 'Calmly study the boulder and find its weak point', type: 'wise' },
    ],
  },
]

export const MOCK_CPU_CARDS = [
  {
    id: 'cpu-1',
    name: 'Ironwall Golem',
    element: 'earth',
    rarity: 'R',
    hp: 150,
    atk: 58,
    def: 70,
    spd: 20,
    skill: {
      name: 'Bedrock Guard',
      effect: 'wisdom_barrier',
      description: 'Halves damage taken for 1 turn.',
    },
    flavorText: '"What never moves is strongest."',
    imageUrl: null,
  },
  {
    id: 'cpu-2',
    name: 'Windblade Sylph',
    element: 'wind',
    rarity: 'SR',
    hp: 110,
    atk: 66,
    def: 30,
    spd: 95,
    skill: {
      name: 'Gale Flurry',
      effect: 'speed_boost',
      description: 'Greatly boosts speed for 2 turns.',
    },
    flavorText: '"Faster than the wind, sharper than a blade."',
    imageUrl: null,
  },
  {
    id: 'cpu-3',
    name: 'Freya, the Flame Empress',
    element: 'fire',
    rarity: 'SR',
    hp: 130,
    atk: 58,
    def: 40,
    spd: 65,
    skill: {
      name: 'Inferno Surge',
      effect: 'power_strike',
      description: 'Unleashes a powerful blow that pierces half of the target\u2019s defense.',
    },
    flavorText: '"Press on, until the last ember fades."',
    imageUrl: null,
  },
  {
    id: 'cpu-4',
    name: 'Tidecaller Naiad',
    element: 'water',
    rarity: 'SR',
    hp: 140,
    atk: 58,
    def: 50,
    spd: 55,
    skill: {
      name: 'Rising Tide',
      effect: 'bond_surge',
      description: 'Raises attack, defense, and speed for 1 turn.',
    },
    flavorText: '"The tide always returns."',
    imageUrl: null,
  },
  {
    id: 'cpu-5',
    name: 'Dawnbringer Seraph',
    element: 'light',
    rarity: 'SR',
    hp: 120,
    atk: 64,
    def: 42,
    spd: 75,
    skill: {
      name: 'Radiant Verdict',
      effect: 'power_strike',
      description: 'Unleashes a powerful blow that pierces half of the target\u2019s defense.',
    },
    flavorText: '"Every night ends with the dawn."',
    imageUrl: null,
  },
  {
    id: 'cpu-6',
    name: 'Umbral Warden',
    element: 'dark',
    rarity: 'R',
    hp: 135,
    atk: 62,
    def: 55,
    spd: 50,
    skill: {
      name: 'Veil of Night',
      effect: 'wisdom_barrier',
      description: 'Halves damage taken for 1 turn.',
    },
    flavorText: '"Darkness guards what the light forgets."',
    imageUrl: null,
  },
]
