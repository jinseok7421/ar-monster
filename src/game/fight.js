// The rules of a fight. No drawing, no sound: it reports what happened through `events`,
// so the same code runs on the phone and against simulated players in the tests.
import { RUMOUR } from './rumour.js'
import { angleTo, clamp, dist, random, rayBall, smooth, toRoom, turn, wrap } from './math.js'
import { kindOf } from './evolved.js'
import { GRADES, SPECIES, isKeeper } from './species.js'
import { ATTACKS, WAYS } from './attacks.js'
import { Mind, MIND } from './mind.js'
import { BURST, CUT, CUTS, fade, fan, known, LANCE, SNARE, SPELLS } from './spells.js'

export const RULES = {
  hearts: 5,
  small: 0.72, smallAir: 0.88, // of the usual distances, in a small room
  mercy: 1.4, // seconds without damage after a hit
  regain: 0.9, // and after the phone had lost its place, or the player had left the page
  energy: 6, energyEvery: 0.42, energyRest: 0.45, shotGap: 0.16,
  damage: { core: 8, body: 3, plate: 1 },
  plateDamage: 6,
  poise: 100, poiseCore: 9, stagger: 2.6, roar: 7, breath: 20, // breath: seconds before it can roar again. roar: seconds between its two skills that still count as one after the other
 
  lane: 0.33, // half width of a charge
  duck: 0.2, // how far the phone must drop
  rockReach: 0.3,
  focusShots: 3, focusPower: 2, focusSlow: 0.35, focusTime: 0.7,
  charge: { aim: 0.55, warn: 1.15, speed: 5, past: 0.35, open: 2.3 },
  // Some come in hops, each onto a ring on the floor. first: the one that only brings it closer; air: how long it flies; reach: of the ring; short: how far before the player it comes down, on the side it came from: nobody wants it on their head, and the ring has to be seen; half: where the first comes down
  bound: { first: 0.5, warn: 1.05, least: 0.75, air: 0.46, high: 0.42, reach: 0.6, short: 0.36, half: 0.45, far: 1.15, back: 1.55 },
  // Some stop short on their way and aim anew. stop: how far from the player; near: closer than this there is no room for it; chance; wait: how long it stands there; fresh: whoever let it (or a hopping one) come is given less of a rest afterwards
  feint: { stop: 0.85, near: 1.35, chance: 0.6, wait: 0.35, fresh: 0.2 },
  sweep: { warn: 1.55, reach: 2.6, open: 1.1 },
  rocks: { warn: 0.8, gap: 0.62, fly: 1.35, open: 0.9 },
  // What the grown ones add, each to one thing they already do.
  fire: { wait: 1.1, length: 4.5, width: 0.28 }, // a burning lane: how long until it hurts, how long it burns, half its width
  veil: { length: 5, pace: 0.5, echo: 0.4 }, // the monster's time runs slower; echo: the part of the wounds that comes back when it lifts
  toss: { broke: 3.2, plain: 1.6, storm: 0.8, high: 0.42 }, // thrown into the air, its weak spot towards the player; storm: hangs there longer
  stone: { length: 2.4, crack: 2.5, gaze: 0.1, most: 2 }, // a pet turns it to stone: its time stands still and its armour is brittle; gaze: every hit makes it last a little longer
  surge: { length: 3.4, gap: 0.65, third: 3, bolt: 0.45, plate: 0.16 }, // fills the player with power: shots cost nothing and follow faster; one grown by the sky sends a bolt down with every third
  numb: { length: 5, more: 1.3 }, // struck by its leap the monster takes longer to get ready
  stomp: { plate: 0.5, bare: 1.8 }, // comes down on it: the part of a plate that goes; bare: one grown by the quake brings down what wears none
  mend: { warn: 2.2, below: 0.75, back: 1, heal: 0.12, times: 2, poise: 2.6 }, // curls up to put its armour back on
}

const ORDER = ['head', 'left', 'right']

const READYING = new Set(['aim', 'warn', 'rise', 'notice']) // the phases in which a blow is being prepared
// Where the pet keeps: behind the monster and so far to the side that a small one is not hidden by a wide one, yet still in the picture.
export function besides(kind, pet) {
  const more = Math.max(0, Math.min(1, ((pet?.length || 0) - 0.9) / 0.4)) // a long pet stands further out, or its head is all there is to see
  const across = Math.min(0.85, Math.max(0.46, (kind.wide || 0) / 2 + 0.26)) + more * 0.3, behind = 1.02 - (across - 0.46) * 1.2 + more * 0.25
  return { a: Math.PI - Math.atan2(across, behind), r: Math.hypot(across, behind) }
}
export class Fight {
  constructor({ species = 'bau', variant = 0, level = 1, seed = 1, anchor, pet = null, power = 1, fresh = false, tries = 0, form = null, evolved = 0, spell = 'spark', cut = null, first = false, room = 'wide', gifts = {}, hearts = null, rush = 1, bite = 1, dry = false, keen = false, knows = null, tale = null, heard = 0, ease = 1 }) {
    this.heard = heard // how much it has heard about the player, see rumour.js
    this.ease = ease // how much more time everything is given: what counts the seconds has to know
    this.bite = bite // hearts a blow costs
    this.dry = dry // power comes back slowly
    this.kind = kindOf({ species, evolved })
    this.species = species
    this.form = this.kind.forms[form] ? form : null // how this monster has grown
    this.fires = []
    this.spell = known(spell)
    this.cut = Object.hasOwn(CUTS[this.spell], cut) ? cut : null // how the rune is carved
    this.chain = 0 // hits in a row
    this.brim = 0 // lances that are full already
    this.snares = []
    this.space = room === 'small' ? (this.kind.floats ? RULES.smallAir : RULES.small) : 1 // everything keeps closer where there is little floor
    this.first = first // the very first fight: time to try the light before anything comes
    this.mended = 0
    this.habit = this.kind.variants?.[variant]?.habit || {}
    this.level = level
    this.rand = random(seed)
    this.anchor = { x: anchor.x, z: anchor.z }
    this.power = power
    this.time = 0
    this.events = []
    this.result = null // 'won' | 'lost'
    this.gifts = gifts // from the deep gates, see deep.js
    this.hearts = hearts?.now || RULES.hearts
    this.mercy = 0
    this.energyMax = RULES.energy + 2 * this.gift('well')
    this.energy = this.energyMax
    this.energyWait = 0
    this.unhurt = 0 // seconds since the last heart was lost
    this.shotWait = 0
    this.surge = 0 // seconds of power without end
    this.surged = 0 // hits in it
    this.numb = 0
    this.focus = 0
    this.slow = 0
    this.stats = { by: {}, quick: 0, full: 0, shots: 0, core: 0, plate: 0, body: 0, perfect: 0, dodged: 0, hurt: 0, broken: 0, rocksShot: 0 }
    // Later monsters are not much bigger, they are fiercer: long fights only tire the arm.
    const toughness = (level === 1 ? 0.86 : 1 + 1.3 * (1 - Math.exp(-(level - 1) / 5))) * (1 + RUMOUR.tough * heard)
    this.temper = Math.min(0.92, 0.5 + (level - 1) * 0.06) // share of health below which it is angry
    this.rest = Math.max(0.3, 1 - (level - 1) * 0.12) // pauses between attacks
    if (this.kind.restless) this.rest *= 1 - this.kind.restless * Math.min(1, Math.max(0, level - 4) / 5)
    this.patience = level < 4 ? Infinity : Math.max(20, 50 - level * 4) // seconds before it loses its temper anyway
    this.haste = level === 1 ? 1.15 : Math.max(0.72, 1 - (level - 1) * 0.08) // warning times shrink with level
    // Nobody knows the moves of a kind they have never beaten: it gives more time. One that has won before is tired.
    if (fresh && level > 1) { const more = 1 - heard / 3; this.haste = Math.min(1.3, this.haste * (1 + 0.3 * more)); this.rest = Math.min(1, this.rest * (1 + 0.25 * more)); this.patience = Infinity }
    this.haste *= rush
    this.rest *= rush
    const worn = (fresh && level > 1 && !isKeeper(species) ? 0.8 : 1) * 0.86 ** Math.min(3, tries)
    const hp = this.kind.hp * toughness * worn * (this.habit.hp || 1), armour = this.kind.armour * toughness * (this.habit.armour || 1)
    this.foe = {
      x: anchor.x, z: anchor.z, yaw: 0, speed: 0,
      hp, hpMax: hp,
      plates: Object.fromEntries(ORDER.map((p) => [p, armour])),
      poise: 0,
      y: 0, tip: 0, mid: this.kind.mid || 0.4, // above where it usually is, leaning back, around this height
      act: 'appear', phase: '', t: 0, length: 1.6,
      data: {},
    }
    this.plateMax = armour
    this.heartsMax = hearts?.max || this.hearts
    this.chest = this.kind.shape.find((s) => s.part === 'core')
    this.rocks = []
    this.queue = [...this.kind.opening]
    this.last = ''
    this.spot = null
    this.near = 0
    this.pet = pet && {
      ...pet, x: anchor.x + 0.7, z: anchor.z - 0.8, yaw: 0, act: 'follow', t: 0,
      skills: SPECIES[pet.species || 'bau'].skills.map((s) => s[0]),
      spot: besides(this.kind, kindOf(pet)), hand: 1, // where it keeps, seen from the monster: angle away from the player, and distance
      tauntWait: pet.fresh ? 0 : 3, slamWait: pet.fresh ? 0 : 3, nipWait: 2,
    }
    this.pair = [-99, -99] // when its two skills were last used, for the roar of an evolved one
    this.tricks = new Set(pet?.tricks || [])
    this.heat = 0 // seconds during which a bite makes shots hurt more
    this.scent = 0
    this.burn = 0 // seconds the monster still burns
    this.burnWait = 0
    this.blind = 0 // seconds during which the monster cannot see the player
    this.veil = 0 // seconds during which its time runs slower
    this.stored = 0 // wounds that will echo
    this.stone = 0 // seconds during which its time stands still
    this.stonier = 0 // and how much hits have added to them
    this.ghost = { x: 0, y: 1.28, z: 0 } // where it believes them to be
    // The first fight teaches the moves, and so does the first one with a new kind; after that it watches the player.
    // Far on nearly everyone is of a new kind, and the player knows by then what it means to be read.
    this.mind = new Mind(level > 1 && (!fresh || level >= RUMOUR.from), { keen, knows, heard: tale })
    this.braced = null // the attack it will not be stopped in this time
    this.started = false
  }

