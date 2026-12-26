// Everything that differs between monsters. Metres and seconds; x side, y up, z forward.
export const SPECIES = {
  bau: {
    name: '바우',
    hp: 360,
    skills: [['taunt', '시선 끌기'], ['slam', '들이받기']],
    weak: '뒤쪽 약점',
    role: '지켜 주는 짝', // measured: with it the player keeps more hearts
    armour: 54,
    distance: 1.9,
    model: new URL('../../assets/bau.glb', import.meta.url).href,
    leg: 0.32,
    glow: 0xff8a1e,
    stone: 0x6b6259,
    attacks: ['charge', 'rocks', 'sweep'],
    opening: ['charge', 'rocks', 'charge', 'sweep'],
    // Balls the shots are tested against. The first one along the line of fire counts.
    shape: [
      { part: 'plate', plate: 'head', joint: 'head', x: 0, y: 0.46, z: 0.42, r: 0.16 },
      { part: 'plate', plate: 'left', joint: 'chest', x: 0.14, y: 0.48, z: 0.15, r: 0.18 },
      { part: 'plate', plate: 'right', joint: 'chest', x: -0.14, y: 0.48, z: 0.15, r: 0.18 },
      { part: 'body', joint: 'spine', x: 0, y: 0.43, z: -0.02, r: 0.22 },
      { part: 'body', joint: 'hips', x: 0, y: 0.38, z: -0.2, r: 0.19 },
      { part: 'body', joint: 'head', x: 0, y: 0.34, z: 0.5, r: 0.11 },
      { part: 'body', x: 0, y: 0.16, z: 0.22, r: 0.16 },
      { part: 'body', x: 0, y: 0.16, z: -0.22, r: 0.16 },
      { part: 'core', joint: 'hips', x: 0, y: 0.43, z: -0.4, r: 0.12 },
    ],
    // Stone slabs that sit on the body and break off.
    plates: {
      head: { joint: 'head', slabs: [{ x: 0, y: 0.52, z: 0.4, r: 0.1, rx: 0.5, flat: 0.5 }, { x: 0, y: 0.45, z: 0.5, r: 0.06, rx: 1 }] },
      left: { joint: 'chest', slabs: [{ x: 0.13, y: 0.57, z: 0.14, r: 0.145, rz: -0.75 }, { x: 0.19, y: 0.43, z: 0.16, r: 0.12, rz: -1.25 }] },
      right: { joint: 'chest', slabs: [{ x: -0.13, y: 0.57, z: 0.14, r: 0.145, rz: 0.75 }, { x: -0.19, y: 0.43, z: 0.16, r: 0.12, rz: 1.25 }] },
    },
    // Same body, other nature. fire: colour of what glows; habit: how it fights; native: what it already knows as a pet.
    variants: [
      { name: '바우', tint: 0xffffff, native: 'heat', hint: '돌진한 뒤 뒤쪽 약점이 드러나요.' },
      { name: '검은 바우', tint: 0x5d5a6e, glow: 0x58b8ff, fire: 0x2f8dff, stone: 0x41404c, native: 'chase', hint: '돌진을 두 번 이어서 해요.', habit: { again: 0.55, likes: 'charge' } },
      { name: '이끼 바우', tint: 0x9aa583, glow: 0xb4f04a, fire: 0x7fd22a, stone: 0x56653f, native: 'guard', hint: '갑옷이 두껍고 돌을 많이 던져요.', habit: { armour: 1.45, hp: 0.9, rocks: 1, likes: 'rocks' } },
      { name: '서리 바우', tint: 0xdfe9f2, glow: 0xa6f3ff, fire: 0x7fdcf5, stone: 0xa9b8c6, native: 'opening', hint: '꼬리를 자주, 더 빨리 휘둘러요.', habit: { sweep: 0.86, armour: 0.8, likes: 'sweep' } },
    ],
  },
  // Quick and light. Hides its weak spot in the chest and only bares it to blind you.
  gru: {
    name: '그루',
    hp: 290,
    skills: [['blind', '눈부시게'], ['ambush', '숨어들기']],
    weak: '가슴 약점',
    role: '빨리 끝내는 짝', // measured: fights are over a fifth sooner, with fewer hearts left
    armour: 42,
    distance: 2.05,
    model: new URL('../../assets/gru.glb', import.meta.url).href,
    leg: 0.45,
    glow: 0x8dff7a,
    stone: 0x4d4030,
    hidesCore: true,
    throat: 1.7,
    pick: [0, 1, -1.3], // its moss changes colour, not its bark
    mouth: { x: 0, y: 0.55, z: 0.72 },
    coreJoint: 'chest',
    coreTilt: -1.35,
    attacks: ['flash', 'wave', 'hush'],
    opening: ['flash', 'wave', 'hush', 'flash'],
    shape: [
      { part: 'core', joint: 'chest', x: 0.01, y: 0.44, z: 0.32, r: 0.12 },
      { part: 'plate', plate: 'head', joint: 'head', x: 0.01, y: 0.75, z: 0.5, r: 0.13 },
      { part: 'plate', plate: 'left', joint: 'chest', x: 0.13, y: 0.58, z: 0.18, r: 0.16 },
      { part: 'plate', plate: 'right', joint: 'chest', x: -0.13, y: 0.58, z: 0.18, r: 0.16 },
      { part: 'body', joint: 'spine', x: 0, y: 0.54, z: -0.04, r: 0.18 },
      { part: 'body', joint: 'hips', x: 0, y: 0.54, z: -0.32, r: 0.18 },
      { part: 'body', joint: 'head', x: 0.01, y: 0.61, z: 0.62, r: 0.11 },
      { part: 'body', x: 0, y: 0.22, z: 0.24, r: 0.16 },
      { part: 'body', x: 0, y: 0.22, z: -0.38, r: 0.16 },
    ],
    plates: {
      head: { joint: 'head', slabs: [{ x: 0.01, y: 0.795, z: 0.5, r: 0.075, rx: 0.55, flat: 0.45 }] },
      left: { joint: 'chest', slabs: [{ x: 0.11, y: 0.66, z: 0.16, r: 0.12, rz: -0.75 }, { x: 0.16, y: 0.54, z: 0.18, r: 0.1, rz: -1.25 }] },
      right: { joint: 'chest', slabs: [{ x: -0.11, y: 0.66, z: 0.16, r: 0.12, rz: 0.75 }, { x: -0.16, y: 0.54, z: 0.18, r: 0.1, rz: 1.25 }] },
    },
    variants: [
      { name: '그루', tint: 0xffffff, native: 'scent', hint: '가슴이 빛날 때가 약점이지만, 터지는 순간에는 딴 데를 봐야 해요.' },
      { name: '단풍 그루', tint: 0xe6c3ac, glow: 0xff7b4a, fire: 0xff5a24, stone: 0x55301f, native: 'spark', hint: '땅을 자주 굴러요. 폰을 높이 들 준비를 하세요.', habit: { likes: 'wave', hp: 1.05 } },
      { name: '밤 그루', tint: 0x8a84a6, glow: 0xb58cff, fire: 0x8d55ff, stone: 0x2f2a3a, native: 'rhythm', hint: '자주 숨어요. 숨으면 움직이지도 쏘지도 마세요.', habit: { likes: 'hush', armour: 1.15 } },
    ],
  },
}

// Who comes, in this order; afterwards anyone.
export const ROUTE = [['bau', 0], ['bau', 1], ['gru', 0], ['bau', 2], ['gru', 1], ['bau', 3], ['gru', 2]]
export const nature = ({ species, variant }) => SPECIES[species].variants[variant]
