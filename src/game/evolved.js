// What a pet becomes in the end: first it grows in one of two ways (`form`), and later it changes its whole body, once.
// It stays the same `species` in every save and every rule; only the body, the name and one new power are other ones.
// The bodies were measured from their models, see evolved_bodies.js. A kind whose body is not there yet cannot evolve yet.
import { EVOLVED_BODIES } from './evolved_bodies.js'
import { look } from './fifty.js'
import { SPECIES } from './species.js'

// id: name, story
export const WORDS = {
  bau: ['한바우', '걸음마다 바닥의 돌이 따라 일어서요. 그래도 내 앞에서는 배를 보여요.'],
  gru: ['그루터', '숲이 이 등에서 다시 자라기 시작했어요. 새들이 뿔에 앉아요.'],
  neoul: ['큰너울', '등에 바다가 통째로 올라앉았어요. 귀를 대면 파도가 들려요.'],
  maru: ['으뜸마루', '지키던 문이 사라지고, 이제는 나를 지켜요.'],
  solbi: ['솔장군', '비늘을 세우면 솔숲에 바람 부는 소리가 나요.'],
  moru: ['쇠모루', '대장장이가 갑옷을 지어 줬어요. 마음에 들어서 잘 때도 안 벗어요.'],
  neoreok: ['너럭산', '바위에 산이 하나 생겼어요. 지도에 올릴지 다들 고민하고 있어요.'],
  garam: ['큰가람', '강이 이 뒤를 따라 흘러요. 물고기들도 같이 와요.'],
  irang: ['금이랑', '모자에 꽃씨를 숨겨 다녀요. 쉬어 간 자리는 이듬해 꽃밭이 돼요.'],
  dume: ['두메왕', '구름이 뿔에 걸려서 가끔 털어 줘야 해요.'],
  neupi: ['늪지기', '버섯 모자가 자줏빛으로 익었어요. 길 잃은 반딧불이가 자고 가요.'],
  dodam: ['도담산', '다 잤어요. 자는 동안 수정이 왕관만큼 자랐어요.'],
  moraemi: ['모래왕', '비늘마다 한낮의 햇빛을 모아 뒀어요. 그래서 밤에도 등이 따뜻해요.'],
  ari: ['눈아리', '발자국이 떨어지는 소리로 내 기분까지 알아요.'],
  bulti: ['큰불티', '이제 불을 뒤지지 않아요. 불이 찾아와요.'],
  galgi: ['하늘갈기', '달린 자리에 무지개가 늦게 도착해요.'],
  soebi: ['쇠비대왕', '녹이 슬 때마다 갑옷이 한 겹 더 생겼어요.'],
  yeoul: ['큰여울', '분홍 물갈퀴가 왕관처럼 자랐어요. 스스로도 놀랐대요.'],
  gudeul: ['불구들', '굴뚝에서 연기가 나면 저녁이 다 된 거예요.'],
  dalmu: ['달무리', '뿔 사이에 달을 걸어 두고 다녀요. 진짜 달은 아니래요.'],
  byeoru: ['먹벼루', '나쁜 꿈으로 간 먹이 칼날처럼 굳었어요.'],
  godeu: ['얼음고드', '여름이 와도 녹지 않기로 했어요. 더운 날에는 옆자리가 제일 인기예요.'],
  geomeun: ['거믄뫼', '작은 산이 됐어요. 머리 위 꽃밭에 새들이 살러 왔어요.'],
  beodeul: ['왕버들', '가지 아래에 앉으면 백 년 전 바람이 불어요.'],
  bangul: ['쇠북', '한 번 울면 산 너머의 종들이 대답해요.'],
  igeul: ['큰이글', '이제 용암이 이 뒤를 조심스럽게 따라와요.'],
  janbyeol: ['별무리', '털 속의 별이 늘어서 밤에는 숨을 수 없게 됐어요.'],
  sangun: ['큰산군', '산이 먼저 고개를 숙여요. 고양이처럼 우는 건 비밀이에요.'],
  eoreum: ['빙하', '한 걸음에 겨울이 하나씩 지나가요.'],
  bureum: ['큰부름', '부르지 않아도 와요. 부르려던 순간에요.'],
  narae: ['달나래', '달빛을 오래 쬐어서 날개 끝이 금빛이 됐어요. 어두운 길을 밝혀 줘요.'],
  gao: ['금가온', '껍데기 속의 호박에 오래된 햇빛이 갇혀 있어요.'],
  eoseu: ['한밤', '저녁이 끝나고 밤이 됐어요. 별은 켜 둔대요.'],
  bineul: ['용비늘', '폭포를 다 올랐어요. 다음은 하늘이래요.'],
  maeji: ['벼락매지', '벼락을 피하지 않아요. 벼락이 비켜 가요.'],
  hanui: ['흰하늬', '깃 하나가 떨어지면 그해 첫눈이 와요.'],
  haegeum: ['해돋이', '밀어 올리던 해를 드디어 등에 업었어요.'],
  bogeul: ['큰보글', '이제 놀라지 않아요. 부푼 채로 사는 게 편하대요.'],
  heukdan: ['흑요', '모으던 것을 보여 줬어요. 전부 내가 버린 것이었어요.'],
  munge: ['뭉게산', '낮잠에서 깨니 구름이 붙어 있었대요. 떼지 않기로 했어요.'],
  chorong: ['큰초롱', '등불이 셋이 됐어요. 길을 잃는 쪽은 이제 어둠이에요.'],
  seoseul: ['칼서슬', '여전히 멈추지 않아요. 이제는 물이 비켜 줘요.'],
  imu: ['미리내', '구백 년 하고 하루가 지났어요. 드디어 용이에요.'],
  jagae: ['진주자개', '방마다 담아 둔 바다가 진주가 됐어요.'],
  haebi: ['노을해비', '날개를 펴면 하루에 노을이 두 번 져요.'],
  ara: ['큰아라', '싹이 자라 정말 섬이 됐어요. 이사 오겠다는 새가 벌써 줄을 섰대요.'],
  saessak: ['꽃새싹', '머리에 봄이 통째로 피었어요. 졸릴 때는 꽃잎부터 오므려요.'],
  bulssi: ['큰잉걸', '깃 끝에 켜 둔 불은 추운 사람을 만나면 저절로 밝아져요.'],
  mongsil: ['뭉실', '털 속에 별이 숨어들었어요. 안고 자면 좋은 꿈을 꿔요.'],
  danpung: ['온단풍', '날개를 펴면 그 자리만 가을이에요. 낙엽은 꼭 스스로 주워요.'],
  isul: ['큰이슬', '갈기에서 떨어진 물방울마다 작은 연못이 생겨요.'],
  doran: ['도란바위', '어깨에 새가 둥지를 틀어서 요즘은 살금살금 걸어요.'],
  kkaebi: ['큰깨비', '씨름을 져 주는 법을 배웠어요. 그래도 웃음은 못 참아요.'],
  dalto: ['달토끼', '이제 달까지 한걸음이에요. 돌아올 때는 늘 떡을 가져와요.'],
  cheongsa: ['청사등', '길을 잃은 이가 있으면 배의 등불이 먼저 알아채요.'],
  haechi: ['큰해치', '거짓말을 들으면 방울이 울려요. 내 거짓말은 못 들은 척해요.'],
  pureumi: ['푸른미르', '이제는 정말 하늘을 날 수 있어요. 그런데 걷는 게 더 좋대요.'],
  aginuri: ['온누리', '여의주를 잃어버리지 않게 됐어요. 가끔 나에게 맡기기도 해요.'],
}

