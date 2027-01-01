// How one comes near to a monster that was found in the room. Every temper asks for something else of the player's body:
// stop when it looks, walk only while it sings, crouch, stand still, look away, or hold its gaze. The nearer, the better.
// Nothing here knows of pictures or sounds: it moves `at`, tells in `mood` what it is at and returns what has just happened.
import { angleTo, clamp, dist, turn, wrap } from './math.js'
import { temperOf } from './temper.js'

export const NEAR = {
  slip: [0.14, 0.085], // metres after which it has seen the player move, from far and from near
  grace: 0.45, // seconds to come to a stop
  loud: [0.78, 0.5], // m/s it does not hear
  duck: 0.24, // metres lower than at first: crouched
  keener: 0.965, // each one come near to in a row makes the next so much harder to fool
  rare: 1.2, most: 8, // a grade higher counts as so many in a row; and no more than this in all
}
const lerp = (a, b, k) => a + (b - a) * k

class Approach {
  constructor({ near, touch, row = 0, grade = 1, help = {}, random = Math.random, temper, still = false }) {
    this.still = still // the player hardly leaves the spot: it takes turns rather than steps, and who would only be walked up to comes by itself
    Object.assign(this, { near, touch, random, temper, keen: NEAR.keener ** Math.min(NEAR.most, row + (grade - 1) * NEAR.rare) })
    this.sly = Math.min(1, (row + (grade - 1) * NEAR.rare) / NEAR.most) // 0 to 1: how many tricks it knows
    this.help = help; const short = clamp((near - touch) / 1.2, 0.5, 1); this.calmly = short // where there is no more than an arm's length to go, less is heard and seen, and it takes its time
    this.slow = (help.slow || 1) * short ** 0.5; this.hush = (help.hush || 1) * short; this.pardon = !!help.pardon
    this.wary = 0; this.t = 0; this.left = 0; this.time = 0; this.nearness = 0; this.events = []
  }
  between([a, b]) { return a + (b - a) * this.random() }
  by([far, near]) { return lerp(far, near, this.nearness) }
  to(mood, left) { this.mood = mood; this.t = 0; this.left = left; if (mood !== 'romp' && mood !== 'shy') this.stood = null; this.events.push(mood) }
  start(at, me) { this.tall = me.y; this.bump = me.bump || 0; this.turned = at.yaw; this.begin(at, me) }

  update(dt, me, at) {
    this.time += dt; this.t += dt; this.events = []
    this.far = dist(me, at)
    this.nearness = clamp((this.near - this.far) / (this.near - this.touch), 0, 1)
    // Standing height: up at once, for whoever found it crouched may still stand up; down slowly, so that a phone held high for a moment is not a crouch for good.
    const jump = (me.bump || 0) - this.bump; this.bump += jump; this.tall += jump
    this.tall += (me.y - this.tall) * Math.min(1, dt * (me.y > this.tall ? 4 : this.ducked ? 0.03 : 0.4))
    this.ducked = this.tall - me.y > NEAR.duck
    this.angle = Math.abs(wrap(Math.atan2(me.look.x, me.look.z) - angleTo(me, at))) // how far beside it the player looks
    at.speed = 0
    this.live(dt, me, at)
    if (this.far < this.touch * 0.62 && this.temper !== 'curious') this.wary = 1 // stepped on
    this.wary = clamp(this.wary, 0, 1)
    if (this.wary >= 1 && this.pardon) { this.pardon = false; this.wary = 0.35; this.stood = null; this.events.push('pardon') }
    return this.events
  }