  gift(id) { return this.gifts[id] || 0 }
  emit(type, data = {}) { this.events.push({ type, ...data }) }
  drain() { const e = this.events; this.events = []; return e }

  go(act, length, phase = '', data = {}) {
    if (this.braced && act !== this.braced.act) this.unbrace()
    if (this.foe.act === 'creep' && act !== 'creep') this.rocks = this.rocks.filter((r) => !r.wisp) // its lights go out when it is stopped
    Object.assign(this.foe, { act, length, phase, t: 0, data })
    if (!this.kind.floats) this.foe.y = this.foe.tip = 0
    this.emit('act', { act, phase, length })
  }

  // Could the pet stop an attack at this moment? Only then is letting it pass a choice, and only then does it brace itself.
  get stopperReady() {
    const p = this.pet
    return !!p && p.act === 'follow' && (p.skills[1] === 'ambush' ? p.tauntWait : p.slamWait) <= 0
  }

  // What it has learned about how the player meets this attack, if anything. The sign comes first, the answer after it.
  read(act) {
    const m = this.mind, stop = `break:${act}`, atMe = this.pet?.act !== 'taunt' && !(this.blind > 0)
    const habit = m.knows(stop) && this.stopperReady ? stop : !atMe ? null : (act === 'charge' || act === 'dive' || act === 'still') && m.knows('side') ? 'side' : act === 'flash' && m.knows('look') ? 'look' : act === 'storm' && m.knows('near') ? 'near' : null
    if (!habit) { // was it stopped the last time?
      if (this.open?.[act]) m.missed(stop)
      ;(this.open ||= {})[act] = this.stopperReady
      return null
    }
    m.reads++
    const way = m.knows(habit), kind = habit.split(':')[0]
    if (kind === 'break') this.braced = { act, habit, used: false, hit: false }
    this.emit('read', { habit: kind, act, way })
    return { kind, way }
  }

  // The pet stopped it in the middle of an attack, or tried to. False if it was ready for that.
  stopped(byPlayer = true) {
    const act = this.foe.act
    if (this.braced?.act === act) { this.braced.used = true; this.emit('braced', { act }); return false }
    if (byPlayer) { this.mind.saw(`break:${act}`); if (this.open) this.open[act] = false }
    return true
  }

  // The attack it was ready for is over. Whoever came through it without the pet has surprised it.
  unbrace() {
    const b = this.braced
    this.braced = null
    if (!b.used && !b.hit && !this.result) this.surprised(b.habit)
  }

  surprised(habit) {
    this.mind.forget(habit)
    this.mind.fooled++
    this.focus = Math.max(this.focus, RULES.focusShots) // never fewer than were promised before
    this.energy = this.energyMax
    this.emit('fooled', { habit: habit.split(':')[0] })
  }

  // Getting ready to strike: the moment in which it can still be stopped.
  get winding() {
    const f = this.foe
    return (f.act === 'charge' && f.phase !== 'run' && f.phase !== 'open') || (f.act === 'rocks' && f.phase !== 'open') || (f.act === 'hush' && f.phase !== 'open') || (['sweep', 'flash', 'wave', 'mend', 'blade', 'swell'].includes(f.act) && f.phase === 'warn') || (f.act === 'creep' && (f.phase === 'warn' || f.phase === 'run')) || (['still', 'storm', 'trace'].includes(f.act) && f.phase !== 'open') || (f.act === 'dive' && (f.phase === 'rise' || f.phase === 'warn'))
  }
  get warmth() { return this.gift('warm') * 0.1 * Math.min(5, Math.floor(this.unhurt / 10)) }
  get angry() { return this.foe.hp < this.foe.hpMax * this.temper || this.time > this.patience }
  // How fast the monster's time runs beside the player's.
  get pace() { return (this.stone > 0 ? 0 : 1) * (this.slow > 0 ? RULES.focusSlow : 1) * (this.veil > 0 ? RULES.veil.pace : 1) }
  get delay() { return this.numb > 0 ? RULES.numb.more : 1 } // for what is on its way without the monster being in one of those phases
  warnScale() { return this.haste * (this.angry ? 0.88 : 1) }
  // What the monster is paying attention to.
  target(me) { return this.pet?.act === 'taunt' ? this.pet : this.blind > 0 ? this.ghost : me }

  update(dt, me) {
    if (this.result) return
    dt = Math.min(dt, 0.1)
    if (!this.started) {
      this.started = true
      this.foe.yaw = angleTo(this.foe, me)
      this.emit('act', { act: 'appear', phase: '', length: this.foe.length })
    }
    // After a longer break nobody can be ready at once for what was already on its way.
    if (me.breaks > (this.breaks ??= me.breaks)) { this.breaks = me.breaks; this.mercy = Math.max(this.mercy, this.time - (this.eased ?? -99) > 6 ? RULES.regain : RULES.regain / 2); this.eased = this.time } // but breaks are no shield either
    // Player time always runs at full speed; the monster's slows after a close dodge.
    this.mercy = Math.max(0, this.mercy - dt)
    this.shotWait = Math.max(0, this.shotWait - dt)
    this.energyWait -= dt
    if (this.energyWait <= 0 && this.energy < this.energyMax) {
      this.energy++
      this.energyWait = RULES.energyEvery / (1 + this.gift('spring') / 3) * (this.dry ? 1.5 : 1)
    }
    this.slow = Math.max(0, this.slow - dt)
    if (this.veil > 0 && (this.veil = Math.max(0, this.veil - dt)) === 0) this.unveil()
    if (this.result) return // the echo was the last of it
    if (this.stone > 0 && (this.stone = Math.max(0, this.stone - dt)) === 0) this.thaw()
    this.heat = Math.max(0, this.heat - dt)
    this.numb = Math.max(0, this.numb - dt)
    if (this.surge > 0 && (this.surge = Math.max(0, this.surge - dt)) === 0) this.emit('unsurge')
    this.blind = Math.max(0, this.blind - dt)
    if (this.burn > 0) this.smoulder(dt)
    if (this.result) return // the fire was the last of it
    const step = dt * this.pace
    this.me = me
    this.time += step
    if (this.gift('warm')) { const was = this.warmth; this.unhurt += step; if (this.warmth > was) this.emit('warm', { more: Math.round(this.warmth * 100) }) }
    this.updateRocks(step, me)
    this.updateFires(step, me)
    this.updatePet(dt * (this.slow > 0 ? RULES.focusSlow : 1), me) // neither the veil nor the stone is for the pet
    this.updateFoe(step, me)
    if (this.snares.length) this.updateSnares(step)
  }

  // Stone no longer. What the player did meanwhile neither gives them away nor counts as a narrow escape.
  thaw() {
    const { data } = this.foe
    this.noise = false
    if (data.inLane) data.inLane = 0
    if (data.inside) data.inside = 0
    if (this.foe.act === 'still') { data.at = null; data.grace = WAYS.still.settle }
    if (this.foe.act === 'storm') data.out = -9
    data.last = null
    for (const r of this.rocks) r.near = 0
    this.emit('unstone')
  }

  // ---- monster ------------------------------------------------------------

