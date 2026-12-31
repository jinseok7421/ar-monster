// What a pet is like when the two rest: how soon it dozes off, what it does unasked, how near it likes to be.
// By kind, after what is told of each. Nothing of this counts in a fight.
// sleep: seconds left alone until it sleeps; whim: seconds between things it does unasked, [least, up to so much more]; pace: how fast it goes about;
// does: what those things are, the likelier ones named more often (see `whims` in care.js)
export const TEMPERS = {
  sleepy: { name: '잠꾸러기', text: '가만히 두면 금세 졸아요.', sleep: 17, whim: [2.6, 2], pace: 0.8, does: ['yawn', 'yawn', 'yawn', 'happy', 'sing'] },
  lively: { name: '개구쟁이', text: '잠시도 가만히 못 있고 뛰어다녀요.', sleep: 42, whim: [1.4, 2.2], pace: 1.35, does: ['lap', 'lap', 'hops', 'hops', 'dash', 'happy'] },
  shy: { name: '수줍음쟁이', text: '불쑥 다가가면 물러섰다가, 슬그머니 다시 와요.', sleep: 27, whim: [4, 4], pace: 1, does: ['peek', 'peek', 'happy', 'sing'] },
  cuddly: { name: '어리광쟁이', text: '틈만 나면 곁으로 와요.', sleep: 25, whim: [2.5, 3], pace: 1.1, does: ['near', 'near', 'near', 'happy', 'hop'] },
  curious: { name: '호기심쟁이', text: '여기저기 다니면서 냄새를 맡아요.', sleep: 34, whim: [1.8, 2.6], pace: 1.1, does: ['sniff', 'sniff', 'sniff', 'things', 'things', 'hop'] },
  proud: { name: '의젓한 성격', text: '좀처럼 드러눕지 않고 둘레를 살펴요.', sleep: 36, whim: [4, 4], pace: 0.9, does: ['guard', 'guard', 'taunt', 'happy'] },
  singer: { name: '흥얼쟁이', text: '혼자서도 노래를 불러요.', sleep: 30, whim: [2.4, 3], pace: 1, does: ['sing', 'sing', 'sing', 'sway', 'happy'] },
}
const OF = {
  sleepy: ['moru', 'dodam', 'narae', 'haegeum', 'munge', 'mongsil', 'garam', 'neoreok', 'gudeul'],
  lively: ['galgi', 'bulti', 'seoseul', 'kkaebi', 'aginuri', 'gru', 'moraemi', 'byeoru', 'dalmu', 'maeji', 'danpung'],
  shy: ['soebi', 'bogeul', 'godeu', 'beodeul', 'neupi', 'dalto', 'isul', 'eoseu'],
  cuddly: ['bau', 'yeoul', 'bureum', 'saessak', 'geomeun', 'bulssi', 'ara', 'solbi', 'chorong'],
  curious: ['heukdan', 'pureumi', 'cheongsa', 'ari', 'haechi', 'neoul', 'bineul', 'haebi'],
  proud: ['sangun', 'mireu', 'eoreum', 'onsae', 'igeul', 'imu', 'dume', 'ure', 'janbyeol', 'hanbyeol', 'irang', 'dongnyeok', 'haneuk', 'nopnyeok'],
  singer: ['bangul', 'jagae', 'hanui', 'doran', 'maru', 'gao', 'manyeok'],
}
const BY = Object.fromEntries(Object.entries(OF).flatMap(([t, list]) => list.map((s) => [s, t])))
export const temperOf = ({ species }) => (Object.hasOwn(BY, species) ? BY[species] : 'proud')
export const temper = (pet) => TEMPERS[temperOf(pet)]
