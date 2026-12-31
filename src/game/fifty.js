// The kinds that came on 2026-12-29, 45 of them. Who they are stands here in one line each; how their bodies are shaped was
// measured from the models and stands in bodies.js. What they do is put together from the attacks and skills there are:
// a first skill, a second one, and the attacks that go with them, so that no two fight alike.
import { BODIES } from './bodies.js'
import { THROWS, thrownBy } from './throws.js'

const jong = (word) => (word.charCodeAt(word.length - 1) - 44032) % 28 > 0

// 1 to 5. often: how likely one of that grade comes; harder: how much it asks for in a bond; tough: what it can take;
// from: the step from which it may come at all.
export const GRADES = {
  1: { name: '흔함', often: 46, harder: 0, tough: 1, from: 1, colour: '#cfd3d6' },
  2: { name: '드묾', often: 30, harder: 0.03, tough: 1.04, from: 1, colour: '#8fe08a' },
  3: { name: '귀함', often: 15, harder: 0.06, tough: 1.12, from: 7, colour: '#7cc4ff' },
  4: { name: '영웅', often: 6.5, harder: 0.1, tough: 1.3, from: 10, colour: '#c79bff' },
  5: { name: '전설', often: 2.5, harder: 0.15, tough: 1.5, from: 13, colour: '#ffc75a' },
}

// Two ways to grow, one for each skill. What they do is tied to the skill and to an attack, see `form` in fight.js and attacks.js.
const FIRST = {
  taunt: { name: '시선 끌기', form: 'wall', role: '지켜 주는 짝' },
  blind: { name: '눈부시게', form: 'moon', needs: 'flash', role: '눈을 가리는 짝' },
  veil: { name: '느린 장막', form: 'echo', needs: 'swell', role: '시간을 늦추는 짝' },
  petrify: { name: '굳히기', form: 'gaze', needs: 'still', role: '멈춰 세우는 짝' },
  surge: { name: '충전', form: 'sky', needs: 'storm', role: '마력을 채우는 짝' },
}
const SECOND = {
  slam: { name: '들이받기', form: 'ember', needs: 'charge' },
  ambush: { name: '숨어들기', form: 'thorn', needs: 'wave' },
  lift: { name: '띄우기', form: 'storm', needs: 'dive' },
  stomp: { name: '내리밟기', form: 'quake', needs: 'still' },
  bolt: { name: '벼락 돌진', form: 'rune', needs: 'trace' },
}
// What a player should know about the attack a kind likes best.
const HINTS = {
  charge: '달려들기 전에 바닥에 붉은 길이 보여요. 그 길에서 비켜나세요.', sweep: '몸을 비틀면 빙 돌면서 휩쓸어요. 자세를 낮추세요.', rocks: '돌을 자주 던져요. 쏘면 부서지고 마력도 돌아와요.',
  flash: '몸이 환해지면 몇 발 쏘고, 터지기 직전에 딴 데를 보세요.', wave: '땅을 자주 울려요. 고리가 올 때 폰을 높이 드세요.', hush: '숨으면 움직이지도 쏘지도 말고 기다리세요.',
  blade: '칼바람을 날려요. 칼날이 기운 쪽으로 폰을 기울이세요.', dive: '날아올라 내리꽂아요. 바닥의 그림자에서 비켜나세요.', swell: '물결을 보내요. 높이 오면 숙이고, 낮게 오면 폰을 드세요.',
  creep: '보고 있으면 못 와요. 혼불을 쏘고 얼른 다시 보세요.', still: '바닥의 금을 피한 다음에는 그대로 멈추세요.', storm: '벼락을 부르면 도망가지 말고 발밑으로 다가가세요.', trace: '공중의 빛을 화면 가운데로 끝까지 따라가세요.',
}
const WEAK = { back: '뒤쪽 약점', chest: '가슴 약점', brow: '이마 약점', belly: '배 쪽 약점' }