  updateFoe(dt, me) {
    const f = this.foe
    f.t += this.numb > 0 && READYING.has(f.phase) ? dt / RULES.numb.more : dt // slower than even its shortest warning
    f.speed = 0
    if (this.stone > 0) return // it neither sees, hears nor strikes
    if (f.act !== 'stagger') f.poise = Math.max(0, f.poise - dt * 2.5)
    const done = f.t >= f.length
    const target = this.target(me)
    if (this.kind.floats) this.hover(dt)
    switch (f.act) {
      case 'appear':
        f.yaw = turn(f.yaw, angleTo(f, me), dt * 3)
        if (done) this.go('circle', this.first ? 6 : 1.2 * this.rest)
        break
      case 'circle': this.circle(dt, me, target, done); break
      case 'charge': this.charge(dt, me, target, done); break
      case 'sweep': this.sweep(dt, me, target, done); break
      case 'rocks': this.throwRocks(dt, me, target, done); break
      case 'mend': // whoever hits the weak spot hard enough meanwhile stops it
        f.yaw = turn(f.yaw, angleTo(f, target) + Math.PI, dt * 5)
        if (!done) break
        if (f.phase === 'open') { this.go('circle', 0); break }
        for (const p of ORDER) if (f.plates[p] <= 0) f.plates[p] = this.plateMax * RULES.mend.back
        f.hp = Math.min(f.hpMax, f.hp + f.hpMax * RULES.mend.heal)
        this.emit('mended')
        this.queue = ['charge'] // and comes out of it at a run
        this.go('mend', 0.4, 'open')
        break
      case 'flash': case 'wave': case 'hush': case 'blade': case 'dive': case 'swell': case 'creep': case 'still': case 'storm': case 'trace': ATTACKS[f.act].update(this, dt, me, target, done); break
      case 'hop':
        this.walk(dt, f.data.to, 2.6)
        if (done) this.go('circle', 0.7 * this.rest)
        break
      case 'stagger':
        if (f.data.toss) { // turns over in the air, so that the weak spot comes round to the player
          f.yaw = turn(f.yaw, angleTo(f, me) + (this.chest.z < -0.08 ? Math.PI : 0), dt * 9)
          if (!this.kind.floats) f.y = RULES.toss.high * smooth((f.t - (f.data.up || 0)) / 0.25) * smooth((f.length - f.t) / 0.25)
        }
        if (done) { f.poise = 0; this.go('circle', this.first && this.crept !== undefined && !this.woke ? 6 : 0.9 * this.rest); this.woke = true } // the very first one, found: time to try the light all the same
        break
    }
  }

  // One that swims through the air: how high it is and how far it leans back follow from what it is doing.
  hover(dt) {
    const f = this.foe, open = f.phase === 'open', reels = f.act === 'stagger'
    if ((f.act === 'dive' && f.phase === 'fall') || (f.data.spot && f.act === 'charge' && f.phase === 'run')) return
    const up = f.act === 'dive' && !open, k = 1 - Math.exp(-dt * (reels ? 9 : 5))
    f.y += (Math.max(-(this.kind.foot ?? 9), reels ? -0.22 : up ? WAYS.dive.high : f.act === 'dive' ? -0.35 : 0) - f.y) * k // a small one has its feet near the floor
    f.tip += ((reels || open ? 1.05 : up ? 0.45 : 0) * (this.kind.lean ?? 1) - f.tip) * k
  }

  walk(dt, to, speed) {
    const f = this.foe, d = dist(f, to)
    if (d < 0.02) return true
    const s = Math.min(d, speed * dt)
    f.x += ((to.x - f.x) / d) * s
    f.z += ((to.z - f.z) / d) * s
    f.speed = s / Math.max(dt, 1e-4)
    return false
  }

  // Walk along an arc on the anchor's side of the player, so nobody has to search the room.
  chooseSpot(me) {
    const home = dist(me, this.anchor) > 0.4 ? angleTo(me, this.anchor) : angleTo(me, this.foe)
    const a = home + (this.rand() - 0.5) * 1.3 * this.space
    const r = (this.kind.distance + (this.rand() - 0.5) * 0.3) * this.space
    return { x: me.x + Math.sin(a) * r, z: me.z + Math.cos(a) * r }
  }

  circle(dt, me, target, done) {
    const f = this.foe
    if (!this.spot) this.spot = this.chooseSpot(me)
    const far = dist(f, this.spot)
    this.walk(dt, this.spot, far > 1 ? 1.5 : 0.65 + (1 - this.rest) * 0.8)
    f.yaw = turn(f.yaw, angleTo(f, target), dt * (target === me ? 2 : 3.2))
    // Standing on top of it is no answer: it hops away.
    this.near = dist(f, me) < 0.75 * this.space ? this.near + dt : 0
    if (this.near > 0.7) {
      this.near = 0
      this.spot = this.chooseSpot(me)
      return this.go('hop', 0.6, '', { to: this.spot })
    }
    const facing = Math.abs(wrap(angleTo(f, target) - f.yaw)) < 0.5
    if (done && facing && far < 0.5) this.attack(me)
    else if (f.t > f.length + 2.5) { this.spot = this.chooseSpot(me); f.t = 0 }
  }

  attack(me) {
    this.spot = null
    const M = RULES.mend
    if (this.form === 'wall' && this.mended < M.times && this.foe.hp < this.foe.hpMax * M.below && ORDER.some((p) => this.foe.plates[p] <= 0)) { this.mended++; this.foe.poise = 0; return this.go('mend', M.warn, 'warn') }
    let next = this.queue.shift()
    if (!next) {
      const options = this.kind.attacks.filter((a) => a !== this.last)
      next = options[Math.floor(this.rand() * options.length)]
      if (this.habit.likes && this.habit.likes !== this.last && this.rand() < 0.4) next = this.habit.likes
      if (this.angry && this.rand() < Math.min(0.85, 0.4 + this.level * 0.06)) this.queue.push(this.kind.attacks.includes('charge') && this.kind.attacks.includes('sweep') ? (next === 'charge' ? 'sweep' : 'charge') : options.find((a) => a !== next))
    }
    this.last = next
    const w = this.warnScale()
    if (next === 'charge') { this.again = this.level > 1 && this.rand() < Math.min(0.7, (this.habit.again || 0) + (this.level - 2) * 0.12); const read = this.read('charge'); this.trick = this.kind.run === 'feint' && this.level > 1 && !this.easy && this.rand() < RULES.feint.chance; if (this.trick || this.kind.run === 'hop') this.again = false; this.go('charge', read ? Math.max(MIND.notice, RULES.charge.aim * w) : RULES.charge.aim * w, 'aim', { read }) }
    if (next === 'sweep') this.read('sweep')
    if (next === 'rocks') this.read('rocks')
    if (next === 'sweep') this.go('sweep', Math.max(1, RULES.sweep.warn * w * (this.habit.sweep || 1)), 'warn')
    ATTACKS[next]?.start(this, w)
    if (next === 'rocks') this.go('rocks', RULES.rocks.warn * w, 'warn', { left: Math.min(6, (this.angry ? 4 : 3) + (this.level > 4 ? 1 : 0) + (this.habit.rocks || 0)) })
  }

