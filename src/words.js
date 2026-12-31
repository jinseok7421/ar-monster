// Korean particles that depend on whether a name ends in a consonant: with('바우','과','와') -> '바우와'
export const nth = (n) => `${['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][n - 1] || n}${n > 10 ? '' : ' '}번째`
export function withEnd(name, closed, open) {
  const c = name.charCodeAt(name.length - 1) - 0xac00
  const shut = c >= 0 && c < 11172 ? c % 28 > 0 : /[013678lmnr]$/i.test(name)
  return name + (shut ? closed : open)
}

// What to do about whatever hurt most; whoever dodged well but was too slow hears about the weak spot.
const AGAINST = {
  charge: '바닥에 붉은 길이 보이면 그 길에서 옆으로 한 걸음만 벗어나세요.',
  hop: '떨어질 자리가 바닥에 동그라미로 보여요. 뛰어오를 때마다 그 동그라미에서 한 걸음만 나오세요.',
  sweep: '휘두르기 전에 몸을 낮게 웅크려요. 그때 쪼그려 앉으면 머리 위로 지나가요.',
  rock: '날아오는 것은 쏘면 부서지고, 마력도 두 칸 돌아와요.',
  fire: '돌진이 지나간 길은 잠깐 불타요. 불길 밖에 서서 다음 공격을 기다리세요.',
  flash: '가슴이 환해지면 몇 발 쏘고, 터지기 직전에 화면에서 안 보이게 딴 데를 보세요.',
  wave: '몸을 일으키면 준비했다가, 고리가 올 때 폰을 머리 위로 드세요.',
  creep: '굳은 몬스터는 화면에서 벗어난 동안에만 다가와요. 혼불을 하나 쏘고 바로 다시 보세요. 쏘면 뒤로 밀려나요.',
  wisp: '혼불은 떠 있는 동안 쏘면 꺼져요. 화살표를 따라 몸을 돌려 찾으세요.',
  crack: '눈을 감고 있는 동안 바닥의 금에서 옆으로 한 걸음 비켜서세요.',
  still: '눈을 뜨면 그 자리에 멈추세요. 서서 쏘는 것은 괜찮아요.',
  storm: '벼락을 부르면 물러나지 말고, 발밑의 푸른 동그라미 안으로 한 걸음 다가가세요. 그때 약점도 드러나요.',
  trace: '공중에 빛이 이어지면 쏘지 말고, 화면 가운데로 빛을 차례대로 짚으세요. 다 이으면 넘어져요.',
  blade: '칼날이 기운 쪽으로 폰을 같이 기울이세요. 화면에서 칼날이 똑바로 서면 스쳐 지나가요.',
  dive: '바닥에 그림자가 생기면 한 걸음 비키세요. 떠 있는 동안 배를 몰아서 쏘면 떨어뜨릴 수도 있어요.',
  swell: '물결이 머리 높이로 오면 숙이고, 바닥으로 오면 폰을 드세요. 몬스터가 몸을 들면 높은 물결, 낮추면 낮은 물결이에요.',
  hush: '숨으면 숨을 멈추듯 가만히 있으세요. 움직이거나 쏘면 들켜요.',
}
const CAUGHT = {
  side: '늘 같은 쪽으로 피해서 읽혔어요. 머리 위에 눈이 뜨면 길을 보고, 제자리에 있거나 반대로 움직이세요.',
  near: '벼락 때마다 발밑으로 들어와서 읽혔어요. 머리 위에 눈이 뜨면 이번엔 발밑에 떨어져요. 들어가지 말고 있던 자리에 있으세요.',
  look: '늘 같은 쪽을 봐서 읽혔어요. 머리 위에 눈이 뜨면 빛이 가는 쪽의 반대를 보세요.',
}
const CLOSED = { maru: '이마의 결정은 눈을 뜨고 노려볼 때 드러나요. 발은 멈춘 채 그때 쏘세요.', ure: '뿔 사이의 결정은 벼락을 부르는 동안 드러나요. 동그라미 안으로 들어가서 그때 쏘세요.' }
const BACK = '하늘 모습 우레는 벼락을 두 번 불러요. 첫 벼락은 발밑 동그라미 안에서 넘기고, 바로 뒤로 물러나 두 번째를 피하세요.'
export function advice(fight) {
  if (fight.spell === 'lance' && fight.stats.quick > 12 && fight.stats.quick > 4 * fight.stats.full) return '꿰뚫는 창은 누르고 있다가 빛이 다 모이면 떼야 세요. 톡톡 쏘고 싶으면 룬을 불씨로 바꾸세요.'
  if (CAUGHT[fight.mind?.caught]) return CAUGHT[fight.mind.caught]
  const [worst] = Object.entries(fight.stats.by).sort((a, b) => b[1] - a[1])[0] || []
  if (worst === 'storm' && fight.stats.back * 2 > fight.stats.by.storm) return fight.form === 'sky' ? BACK : CAUGHT.near // told to come closer, it would be struck again
  if (CLOSED[fight.species] && worst && fight.time < 45) return AGAINST[worst] // lost before the weak spot mattered
  if (fight.stats.core < 5) return CLOSED[fight.species] || fight.kind.hidesCore ? CLOSED[fight.species] || `${fight.kind.weak}은 공격할 때만 드러나요. 그때를 노려 쏘면 훨씬 빨리 끝나요.` : fight.kind.floats ? '약점은 배에 있어요. 몸을 조금 낮추고 올려 쏘면 훨씬 빨리 끝나요.' : '돌진을 피한 뒤 꼬리 쪽의 빛나는 약점을 쏘면 훨씬 빨리 끝나요.'
  return AGAINST[worst] || '아슬아슬하게 피하면 다음 세 발이 두 배로 강해져요.'
}
