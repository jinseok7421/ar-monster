// Everything that differs between monsters. Metres and seconds; x side, y up, z forward.
export const SPECIES = {
  bau: {
    name: '바우',
    hp: 360,
    skills: [['taunt', '시선 끌기'], ['slam', '들이받기']],
    weak: '뒤쪽 약점',
    role: '지켜 주는 짝', // measured: with it the player keeps more hearts
    armour: 54,
    // How a pet may grow after some fights together. Each changes what its two skills do, and how it looks.
    // slabs: stone, shards: crystal, thorns: dark spikes; each [joint, x, y, z, size, length, lean forward, lean aside].
    forms: {
      wall: { name: '바위 자람', text: '시선을 끄는 펫에게 덤비면 상대가 부딪혀 오래 비틀거리고, 잃은 하트가 하나 돌아와요. 한 싸움에 두 번까지예요.', wild: '웅크리면 갑옷이 돌아와요. 그 전에 약점을 몰아 쏴서 끊으세요.', tint: 0xb9b6b2,
        slabs: [['chest', 0.13, 0.57, 0.12, 0.13, 0.5, 0, -0.75], ['chest', -0.13, 0.57, 0.12, 0.13, 0.5, 0, 0.75], ['spine', 0, 0.63, 0, 0.13, 0.5, 0, 0], ['hips', 0.1, 0.55, -0.17, 0.12, 0.5, -0.2, -0.6], ['hips', -0.1, 0.55, -0.17, 0.12, 0.5, -0.2, 0.6], ['head', 0, 0.51, 0.41, 0.085, 0.5, 0.5, 0]] },
      ember: { name: '불꽃 자람', text: '들이받으면 상대가 불타요. 불은 갑옷을 녹이고, 약점을 맞히면 더 오래 타요.', wild: '달려간 길에 불이 남아요. 불길로 돌아가지 마세요.', core: 1.5,
        shards: [['neck', 0, 0.545, 0.24, 0.022, 0.12, -0.5, 0], ['chest', 0.03, 0.575, 0.13, 0.03, 0.17, -0.55, -0.15], ['spine', -0.03, 0.58, 0.02, 0.036, 0.22, -0.6, 0.12], ['spine', 0.03, 0.57, -0.09, 0.036, 0.2, -0.7, -0.12], ['hips', -0.02, 0.535, -0.2, 0.034, 0.17, -0.8, 0.1]] },
    },
    distance: 1.9, tall: 0.72,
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
    forms: {
      moon: { name: '달빛 자람', text: '상대의 눈이 먼 동안에는 마력도 강한 마법탄도 줄지 않아요.', wild: '빛이 두 번 터져요. 한 번 피했다고 바로 보지 마세요.', core: 1.35,
        shards: [['head', 0.04, 0.785, 0.43, 0.017, 0.2, -0.75, -0.42], ['head', -0.04, 0.785, 0.43, 0.017, 0.2, -0.75, 0.42], ['head', 0.018, 0.795, 0.46, 0.013, 0.13, -0.6, -0.16], ['head', -0.018, 0.795, 0.46, 0.013, 0.13, -0.6, 0.16], ['chest', 0.06, 0.665, 0.14, 0.022, 0.13, -0.6, -0.5], ['chest', -0.06, 0.665, 0.14, 0.022, 0.13, -0.6, 0.5], ['spine', 0, 0.665, 0, 0.022, 0.12, -0.8, 0]] },
      thorn: { name: '가시 자람', text: '숨어들었다가 한 번이 아니라 세 번 물어요.', wild: '땅울림이 두 번 와요. 폰을 조금 더 오래 들고 있으세요.', tint: 0x8c8580,
        thorns: [['neck', 0.02, 0.71, 0.32, 0.027, 0.2, -0.7, -0.15], ['neck', -0.02, 0.7, 0.24, 0.03, 0.24, -0.75, 0.15], ['chest', 0.06, 0.66, 0.16, 0.034, 0.28, -0.8, -0.45], ['chest', -0.06, 0.66, 0.16, 0.034, 0.28, -0.8, 0.45], ['spine', 0.03, 0.655, 0.03, 0.034, 0.27, -0.9, -0.2], ['spine', -0.03, 0.65, -0.08, 0.034, 0.26, -0.95, 0.2], ['hips', 0.03, 0.64, -0.2, 0.032, 0.24, -1, -0.2], ['hips', -0.03, 0.63, -0.31, 0.03, 0.22, -1.1, 0.2], ['tail1', 0, 0.56, -0.47, 0.024, 0.16, -1.5, 0]] },
    },
    distance: 2.05, tall: 0.92,
    model: new URL('../../assets/gru.glb', import.meta.url).href,
    leg: 0.45,
    glow: 0x8dff7a,
    stone: 0x4d4030,
    hidesCore: true,
    restless: 0.75, // later ones hardly pause between attacks: they must not grow easier than the player grows better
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
  // An old turtle that swims through the air. Its weak spot is the belly: bend down to see it, or wait until it rears up.
  neoul: {
    name: '너울',
    hp: 330,
    skills: [['veil', '느린 장막'], ['lift', '띄우기']],
    weak: '배 쪽 약점',
    role: '틈을 만드는 짝',
    armour: 50,
    forms: {
      echo: { name: '메아리 자람', text: '장막 안에서 입힌 상처가, 장막이 걷힐 때 한 번 더 울려요.', wild: '물결이 벽에 부딪혀 되돌아와요. 지나갔다고 바로 일어서지 마세요.', core: 1.4,
        shards: [['spine', 0, 1.37, 0.04, 0.034, 0.2, -0.35, 0], ['spine', 0.1, 1.31, -0.07, 0.028, 0.16, -0.5, -0.4], ['spine', -0.1, 1.31, -0.07, 0.028, 0.16, -0.5, 0.4], ['spine', 0, 1.25, -0.2, 0.026, 0.14, -0.8, 0]] },
      storm: { name: '폭풍 자람', text: '띄운 상대가 더 오래 떠 있고, 어디를 맞혀도 약점을 맞힌 것처럼 아파요.', wild: '내리꽂은 뒤에 한 번 더 날아올라요. 두 번째 그림자도 살피세요.', tint: 0xa9adb8,
        thorns: [['spine', 0, 1.37, 0.1, 0.034, 0.2, -0.5, 0], ['spine', 0, 1.33, -0.05, 0.036, 0.22, -0.7, 0], ['spine', 0, 1.25, -0.2, 0.034, 0.2, -0.95, 0], ['spine', 0.17, 1.25, -0.04, 0.03, 0.17, -0.6, -0.8], ['spine', -0.17, 1.25, -0.04, 0.03, 0.17, -0.6, 0.8]] },
    },
    floats: true, mid: 1.18, // swims at this height
    distance: 2, tall: 1.42,
    model: new URL('../../assets/neoul.glb', import.meta.url).href,
    glow: 0x35d6e8,
    stone: 0x4c5560,
    throat: 0.72,
    restless: 0.5,
    pick: [-1.2, 0.6, 0.6],
    mouth: { x: -0.015, y: 1.31, z: 0.8 },
    coreJoint: 'spine',
    coreTilt: -2.6, // points down and forwards
    attacks: ['blade', 'dive', 'swell'],
    opening: ['blade', 'dive', 'swell', 'blade'],
    shape: [
      { part: 'plate', plate: 'head', joint: 'head', x: -0.015, y: 1.36, z: 0.7, r: 0.1 },
      { part: 'plate', plate: 'left', joint: 'chest', x: 0.17, y: 1.29, z: 0.1, r: 0.18 },
      { part: 'plate', plate: 'right', joint: 'chest', x: -0.17, y: 1.29, z: 0.1, r: 0.18 },
      { part: 'body', joint: 'spine', x: 0, y: 1.25, z: 0.04, r: 0.21 },
      { part: 'body', joint: 'hips', x: 0, y: 1.18, z: -0.25, r: 0.2 },
      { part: 'body', joint: 'head', x: -0.01, y: 1.3, z: 0.56, r: 0.1 },
      { part: 'body', joint: 'chest', x: 0, y: 1.14, z: 0.3, r: 0.095 }, // the lip of the belly: from above it is in the way
      { part: 'core', joint: 'spine', x: 0, y: 1.02, z: 0.08, r: 0.13 },
    ],
    plates: {
      head: { joint: 'head', slabs: [{ x: -0.015, y: 1.405, z: 0.66, r: 0.075, rx: 0.15, flat: 0.45 }] },
      left: { joint: 'chest', slabs: [{ x: 0.14, y: 1.37, z: 0.12, r: 0.13, rz: -0.6, rx: 0.25, flat: 0.5 }, { x: 0.25, y: 1.27, z: 0.08, r: 0.105, rz: -0.95, flat: 0.5 }] },
      right: { joint: 'chest', slabs: [{ x: -0.14, y: 1.37, z: 0.12, r: 0.13, rz: 0.6, rx: 0.25, flat: 0.5 }, { x: -0.25, y: 1.27, z: 0.08, r: 0.105, rz: 0.95, flat: 0.5 }] },
    },
    variants: [
      { name: '너울', tint: 0xffffff, native: 'tear', hint: '몸을 낮추면 배 쪽 약점이 보여요.' },
      { name: '노을 너울', tint: 0xf0c4c4, glow: 0xff7fae, fire: 0xff4f8e, stone: 0x5e4a50, native: 'heat', hint: '자주 날아올라 내리꽂아요. 떠 있을 때 배를 쏘면 떨어져요.', habit: { likes: 'dive', hp: 1.05 } },
      { name: '별 너울', tint: 0x7f86b0, glow: 0xffd75e, fire: 0xffc22e, stone: 0x2e3348, native: 'rhythm', hint: '칼바람을 한 번 더 날려요. 기울기를 잘 보세요.', habit: { likes: 'blade', blades: 1, armour: 1.1 } },
    ],
  },
}

// Who comes, in this order; afterwards anyone.
export const ROUTE = [['bau', 0], ['bau', 1], ['gru', 0], ['neoul', 0], ['bau', 2], ['gru', 1], ['neoul', 1], ['bau', 3], ['gru', 2], ['neoul', 2]]
// The order before the third kind came: what an older save counts by.
export const OLD_ROUTE = [['bau', 0], ['bau', 1], ['gru', 0], ['bau', 2], ['gru', 1], ['bau', 3], ['gru', 2]]
// From here on some have already grown, and fight accordingly.
export const WILD = { from: ROUTE.length + 1, share: 0.65 }
// '불꽃 자람' + '서리 바우' -> '불꽃 서리 바우'
export const calledIn = ({ species, variant, form }) => (form ? `${SPECIES[species].forms[form].name.split(' ')[0]} ` : '') + SPECIES[species].variants[variant].name
export const nature = ({ species, variant }) => SPECIES[species].variants[variant]