  charge(dt, me, target, done) {
    const f = this.foe, C = RULES.charge
    if (f.phase === 'aim') {
      f.yaw = turn(f.yaw, angleTo(f, target), dt * 4)
      if (!done) return
      if (this.kind.run === 'hop') return this.bound(me, target, dist(f, target) > RULES.bound.far ? 0 : 1, f.data.read)
      // From here on the path is fixed: this is the moment to step aside.
      const d = dist(f, target), short = this.trick && d > RULES.feint.near
      this.trick = false
      if (short) { // it only makes as if
        f.yaw = angleTo(f, target)
        this.go('charge', C.warn * this.warnScale() * 0.8, 'warn', { from: { x: f.x, z: f.z }, yaw: f.yaw, run: d - RULES.feint.stop, short, habit: f.data.read, atMe: false, atPet: false, read: 0, passed: false, inLane: 0 })
        return this.emit('lane', { from: f.data.from, yaw: f.yaw, run: f.data.run, length: f.length, read: 0, short })
      }
      // Someone who always steps to the same side finds the path there, and none where they stand.
      const read = f.data.read?.kind === 'side' && target === me ? f.data.read.way : 0
      const yaw = angleTo(f, target) + (read ? Math.asin(clamp((MIND.aside * read) / Math.max(d, 0.5), -0.8, 0.8)) : 0)
      f.yaw = yaw
      // However close and fierce it is, a person needs a second to see it and step aside.
      this.go('charge', Math.max(C.warn * this.warnScale(), 1.05 - Math.max(0, d - 0.35) / C.speed), 'warn', {
        from: { x: f.x, z: f.z }, yaw, run: d + C.past, atPet: target === this.pet, atMe: target === me, read, passed: false, inLane: 0,
      })
      this.emit('lane', { from: f.data.from, yaw, run: f.data.run, length: f.length, read })
    } else if (f.phase === 'feint') { // stands there, looks where the player is now, and goes for good
      f.yaw = turn(f.yaw, angleTo(f, target), dt * 7)
      if (done) this.go('charge', C.aim * 0.4, 'aim', { read: f.data.habit })
    } else if (f.data.spot) this.bounding(dt, me, target, done)
    else if (f.phase === 'warn') {
      if (this.offLane(me) < RULES.lane) f.data.inLane = this.time
      if (done) { f.phase = 'run'; f.t = 0; f.length = f.data.run / C.speed; this.emit('act', { act: 'charge', phase: 'run', length: f.length }) }
    } else if (f.phase === 'run') {
      const before = (f.t - dt) * C.speed
      const way = Math.min(f.t * C.speed, f.data.run)
      f.x = f.data.from.x + Math.sin(f.data.yaw) * way
      f.z = f.data.from.z + Math.cos(f.data.yaw) * way
      f.speed = C.speed
      const off = this.offLane(me)
      const along = this.alongLane(me)
      if (off < RULES.lane) f.data.inLane = this.time
      if (!f.data.passed && along > before - 0.35 && along < way + 0.45) {
        f.data.passed = true
        if (off < RULES.lane) { this.hurt('charge', f.data.read ? 'side' : null); f.data.hit = this.easy = true } // easy: whoever let one come needs no feint
        else {
          this.easy = false
          this.dodged(this.time - f.data.inLane < 0.45 && f.data.inLane > 0)
          if (f.data.read) { if (this.sideOf(me) * f.data.read < 0) this.surprised('side') } // the usual step, only wider, is no surprise
          else if (f.data.atMe && f.data.inLane > 0) this.mind.saw('side', this.sideOf(me) > 0 ? 1 : -1)
        }
      }
      if (done && f.data.short) { this.emit('feint'); return this.go('charge', RULES.feint.wait, 'feint', { habit: f.data.habit }) }
      if (done && this.form === 'ember') { this.fires.push({ from: f.data.from, yaw: f.data.yaw, run: f.data.run, t: 0 }); this.emit('fire', { fire: this.fires.at(-1) }) }
      if (done && this.again) { this.again = false; this.emit('turn'); this.go('charge', C.aim, 'aim') } // whirls round for a second run
      else if (done) this.go('charge', C.open * this.haste * (this.kind.run && f.data.hit ? RULES.feint.fresh : 1), 'open', { hit: f.data.hit })
    } else if (done) this.go('circle', 0.9 * this.rest * (this.kind.run && f.data.hit ? RULES.feint.fresh : 1))
  }

  // Crouches and marks the ring it will come down on: first halfway, then where the player stands, then once more.
  bound(me, target, leg, habit, hit = false, side = angleTo(target, this.foe)) {
    const f = this.foe, B = RULES.bound, d = dist(f, target), final = leg === (this.level > 2 ? 2 : 1)
    const read = final && habit?.kind === 'side' && target === me ? habit.way : 0, yaw = side + Math.PI, aside = read * (B.reach + 0.04)
    const spot = leg ? { x: target.x + Math.sin(side) * B.short + Math.cos(yaw) * aside, z: target.z + Math.cos(side) * B.short - Math.sin(yaw) * aside } : { x: f.x + Math.sin(yaw) * d * B.half, z: f.z + Math.cos(yaw) * d * B.half }
    const far = dist(f, spot), way = far > 0.05 ? angleTo(f, spot) : yaw
    f.yaw = far > 0.7 ? way : angleTo(f, target)
    this.go('charge', leg ? Math.max(hit ? RULES.mercy + 0.05 - B.air : B.least, B.warn * this.warnScale()) : B.first, 'warn', { spot, leg, final, habit, side, from: { x: f.x, z: f.z }, yaw: way, run: far, hit, atMe: leg > 0 && target === me, atPet: leg > 0 && target === this.pet, read, inside: 0 })
    this.emit('landing', { ...f.data, yaw, length: f.length + B.air })
  }
  bounding(dt, me, target, done) {
    const f = this.foe, B = RULES.bound, d = f.data
    if (f.phase === 'open') {
      // Out of breath it rolls back to where it can be seen whole.
      const far = dist(f, me)
      if (far < B.back - 0.05 && f.t < 0.9) { const a = far > 0.1 ? angleTo(me, f) : f.yaw + Math.PI; this.walk(dt, { x: me.x + Math.sin(a) * B.back, z: me.z + Math.cos(a) * B.back }, 2.4) }
      f.yaw = turn(f.yaw, angleTo(f, me), dt * 4)
      if (done) this.go('circle', 0.9 * this.rest * (d.hit ? RULES.feint.fresh : 1))
      return
    }
    if (dist(me, d.spot) < B.reach) d.inside = this.time
    if (f.phase === 'warn') {
      if (done) { f.phase = 'run'; f.t = 0; f.length = B.air; this.emit('act', { act: 'charge', phase: 'run', length: f.length }) }
      return
    }
    const k = clamp(f.t / f.length, 0, 1)
    f.x = d.from.x + (d.spot.x - d.from.x) * k; f.z = d.from.z + (d.spot.z - d.from.z) * k
    f.y = 4 * B.high * k * (1 - k); f.speed = 0
    if (!done) return
    f.y = 0
    this.emit('landed', { x: f.x, z: f.z })
    if (d.atMe) {
      if (dist(me, d.spot) < B.reach) { this.hurt('hop', d.read ? 'side' : null); d.hit = true }
      else {
        this.dodged(this.time - d.inside < 0.45 && d.inside > 0)
        const side = (me.x - d.spot.x) * -Math.cos(d.side) + (me.z - d.spot.z) * Math.sin(d.side)
        if (d.read) { if (side * d.read < 0) this.surprised('side') } else if (d.final && d.inside > 0 && Math.abs(side) > 0.2) this.mind.saw('side', side > 0 ? 1 : -1)
      }
    }
    if (this.result) return
    if (d.final && this.form === 'ember' && d.run > 0.3) { this.fires.push({ from: d.from, yaw: d.yaw, run: d.run, t: 0 }); this.emit('fire', { fire: this.fires.at(-1) }) }
    if (d.final) this.go('charge', RULES.charge.open * this.haste * (d.hit ? RULES.feint.fresh : 1), 'open', { spot: d.spot, hit: d.hit })
    else this.bound(me, target, d.leg + 1, d.habit, d.hit, d.side)
  }

  // The path of its charge goes on burning for a while: not back there.
  updateFires(dt, me) {
    const F = RULES.fire
    for (const r of this.fires) {
      r.t += dt
      r.under = this.offLane(me, r) < F.width && this.alongLane(me, r) > 0 && this.alongLane(me, r) < r.run
      if (r.under && !r.spent && r.t > F.wait && r.t < F.length - 0.3) { r.spent = true; this.hurt('fire') }
    }
    this.fires = this.fires.filter((r) => r.t < F.length)
  }

  // How far beside the lane; more than 0 is the player's right as they face the monster.
  sideOf(me, lane = this.foe.data) {
    const { from, yaw } = lane
    return (me.x - from.x) * Math.cos(yaw) - (me.z - from.z) * Math.sin(yaw)
  }
  offLane(me, lane) { return Math.abs(this.sideOf(me, lane)) }

  alongLane(me, lane = this.foe.data) {
    const { from, yaw } = lane
    return (me.x - from.x) * Math.sin(yaw) + (me.z - from.z) * Math.cos(yaw)
  }

  // Turns its tail to the player: the weak spot is open, but only for the brave.
  sweep(dt, me, target, done) {
    const f = this.foe, S = RULES.sweep
    if (f.phase === 'warn') {
      const away = angleTo(f, target) + Math.PI
      f.yaw = turn(f.yaw, away, dt * 5)
      if (me.duck < RULES.duck) f.data.up = this.time
      if (!done) return
      const inReach = dist(f, me) < S.reach && target === me
      if (inReach && me.duck < RULES.duck) this.hurt('sweep')
      else if (inReach) this.dodged(this.time - (f.data.up || -9) < 0.4)
      this.go('sweep', S.open * this.haste, 'open')
    } else if (done) this.go('circle', 0.8 * this.rest)
  }