  // Creeping on is seen as well: what counts is the way, not the pace.
  watch(me, more = 1) {
    if (this.t < NEAR.grace || !this.stood || me.settled === false) this.stood = { x: me.x, z: me.z, was: this.wary }
    this.wary = Math.max(this.wary, this.stood.was * 0.5 + dist(me, this.stood) / (this.by(NEAR.slip) * this.keen * this.slow * more * (this.ducked ? 1.35 : 1)))
  }
  hear(dt, me, calm = 0.3) {
    const over = me.settled ? me.pace - this.by(NEAR.loud) * this.keen * this.hush * (this.ducked ? 1.2 : 1) : 0
    this.wary += (over > 0 ? 0.5 + over * 2.2 : -calm) * dt
  }
  walk(dt, at, to, speed, stop = 0.03) {
    const d = dist(at, to)
    if (d <= stop + 0.004) return true // rounding may leave a hair of the way
    const a = angleTo(at, to); at.yaw = turn(at.yaw, a, dt * 7)
    if (Math.abs(wrap(a - at.yaw)) > 1.1 && d > 0.4) return false // (close by it hops sideways rather than going round and round)
    const s = Math.min(d - stop, speed * this.calmly * dt); at.x += Math.sin(a) * s; at.z += Math.cos(a) * s; at.speed = s / dt
    return false
  }
  face(dt, at, me, quick = 6) { at.yaw = turn(at.yaw, angleTo(at, me), dt * quick) }
}

// Busy, pricks up its ears, looks round, is busy again. Beside it there is hardly a warning.
class Freeze extends Approach {
  begin() { this.looked = 0; this.to('busy', this.stay()) }
  stay() { return (this.still ? 0.55 : 1) * this.way.long * this.between([1, 2.9]) * Math.max(0.5, 0.9 ** this.looked) * (1 - 0.3 * this.sly) }
  live(dt, me, at) {
    const { way } = this
    if (this.t > this.left) {
      if (this.mood === 'busy' && this.random() >= way.sudden * this.nearness) this.to('tell', this.by([0.7, 0.16]) * (1 - 0.45 * this.sly))
      else if (this.mood === 'busy' || (this.mood === 'tell' && this.random() > way.feint + 0.2 * this.sly)) { this.looked++; this.to('look', this.between([1, 2.2])) }
      else { if (this.mood === 'look') this.turned = angleTo(at, me) + (this.random() < 0.5 ? -0.75 : 0.75); this.to('busy', this.stay()) } // not its back again, once it has seen that nobody is there
    }
    if (this.mood === 'look') { this.watch(me); this.face(dt, at, me) } else { this.stood = null; this.hear(dt, me, this.mood === 'busy' ? 0.3 : 0); at.yaw = turn(at.yaw, this.turned, dt * 3) }
  }
}

// It sings bar after bar and listens in between. No warning, but the bars are of one length: whoever listens knows.
class Song extends Approach {
  begin() { this.beat = this.between([0.48, 0.64]); this.bar = this.still ? (this.random() < 0.5 ? 2 : 3) : this.random() < 0.5 ? 4 : 6; this.sung = 0; this.sing(this.bar) }
  sing(notes) { this.note = -1; this.notes = notes; this.to('busy', this.beat * notes) } // notes: of this very bar, for whoever shows how much of it is left
  live(dt, me, at) {
    if (this.t > this.left) {
      if (this.mood === 'busy') { this.sung++; this.to('look', this.beat * (this.random() < 0.5 ? 2 : 3)) }
      else this.sing(!this.still && this.sung > (this.sly > 0.4 ? 0 : 1) && this.random() < 0.34 + 0.24 * this.sly ? this.bar / 2 : this.bar) // now and then a short one
    }
    if (this.mood === 'look') { this.watch(me); this.face(dt, at, me, 3) } else {
      const n = Math.floor(this.t / this.beat); if (n !== this.note) { this.note = n; this.events.push('note') }
      this.hear(dt, me)
    }
  }
}

