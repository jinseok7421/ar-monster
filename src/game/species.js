// Everything that differs between monsters. Metres and seconds; x side, y up, z forward.
export const SPECIES = {
  bau: {
    name: '바우',
    hp: 360,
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
    variants: [{ name: '바우', tint: 0xffffff }, { name: '검은 바우', tint: 0x7d7688, glow: 0x58b8ff, ember: 0x3a9dff }],
  },
}