  throwRocks(dt, me, target, done) {
    const f = this.foe, R = RULES.rocks
    f.yaw = turn(f.yaw, angleTo(f, target), dt * 4)
    if (!done) return
    if (f.phase === 'open') return this.go('circle', 0.8 * this.rest)
    if (f.data.left <= 0) return this.go('rocks', R.open * this.haste, 'open')
    const mouth = toRoom(f, { x: 0, y: 0.5, z: 0.5 })
    this.rocks.push({
      id: this.time + f.data.left, from: mouth,
      to: { x: target.x, y: target === me ? me.y - 0.12 : target.y ?? 0.4, z: target.z },
      x: mouth.x, y: mouth.y, z: mouth.z, t: 0, length: R.fly * this.warnScale() * this.delay, atPet: target === this.pet, near: 0,
    })
    this.emit('rock', { rock: this.rocks.at(-1) })
    this.go('rocks', R.gap * this.warnScale() * this.delay, 'throw', { left: f.data.left - 1 })
  }

  updateRocks(dt, me) {
    for (const r of this.rocks) {
      r.t += dt
      const k = Math.min(1, r.t / r.length)
      if (r.wisp) { // hangs in the air and waits; not shot in time, it strikes
        if (k >= 1) { r.gone = true; this.emit('wispBurst', { x: r.x, y: r.y, z: r.z }); if (this.foe.act === 'creep') this.foe.data.struck = true; this.hurt('wisp'); if (this.result) return }
        continue
      }
      r.x = r.from.x + (r.to.x - r.from.x) * k
      r.z = r.from.z + (r.to.z - r.from.z) * k
      r.y = r.from.y + (r.to.y - r.from.y) * k + Math.sin(k * Math.PI) * 0.55
      const off = Math.hypot(me.x - r.to.x, me.z - r.to.z)
      if (off < RULES.rockReach) r.near = this.time
      if (k < 1) continue
      r.gone = true
      if (r.atPet) this.emit('rockLand', { x: r.x, y: 0, z: r.z })
      else if (off < RULES.rockReach && me.duck < RULES.duck + 0.12) this.hurt('rock')
      else { this.emit('rockLand', { x: r.x, y: r.y, z: r.z }); this.dodged(this.time - r.near < 0.3) }
    }
    this.rocks = this.rocks.filter((r) => !r.gone)
  }

  // ---- player -------------------------------------------------------------

  // `habit`: the one that led into it, if it was an answer to something learned.
  hurt(by, habit = null) {
    if (this.braced) this.braced.hit = true // whoever is struck, or shielded, has surprised nobody
    if (this.mercy > 0) return
    const p = this.pet
    if (this.tricks.has('guard') && p.act === 'follow' && p.tauntWait <= 0) {
      p.tauntWait = p.tauntEvery = 17 * 0.75 ** this.gift('haste') // a blow taken costs more than the skill itself
      this.mercy = RULES.mercy
      this.emit('petGuard', { by })
      return
    }
    this.hearts = Math.max(0, this.hearts - this.bite)
    this.mercy = RULES.mercy
    this.focus = 0
    this.unhurt = 0
    if (this.gift('spite') && this.hearts > 0) { this.energy = this.energyMax; this.focus = 5; this.emit('spite') }
    this.stats.hurt++
    this.mind.caught = habit // of the last heart lost
    this.stats.by[by] = (this.stats.by[by] || 0) + 1
    this.emit('hurt', { by, hearts: this.hearts })
    if (this.hearts <= 0) { this.result = 'lost'; this.rocks = []; this.fires = []; this.foe.speed = 0; this.go('taunt', 1e9); this.emit('lost') } // stops where it is and crows
  }

  dodged(perfect) {
    this.stats.dodged++
    if (perfect) {
      this.stats.perfect++
      this.focus = Math.max(this.focus, RULES.focusShots + 2 * this.gift('still'))
      this.slow = RULES.focusTime * (1 + this.gift('still'))
      this.energy = this.energyMax
      if (this.cut === 'breath') this.brim = CUT.breath
      const p = this.pet
      if (this.tricks.has('chase') && p.act !== p.skills[1]) { if (p.act === p.skills[0] && p.act !== 'taunt') p.owes = true; else { p.slamWait = 0; this.petSlam(2) } } // what it is just calling up comes first
    }
    this.emit('dodge', { perfect })
  }

  // origin and direction (unit length) in the room. Returns what was hit, for the tracer.
  // `gathered`: how far the lance has come, from 0 to 1.
  shoot(origin, dir, gathered = 0) {
    if (this.result || this.shotWait > 0 || this.foe.act === 'appear') return null
    if (this.energy < 1 && !this.boundless) { this.emit('empty'); return null }
    if (this.spell !== 'spark') return this.cast(origin, dir, gathered)
    if (!this.boundless) this.energy--
    this.energyWait = RULES.energyRest
    this.shotWait = RULES.shotGap * (this.surge > 0 ? RULES.surge.gap : 1)
    this.noise = true
    this.stats.shots++
    let strong = this.focus > 0
    if (strong && !this.boundless) this.focus--
    const at = (t) => ({ x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t })

    let best = { t: 7, part: 'miss' }
    for (const r of this.rocks) {
      const t = rayBall(origin, dir, r, 0.2)
      if (t < best.t) best = { t, part: 'rock', rock: r }
    }
    // A bared chest hangs right below the head: whoever aims at the light they see must not be stopped by the snout.
    const bare = this.kind.hidesCore && this.coreOpen
    for (const s of this.kind.shape) {
      const t = rayBall(origin, dir, this.where?.(s) || toRoom(this.foe, s), s.r * (s.part === 'core' ? 1.2 : 1))
      if (t < 7 && t - (bare && s.part === 'core' ? 0.7 : 0) < (best.key ?? best.t)) best = { t, key: t - (bare && s.part === 'core' ? 0.7 : 0), part: s.part, plate: s.plate }
    }
    if (this.cut === 'chain' && !strong && best.part !== 'rock') {
      this.chain = best.part === 'miss' ? 0 : this.chain + 1
      if (this.chain >= CUT.chain) { this.chain = 0; strong = true }
    }
    return this.strike({ ...best, at: at(best.t), strong })
  }

  // What a single bolt does where it lands.
  strike(hit) {
    if (hit.part === 'rock') {
      hit.rock.gone = true
      this.rocks = this.rocks.filter((r) => r !== hit.rock)
      this.stats.rocksShot++
      this.energy = Math.min(this.energyMax, this.energy + 2)
      this.emit('rockBreak', { at: hit.at, wisp: hit.rock?.wisp })
    } else if (hit.part !== 'miss') { this.wound(hit); this.shoved(hit) }
    this.lastHit = hit.part
    this.emit('shot', { hit })
    return hit
  }

  // Shots hold off the statue that comes while nobody looks.
  shoved(hit) {
    const f = this.foe
    if (f.act !== 'creep' || f.phase !== 'run' || this.result) return
    const a = angleTo(this.me, f), far = dist(this.me, f), k = Math.min(Math.max(0, this.kind.distance * this.space + 0.3 - far), WAYS.creep.push * (hit.one ? 0.4 : hit.lance ? 4 : 1) * (hit.strong ? 1.5 : 1))
    f.x += Math.sin(a) * k; f.z += Math.cos(a) * k
  }

  // Everything a bolt from here would pass through, nearest first.
  along(origin, dir) {
    const bare = this.kind.hidesCore && this.coreOpen, found = []
    for (const r of this.rocks) { const t = rayBall(origin, dir, r, 0.2); if (t < 7) found.push({ t, key: t, part: 'rock', rock: r }) }
    for (const s of this.kind.shape) {
      const t = rayBall(origin, dir, this.where?.(s) || toRoom(this.foe, s), s.r * (s.part === 'core' ? 1.2 : 1))
      if (t < 7) found.push({ t, key: t - (bare && s.part === 'core' ? 0.7 : 0), part: s.part, plate: s.plate })
    }
    return found.sort((a, b) => a.key - b.key)
  }