// Comes by itself to whoever makes themselves small. Now and then it stops and puts its head on one side: it wants the same back,
// the phone tilted to that side. The nearer, the sooner.
const TILT = { least: 0.24, time: [2.2, 1.15] }
class Crouch extends Approach {
  begin() { this.lean = 0; this.trust = 0; this.to('wait', 99) }
  live(dt, me, at) {
    this.face(dt, at, me, 3)
    at.lean = this.mood === 'tilt' ? this.lean * -0.9 : 0 // a mirror: to the side that is the same on the screen
    if (!this.ducked && this.mood !== 'tilt') { // (one thing at a time: while it waits for the phone to be tilted nobody need stay down)
      if (this.mood !== 'wait') this.to('wait', 99)
      const back = this.far < this.near && this.t > 0.7
      if (back) this.away(dt, at, me, 0.3)
      this.wary += (me.settled && me.pace > 0.3 && this.far < this.near * 0.9 ? 0.2 + me.pace * 0.6 : -0.1) * dt
      return
    }
    if (this.mood === 'wait') this.to('come', this.between([1, 2]))
    if (this.mood === 'tilt') {
      const same = me.roll * this.lean
      if (same > TILT.least) { this.wary -= 0.15; this.trust++; this.events.push('same'); if (this.random() < 0.55 * this.sly && !this.twice) { this.twice = true; this.lean *= -1; this.wrong = true; this.to('tilt', this.by(TILT.time) * 1.1 * this.keen) } else { this.twice = false; this.to('come', this.between([0.7, 1.7])) } return } // a sly one asks for the other side at once
      if (same < -TILT.least) { if (!this.wrong) { this.wrong = true; this.wary += 0.2; this.events.push('wrong') } } else this.wrong = false
      if (this.t > this.left) { this.wary += 0.5; this.events.push('late'); this.twice = false; this.to('come', this.between([0.7, 1.7])) }
      return
    }
    if (this.t > this.left) { this.lean = this.random() < 0.5 ? -1 : 1; this.wrong = true; this.to('tilt', this.by(TILT.time) * this.keen * (1 - 0.2 * this.sly)) } // (wrong: whoever still holds it the other way is not blamed for that)
    else { this.hear(dt, me, 0.04); const stop = this.touch - 0.02 + (this.still ? (this.near - this.touch) * [0.6, 0.3, 0][Math.min(2, this.trust)] : 0); if (this.far > stop) this.walk(dt, at, me, 0.42, stop) } // from the spot every tilt that is given back brings it a step nearer
  }
  away(dt, at, me, speed) { const a = angleTo(me, at); at.x += Math.sin(a) * speed * dt; at.z += Math.cos(a) * speed * dt; at.speed = speed }
}

// Romps about, nearer and nearer to whoever stands still, and never stays. The moment has to be caught, before it has had enough.
class Romp extends Approach {
  begin(at, me) { this.calm = 0; this.middle = angleTo(me, at); this.goal = null; this.to('romp', 99) }
  live(dt, me, at) {
    if (!this.stood || dist(me, this.stood) > 0.3) { if (this.stood) { this.calm *= 0.35; this.wary += 0.2; this.to('shy', 1); this.goal = null; this.rests = 0 } this.stood = { x: me.x, z: me.z } }
    if (this.mood === 'shy') { const a = angleTo(me, at); if (this.far < this.near) { at.x += Math.sin(a) * 1.3 * dt; at.z += Math.cos(a) * 1.3 * dt; at.speed = 1.3; at.yaw = turn(at.yaw, a, dt * 9) } if (this.t > this.left) { this.to('romp', 99); this.stood = { x: me.x, z: me.z } } return }
    { this.calm += dt }
    this.wary += (0.022 + 0.02 * (this.time > 14)) * (1 + 0.5 * this.sly) * dt // it will not play for ever
    if (this.rests > 0) { this.rests -= dt; this.face(dt, at, me); return }
    if (!this.goal || this.walk(dt, at, this.goal, lerp(1.1, 1.75, clamp(this.calm / 9, 0, 1)) , 0.05)) {
      if (this.goal) { this.goal = null; this.rests = this.between([0.55, 1.1]) * (1 - 0.35 * this.sly) * lerp(1, 0.65, this.nearness); this.events.push('hop'); return }
      const least = lerp(this.near * 0.8, this.touch, clamp(this.calm / 9, 0, 1)), r = Math.min(this.near * 1.05, least + this.random() ** 1.6 * 1.1), a = this.middle + (this.random() - 0.5) * 1.5
      this.goal = { x: me.x + Math.sin(a) * r, z: me.z + Math.cos(a) * r }
    }
  }
}

