// What a kind throws. Only the look and the word differ, never how it flies or hits.
export const THROWS = {
  stone: { name: '돌', chips: 0xa79c8e },
  snow: { name: '눈덩이', chips: 0xeaf6ff },
  ember: { name: '불덩이', chips: 0xff8a30 },
  water: { name: '물방울', chips: 0x8fdcff },
  crystal: { name: '수정', chips: 0xff9ad8 },
  flower: { name: '꽃', chips: 0xffb3d9 },
  sun: { name: '햇살', chips: 0xffd048 },
  nut: { name: '도토리', chips: 0xb8793a },
  radish: { name: '무', chips: 0xf3f5ea },
  ink: { name: '먹물', chips: 0x5a4a9a },
}
const BY = { moru: 'ember', irang: 'radish', dume: 'flower', dodam: 'crystal', soebi: 'nut', gudeul: 'ember', byeoru: 'ink', igeul: 'ember', eoreum: 'snow', haegeum: 'sun', bogeul: 'water', bulssi: 'ember', pureumi: 'water', kkaebi: 'nut' }
export const thrownBy = (species) => BY[species] || 'stone'