  // The runes: a lance that goes through, a burst for close quarters, knots laid on the floor.
  cast(origin, dir, gathered) {
    const at = (t, d = dir) => ({ x: origin.x + d.x * t, y: origin.y + d.y * t, z: origin.z + d.z * t }), brim = this.spell === 'lance' && this.brim > 0, full = brim || (this.spell === 'lance' && gathered >= 1 && (this.energy >= SPELLS.lance.cost || this.boundless))
    const found = this.along(origin, dir), floor = dir.y < -0.05 ? -origin.y / dir.y : Infinity
    const lays = this.spell === 'snare' && floor * Math.hypot(dir.x, dir.z) < SNARE.far && !(found[0]?.t < floor)
    if (brim) this.brim--
    const cost = brim ? 0 : full ? SPELLS.lance.cost : lays ? SNARE.cost : this.spell === 'burst' ? SPELLS.burst.cost : 1
    if (this.energy < cost && !this.boundless) { this.emit('empty'); return null }
    if (!this.boundless) this.energy -= cost
    this.energyWait = RULES.energyRest
    this.shotWait = (this.spell === 'burst' ? 0.34 : RULES.shotGap) * (this.surge > 0 ? RULES.surge.gap : 1)
    this.noise = true
    this.stats.shots++
    const strong = this.focus > 0 && !lays
    if (strong && !this.boundless) this.focus--
    if (lays) {
      const p = at(floor)
      while (this.snares.length >= SNARE.most) this.emit('unknot', { snare: this.snares.shift() })
      const snare = { x: p.x, z: p.z, t: 0 }
      this.snares.push(snare)
      this.emit('knot', { snare })
      return { t: floor, part: 'floor', at: p, strong: false }
    }
    if (full) {
      const rock = found.find((h) => h.part === 'rock'), plate = found.find((h) => h.part === 'plate' && this.foe.plates[h.plate] > 0)
      const core = this.coreOpen && found.find((h) => h.part === 'core'), end = core || found.filter((h) => h.part !== 'rock').at(-1), hit = { ...(end || { t: 7, part: 'miss' }), strong, lance: true }
      hit.at = at(hit.t)
      if (rock) this.strike({ ...rock, at: at(rock.t), strong })
      if (plate && !this.result) this.wound({ ...plate, at: at(plate.t), strong, force: LANCE.plate / RULES.plateDamage })
      if (end && !this.result) this.wound(Object.assign(hit, { part: core ? 'core' : 'body', force: core ? LANCE.core / RULES.damage.core : LANCE.body / RULES.damage.body, deep: true }))
      if (end) this.shoved(hit)
      if (core && this.cut === 'brand' && this.pet?.act === 'follow' && !this.result) this.nip(CUT.brand)
      this.lastHit = hit.part
      this.emit('shot', { hit })
      return hit
    }
    if (this.spell === 'burst') {
      const rays = fan(dir).map((d) => { const h = this.along(origin, d)[0] || { t: 7, part: 'miss' }; return { ...h, at: at(h.t, d), strong, force: fade(h.t / this.space), one: true } })
      this.sniffed = false
      for (const h of [...rays].sort((a, b) => (b.part === 'core') - (a.part === 'core'))) { // for the pet's tricks all five count as one shot
        if (h.part === 'rock') { if (!h.rock.gone) this.strike(h) } else if (h.part !== 'miss' && !this.result) { this.wound(h); this.shoved(h); this.sniffed = true }
      }
      if (this.cut && !this.result && rays.filter((h) => h.part !== 'miss' && h.part !== 'rock' && h.force >= CUT.close).length >= CUT.rays) {
        if (this.cut === 'kindle') { if (this.burn <= 0) this.emit('burn'); this.burn = Math.min(8, this.burn + CUT.kindle) }
        else if ((this.foe.poise += CUT.shove) >= RULES.poise) this.stagger(RULES.stagger)
      }
      this.lastHit = rays[0].part
      const hit = { ...rays[0], rays }
      this.emit('shot', { hit })
      return hit
    }
    const h = found[0] || { t: 7, part: 'miss' }
    return this.strike({ ...h, at: at(h.t), strong, force: this.spell === 'lance' ? LANCE.tap : SNARE.direct })
  }

  // The knots wait on the floor for whatever comes over them.
  updateSnares(dt) {
    const f = this.foe
    for (const s of this.snares) {
      s.t += dt
      if (this.result) return
      if (s.drawn) { const d = dist(s, f), k = Math.min(1, (CUT.draw * dt) / Math.max(d, 1e-4)); s.x += (f.x - s.x) * k; s.z += (f.z - s.z) * k }
      s.clear ||= s.drawn || dist(s, f) > SNARE.reach // laid right under its feet it waits until the monster has stepped off
      if (!s.clear || s.t < SNARE.arms || f.act === 'appear' || dist(s, f) > SNARE.reach || (f.act === 'dive' && f.phase !== 'open' && f.y > 0.2)) { if (s.t > SNARE.lasts) { s.gone = true; this.emit('unknot', { snare: s }) } continue }
      s.gone = true
      const at = { x: s.x, y: 0.3, z: s.z }, run = f.act === 'charge' && f.phase === 'run'
      this.stats.snared = (this.stats.snared || 0) + 1
      this.emit('snared', { at, run })
      this.damage(SNARE.damage * (s.drawn ? CUT.pulled : 1) * this.power * (this.blind > 0 ? 1.5 : 1), { part: 'snare', at, strong: run })
      if (this.result) return
      if (this.cut === 'tie') { this.energy = Math.min(this.energyMax, this.energy + CUT.back); this.focus = Math.max(this.focus, CUT.strong) }
      if (run) this.go('charge', RULES.charge.open + 0.4, 'open')
      f.poise += SNARE.poise
      if (f.poise >= RULES.poise) this.stagger(RULES.stagger)
    }
    this.snares = this.snares.filter((s) => !s.gone)
  }

  wound(hit) {
    const f = this.foe
    if (this.stone > 0 && this.pet?.form === 'gaze' && this.stonier < RULES.stone.most) { const more = RULES.stone.gaze * (hit.one ? 0.4 : 1); this.stone += more; this.stonier += more }
    if (this.surge > 0 && this.pet?.form === 'sky' && !(hit.one && this.sniffed) && ++this.surged % RULES.surge.third === 0) { // a bolt comes down on it
      const at = this.middle(), worn = ORDER.filter((q) => f.plates[q] > 0).sort((a, b) => f.plates[a] - f.plates[b])[0]
      this.emit('skyBolt', { at })
      this.damage((this.pet.slam || 8) * RULES.surge.bolt, { part: 'bolt', at, strong: true })
      if (worn && !this.result && (f.plates[worn] -= this.plateMax * RULES.surge.plate) <= 0.01) this.breakPlate(worn, at)
      if (this.result) return
    }
    if (f.data.toss && this.pet?.form === 'storm') hit.part = 'core' // hangs in the storm: every spot is a weak one
    const power = (hit.strong ? RULES.focusPower : 1) * (this.heat > 0 ? 1.4 : 1) * (this.blind > 0 ? 1.5 : 1) * this.power * (hit.force || 1) * (1 + this.warmth) * (hit.part === 'core' && this.coreOpen ? 1 + 0.25 * this.gift('edge') : 1)
    if (hit.strong && this.tricks.has('rhythm') && !(hit.one && this.sniffed)) { this.pet.slamWait -= 2.5; if (!this.boundless) this.pet.tauntWait -= 2.5 } // or the light would never end
    if (hit.part === 'plate' && f.plates[hit.plate] > 0) {
      this.stats.plate++
      f.plates[hit.plate] -= RULES.plateDamage * power * 1.5 ** this.gift('hammer') * (this.stone > 0 ? RULES.stone.crack : 1)
      this.damage(RULES.damage.plate * power, hit)
      if (f.plates[hit.plate] <= 0) this.breakPlate(hit.plate, hit.at)
      return
    }
    if (hit.part === 'plate') hit.part = 'body' // bare skin where the plate used to be
    if (hit.part === 'core' && !this.coreOpen) hit.part = 'body'
    this.stats[hit.part]++
    // As long as it wears its armour it shrugs off shots at the skin; the weak spot always counts.
    const worn = this.level > 1 && hit.part === 'body' && !hit.deep ? ORDER.filter((p) => f.plates[p] > 0).length : 0
    this.damage(RULES.damage[hit.part] * power * (1 - worn * 0.2), hit)
    if (hit.part === 'core') {
      if (this.burn > 0) this.burn = Math.min(8, this.burn + 0.7)
      if (this.cut === 'call' && this.pet) this.pet.nipWait -= CUT.call
      if (this.tricks.has('scent') && !(hit.one && this.sniffed) && (this.scent = Math.min(6, this.scent + 1)) >= 3 && this.pet.act === 'follow') { this.scent -= 3; this.nip(3) } // a pet that is busy bites as soon as it is back
      if (f.act === 'dive' && f.phase !== 'open' && f.phase !== 'fall' && (f.data.struck = (f.data.struck || 0) + power) >= WAYS.dive.struck) { // shot out of the air
        this.emit('felled')
        return this.stagger(RULES.stagger)
      }
      f.poise += RULES.poiseCore * power * (f.act === 'mend' ? RULES.mend.poise : 1)
      if (f.poise >= RULES.poise) this.stagger(RULES.stagger)
    }
  }

  breakPlate(plate, at) {
    this.foe.plates[plate] = 0
    this.stats.broken++
    this.emit('break', { plate, at })
    if (this.tricks.has('spark')) { this.energy = this.energyMax; this.focus = Math.max(this.focus, RULES.focusShots); this.emit('spark') }
    if (this.gift('ember')) { if (this.burn <= 0) this.emit('burn'); this.burn = Math.max(this.burn, 4) }
    this.stagger(1.8)
  }

  // The middle of its body, for whatever strikes it without aiming.
  middle() { return toRoom(this.foe, { x: 0, y: this.kind.mid || 0.45, z: 0 }) }