// Comes from behind while nobody looks, and stands there as if nothing were the matter when somebody does.
class Behind extends Approach {
  begin() { this.peeks = 0; this.unseen = 0; this.to('seen', 99) }
  live(dt, me, at) {
    const seen = this.angle < (this.mood === 'seen' ? 0.62 : 0.5)
    if (seen) {
      if (this.mood !== 'seen') { this.peeks++; if (this.peeks > 1) this.wary += 0.14; this.to('seen', 99) }
      this.face(dt, at, me)
      if (this.t > 1.6) { const a = angleTo(me, at); if (this.far < this.near) { at.x += Math.sin(a) * 0.16 * dt; at.z += Math.cos(a) * 0.16 * dt; at.speed = 0.16 } } // stared at, it thinks better of it
    } else {
      if (this.mood === 'seen') { this.to('creep', 99); this.pace = this.between([0.26, 0.66]) }
      if (this.t > 0.5) {
        if (this.far > this.touch * 0.9) this.walk(dt, at, me, this.pace, this.touch * 0.88)
        else if ((this.unseen += dt) > 0.8 * this.keen) { this.events.push('bump'); this.wary = 1 } // ran into the player, and is more frightened than they are
      }
    }
    if (this.far > this.touch) this.unseen = 0
    if (me.settled && me.pace > 0.45) this.wary += (0.3 + me.pace) * dt
  }
}

// Gives way only to whoever holds its gaze and keeps coming. It steps aside to see whether they do.
class Gaze extends Approach {
  begin() { this.best = Infinity; this.trust = 0; this.slow = 0; this.side = 1; this.to('stare', this.between([0.8, 1.6])) }
  live(dt, me, at) {
    this.face(dt, at, me, 9)
    if (this.t > this.left) {
      if (this.mood === 'stare') { this.side = this.random() < 0.5 ? -1 : 1; this.to('side', this.between([0.4, 0.9])) } else { this.trust += this.held ? 1 : 0; this.to('stare', this.between([0.7, 1.7])) }
    }
    if (this.mood === 'side') { const a = angleTo(me, at) + Math.PI / 2, v = this.side * (this.still ? 0.36 : lerp(0.6, 1.15, this.nearness)) / this.keen; at.x += Math.sin(a) * v * dt; at.z += Math.cos(a) * v * dt; at.speed = Math.abs(v) }
    this.held = this.angle < (this.still ? 0.26 : 0.19) // so near, a step aside is a long way for the eyes
    if (this.still && this.mood === 'stare') { // it takes up the dare by itself, a little more for every step aside that was followed; pressed sooner, it gives ground
      const off = this.far - (this.touch - 0.02 + (this.near - this.touch) * [0.7, 0.35, 0][Math.min(2, this.trust)]), a = angleTo(at, me), v = off > 0.02 ? (this.held ? 0.25 : 0) : off < -0.02 && this.trust < 2 ? -0.6 : 0
      if (v) { at.x += Math.sin(a) * v * dt; at.z += Math.cos(a) * v * dt; at.speed = Math.abs(v) }
    }
    if (this.far < this.best - 0.05) { this.best = this.far; this.slow = 0 } else this.slow += dt
    this.meek = !this.still && this.slow > 2.6 && this.nearness < 0.97
    const rush = me.settled && me.pace > 0.47
    this.wary += (!this.held ? 0.95 : rush ? 0.7 : this.meek ? 0.28 : -0.3) * dt
  }
}

