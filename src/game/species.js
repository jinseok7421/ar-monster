// Everything that differs between monsters. Metres and seconds; x side, y up, z forward.
import { BODIES } from './bodies.js'
import { FIFTY, GRADES, KEPT, NEWCOMERS, STARTERS, look } from './fifty.js'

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
      wall: { name: '바위 모습', signs: { count: 14, r: 0.7, y: 0.5, z: -0.06, size: 0.12 }, text: '시선 끌기를 쓸 때 상대가 펫에게 덤비면, 부딪혀서 오래 비틀거려요. 그때 잃은 하트가 하나 돌아와요. 한 싸움에 두 번까지예요.', wild: '웅크리면 갑옷이 돌아와요. 그 전에 약점을 몰아 쏴서 끊으세요.', tint: 0xdcd6cc,
        slabs: [['chest', 0.13, 0.57, 0.12, 0.13, 0.5, 0, -0.75], ['chest', -0.13, 0.57, 0.12, 0.13, 0.5, 0, 0.75], ['spine', 0, 0.63, 0, 0.13, 0.5, 0, 0], ['hips', 0.1, 0.55, -0.17, 0.12, 0.5, -0.2, -0.6], ['hips', -0.1, 0.55, -0.17, 0.12, 0.5, -0.2, 0.6], ['head', 0, 0.51, 0.41, 0.085, 0.5, 0.5, 0]] },
      ember: { name: '불꽃 모습', signs: { count: 10, r: 0.4, y: 0.82, z: 0.2, size: 0.1 }, text: '들이받으면 상대가 불타요. 불은 갑옷을 녹이고, 약점을 맞히면 더 오래 타요.', wild: '달려간 길에 불이 남아요. 불길로 돌아가지 마세요.', core: 1.5,
        shards: [['neck', 0, 0.545, 0.24, 0.022, 0.12, -0.5, 0], ['chest', 0.03, 0.575, 0.13, 0.03, 0.17, -0.55, -0.15], ['spine', -0.03, 0.58, 0.02, 0.036, 0.22, -0.6, 0.12], ['spine', 0.03, 0.57, -0.09, 0.036, 0.2, -0.7, -0.12], ['hips', -0.02, 0.535, -0.2, 0.034, 0.17, -0.8, 0.1]] },
    },
    distance: 1.9, tall: 0.72,
    model: new URL('../../assets/kinds/bau.glb', import.meta.url).href,
    leg: 0.32,
    glow: 0xff8a1e,
    stone: 0x6b6259,
    wears: { horns: [['head', 0.075, 0.485, 0.37, 0.036, 0.4, -0.5, -0.75, 4.3, 0.55, 9]] }, // a ram's, of dark stone, embers at the tips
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
      { name: '검은 바우', tint: 0x8582a0, glow: 0x58b8ff, fire: 0x2f8dff, stone: 0x41404c, native: 'chase', hint: '돌진을 두 번 이어서 할 때가 많아요.', habit: { again: 0.55, likes: 'charge' } },
      { name: '이끼 바우', tint: 0xb9c79c, glow: 0xb4f04a, fire: 0x5f7a34, stone: 0x56653f, native: 'guard', hint: '갑옷이 두껍고 돌을 많이 던져요.', habit: { armour: 1.45, hp: 0.9, rocks: 1, likes: 'rocks' } },
      { name: '서리 바우', tint: 0xdfe9f2, glow: 0xa6f3ff, fire: 0x7fdcf5, stone: 0xa9b8c6, native: 'opening', hint: '빙 돌며 휩쓸기를 자주, 더 빨리 해요.', habit: { sweep: 0.86, armour: 0.8, likes: 'sweep' } },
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
      moon: { name: '달빛 모습', signs: { count: 9, r: 0.28, y: 1.06, z: 0.36, size: 0.09 }, text: '상대의 눈이 먼 동안에는 마력도 강한 마법탄도 줄지 않아요.', wild: '빛이 두 번 터져요. 한 번 피했다고 바로 보지 마세요.', core: 1.35,
        shards: [['head', 0.04, 0.785, 0.43, 0.017, 0.2, -0.75, -0.42], ['head', -0.04, 0.785, 0.43, 0.017, 0.2, -0.75, 0.42], ['head', 0.018, 0.795, 0.46, 0.013, 0.13, -0.6, -0.16], ['head', -0.018, 0.795, 0.46, 0.013, 0.13, -0.6, 0.16], ['chest', 0.06, 0.665, 0.14, 0.022, 0.13, -0.6, -0.5], ['chest', -0.06, 0.665, 0.14, 0.022, 0.13, -0.6, 0.5], ['spine', 0, 0.665, 0, 0.022, 0.12, -0.8, 0]] },
      thorn: { name: '가시 모습', signs: { count: 13, r: 0.64, y: 0.62, z: -0.04, size: 0.11 }, text: '숨어들었다가 한 번이 아니라 세 번 물어요.', wild: '땅울림이 두 번 와요. 폰을 조금 더 오래 들고 있으세요.', tint: 0xcdbfb0,
        thorns: [['neck', 0.02, 0.71, 0.32, 0.027, 0.2, -0.7, -0.15], ['neck', -0.02, 0.7, 0.24, 0.03, 0.24, -0.75, 0.15], ['chest', 0.06, 0.66, 0.16, 0.034, 0.28, -0.8, -0.45], ['chest', -0.06, 0.66, 0.16, 0.034, 0.28, -0.8, 0.45], ['spine', 0.03, 0.655, 0.03, 0.034, 0.27, -0.9, -0.2], ['spine', -0.03, 0.65, -0.08, 0.034, 0.26, -0.95, 0.2], ['hips', 0.03, 0.64, -0.2, 0.032, 0.24, -1, -0.2], ['hips', -0.03, 0.63, -0.31, 0.03, 0.22, -1.1, 0.2], ['tail1', 0, 0.56, -0.47, 0.024, 0.16, -1.5, 0]] },
    },
    distance: 2.05, tall: 1.08,
    model: new URL('../../assets/kinds/gru.glb', import.meta.url).href,
    leg: 0.45,
    glow: 0x8dff7a,
    stone: 0x4d4030,
    wears: { antlers: [['head', 0.045, 0.79, 0.4, 0.02, 0.36, -0.45, -0.35, 0.7, 0.35]], bone: 0x8a7558 }, // like old branches, light at the tips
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
      { name: '밤 그루', tint: 0xa9a1cc, glow: 0xb58cff, fire: 0x8d55ff, stone: 0x2f2a3a, native: 'rhythm', hint: '자주 숨어요. 숨으면 움직이지도 쏘지도 마세요.', habit: { likes: 'hush', armour: 1.15 } },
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
      echo: { name: '메아리 모습', signs: { count: 15, r: 0.86, y: 1.16, z: -0.05, size: 0.13 }, text: '장막 안에서 입힌 상처가, 장막이 걷힐 때 한 번 더 울려요.', wild: '물결이 벽에 부딪혀 되돌아와요. 지나갔다고 바로 일어서지 마세요.', core: 1.4,
        shards: [['spine', 0, 1.37, 0.04, 0.034, 0.2, -0.35, 0], ['spine', 0.1, 1.31, -0.07, 0.028, 0.16, -0.5, -0.4], ['spine', -0.1, 1.31, -0.07, 0.028, 0.16, -0.5, 0.4], ['spine', 0, 1.25, -0.2, 0.026, 0.14, -0.8, 0]] },
      storm: { name: '폭풍 모습', signs: { count: 11, r: 0.42, y: 1.52, z: -0.08, size: 0.11 }, text: '띄운 상대가 더 오래 떠 있고, 어디를 맞혀도 약점을 맞힌 것처럼 아파요.', wild: '내리꽂은 뒤에 한 번 더 날아올라요. 두 번째 그림자도 살피세요.', tint: 0xc6cfe4,
        thorns: [['spine', 0, 1.37, 0.1, 0.034, 0.2, -0.5, 0], ['spine', 0, 1.33, -0.05, 0.036, 0.22, -0.7, 0], ['spine', 0, 1.25, -0.2, 0.034, 0.2, -0.95, 0], ['spine', 0.17, 1.25, -0.04, 0.03, 0.17, -0.6, -0.8], ['spine', -0.17, 1.25, -0.04, 0.03, 0.17, -0.6, 0.8]] },
    },
    floats: true, mid: 1.18, // swims at this height
    distance: 2.55, tall: 1.42,
    model: new URL('../../assets/kinds/neoul.glb', import.meta.url).href,
    glow: 0x35d6e8,
    stone: 0x4c5560,
    wears: { antlers: [['spine', 0.13, 1.315, -0.1, 0.03, 0.3, -0.35, -0.5, 0.5, 0.3], ['spine', 0.1, 1.27, -0.24, 0.024, 0.22, -0.75, -0.35, 0.5, 0.25], ['hips', 0.05, 1.2, -0.37, 0.018, 0.15, -1.05, -0.25, 0.4, 0.2]], bone: 0x8fb4bd, // coral on its shell
      horns: [['head', 0.045, 1.375, 0.6, 0.021, 0.2, -1.0, -0.55, -0.5, 0.25, 6]] },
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
      { name: '너울', tint: 0xffffff, native: 'tear', hint: '몸을 들고 공격할 때 배 쪽 약점이 열려요.' },
      { name: '노을 너울', tint: 0xf0c4c4, glow: 0xff7fae, fire: 0xff4f8e, stone: 0x5e4a50, native: 'heat', hint: '자주 날아올라 내리꽂아요. 떠 있을 때 배를 쏘면 떨어져요.', habit: { likes: 'dive', hp: 1.05 } },
      { name: '별 너울', tint: 0x7f86b0, glow: 0xffd75e, fire: 0xffc22e, stone: 0x2e3348, native: 'rhythm', hint: '칼바람을 한 번 더 날려요. 기울기를 잘 보세요.', habit: { likes: 'blade', blades: 1, armour: 1.1 } },
    ],
  },
  // The keeper of the deep gates: a lion of stone. It moves only while nobody looks, and nobody may move while it looks.
  maru: {
    name: '마루',
    hp: 340,
    skills: [['petrify', '굳히기'], ['stomp', '내리밟기']],
    weak: '이마 약점',
    role: '갑옷을 깨는 짝',
    armour: 58,
    forms: {
      gaze: { name: '눈빛 모습', text: '굳은 상대를 맞힐 때마다 굳은 시간이 조금씩 늘어요. 2초까지 늘어요.', wild: '감은 눈을 바로 한 번 더 떠요. 끝났다고 움직이지 마세요.', core: 1.4, shards: [
        ['head', 0, 0.98, 0.37, 0.034, 0.2, -0.45, 0], ['head', 0.05, 0.97, 0.35, 0.026, 0.15, -0.5, -0.35], ['head', -0.05, 0.97, 0.35, 0.026, 0.15, -0.5, 0.35],
        ['chest', 0.03, 0.92, 0.17, 0.03, 0.19, -0.6, -0.2], ['chest', -0.03, 0.86, 0.1, 0.028, 0.17, -0.7, 0.2], ['spine', 0, 0.8, 0.02, 0.026, 0.15, -0.8, 0]] },
      quake: { name: '지진 모습', text: '내리밟으면 갑옷 두 개가 한꺼번에 절반쯤 깨지고, 갑옷이 없으면 넘어져요.', wild: '금이 한 번 더 따라와요. 비켜선 자리에서 또 비켜서세요.', tint: 0xb9b0a8, slabs: [
        ['hips', 0.1, 0.72, -0.2, 0.12, 0.55, 0.1, -0.7], ['hips', -0.1, 0.72, -0.2, 0.12, 0.55, 0.1, 0.7], ['spine', 0, 0.76, -0.03, 0.12, 0.5, -0.1, 0],
        ['FL2', 0.16, 0.3, 0.2, 0.075, 0.6, 0, -1.3], ['FR2', -0.16, 0.3, 0.2, 0.075, 0.6, 0, 1.3], ['BL1', 0.17, 0.44, -0.23, 0.09, 0.55, 0, -1.2], ['BR1', -0.17, 0.44, -0.23, 0.09, 0.55, 0, 1.2]] },
    },
    distance: 2.05, tall: 0.97, mid: 0.52,
    model: new URL('../../assets/maru.glb', import.meta.url).href,
    leg: 0.4,
    glow: 0xffb32e,
    stone: 0x55524e,
    hidesCore: true,
    restless: 0.6,
    throat: 0.6,
    coreJoint: 'head',
    attacks: ['creep', 'still', 'sweep'],
    opening: ['creep', 'still', 'sweep', 'creep'],
    eyes: [[0.075, 0.829, 0.5], [-0.067, 0.829, 0.5]],
    mouth: { x: 0, y: 0.735, z: 0.54 },
    signs: { count: 12, r: 0.43, y: 0.56, z: 0.16, size: 0.085 },
    // Crystals between the ridges of its mane and at the tip of its tail.
    wears: { shards: [['chest', 0, 0.9, 0.19, 0.024, 0.13, -0.55, 0], ['chest', 0, 0.84, 0.115, 0.022, 0.12, -0.7, 0], ['chest', 0, 0.78, 0.045, 0.02, 0.1, -0.8, 0],
      ['tail3', 0, 0.53, -0.765, 0.03, 0.15, -2.6, 0], ['tail3', 0.02, 0.56, -0.75, 0.02, 0.1, -2.3, -0.5], ['tail3', -0.015, 0.56, -0.75, 0.02, 0.1, -2.3, 0.5]] },
    shape: [
      { part: 'core', joint: 'head', x: 0, y: 0.87, z: 0.475, r: 0.1, eyes: true },
      { part: 'plate', plate: 'head', joint: 'head', x: 0, y: 0.94, z: 0.385, r: 0.12 },
      { part: 'plate', plate: 'left', joint: 'chest', x: 0.15, y: 0.55, z: 0.14, r: 0.17 },
      { part: 'plate', plate: 'right', joint: 'chest', x: -0.15, y: 0.55, z: 0.14, r: 0.17 },
      { part: 'body', joint: 'chest', x: 0, y: 0.56, z: 0.2, r: 0.19 },
      { part: 'body', joint: 'neck', x: 0, y: 0.7, z: 0.32, r: 0.17 },
      { part: 'body', joint: 'head', x: 0, y: 0.76, z: 0.48, r: 0.13 },
      { part: 'body', joint: 'spine', x: 0, y: 0.59, z: -0.04, r: 0.16 },
      { part: 'body', joint: 'hips', x: 0, y: 0.56, z: -0.24, r: 0.18 },
      { part: 'body', x: 0, y: 0.2, z: 0.21, r: 0.18 },
      { part: 'body', x: 0, y: 0.2, z: -0.25, r: 0.17 },
    ],
    plates: {
      head: { joint: 'head', slabs: [{ x: 0, y: 0.925, z: 0.395, r: 0.088, rx: 0.55, flat: 0.42 }] },
      left: { joint: 'chest', slabs: [{ x: 0.12, y: 0.68, z: 0.09, r: 0.12, rz: -0.8 }, { x: 0.165, y: 0.5, z: 0.16, r: 0.11, rz: -1.35 }] },
      right: { joint: 'chest', slabs: [{ x: -0.12, y: 0.68, z: 0.09, r: 0.12, rz: 0.8 }, { x: -0.165, y: 0.5, z: 0.16, r: 0.11, rz: 1.35 }] },
    },
    variants: [
      { name: '마루', tint: 0xffffff, native: 'spark', hint: '보고 있으면 못 와요. 눈을 뜨면 가만히 서세요.' },
      { name: '옥 마루', tint: 0xa9d8bb, light: 1.12, glow: 0x6dffc4, fire: 0x37e59b, stone: 0x5f7f70, native: 'tear', hint: '자주 안 볼 때 다가와요. 혼불을 쏘고 얼른 다시 보세요.', habit: { likes: 'creep', armour: 1.15 } },
      { name: '눈 마루', tint: 0xc4dbff, light: 1.05, glow: 0x9cc4ff, fire: 0x6f9dff, stone: 0xb4bdca, native: 'opening', hint: '자주 눈을 떠요. 금을 피한 다음에는 바로 멈추세요.', habit: { likes: 'still', hp: 1.05 } },
    ],
  },
  // The keeper that calls the lightning: a stag with a dragon's scales. It spares only what stands at its feet, and writes signs
  // into the air that break it when they are followed to the end.
  ure: {
    name: '우레',
    hp: 345,
    skills: [['surge', '충전'], ['bolt', '벼락 돌진']],
    weak: '뿔 약점',
    role: '마력을 채우는 짝',
    armour: 54,
    forms: {
      sky: { name: '하늘 모습', text: '충전한 동안 세 번 맞힐 때마다 하늘에서 벼락이 떨어져요.', wild: '벼락이 자기 발밑에도 한 번 더 떨어져요. 들어갔다가 바로 나오세요.', core: 1.35, shards: [
        ['chest', 0, 0.83, 0.17, 0.03, 0.27, -0.45, 0], ['chest', 0.03, 0.8, 0.08, 0.026, 0.21, -0.55, -0.4], ['chest', -0.03, 0.8, 0.08, 0.026, 0.21, -0.55, 0.4],
        ['spine', 0, 0.77, -0.02, 0.028, 0.23, -0.65, 0], ['hips', 0, 0.75, -0.2, 0.026, 0.2, -0.8, 0]] },
      rune: { name: '룬 모습', text: '벼락 돌진으로 공격을 끊으면 충전이 바로 돌아와요.', wild: '빛을 다 이으면 거꾸로 한 번 더 이어야 해요.', tint: 0xc9c4e6, horns: [
        ['neck', 0.075, 0.76, 0.33, 0.026, 0.26, -0.75, -0.75, 0.7, 0.3, 5], ['hips', 0.07, 0.72, -0.17, 0.026, 0.24, -0.9, -0.7, 0.7, 0.25, 5]] },
    },
    distance: 2.1, tall: 1.2, mid: 0.6,
    model: new URL('../../assets/ure.glb', import.meta.url).href,
    leg: 0.5,
    glow: 0xa98bff,
    stone: 0x343852,
    hidesCore: true,
    restless: 0.6,
    throat: 0.85,
    coreJoint: 'head', coreTilt: 0.35,
    attacks: ['storm', 'trace', 'charge'],
    opening: ['storm', 'trace', 'charge', 'storm'],
    eyes: [[0.046, 0.836, 0.616], [-0.046, 0.836, 0.616]],
    mouth: { x: 0, y: 0.75, z: 0.68 },
    signs: { count: 10, r: 0.3, y: 1.13, z: 0.46, size: 0.07 }, // a crown of writing round its antlers
    // One tall crystal between the antlers, small ones along them.
    wears: { shards: [['head', 0, 0.9, 0.5, 0.03, 0.36, -0.35, 0], ['head', 0.03, 0.9, 0.48, 0.02, 0.2, -0.45, -0.4], ['head', -0.03, 0.9, 0.48, 0.02, 0.2, -0.45, 0.4],
      ['tail3', 0, 0.5, -0.71, 0.024, 0.2, -1.3, 0]] },
    shape: [
      { part: 'core', joint: 'head', x: 0, y: 0.94, z: 0.565, r: 0.1 },
      { part: 'plate', plate: 'head', joint: 'head', x: 0, y: 0.865, z: 0.63, r: 0.1 },
      { part: 'plate', plate: 'left', joint: 'chest', x: 0.12, y: 0.68, z: 0.25, r: 0.17 },
      { part: 'plate', plate: 'right', joint: 'chest', x: -0.12, y: 0.68, z: 0.25, r: 0.17 },
      { part: 'body', joint: 'chest', x: 0, y: 0.63, z: 0.26, r: 0.19 },
      { part: 'body', joint: 'neck', x: 0, y: 0.73, z: 0.42, r: 0.15 },
      { part: 'body', joint: 'head', x: 0, y: 0.8, z: 0.62, r: 0.11 },
      { part: 'body', joint: 'spine', x: 0, y: 0.64, z: 0.02, r: 0.18 },
      { part: 'body', joint: 'hips', x: 0, y: 0.65, z: -0.2, r: 0.19 },
      { part: 'body', x: 0, y: 0.25, z: 0.26, r: 0.17 },
      { part: 'body', x: 0, y: 0.25, z: -0.3, r: 0.17 },
    ],
    plates: {
      head: { joint: 'head', slabs: [{ x: 0, y: 0.862, z: 0.612, r: 0.072, rx: 0.95, flat: 0.4 }] },
      left: { joint: 'chest', slabs: [{ x: 0.125, y: 0.82, z: 0.2, r: 0.115, rz: -0.85 }, { x: 0.172, y: 0.64, z: 0.26, r: 0.12, rz: -1.35 }] },
      right: { joint: 'chest', slabs: [{ x: -0.125, y: 0.82, z: 0.2, r: 0.115, rz: 0.85 }, { x: -0.172, y: 0.64, z: 0.26, r: 0.12, rz: 1.35 }] },
    },
    variants: [
      { name: '우레', tint: 0xffffff, native: 'rhythm', hint: '벼락을 부르면 도망가지 말고 발밑으로 다가가세요.' },
      { name: '노을 우레', tint: 0xffa08c, light: 1.15, glow: 0xff9a5c, fire: 0xff7a3c, stone: 0x5a3a38, native: 'heat', hint: '자주 벼락을 불러요. 다가설 틈을 노리세요.', habit: { likes: 'storm', armour: 1.1 } },
      { name: '서리 우레', tint: 0xf2f4ff, light: 1.2, glow: 0x8fe3ff, fire: 0x58c8ff, stone: 0x8d9db5, native: 'chase', hint: '자주 빛을 그려요. 화면 가운데로 끝까지 따라가세요.', habit: { likes: 'trace', hp: 1.05 } },
    ],
  },
  ...FIFTY,
  ...KEPT,
}
// The first five kinds were made by hand. One that got a gentle, sitting body later keeps every rule of its fight, and takes
// from the new body only what was measured there: where it can be hit, where the weak spot lies, what grows on it.
// upright: it moves like the small ones that hop, but fights like a walker. moss: its other natures dye the moss.
function sitUp(id, weak, tilt, more) {
  const b = BODIES[id], kind = SPECIES[id]; if (!b) return
  const k = Math.min(1.25, Math.max(0.85, b.reach / 0.75)), core = b.cores[weak], { wears, eyes, face, leg, ...rest } = kind; for (const key in kind) delete kind[key]
  Object.assign(kind, rest, { ...(kind.floats || rest.floats ? { lean: b.lean ?? 0.35 } : { upright: true }), small: true, foot: b.foot, hops: b.hops, mid: b.mid, raised: b.raised, stiff: b.stiff, tall: b.tall, wide: b.wide, weakAt: weak, mouth: b.mouth, coreJoint: core.joint, coreTilt: tilt,
    model: new URL(`../../assets/kinds/${id}.glb`, import.meta.url).href, shape: [{ part: 'core', ...core, ...(kind.shape || rest.shape).some((q) => q.eyes) && { eyes: true } }, ...b.shape], plates: b.plates,
    forms: Object.fromEntries(Object.entries(kind.forms || rest.forms).map(([f, { name, text, wild }]) => [f, { name, text, wild, ...look(f, b, k) }])) }, more)
}
sitUp('bau', 'back', 1.1, { pick: [0, 1, -1.3] }); sitUp('gru', 'chest', -1.35); sitUp('neoul', 'belly', -2.6, { hidesCore: true })
for (const id of ['maru', 'ure']) { const b = BODIES[id]; sitUp(id, 'brow', 0.35, b && { ...(b.eyes && { eyes: b.eyes }), signs: { count: id === 'maru' ? 12 : 10, r: 0.36 * b.reach / 0.75 + 0.08, y: b.tall * 0.62, z: b.back[0][3], size: 0.085 } }) } // the gatekeepers
for (const [species, grade] of [['bau', 1], ['gru', 2], ['neoul', 3], ['maru', 4], ['ure', 5]]) SPECIES[species].grade = grade
export { GRADES, NEWCOMERS, STARTERS }
export const gradeOf = (species) => GRADES[SPECIES[species].grade]