// id, name, grade, colour of its light, of its stone, first and second skill, attacks (the one it likes first), what it knows as a pet, where it is weak, and its story.
const ROWS = [
  ['solbi', '솔비', 1, 0xffb347, 0x6a4a30, 'taunt', 'slam', ['sweep', 'charge', 'hush'], 'guard', 'chest', '가을마다 비늘을 떨어뜨려요. 떨어진 자리마다 소나무가 자란대요.'],
  ['moru', '모루', 1, 0xff7a2e, 0x7a5a40, 'taunt', 'stomp', ['charge', 'still', 'rocks'], 'spark', 'chest', '대장간 옆에서 낮잠을 자다가 모루 소리에 정이 들었어요. 코끝이 늘 따뜻해요.'],
  ['neoreok', '너럭', 1, 0x9be05a, 0x55604a, 'veil', 'stomp', ['still', 'swell', 'rocks', 'charge'], 'guard', 'chest', '앉은 바위가 통째로 집이에요. 이사할 때는 바위째 뛰어가요.'],
  ['garam', '가람', 1, 0x5ad0ff, 0x7a96a4, 'veil', 'ambush', ['charge', 'wave', 'swell'], 'rhythm', 'chest', '강이 마르는 해에는 돌아누워 물길을 바꿔 놓아요.'],
  ['irang', '이랑', 1, 0xe8c04a, 0x6e5a3c, 'taunt', 'ambush', ['wave', 'charge', 'rocks'], 'opening', 'chest', '밭 한 줄을 갈고 나면 꼭 모자를 고쳐 써요. 농부들이 아주 반겨요.'],
  ['dume', '두메', 1, 0x9fd8ff, 0x6c7278, 'surge', 'slam', ['charge', 'storm', 'rocks'], 'chase', 'chest', '구름보다 높은 바위에서 천둥을 먼저 듣고, 꽃을 달고 내려와요.'],
  ['neupi', '늪이', 1, 0x86f07a, 0x86684a, 'blind', 'stomp', ['wave', 'flash', 'charge'], 'scent', 'chest', '머리에 쓴 버섯이 밤길을 밝혀 줘요. 비가 오면 옆자리를 내줘요.'],
  ['dodam', '도담', 1, 0xff9ad8, 0x9a786a, 'petrify', 'slam', ['rocks', 'charge', 'still'], 'opening', 'chest', '잠든 동안 가슴의 수정이 조금씩 자라요. 그래서 아주 오래 자요.'],
  ['moraemi', '모래미', 1, 0xffd36a, 0x8a7350, 'veil', 'slam', ['swell', 'charge', 'dive'], 'tear', 'chest', '모래 속에서 하루를 기다렸다가 해가 지면 나와요.'],
  ['ari', '아리', 1, 0x7fe8d0, 0x949ea8, 'blind', 'slam', ['creep', 'flash', 'charge'], 'scent', 'chest', '귀 끝의 긴 털로 눈 오는 소리까지 들어요.'],
  ['bulti', '불티', 2, 0xff5a24, 0x3a302e, 'taunt', 'bolt', ['charge', 'trace', 'sweep'], 'heat', 'chest', '모닥불에서 튀어나온 불티예요. 기분이 좋으면 머리 불꽃이 커져요.'],
  ['galgi', '갈기', 2, 0xf0e08a, 0x6a4a34, 'surge', 'ambush', ['storm', 'charge', 'wave'], 'rhythm', 'chest', '바람보다 먼저 도착해서 바람을 기다려 준대요.'],
  ['soebi', '쇠비', 2, 0xff8a4a, 0x5c4a40, 'taunt', 'slam', ['charge', 'rocks', 'still'], 'guard', 'chest', '비가 오면 제일 먼저 갑옷부터 닦아요. 사실은 겁이 많아요.'],
  ['yeoul', '여울', 2, 0xff7fc0, 0x6a5a72, 'veil', 'bolt', ['trace', 'swell', 'charge', 'sweep'], 'tear', 'chest', '다친 곳이 하룻밤이면 새로 자라요. 나눠 주기도 해요.'],
  ['gudeul', '구들', 2, 0xff6a2a, 0x7a4a36, 'petrify', 'ambush', ['still', 'wave', 'rocks', 'charge'], 'heat', 'chest', '배 속에 늘 불을 지펴 둬요. 겨울에는 다들 이 옆에서 자요.'],
  ['dalmu', '달무', 2, 0xc9d4ff, 0x7c8290, 'blind', 'bolt', ['flash', 'trace', 'hush', 'charge', 'sweep'], 'chase', 'chest', '달무리가 진 밤에만 뛰어요. 발자국이 남지 않아요.'],
  ['byeoru', '벼루', 2, 0x8a7dff, 0x2e2c38, 'petrify', 'bolt', ['charge', 'trace', 'still', 'rocks'], 'rhythm', 'chest', '발자국마다 먹물이 찍혀요. 지나간 자리를 읽으면 시가 돼요.'],
  ['godeu', '고드', 3, 0x9ff2ff, 0x7c98a8, 'surge', 'stomp', ['charge', 'still', 'storm'], 'opening', 'chest', '처마 끝 고드름이 봄을 기다리다 눈을 떴어요. 안아 주면 조금 녹으면서 웃어요.'],
  ['geomeun', '거믄', 3, 0xb06bff, 0x24202c, 'surge', 'slam', ['charge', 'storm', 'sweep'], 'spark', 'chest', '화산이 식은 자리에서 걸어 나왔어요. 머리 위가 아직 따뜻해서 꽃이 제일 먼저 피어요.'],
  ['beodeul', '버들', 3, 0xb8f07a, 0x6a6a50, 'veil', 'stomp', ['sweep', 'swell', 'wave', 'still'], 'guard', 'chest', '그늘이 필요한 사람 옆에 슬그머니 와서 서 있어요.'],
  ['bangul', '방울', 3, 0xffcf5a, 0x4a6a5e, 'petrify', 'stomp', ['wave', 'charge', 'still'], 'chase', 'chest', '걸을 때마다 종소리가 나요. 숨바꼭질은 한 번도 이긴 적이 없어요.'],
  ['igeul', '이글', 3, 0xff4a1c, 0x2e2624, 'surge', 'bolt', ['storm', 'trace', 'sweep', 'charge', 'rocks'], 'heat', 'chest', '숨을 참으면 용암이 굳고, 화가 나면 다시 흘러요.'],
  ['janbyeol', '잔별', 4, 0x9cc4ff, 0x20243a, 'blind', 'ambush', ['creep', 'flash', 'wave'], 'scent', 'chest', '하늘에서 별이 하나 사라지면 털에 하나가 더 켜져요.'],
  ['sangun', '산군', 4, 0x4dffb0, 0x6a7a70, 'petrify', 'ambush', ['creep', 'still', 'wave'], 'tear', 'brow', '산의 주인이에요. 눈이 마주치면 먼저 인사해야 해요.'],
  ['eoreum', '어름', 4, 0x8fe3ff, 0x6c8494, 'taunt', 'stomp', ['wave', 'still', 'rocks', 'sweep'], 'guard', 'chest', '마지막 겨울을 등에 싣고 다녀요. 내려놓으면 눈이 와요.'],
  ['mireu', '미르', 5, 0x53ffd0, 0x3c5a4c, 'surge', 'bolt', ['storm', 'trace', 'flash', 'charge'], 'spark', 'brow', '천 년을 산 다음 다시 천 년을 기다려 비를 다스리게 됐어요.'],
  ['bureum', '부름', 1, 0xffc75a, 0x5c4a38, 'blind', 'lift', ['dive', 'flash', 'hush', 'charge', 'sweep'], 'scent', 'chest', '귀가 커서 속삭여도 알아들어요. 그래도 이름은 세 번 불러 달래요.'],
  ['narae', '나래', 1, 0x9be87a, 0x7a8a5c, 'veil', 'lift', ['flash', 'charge', 'sweep'], 'opening', 'chest', '여름밤 나뭇잎 사이에서 잠들었다가 날개까지 잎사귀가 됐어요.'],
  ['gao', '가온', 1, 0xffd890, 0x8a7a5e, 'veil', 'bolt', ['blade', 'swell', 'trace'], 'rhythm', 'chest', '사막이 바다였던 때의 햇빛이 등딱지 속에 남아 있어요.'],
  ['eoseu', '어스름', 1, 0xb58cff, 0x6a5a80, 'blind', 'ambush', ['hush', 'flash', 'wave'], 'chase', 'chest', '해가 진 뒤 처음 나는 소리가 이 날갯짓이에요.'],
  ['bineul', '비늘', 1, 0xff8f5a, 0x7a4e3a, 'taunt', 'lift', ['dive', 'blade', 'rocks'], 'guard', 'chest', '비늘 한 닢이면 배를 살 수 있대요. 그래도 안 줘요.'],
  ['maeji', '매지', 2, 0x7fb4ff, 0x4e5a68, 'surge', 'lift', ['blade', 'storm', 'dive'], 'chase', 'chest', '비구름의 앞머리를 타고 다녀요. 이 친구가 보이면 빨래를 걷으세요.'],
  ['hanui', '하늬', 2, 0xa8f0ff, 0x8c98a0, 'petrify', 'lift', ['blade', 'still', 'dive'], 'rhythm', 'chest', '서쪽 바람은 모두 이 날개에서 시작해요.'],
  ['haegeum', '해금', 2, 0xffc840, 0x7a5e2a, 'taunt', 'slam', ['charge', 'blade', 'rocks'], 'spark', 'chest', '아침마다 해를 조금씩 밀어 올린다고 믿고 있어요. 흐린 날은 늦잠이에요.'],
  ['bogeul', '보글', 2, 0x6fe0ff, 0x4a6a72, 'taunt', 'ambush', ['rocks', 'wave', 'blade'], 'guard', 'chest', '놀라면 부풀어요. 부푼 김에 하늘로 떠올라 버렸어요.'],
  ['heukdan', '흑단', 2, 0xc86bff, 0x26202e, 'blind', 'bolt', ['trace', 'flash', 'charge', 'sweep', 'blade'], 'tear', 'chest', '반짝이는 것을 모아요. 무엇을 모으는지는 비밀이에요.'],
  ['munge', '뭉게', 2, 0xffe6f4, 0xa593ab, 'veil', 'lift', ['charge', 'hush', 'dive'], 'opening', 'chest', '낮잠을 자는 곳마다 그늘이 생겨요.'],
  ['chorong', '초롱', 3, 0xffe26a, 0x3a3a40, 'blind', 'lift', ['flash', 'creep', 'dive', 'charge', 'sweep'], 'scent', 'chest', '밤길에서 길을 잃으면 먼저 와서 앞장서요. 불은 웃을 때 켜져요.'],
  ['seoseul', '서슬', 3, 0x9fd0ff, 0x505c68, 'surge', 'slam', ['blade', 'charge', 'storm'], 'tear', 'chest', '멈추면 가라앉아요. 그래서 한 번도 멈춘 적이 없어요.'],
  ['imu', '이무', 3, 0x58ffc0, 0x34483e, 'surge', 'bolt', ['charge', 'trace', 'storm', 'sweep'], 'heat', 'chest', '용이 되기 하루 전이에요. 벌써 구백 년째 하루 전이에요.'],
  ['jagae', '자개', 3, 0xb8fff0, 0x7a8488, 'petrify', 'bolt', ['trace', 'still', 'blade'], 'opening', 'chest', '껍데기의 방마다 다른 바다의 소리가 들어 있어요.'],
  ['haebi', '해비', 3, 0xffa23a, 0x5a4030, 'taunt', 'bolt', ['dive', 'trace', 'blade', 'charge', 'sweep'], 'heat', 'chest', '해가 떠 있는데 비가 오면 이 날개가 지나간 거예요.'],
  ['ara', '아라', 4, 0x62e6ff, 0x2f6f70, 'veil', 'stomp', ['wave', 'still', 'dive', 'sweep'], 'rhythm', 'chest', '머리에 싹이 하나 돋았어요. 섬이 될 자리를 미리 맡아 둔 거래요.'],
  ['onsae', '온새', 5, 0xff7a2a, 0x6a3020, 'surge', 'lift', ['dive', 'storm', 'flash', 'blade'], 'heat', 'belly', '타고 남은 재에서 다시 태어나요. 이번이 몇 번째인지는 안 세요.'],
  ['hanbyeol', '한별', 5, 0xffe9a0, 0x242a48, 'petrify', 'lift', ['dive', 'trace', 'still', 'storm'], 'spark', 'chest', '밤하늘에서 가장 밝은 별이 눈을 뜨면 이 모습이에요.'],
  // Small friends, spirits and beings of old tales: round bodies that float, or hop on two short legs.
  ['saessak', '새싹', 1, 0x9bea6a, 0x5c6e4a, 'veil', 'slam', ['charge', 'hush', 'dive'], 'guard', 'chest', '방 안에 햇빛이 드는 자리를 가장 먼저 찾아내요. 물을 주면 잎을 흔들어요.'],
  ['bulssi', '잉걸', 1, 0xff9a3c, 0x5a4c48, 'surge', 'slam', ['charge', 'storm', 'rocks'], 'heat', 'chest', '밤새 아궁이를 지키던 불씨가 부엉이를 따라 하다가 날개를 얻었어요.'],
  ['mongsil', '몽실', 1, 0xffe9c8, 0x9a948c, 'veil', 'ambush', ['dive', 'hush', 'wave'], 'opening', 'chest', '구름 한 조각이 양 떼 사이에서 졸다가 눈을 떴어요. 아직도 자주 졸아요.'],
  ['danpung', '단풍', 1, 0xff8a4a, 0x6e5240, 'blind', 'lift', ['dive', 'flash', 'hush'], 'chase', 'chest', '가장 예쁘게 물든 잎만 모자로 써요. 겨울에는 도토리를 나눠 줘요.'],
  ['haechi', '해치', 3, 0x60d8d0, 0x4a7672, 'petrify', 'slam', ['charge', 'still', 'dive'], 'guard', 'chest', '옳고 그른 것을 가려 준다는 해태의 막내예요. 아직은 간식 앞에서 자주 헷갈려요.'],
  ['pureumi', '푸르미', 4, 0x7af0c0, 0x5a8a72, 'surge', 'lift', ['dive', 'storm', 'swell', 'rocks'], 'spark', 'chest', '바다 밑 궁궐에서 가출한 아기 용이에요. 날개는 멋으로 달고 다녀요.'],
  ['isul', '이슬', 1, 0x7fdcff, 0x5a7c80, 'veil', 'lift', ['charge', 'swell', 'wave', 'dive'], 'rhythm', 'chest', '연잎 위에서 하룻밤을 자면 다음 날 아침 한 뼘 더 투명해져요.'],
  ['cheongsa', '청사', 2, 0xffd05a, 0x6a4a50, 'blind', 'bolt', ['flash', 'charge', 'dive'], 'scent', 'chest', '혼례길을 밝히던 등불을 따라다니던 반딧불이에요. 길눈이 아주 밝아요.'],
  ['byeolttong', '별똥', 2, 0xffc24a, 0x2e3a5a, 'petrify', 'lift', ['dive', 'still', 'storm'], 'spark', 'brow', '소원을 듣느라 떨어지는 것을 깜빡 잊었대요.'],
  ['doran', '도란', 2, 0xffc27a, 0x70706a, 'taunt', 'stomp', ['rocks', 'still', 'wave'], 'guard', 'chest', '지나가던 사람들이 올려 둔 돌 하나하나의 소원을 다 외우고 있어요.'],
  ['kkaebi', '깨비', 2, 0x7ad0ff, 0x5a6472, 'taunt', 'bolt', ['charge', 'trace', 'rocks'], 'opening', 'chest', '씨름 한 판 하자고 조르는 꼬마 도깨비예요. 지고도 이겼다고 우겨요.'],
  ['dalto', '달토', 2, 0xfff0b0, 0x8a8a92, 'blind', 'ambush', ['hush', 'flash', 'wave'], 'chase', 'chest', '달에서 떡을 찧다가 고물을 쏟아서 내려왔어요. 보름마다 하늘을 봐요.'],
  ['yeoubi', '여우비', 3, 0xff9ad0, 0x7a5a50, 'blind', 'bolt', ['trace', 'flash', 'creep'], 'scent', 'chest', '해가 떴는데 비가 오면 이 여우가 장가가는 날이래요. 벌써 아홉 번째예요.'],
  ['aginuri', '누리', 4, 0xffd860, 0x8a7440, 'surge', 'bolt', ['storm', 'charge', 'swell', 'dive'], 'rhythm', 'chest', '여의주를 공처럼 가지고 노는 아기 용이에요. 잃어버리면 하루 종일 울어요.'],
]