const WEAK = { bau: 'back', gru: 'chest', neoul: 'belly', maru: 'chest' }
function make(id, b) {
  const base = SPECIES[id], [name, story] = WORDS[id], k = Math.min(1.25, Math.max(0.85, b.reach / 0.75)), old = base.shape.find((s) => s.part === 'core'), core = b.cores[base.weakAt || WEAK[id]]
  const { wears, eyes, pick, face, ...rest } = base
  return {
    ...rest, name, story, evolved: true, tall: b.tall, wide: b.wide, mid: b.mid, throat: Math.max(0.5, (base.throat || 1) * 0.86),
    ...(b.floats ? { raised: b.raised, stiff: b.stiff, ...(b.foot !== undefined && { foot: b.foot, hops: b.hops }) } : { leg: b.leg }), whole: b.whole ? +b.whole : base.whole,
    forms: Object.fromEntries(Object.entries(base.forms).map(([f, { name: called, text, wild }]) => [f, { name: called, text, wild, ...look(f, b, k) }])),
    model: new URL(`../../assets/evolved/${id}.glb`, import.meta.url).href,
    ...(face && { face: new URL(`../../assets/faces/${id}-evolved.webp`, import.meta.url).href }), // drawn beforehand where there is only one colouring
    mouth: b.mouth, coreJoint: core.joint, shape: [{ ...old, ...core }, ...b.shape], plates: b.plates, ...(b.eyes && { eyes: b.eyes }),
    signs: { count: 14, r: 0.4 * k + 0.1, y: b.tall * (b.floats ? 1 : 0.62), z: b.back[0][3], size: 0.1 },
    variants: base.variants.map((v) => ({ ...v, name: v.name.replace(base.name, name), tint: v === base.variants[0] ? b.tint ?? 0xffffff : v.tint, light: v.light && Math.min(1.6, v.light) })),
  }
}
export const EVOLVED = Object.fromEntries(Object.keys(WORDS).filter((id) => EVOLVED_BODIES[id]).map((id) => [id, make(id, EVOLVED_BODIES[id])]))
Object.assign(EVOLVED.neoul, { small: false, lean: 1 }) // the grown turtle rears right up, so that its belly shows from the front

export const canEvolve = (species) => Object.hasOwn(EVOLVED, species)
// The kind as it stands there now, and the name its body is kept under. one: a pet, or a monster.
export const kindOf = (one) => (one.evolved && EVOLVED[one.species]) || SPECIES[one.species]
export const bodyKey = (one) => (one.evolved && canEvolve(one.species) ? `${one.species}+` : one.species)
export const kindAt = (key) => (key.endsWith('+') ? EVOLVED[key.slice(0, -1)] : SPECIES[key])
export const natureOf = (one) => kindOf(one).variants[one.variant]
export const calledIn = (one) => (one.form ? `${SPECIES[one.species].forms[one.form].name.split(' ')[0]} ` : '') + natureOf(one).name
