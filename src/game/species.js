// Everything that differs between monsters. Metres and seconds; x side, y up, z forward.
export const SPECIES = {
  bau: {
    name: '바우',
    hp: 360,
    armour: 54,
    distance: 1.9,
    leg: 0.3,
    glow: 0xff8a1e,
    stone: 0x8b867f,
    attacks: ['charge', 'rocks', 'sweep'],
    opening: ['charge', 'rocks', 'charge', 'sweep'],
    // Balls the shots are tested against. The first one along the line of fire counts.
    shape: [
      { part: 'plate', plate: 'head', x: 0, y: 0.47, z: 0.43, r: 0.17 },
      { part: 'plate', plate: 'left', x: 0.15, y: 0.5, z: 0.16, r: 0.19 },
      { part: 'plate', plate: 'right', x: -0.15, y: 0.5, z: 0.16, r: 0.19 },
      { part: 'body', x: 0, y: 0.42, z: -0.02, r: 0.24 },
      { part: 'body', x: 0, y: 0.42, z: -0.27, r: 0.2 },
      { part: 'body', x: 0, y: 0.18, z: 0.2, r: 0.15 },
      { part: 'body', x: 0, y: 0.18, z: -0.25, r: 0.15 },
      { part: 'core', x: 0, y: 0.47, z: -0.47, r: 0.12 },
    ],
    // Stone slabs that sit on the body and break off.
    plates: {
      head: { joint: 'head', slabs: [{ x: 0, y: 0.57, z: 0.4, r: 0.13, rx: 0.5 }, { x: 0, y: 0.52, z: 0.52, r: 0.085, rx: 0.9 }] },
      left: { joint: 'chest', slabs: [{ x: 0.15, y: 0.6, z: 0.16, r: 0.15, rz: -0.75 }, { x: 0.2, y: 0.46, z: 0.18, r: 0.12, rz: -1.25 }] },
      right: { joint: 'chest', slabs: [{ x: -0.15, y: 0.6, z: 0.16, r: 0.15, rz: 0.75 }, { x: -0.2, y: 0.46, z: 0.18, r: 0.12, rz: 1.25 }] },
    },
    variants: [{ name: '바우', tint: 0xffffff }, { name: '검은 바우', tint: 0x6b6470, glow: 0xff3b2f }],
  },
}