const TELLS = { // what a grown one does in a fight, by the way it grew: the words of species.js, for any kind
  wall: '웅크리면 갑옷이 돌아와요. 그 전에 약점을 몰아 쏴서 끊으세요.', ember: '달려간 길에 불이 남아요. 불길로 돌아가지 마세요.', moon: '빛이 두 번 터져요. 한 번 피했다고 바로 보지 마세요.', thorn: '땅울림이 두 번 와요. 폰을 조금 더 오래 들고 있으세요.',
  echo: '물결이 벽에 부딪혀 되돌아와요. 지나갔다고 바로 일어서지 마세요.', storm: '내리꽂은 뒤에 한 번 더 날아올라요. 두 번째 그림자도 살피세요.', gaze: '감은 눈을 바로 한 번 더 떠요. 끝났다고 움직이지 마세요.', quake: '금이 한 번 더 따라와요. 비켜선 자리에서 또 비켜서세요.',
  sky: '벼락이 자기 발밑에도 한 번 더 떨어져요. 들어갔다가 바로 나오세요.', rune: '빛을 다 이으면 거꾸로 한 번 더 이어야 해요.',
}

// What grows on it: along the back, on the brow, at the shoulders. b: its measures, k: how large it is.
export function look(form, b, k) {
  const at = (i, r, h, lean, aside = 0, x = 0) => [b.back[i][0], x + b.back[i][1], b.back[i][2], b.back[i][3], r * k, h * k, lean, aside], [, , y, z] = b.back[0], [by, bz, bw] = b.brow, s = b.side
  const ring = (count, r, up, size) => ({ count, r: r * k, y: b.tall + up, z, size })
  switch (form) {
    case 'wall': return { signs: ring(14, 0.72, -0.12, 0.12), tint: 0xdcd6cc, slabs: [['chest', s * 0.62, y - 0.01, z, 0.13 * k, 0.5, 0, -0.75], ['chest', -s * 0.62, y - 0.01, z, 0.13 * k, 0.5, 0, 0.75], at(2, 0.12, 0.5, 0), ['hips', b.flank[2], b.flank[3], b.back[5][3], 0.12 * k, 0.5, -0.2, -0.6], ['hips', b.flank[4], b.flank[5], b.back[5][3], 0.12 * k, 0.5, -0.2, 0.6]] }
    case 'ember': return { signs: ring(10, 0.42, 0.14, 0.1), core: 1.45, shards: [at(0, 0.03, 0.17, -0.5, -0.12, 0.02), at(1, 0.036, 0.22, -0.55, 0.12, -0.02), at(2, 0.036, 0.22, -0.6, -0.12, 0.02), at(3, 0.034, 0.2, -0.7, 0.12, -0.02), at(4, 0.03, 0.16, -0.8)] }
    case 'moon': return { signs: ring(9, 0.3, 0.16, 0.09), core: 1.35, shards: [['head', bw * 0.5, by - 0.01, bz, 0.018 * k, 0.2 * k, -0.6, -0.42], ['head', -bw * 0.5, by - 0.01, bz, 0.018 * k, 0.2 * k, -0.6, 0.42], ['head', 0, by, bz + 0.02, 0.018 * k, 0.24 * k, -0.45, 0], at(0, 0.024, 0.15, -0.6, -0.5, s * 0.4), at(0, 0.024, 0.15, -0.6, 0.5, -s * 0.4)] }
    case 'thorn': return { signs: ring(13, 0.64, -0.2, 0.11), tint: 0xcdbfb0, thorns: [0, 1, 2, 3, 4, 5].flatMap((i) => [at(i, 0.034, 0.28 - i * 0.015, -0.7 - i * 0.07, i % 2 ? 0.25 : -0.25, i % 2 ? -0.025 : 0.025)]).concat([at(0, 0.034, 0.27, -0.75, -0.75, s * 0.55), at(0, 0.034, 0.27, -0.75, 0.75, -s * 0.55)]) }
    case 'echo': return { signs: ring(15, 0.86, -0.22, 0.13), core: 1.4, shards: [at(1, 0.036, 0.22, -0.35), at(2, 0.03, 0.17, -0.5, -0.45, s * 0.45), at(2, 0.03, 0.17, -0.5, 0.45, -s * 0.45), at(4, 0.028, 0.15, -0.8)] }
    case 'storm': return { signs: ring(11, 0.42, 0.1, 0.11), tint: 0xc6cfe4, thorns: [at(0, 0.034, 0.21, -0.5), at(2, 0.036, 0.23, -0.7), at(4, 0.034, 0.2, -0.95), at(1, 0.03, 0.18, -0.6, -0.8, s * 0.6), at(1, 0.03, 0.18, -0.6, 0.8, -s * 0.6)] }
    case 'gaze': return { signs: ring(12, 0.42, 0.08, 0.09), core: 1.4, shards: [['head', 0, by, bz - 0.03, 0.034 * k, 0.2 * k, -0.45, 0], ['head', bw * 0.6, by - 0.01, bz - 0.04, 0.026 * k, 0.15 * k, -0.5, -0.35], ['head', -bw * 0.6, by - 0.01, bz - 0.04, 0.026 * k, 0.15 * k, -0.5, 0.35], at(0, 0.03, 0.19, -0.6), at(2, 0.026, 0.15, -0.8)] }
    case 'quake': return { signs: ring(12, 0.6, -0.3, 0.1), tint: 0xdccebe, slabs: [['hips', b.flank[2], b.flank[3], b.back[5][3], 0.12 * k, 0.55, 0.1, -0.7], ['hips', b.flank[4], b.flank[5], b.back[5][3], 0.12 * k, 0.55, 0.1, 0.7], at(2, 0.12, 0.5, -0.1), at(3, 0.1, 0.5, -0.2)] }
    case 'sky': return { signs: ring(10, 0.34, 0.2, 0.08), core: 1.35, shards: [at(0, 0.03, 0.27, -0.45), at(1, 0.026, 0.21, -0.55, -0.4, s * 0.25), at(1, 0.026, 0.21, -0.55, 0.4, -s * 0.25), at(2, 0.028, 0.23, -0.65), at(4, 0.026, 0.2, -0.8)] }
    default: return { signs: ring(16, 0.5, -0.05, 0.1), tint: 0xdad6f2, horns: [['chest', b.flank[0], b.flank[1] - 0.02, z, 0.028 * k, 0.28 * k, -0.75, -0.75, 0.7, 0.3, 5], ['hips', b.flank[2], b.flank[3] - 0.02, b.back[5][3], 0.028 * k, 0.25 * k, -0.9, -0.7, 0.7, 0.25, 5]] }
  }
}
const WORDS = { // what growing does for a pet, by the skill it belongs to
  wall: '시선 끌기를 쓸 때 상대가 펫에게 덤비면, 부딪혀서 오래 비틀거려요. 그때 잃은 하트가 하나 돌아와요. 한 싸움에 두 번까지예요.', ember: '들이받으면 상대가 불타요. 불은 갑옷을 녹이고, 약점을 맞히면 더 오래 타요.', moon: '상대의 눈이 먼 동안에는 마력도 강한 마법탄도 줄지 않아요.', thorn: '숨어들었다가 한 번이 아니라 세 번 물어요.',
  echo: '장막 안에서 입힌 상처가, 장막이 걷힐 때 한 번 더 울려요.', storm: '띄운 상대가 더 오래 떠 있고, 어디를 맞혀도 약점을 맞힌 것처럼 아파요.', gaze: '굳은 상대를 맞힐 때마다 굳은 시간이 조금씩 늘어요. 2초까지 늘어요.', quake: '내리밟으면 갑옷 두 개가 한꺼번에 절반쯤 깨지고, 갑옷이 없으면 넘어져요.',
  sky: '충전한 동안 세 번 맞힐 때마다 하늘에서 벼락이 떨어져요.', rune: '벼락 돌진으로 공격을 끊으면 충전이 바로 돌아와요.',
}
const CALLED = { wall: '바위 모습', ember: '불꽃 모습', moon: '달빛 모습', thorn: '가시 모습', echo: '메아리 모습', storm: '폭풍 모습', gaze: '눈빛 모습', quake: '지진 모습', sky: '하늘 모습', rune: '룬 모습' }

