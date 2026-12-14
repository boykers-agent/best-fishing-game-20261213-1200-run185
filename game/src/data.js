// Cloudhook — data tables: sky spots, species, tackle, quests.
// Everything the simulation needs to know about the sky sea lives here so
// main.js can stay about behaviour: drawing, timing, and the fight.

export const SPOTS = [
  {
    id: 'dawn', name: 'Dawn Shelf', unlock: 0, sky: ['#2b4a7a', '#e88ca0', '#ffd9a0'],
    cloud: '#fff3e2', pool: '#7fd4e8', windBase: 0.6,
    blurb: 'A calm shelf of morning cloud. Gentle fish, honest wind.',
  },
  {
    id: 'storm', name: 'Storm Reef', unlock: 260, sky: ['#1d2b45', '#4a6a8a', '#9fc4d8'],
    cloud: '#dfe9f2', pool: '#4aa8c8', windBase: 1.5,
    blurb: 'Thunderheads grind together. Strong fish ride the gusts.',
  },
  {
    id: 'moon', name: 'Moonlit Hollow', unlock: 700, sky: ['#0d1230', '#2c3a6e', '#7a8ac8'],
    cloud: '#e6e9ff', pool: '#5a7ae0', windBase: 0.9,
    blurb: 'A still hollow where the moon pools in the cloud. Rare, shy fish.',
  },
  {
    id: 'ember', name: 'Ember Updraft', unlock: 1500, sky: ['#3a1630', '#a03a4a', '#ffb060'],
    cloud: '#ffe4c8', pool: '#e88a5a', windBase: 1.9,
    blurb: 'Hot air boils up from a volcano far below. Only legends swim here.',
  },
];

// layer: 0 surface skim, 1 mid-cloud, 2 deep cloud. bait: preferred bait id.
// fight: steady | dasher | diver | spinner | brute. hours: [dawn, day, dusk, night] activity 0..1.
export const SPECIES = [
  { id: 'puffminnow', name: 'Puff Minnow', spot: 0, layer: 0, rarity: 0, kg: [0.1, 0.5], value: 6, bait: 'crumb', fight: 'steady', hours: [1, 1, 0.7, 0.3], body: '#f2e6c8', fin: '#e0a458', shape: 'round' },
  { id: 'dawnperch', name: 'Dawn Perch', spot: 0, layer: 1, rarity: 0, kg: [0.4, 1.6], value: 14, bait: 'crumb', fight: 'steady', hours: [1, 0.8, 0.6, 0.2], body: '#f7b267', fin: '#c85a3a', shape: 'perch' },
  { id: 'kitesmelt', name: 'Kite Smelt', spot: 0, layer: 0, rarity: 1, kg: [0.3, 1.1], value: 26, bait: 'feather', fight: 'dasher', hours: [0.8, 1, 0.8, 0.2], body: '#a8e0e8', fin: '#3a8ab0', shape: 'sleek' },
  { id: 'cloudcarp', name: 'Cloud Carp', spot: 0, layer: 2, rarity: 1, kg: [1.5, 5.5], value: 42, bait: 'dewberry', fight: 'brute', hours: [0.7, 0.7, 1, 0.5], body: '#e8d8f0', fin: '#9a6ac8', shape: 'round' },
  { id: 'sunfin', name: 'Sunfin Tetra', spot: 0, layer: 1, rarity: 2, kg: [0.2, 0.8], value: 70, bait: 'feather', fight: 'spinner', hours: [1, 0.6, 0.4, 0.05], body: '#ffd94a', fin: '#e07830', shape: 'perch' },
  { id: 'gustpike', name: 'Gust Pike', spot: 1, layer: 1, rarity: 1, kg: [1.2, 4.8], value: 58, bait: 'stormfly', fight: 'dasher', hours: [0.6, 0.9, 0.9, 0.4], body: '#7ab8a0', fin: '#2c6e58', shape: 'sleek' },
  { id: 'thunderbass', name: 'Thunder Bass', spot: 1, layer: 2, rarity: 2, kg: [2.5, 8.0], value: 110, bait: 'stormfly', fight: 'brute', hours: [0.5, 0.7, 1, 0.6], body: '#5a7ab8', fin: '#f0d94a', shape: 'perch' },
  { id: 'rainneedle', name: 'Rain Needle', spot: 1, layer: 0, rarity: 2, kg: [0.4, 1.4], value: 88, bait: 'feather', fight: 'dasher', hours: [0.7, 0.7, 0.7, 0.7], body: '#c8e4f2', fin: '#5a9ac8', shape: 'sleek' },
  { id: 'volteel', name: 'Volt Eel', spot: 1, layer: 2, rarity: 3, kg: [1.8, 6.5], value: 190, bait: 'stormfly', fight: 'spinner', hours: [0.3, 0.4, 0.8, 1], body: '#3a4a8a', fin: '#ffe94a', shape: 'eel' },
  { id: 'hailsturgeon', name: 'Hail Sturgeon', spot: 1, layer: 2, rarity: 3, kg: [6, 16], value: 260, bait: 'dewberry', fight: 'brute', hours: [0.5, 0.5, 0.6, 0.6], body: '#9ab8c8', fin: '#e8f4fa', shape: 'sleek' },
  { id: 'moongoby', name: 'Moon Goby', spot: 2, layer: 1, rarity: 1, kg: [0.3, 1.2], value: 64, bait: 'moonmoth', fight: 'steady', hours: [0.3, 0.1, 0.7, 1], body: '#d8dcf5', fin: '#7a86c8', shape: 'round' },
  { id: 'starlingkoi', name: 'Starling Koi', spot: 2, layer: 0, rarity: 2, kg: [1.0, 3.6], value: 140, bait: 'moonmoth', fight: 'spinner', hours: [0.4, 0.2, 0.8, 1], body: '#f5f0e6', fin: '#e04a6a', shape: 'koi' },
  { id: 'nightdiver', name: 'Night Diver', spot: 2, layer: 2, rarity: 3, kg: [2.2, 7.5], value: 240, bait: 'moonmoth', fight: 'diver', hours: [0.2, 0.05, 0.6, 1], body: '#2c3a6e', fin: '#a8c8ff', shape: 'sleek' },
  { id: 'auroratrout', name: 'Aurora Trout', spot: 2, layer: 1, rarity: 4, kg: [1.5, 5.0], value: 420, bait: 'feather', fight: 'dasher', hours: [0.3, 0.1, 0.7, 1], body: '#6ae0b8', fin: '#b86ae0', shape: 'perch' },
  { id: 'emberray', name: 'Ember Ray', spot: 3, layer: 2, rarity: 3, kg: [4, 13], value: 380, bait: 'embergrub', fight: 'diver', hours: [0.6, 0.8, 1, 0.5], body: '#a03a3a', fin: '#ffb060', shape: 'ray' },
  { id: 'ashphoenix', name: 'Ash Phoenixfish', spot: 3, layer: 0, rarity: 4, kg: [1.2, 4.2], value: 650, bait: 'embergrub', fight: 'spinner', hours: [0.9, 0.7, 1, 0.3], body: '#ff8a3a', fin: '#ffd94a', shape: 'koi' },
  { id: 'magmasaur', name: 'Magmasaur', spot: 3, layer: 2, rarity: 4, kg: [9, 24], value: 900, bait: 'embergrub', fight: 'brute', hours: [0.5, 0.6, 0.8, 0.8], body: '#5a2c2c', fin: '#ff6a3a', shape: 'eel' },
  { id: 'skywhale', name: 'The Sky Whale', spot: 3, layer: 1, rarity: 5, kg: [30, 60], value: 2500, bait: 'moonmoth', fight: 'brute', hours: [0.4, 0.3, 0.9, 0.9], body: '#8ab8e0', fin: '#e8f4ff', shape: 'whale' },
];