// `hint`: what is heard of it from afar. `trace`: what the places it has been at tell about it. `first`: said the first time with this temper. `doing`: what it is found at, and how that is drawn.
export const WAYS = {
  sleepy: { hint: '쌔근쌔근', trace: '한참 누워서 자고 간 자리예요', kind: Freeze, long: 1.25, sudden: 0.7, feint: 0.1, act: 'sleep', found: '자고 있어요', first: '눈을 뜨면 멈추고, 감으면 다가가요. 푹 자지만 번쩍 깨요.', lost: '잘 때만 걷고, 눈을 뜨면 꼼짝하지 마세요. 가까이 가면 갑자기 깨기도 해요.' },
  shy: { hint: '바스락', trace: '구석에 바짝 붙어 있었어요. 겁이 많나 봐요', kind: Freeze, long: 1, sudden: 0.4, feint: 0.25, act: 'eat', found: '무언가를 먹고 있어요', first: '딴짓할 때 다가가고, 돌아보면 멈춰요. 몸을 낮추면 덜 보여요.', lost: '귀를 쫑긋하면 멈출 준비를 하고, 돌아보면 꼼짝하지 마세요.' },
  singer: { hint: '콧노래', trace: '콧노래가 아직 들리는 것 같아요', kind: Song, act: 'sing', found: '노래하고 있어요', first: '노래할 때만 걸어요. 발밑의 고리가 가장 커지면 멈추세요.', lost: '노래가 끊기기 전에 멈춰야 해요. 마디 길이는 거의 늘 같아요.' },
  cuddly: { hint: '사뿐사뿐', trace: '누구를 기다린 듯 앉아 있던 자리예요', kind: Crouch, act: 'idle', found: '나를 보고 망설여요', first: '몸을 낮추면 스스로 와요. 갸웃하면 폰도 같은 쪽으로 기울여 주세요.', lost: '선 채로 다가가면 무서워해요. 몸을 낮추고, 고개를 갸웃하면 폰을 같은 쪽으로 기울이세요.' },
  lively: { hint: '깡충깡충', trace: '발자국이 빙글빙글 돌아요. 신났었나 봐요', kind: Romp, act: 'hop', found: '뛰어놀고 있어요', first: '쫓아가지 말고 가만히 서 있어요. 가까이 온 순간을 잡아요.', lost: '쫓아가면 더 멀어져요. 가만히 서서, 코앞까지 온 순간을 노리세요.' },
  curious: { hint: '기웃기웃', trace: '여기저기 기웃거린 자국이에요', kind: Behind, act: 'idle', found: '시치미를 떼고 있어요', first: '제자리에서 폰만 살짝 옆으로 돌리면 몰래 와요. 발소리가 빨라지면 돌아봐요.', lost: '자꾸 돌아보면 들켜요. 발소리와 진동이 빨라지면 그때 돌아보세요.' },
  proud: { hint: '뚜벅뚜벅', trace: '한가운데에 버티고 서 있던 자리예요', kind: Gaze, act: 'idle', found: '나를 똑바로 봐요', first: '눈을 피하지 말고 천천히 다가가요. 옆으로 비켜도 놓치지 마세요.', lost: '화면 가운데에 계속 두고, 머뭇거리지 말고 천천히 다가가세요.' },
}
// What the pet at the player's side does for the hunt, by its own temper: so there is a reason to take along another one.
export const HELPS = {
  sleepy: { name: '나른한 기운', text: '상대가 내 움직임에 둔해져요', slow: 1.35 },
  lively: { name: '앞장서기', text: '숨은 곳을 더 빨리 찾아내요', quick: true },
  shy: { name: '숨죽이기', text: '빨리 걸어도 잘 안 들려요', hush: 1.35 },
  cuddly: { name: '대신 인사', text: '들켜도 한 번은 달래 줘요', pardon: true },
  curious: { name: '냄새 맡기', text: '좋아하는 먹이를 바로 알아내요', nose: true },
  proud: { name: '기세', text: '기습하면 1초 더 비틀거려요', daze: 1 },
  singer: { name: '마음을 여는 노래', text: '먹이가 10% 더 잘 통해요', sweet: 0.1 },
}
export const helpOf = (pet) => HELPS[temperOf(pet)]
export function approach(one, options) {
  const temper = temperOf(one), way = WAYS[temper], a = new way.kind({ ...options, temper })
  a.way = way
  return a
}