// Not everyone runs straight: some come in hops, others stop short and aim anew. See RULES.bound and RULES.feint.
const RUN = {
  hop: ['moraemi', 'neupi', 'neoreok', 'igeul', 'byeoru', 'dume', 'isul', 'dalmu', 'chorong', 'geomeun', 'saessak', 'godeu'],
  feint: ['ari', 'kkaebi', 'moru', 'irang', 'solbi', 'narae', 'heukdan', 'haebi', 'bulti', 'haechi', 'yeoul', 'soebi'],
}
const LIKES = { hop: '깡충깡충 뛰어서 와요. 떨어질 자리가 동그라미로 보이면 거기서 나오세요.', feint: '달려오다가 멈칫하고 다시 와요. 한 번 피했다고 마음 놓지 마세요.' }
const TILT = { back: 1.1, chest: -1.35, brow: 0.35, belly: -2.6 }
function make([id, name, grade, glow, stone, one, two, attacks, native, weak, story], b) {
  const a = FIRST[one], z = SECOND[two], floats = !!b.floats, k = Math.min(1.25, Math.max(0.85, b.reach / 0.75)), open = GRADES[grade], core = b.cores[weak], still = attacks.some((q) => q === 'still' || q === 'creep'), run = attacks.includes('charge') && Object.keys(RUN).find((r) => RUN[r].includes(id))
  const forms = Object.fromEntries([a.form, z.form].map((f) => [f, { name: CALLED[f], text: WORDS[f], wild: TELLS[f], ...look(f, b, k) }]))
  return {
    ...(run && { run }), name, grade, story, role: a.role, weak: WEAK[weak], weakAt: weak,
    hp: Math.round((floats ? 325 : weak === 'back' ? 350 : 320) * open.tough), armour: Math.round(48 * open.tough), // hidden weak spots ask for time already
    skills: [[one, a.name], [two, z.name]], forms, attacks, opening: [...attacks.slice(0, 3), attacks[0]],
    ...(floats ? { floats: true, mid: b.mid, raised: b.raised, stiff: b.stiff, ...(b.foot !== undefined && { foot: b.foot, lean: b.lean ?? 0.35, hops: b.hops, small: grade < 5 }) } : { leg: b.leg, mid: b.mid }), ...(b.whole && { whole: +b.whole }), distance: Math.min(2.35, 1.35 + b.reach), tall: b.tall, wide: b.wide,
    model: new URL(`../../assets/kinds/${id}.glb`, import.meta.url).href, face: new URL(`../../assets/faces/${id}.webp`, import.meta.url).href,
    glow, stone, throat: b.throat || Math.min(1.7, Math.max(0.55, 1.05 / k)), restless: 0.6,
    mouth: b.mouth, coreJoint: core.joint, coreTilt: TILT[weak], ...((weak === 'chest' || weak === 'brow') && { hidesCore: true }),
    ...(b.eyes && { eyes: b.eyes }), ...((grade > 3 || b.signs) && { signs: { count: 12, r: 0.36 * k + 0.08, y: b.tall * (floats ? 1 : 0.62), z: b.back[0][3], size: 0.085 } }), ...(b.wears && { wears: b.wears }),
    shape: [{ part: 'core', ...core, ...(still && { eyes: true }) }, ...b.shape], plates: b.plates,
    variants: [{ name, tint: b.tint ?? 0xffffff, ...(b.light && { light: b.light }), native, hint: (attacks[0] === 'charge' && LIKES[run] || HINTS[attacks[0]]).replace('돌을 자주', `${THROWS[thrownBy(id)].name}${jong(THROWS[thrownBy(id)].name) ? '을' : '를'} 자주`), habit: { likes: attacks[0] } }],
  }
}
// Only those whose body is there.
export const FIFTY = Object.fromEntries(ROWS.filter(([id]) => BODIES[id]).map((row) => [row[0], make(row, BODIES[row[0]])]))
export const NEWCOMERS = Object.keys(BODIES).filter((id) => FIFTY[id]).map((id) => [id, 0]) // in the order their bodies were made
export const ALL_ROWS = ROWS
// The four who keep the corners of the sky, see kings.js. They are fought like the others, but nobody owns one.
const KING_ROWS = [
  ['dongnyeok', '동녘', 5, 0x7fb8ff, 0x5a6478, 'taunt', 'slam', ['blade', 'flash', 'storm', 'dive'], 'tear', 'chest', '해 뜨는 쪽을 지켜요. 누구보다 먼저 일어나 하늘의 어둠을 걷어요.'],
  ['manyeok', '마녘', 5, 0xff8a5a, 0x7a5046, 'blind', 'bolt', ['flash', 'trace', 'swell', 'storm'], 'heat', 'chest', '황금 지팡이 두 개로 여름의 빛을 모아요. 웃음소리가 커서 멀리서도 들려요.'],
  ['haneuk', '하늬녘', 5, 0xdfe8ff, 0x7c828c, 'petrify', 'lift', ['still', 'dive', 'trace', 'wave'], 'opening', 'chest', '해 지는 쪽을 지켜요. 저녁마다 서쪽 하늘의 별을 하나씩 켜요.'],
  ['nopnyeok', '높녘', 5, 0x7af0a0, 0x4e6654, 'veil', 'stomp', ['rocks', 'swell', 'still', 'storm'], 'guard', 'chest', '가장 긴 밤을 지켜요. 사람들의 착한 일을 하나도 빠뜨리지 않고 적어 두어요.'],
]
export const KEPT = Object.fromEntries(KING_ROWS.filter(([id]) => BODIES[id]).map((row) => [row[0], make(row, BODIES[row[0]])]).map(([id, k]) => [id, { ...k, hp: Math.round(k.hp * 1.18), king: true, face: undefined, lean: 0.16, arms: id === 'dongnyeok' ? 0.1 : 0.4 }]))
// One of these may come along from the very first fight.
export const STARTERS = ['saessak', 'danpung', 'mongsil'].filter((id) => FIFTY[id])
export const NEEDS = { ...Object.fromEntries(Object.values(FIRST).map((f) => [f.form, f.needs])), ...Object.fromEntries(Object.values(SECOND).map((f) => [f.form, f.needs])) }