// The first ones, in this order. From the second on others come in between, and afterwards anyone does.
export const ROUTE = [['bau', 0], ['bau', 1], ['gru', 0], ['neoul', 0], ['bau', 2], ['gru', 1], ['neoul', 1], ['bau', 3], ['gru', 2], ['neoul', 2]]
// Those who only wait behind the deep gates, one at every fifth.
export const KEEPERS = [['maru', 0], ['ure', 0], ['maru', 1], ['ure', 1], ['maru', 2], ['ure', 2]]
// Whoever may stand in the room, by the number that a save keeps. The keepers come once the end of the way has been seen.
// New ones are only ever added at the end, or a save would point at somebody else.
export const COMERS = [...ROUTE, ...KEEPERS, ...NEWCOMERS]
export const isKeeper = (species) => KEEPERS.some(([s]) => s === species)
// The order before the third kind came: what an older save counts by.
export const OLD_ROUTE = [['bau', 0], ['bau', 1], ['gru', 0], ['bau', 2], ['gru', 1], ['bau', 3], ['gru', 2]]
// From here on some have already grown, and fight accordingly.
export const WILD = { from: ROUTE.length + 1, share: 0.65, keepers: 0.2, between: 0.55, alone: 1, small: 4, until: 8 } // small: how much sooner the little ones turn up, below this step
export const nature = ({ species, variant }) => SPECIES[species].variants[variant]
// The small picture of one, where it was drawn beforehand: those with several colourings have one for each.
for (const id of ['bau', 'gru', 'neoul', 'maru', 'ure']) SPECIES[id].variants.forEach((v, i) => { v.face = new URL(`../../assets/faces/${id}-${i}.webp`, import.meta.url).href })