  // The pet's own bite, every few seconds.
  nip(force = 1) {
    const p = this.pet, f = this.foe, at = this.middle()
    p.nipWait = 3.2
    this.emit('petNip', { force })
    if (this.tricks.has('heat')) this.heat = 2
    if (this.tricks.has('tear')) {
      const worn = ORDER.filter((q) => f.plates[q] > 0).sort((a, b) => f.plates[a] - f.plates[b])[0]
      if (worn && (f.plates[worn] -= this.plateMax * 0.2) <= 0.01) this.breakPlate(worn, at)
      else if (worn) this.emit('petTear', { plate: worn })
    }
    this.damage((p.nip || 2) * force * 1.5 ** this.gift('fang'), { part: 'body', at, strong: false })
  }

  // Some hide their weak spot except while they strike or reel.
  get coreOpen() {
    const f = this.foe
    return !this.kind.hidesCore || f.act === 'stagger' || f.phase === 'open' || (f.act === 'flash' && f.phase === 'warn') || (f.act === 'still' && f.phase === 'stare') || (f.act === 'storm' && f.phase !== 'open') || (f.act === 'dive' && this.kind.weakAt === 'belly')
  }

  damage(amount, hit) {
    const f = this.foe
    if (this.result) return
    f.hp = Math.max(0, f.hp - amount)
    if (this.veil > 0 && this.pet?.form === 'echo') this.stored += amount * RULES.veil.echo
    this.emit('wound', { part: hit.part, amount, at: hit.at, strong: hit.strong, one: hit.one })
    if (f.hp <= 0) {
      this.result = 'won'
      this.rocks = []
      this.fires = []
      f.speed = 0
      this.go('down', 1e9)
      this.emit('won')
    }
  }

  // The veil lifts. With a pet grown by the echo, the wounds dealt under it come back all at once.
  unveil() {
    const amount = this.stored
    this.stored = 0
    this.emit('unveil', { echo: amount > 0 })
    if (amount > 0) this.damage(amount, { part: 'echo', at: this.middle(), strong: true })
  }

  // Crept up to (`near` 0 to 1) and struck before it was ready: its armour is thin, from right beside it there is none yet, and the blow itself hurts.
  ambush(near, open) {
    const f = this.foe
    this.crept = near; this.started = true
    for (const p of ORDER) f.plates[p] = near >= 0.9 ? 0 : f.plates[p] * (1 - 0.7 * near)
    f.hpMax *= 0.82; f.hp = Math.min(f.hp, f.hpMax) // whoever has walked up to it has done a part of the work
    f.hp -= f.hpMax * 0.18 * near ** 1.5
    this.stagger(open)
  }
  stagger(length, data = {}) {
    const f = this.foe
    if (this.result || f.act === 'stagger') return
    // A blow while it is still running would leave it in the middle of the lane; let it finish.
    if (this.rushing) return
    this.queue.length = 0
    this.spot = null
    f.poise = 0
    if (this.tricks.has('opening')) length += 1.5
    this.go('stagger', length, '', data)
    this.emit('stagger', { length })
  }

  get rushing() { const f = this.foe; return (f.act === 'charge' && f.phase === 'run') || (f.act === 'dive' && f.phase === 'fall') }

  // ---- pet ----------------------------------------------------------------