export const RARITY = ['Common', 'Uncommon', 'Rare', 'Epic', 'Mythic', 'Legendary'];
export const RARITY_COLORS = ['#b8c4cc', '#7ad88a', '#5ab8ff', '#c87aff', '#ffb03a', '#ff5a7a'];

export const BAITS = [
  { id: 'crumb', name: 'Sky Crumb', price: 2, blurb: 'Breadcrumbs from the dock bakery. Minnows approve.' },
  { id: 'feather', name: 'Drift Feather', price: 6, blurb: 'A feather that never lands. Fast fish chase it.' },
  { id: 'dewberry', name: 'Dewberry', price: 9, blurb: 'Sweet berries gathered off cloud-vines at dawn.' },
  { id: 'stormfly', name: 'Stormfly', price: 14, blurb: 'It crackles. Storm Reef fish cannot resist.' },
  { id: 'moonmoth', name: 'Moon Moth', price: 20, blurb: 'Glows softly. Night fish rise for it.' },
  { id: 'embergrub', name: 'Ember Grub', price: 30, blurb: 'Warm to the touch. Ember fish hunt by heat.' },
];

export const RODS = [
  { name: 'Bamboo Dock Rod', price: 0, power: 1.0, tension: 1.0, blurb: 'Bent, honest, yours.' },
  { name: 'Kitewood Rod', price: 180, power: 1.25, tension: 0.88, blurb: 'Flexes with the wind instead of against it.' },
  { name: 'Stormglass Rod', price: 520, power: 1.55, tension: 0.76, blurb: 'Fused by lightning on Storm Reef. Sings in gusts.' },
  { name: 'Aurora Rod', price: 1300, power: 1.95, tension: 0.64, blurb: 'Strung with captured northern light.' },
];

export const LINES = [
  { name: 'Twine Line', price: 0, strength: 1.0, blurb: 'Fine for minnows.' },
  { name: 'Silk Line', price: 140, strength: 1.35, blurb: 'Spun by cloud-spiders. Forgiving.' },
  { name: 'Skywire', price: 460, strength: 1.8, blurb: 'Braided kite string and silver thread.' },
];

export const WEATHERS = [
  { id: 'calm', name: 'Calm', wind: 0.4, rare: 1.0, icon: '☀' },
  { id: 'breeze', name: 'Breeze', wind: 1.0, rare: 1.1, icon: '🍃' },
  { id: 'gust', name: 'Gust Front', wind: 2.2, rare: 1.35, icon: '💨' },
  { id: 'lightrain', name: 'Light Rain', wind: 0.8, rare: 1.5, icon: '🌦' },
  { id: 'aurora', name: 'Aurora Veil', wind: 0.6, rare: 2.0, icon: '✨' },
];

export const QUESTS = [
  { id: 'q1', text: 'Land 3 fish', goal: 3, kind: 'catch', reward: 40 },
  { id: 'q2', text: 'Score a PERFECT strike', goal: 1, kind: 'perfect', reward: 60 },
  { id: 'q3', text: 'Record 4 species in the Atlas', goal: 4, kind: 'species', reward: 120 },
  { id: 'q4', text: 'Land a fish over 4 kg', goal: 4, kind: 'weight', reward: 160 },
  { id: 'q5', text: 'Land 15 fish total', goal: 15, kind: 'catch', reward: 220 },
  { id: 'q6', text: 'Catch a Rare or better fish', goal: 2, kind: 'rarity', reward: 320 },
  { id: 'q7', text: 'Record 10 species in the Atlas', goal: 10, kind: 'species', reward: 520 },
  { id: 'q8', text: 'Land the Sky Whale', goal: 1, kind: 'whale', reward: 2000 },
];