  updatePet(dt, me) {
    const p = this.pet, f = this.foe
    if (!p) return
    p.t += dt
    p.tauntWait = Math.max(0, p.tauntWait - dt)
    p.slamWait = Math.max(0, p.slamWait - dt)
    const run = (to, speed) => {
      const d = dist(p, to)
      p.speed = 0
      if (d < 0.05) return true
      const s = Math.min(d, speed * dt)
      p.x += ((to.x - p.x) / d) * s; p.z += ((to.z - p.z) / d) * s
      p.speed = s / Math.max(dt, 1e-4)
      return d - s < 0.05
    }
    const side = (a, r) => { const y = angleTo(f, me) + a; return { x: f.x + Math.sin(y) * r, z: f.z + Math.cos(y) * r } }
    if (p.owes && p.act === 'follow') { p.owes = false; p.slamWait = 0; this.petSlam(2) }
    if (p.evolved && p.act === 'follow' && Math.abs(this.pair[0] - this.pair[1]) < RULES.roar && Math.min(...this.pair) >= 0 && this.time >= (p.breath || 0) && !this.result) this.roar()
    if (p.act === 'follow') {
      // Keeps behind the monster as the player sees it, on whichever side is nearer, and hurries when left behind.
      const { a, r } = p.spot
      if (dist(p, side(-a * p.hand, r)) < dist(p, side(a * p.hand, r)) - 0.5) p.hand *= -1
      const spot = side(a * p.hand, r)
      run(spot, Math.max(1.8, dist(p, spot) * 3))
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 5)
      p.nipWait -= dt
      if (this.scent >= 3 && f.act !== 'down') { this.scent -= 3; this.nip(3); if (this.result) return }
      if (p.nipWait <= 0 && f.act !== 'charge' && f.act !== 'appear' && f.act !== 'down') this.nip()
    } else if (p.act === 'taunt') {
      // What creeps comes all the way: then it stands its ground, or it would lead the monster through the wall.
      p.stand = f.act === 'creep' && f.phase === 'run' ? p.stand || side(2.75, 1.7) : null
      run(p.stand || side(2.75, 1.0), 3.2)
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 7)
      if (p.form === 'wall' && !p.parried && this.meetsWall()) {
        p.parried = true; f.phase = 'open'
        const healed = this.hearts < this.heartsMax && (p.healed = (p.healed || 0) + 1) <= 2
        if (healed) this.hearts++
        this.stagger(3.2)
        this.emit('petWall', { healed })
      }
      if (p.t > (p.tauntTime || 4.2)) { p.act = 'follow'; p.t = 0 }
    } else if (p.act === 'blind') { // its chest flares up right in the monster's face
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 9)
      p.speed = 0
      if (p.t >= 0.5) {
        // It strikes well beside the player, on the side away from the pet.
        const a = angleTo(f, me), s = (p.x - me.x) * Math.cos(a) - (p.z - me.z) * Math.sin(a) > 0 ? -1 : 1
        Object.assign(this.ghost, { x: me.x + Math.cos(a) * s * 0.95, z: me.z - Math.sin(a) * s * 0.95 })
        const broke = this.winding && this.stopped()
        this.blind = 5
        this.emit('petFlash', { broke })
        if (broke) this.go('circle', 0.9 * this.rest)
        p.act = 'follow'; p.t = 0
      }
    } else if (p.act === 'ambush') { // slips out of sight, comes out behind the monster and bites
      const back = { x: f.x - Math.sin(f.yaw) * 0.95, z: f.z - Math.cos(f.yaw) * 0.95 }
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 9)
      if (p.t < 1) run(back, 3.6)
      else if (run(f, 5) || dist(p, f) < 0.6) {
        const at = this.middle(), off = f.phase === 'open' || f.act === 'stagger' || this.target(me) !== me
        this.emit('petBite', { off, at, first: p.bites === (p.form === 'thorn' ? 3 : 1) })
        p.bites--
        if (p.bites > 0) p.t = 0.62 // lets go and is at it again
        else { p.act = 'follow'; p.t = 0 }
        this.nip(((p.slam || 8) * (p.form === 'thorn' ? 0.4 : 0.7) * (off ? 3 : 1) * (p.force || 1)) / (p.nip || 2))
      }
    } else if (p.act === 'veil') { // sings, and the air round the monster grows thick
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 9)
      p.speed = 0
      if (p.t >= 0.45) { this.veil = RULES.veil.length; this.emit('petVeil'); p.act = 'follow'; p.t = 0 }
    } else if (p.act === 'petrify') { // stares, and the monster turns to stone where it stands
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 9)
      p.speed = 0
      if (p.t >= 0.45) { this.stone = RULES.stone.length; this.stonier = 0; this.emit('petStone'); p.act = 'follow'; p.t = 0 }
    } else if (p.act === 'surge') { // rears up, and its lightning runs over to the player
      p.yaw = turn(p.yaw, angleTo(p, me), dt * 9)
      p.speed = 0
      if (p.t >= 0.45) { this.surge = RULES.surge.length; this.surged = 0; this.energy = this.energyMax; this.emit('petSurge'); p.act = 'follow'; p.t = 0 }
    } else if (p.act === 'bolt') { // turns to lightning, and comes out on the other side of the monster
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 9)
      p.speed = 0
      if (p.t > 0.4 && !this.rushing) {
        const broke = this.winding && this.stopped(p.force === 1), from = { x: p.x, z: p.z }, firm = this.braced?.act === f.act
        p.hand *= -1; Object.assign(p, side(p.spot.a * p.hand, p.spot.r)) // out on the other side, never in the player's view
        this.numb = RULES.numb.length
        this.emit('petBolt', { from, broke, firm, at: this.middle() })
        p.act = 'follow'; p.t = 0
        this.damage((p.slam || 8) * (p.force || 1), { part: 'body', at: this.middle(), strong: broke })
        if (broke && p.form === 'rune') p.tauntWait = 0 // what it stopped feeds it
        if (firm || this.result) return
        if (broke) this.stagger(RULES.stagger)
        else { f.poise += 30; if (f.poise >= RULES.poise) this.stagger(RULES.stagger) }
      }
    } else if (p.act === 'stomp') { // leaps and comes down on it with both paws
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 9)
      p.speed = 0
      if (p.t > 0.35 && (run(f, 3.8) || dist(p, f) < 0.5) && !this.rushing) {
        const broke = this.winding && this.stopped(p.force === 1), firm = this.braced?.act === f.act, at = this.middle(), quake = p.form === 'quake'
        const worn = ORDER.filter((q) => f.plates[q] > 0).sort((a, b) => f.plates[b] - f.plates[a]).slice(0, quake ? 2 : 1)
        this.emit('petStomp', { broke, at, plates: worn, firm })
        p.act = 'follow'; p.t = 0
        this.damage((p.slam || 8) * 0.6 * (p.force || 1), { part: 'body', at, strong: broke })
        for (const q of worn) if (!this.result && (f.plates[q] -= this.plateMax * RULES.stomp.plate * (p.force || 1)) <= 0.01) this.breakPlate(q, at)
        if (firm || this.result) return
        if (broke) this.stagger(RULES.stagger)
        else if (!worn.length && quake) this.stagger(RULES.stomp.bare)
        else { f.poise += 25; if (f.poise >= RULES.poise) this.stagger(RULES.stagger) }
      }
    } else if (p.act === 'lift') { // dives under the monster and throws it up
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 9)
      p.speed = 0
      if (p.t > 0.35 && (run(f, 3.8) || dist(p, f) < 0.45) && !this.rushing) { // nothing lifts it in the middle of a rush: a moment later, then
        const T = RULES.toss, broke = this.winding && this.stopped(p.force === 1), at = this.middle(), firm = this.braced?.act === f.act
        this.emit('petLift', { broke, at, firm })
        this.damage((p.slam || 8) * 0.5 * (p.force || 1), { part: 'body', at, strong: broke })
        const hangs = (broke ? T.broke : T.plain) + (p.form === 'storm' ? T.storm : 0)
        if (!firm && !this.result && f.act === 'stagger') { if (!f.data.toss) f.data.up = f.t; f.data.toss = true; f.length = Math.max(f.length, f.t + hangs) } // reeling already: thrown up from there
        else if (!firm) this.stagger(hangs, { toss: true })
        p.act = 'follow'; p.t = 0
      }
    } else if (p.act === 'slam') {
      p.yaw = turn(p.yaw, angleTo(p, f), dt * 9)
      const d = dist(p, f)
      if (p.t > 0.4) run(f, 3.4) // crouches first, so the player sees it coming
      else p.speed = 0
      if (d < 0.55) {
        const winding = this.winding && this.stopped(p.force === 1)
        this.emit('petSlam', { broke: winding, at: this.middle() })
        this.damage((p.slam || 8) * (p.force || 1), { part: 'body', at: this.middle(), strong: winding })
        if (p.form === 'ember') { this.burn = 5; this.emit('burn') }
        if (winding) this.stagger(RULES.stagger)
        else if (this.braced?.act !== f.act) { f.poise += 35; if (f.poise >= RULES.poise) this.stagger(RULES.stagger) }
        p.act = 'follow'; p.t = 0
      }
    }
  }

  // While the monster is blind, a pet grown by the moon keeps the player's shots from running out.
  get boundless() { return this.surge > 0 || (this.pet?.form === 'moon' && this.blind > 0) }

  // An evolved one roars when both its skills were used closely one after the other: whatever the monster was at breaks off,
  // the armour that is worn thinnest bursts, and the shots are full again. What comes on top goes by its first skill (ROARS in tricks.js).
  roar() {
    const f = this.foe, p = this.pet, broke = this.winding && this.stopped(), how = p.skills[0], at = this.middle()
    const worn = ORDER.filter((q) => f.plates[q] > 0).sort((a, b) => f.plates[a] - f.plates[b]).slice(0, how === 'taunt' ? 2 : 1)
    this.pair = [-99, -99]
    p.roars = (p.roars || 0) + 1; p.breath = this.time + RULES.breath
    this.energy = this.energyMax
    for (const q of worn) { f.plates[q] = 0; this.breakPlate(q, at) }
    if (how === 'blind') this.blind = 5
    else if (how === 'veil') this.veil = Math.max(this.veil, 2.4)
    else if (how === 'surge') { this.surge = RULES.surge.length; this.surged = 0 }
    this.emit('petRoar', { broke, burst: worn.length, at, how }) // last, so that its name is what is read
    const long = RULES.stagger + (how === 'petrify' ? 2 : 0)
    if (f.act === 'stagger') { if (how === 'petrify') f.length = Math.max(f.length, f.t + long) } // reeling already: longer
    else if (!this.result && this.braced?.act !== f.act && !this.rushing) this.stagger(long)
  }

  // Does what the monster is doing just now end at the pet that dares it?
  meetsWall() {
    const f = this.foe
    if (f.act === 'charge') return f.phase === 'run' && f.data.atPet && dist(this.pet, f) < 0.65
    return f.phase === 'warn' && this.winding && f.act !== 'mend' && f.length - f.t < 0.12
  }

  // Fire eats at the monster and melts whatever armour is worn thinnest.
  smoulder(dt) {
    const f = this.foe
    this.burn = Math.max(0, this.burn - dt)
    if ((this.burnWait -= dt) > 0) return
    this.burnWait = 0.5
    const at = this.middle(), worn = ORDER.filter((q) => f.plates[q] > 0).sort((a, b) => f.plates[a] - f.plates[b])[0]
    if (worn && (f.plates[worn] -= this.plateMax * 0.05) <= 0.01) this.breakPlate(worn, at)
    this.damage((this.pet?.slam || 8) * 0.11, { part: 'fire', at, strong: false })
  }

  // One of the knots slides over to the monster.
  drawKnot() { const s = this.cut === 'draw' && this.snares.find((q) => !q.drawn); if (s) s.drawn = true }

  // The first skill: `taunt`, `blind`, `veil`, `petrify` or `surge`.
  petTaunt() {
    const p = this.pet
    if (!p || p.act !== 'follow' || p.tauntWait > 0 || this.result) return false
    p.act = p.skills[0]; p.t = 0; p.tauntWait = p.tauntEvery = 13 * 0.75 ** this.gift('haste'); p.parried = false
    this.pair[0] = this.time
    this.drawKnot()
    if (this.braced) this.braced.used = true // left it to the pet after all
    this.emit({ blind: 'petGlow', veil: 'petSing', petrify: 'petGaze', surge: 'petRear' }[p.act] || 'petTaunt'); return true
  }

  // The second skill: `slam`, `ambush`, `lift`, `stomp` or `bolt`.
  petSlam(force = 1) {
    const p = this.pet
    if (!p || (p.act !== 'follow' && force === 1) || p.slamWait > 0 || this.result) return false
    p.bites = p.form === 'thorn' ? 3 : 1
    if (force === 1) this.pair[1] = this.time
    p.act = p.skills[1]; p.t = 0; p.force = force; p.slamWait = p.slamEvery = 11 * 0.75 ** this.gift('haste')
    this.drawKnot()
    this.emit(p.act === 'ambush' ? 'petHide' : 'petCharge'); return true
  }

  // Chance that the beaten monster comes along. Shown to the player before they try.
  // Two ways to raise it: be quick, or come through unhurt. Skill shows in both, so it adds only a little by itself.
  bondParts(failedBefore = 0) {
    const s = this.stats
    return [
      ['이긴 것만으로', 0.15],
      ['빨리 끝내서', 0.3 * clamp((100 - this.time / this.ease) / 55, 0, 1)],
      ['하트를 지켜서', 0.04 * Math.max(0, this.hearts)],
      ['아슬아슬하게 피하고, 갑옷을 깨고, 허를 찔러서', Math.min(0.1, (s.perfect + s.broken + this.mind.fooled) * 0.02)],
      ['지난번에 놓쳐서', failedBefore * 0.2],
      ['바짝 다가가서', 0.25 * (this.crept || 0)],
      ['소문을 듣고 온 상대라서', RUMOUR.chance * this.heard],
      [`등급이 ${GRADES[this.kind.grade].name}이라서`, -GRADES[this.kind.grade].harder],
    ]
  }
  bondChance(failedBefore = 0) { return clamp(this.bondParts(failedBefore).reduce((sum, [, v]) => sum + v, 0), 0.05, 0.95) }
}
