// After a win: walk up to the tired monster and hold the phone still in front of it.
// The chance is shown before the player tries.
import { dist, angleTo, turn, wrap } from '../game/math.js'
import { play } from '../view/sound.js'

export const BOND = { near: 0.95, still: 0.22, pulse: 0.95, pulses: 3, facing: 0.42 }

export class BondMode {
  constructor(game, { beast, foe, chance, petBeast = null, pet = null, fed = false }) {
    Object.assign(this, { game, beast, chance, petBeast, fed }) // fed: won over with food, without a fight
    this.pet = pet && { x: pet.x, z: pet.z, yaw: pet.yaw, speed: 0, act: 'sit', phase: '', t: 0, length: 9, calm: true }
    this.at = { x: foe.x, z: foe.z, yaw: foe.yaw, speed: 0, act: fed ? 'sit' : 'down', phase: '', t: 0, length: 3, calm: true, ...(fed && { unarmed: true, veil: 0 }) }
    this.colour = beast.glowColour
    this.high = beast.kind.floats ? 0.75 : 0.4 // of its face
    this.held = 0
    this.done = 0
    this.end = null
    game.hud.crosshair('hold')
  }

  update(dt) {
    const { game, at, beast } = this
    const { body, hud, stage, effects } = game
    at.t += dt
    if (body.steady && this.end !== 'fled') { // drags itself round to look at the player
      const to = angleTo(at, body)
      at.speed = Math.abs(wrap(to - at.yaw)) > 0.15 ? 0.35 : 0
      at.yaw = turn(at.yaw, to, dt * 1.3)
    } else at.speed = 0
    if (!body.steady) hud.arrow(null)
    else if (!this.end) this.reach(dt)
    else this.finish(dt)
    if (this.beast) beast.update(body.steady ? dt : 0, at, this.end === 'fled' ? null : body)
    if (this.petBeast) { this.pet.t += dt; this.petBeast.update(body.steady ? dt : 0, this.pet, at) }
    effects.update(dt, null, body)
    stage.lightAt(at)
  }

  reach(dt) {
    const { at, game } = this
    const { body, hud, stage, effects } = game
    const d = stage.look()
    const near = dist(body, at) < BOND.near
    const facing = Math.abs(wrap(Math.atan2(d.x, d.z) - angleTo(body, at))) < BOND.facing && d.y < -0.15
    const still = body.settled && body.pace < BOND.still
    hud.arrow(near ? null : stage.onScreen(at, this.high))
    // It may have fallen where nobody can walk, beyond a bed or a wall: after a while it comes over by itself.
    if (!near) this.far = (this.far || 0) + dt
    const comes = !near && this.far > 12
    if (comes) { at.yaw = turn(at.yaw, angleTo(at, body), dt * 3); at.speed = 0.4; at.x += Math.sin(angleTo(at, body)) * 0.4 * dt; at.z += Math.cos(angleTo(at, body)) * 0.4 * dt }
    if (comes) hud.guide('거기 서 있어도 돼요', '몬스터가 이쪽으로 와요')
    else if (!near) hud.guide('천천히 다가가세요', `한 걸음 앞까지 · 계약할 확률 ${Math.round(this.chance * 100)}%`)
    else if (!facing) hud.guide('얼굴을 비춰 주세요', '')
    else if (!still) hud.guide('폰을 가만히 들고 있으세요', '움직이면 놀라요')
    else hud.guide('그대로…', `${this.done} / ${BOND.pulses}`)
    if (near && facing && still) this.held += dt
    else this.held = Math.max(0, this.held - dt * 1.5)
    if (this.held >= BOND.pulse) {
      this.held = 0
      this.done++
      at.act = this.done === 1 ? 'sit' : 'stroked'; at.t = 0 // lifts its head, then leans towards the player
      play('beat', { ...at, y: this.high })
      this.love(this.done)
      effects.ring(at, this.colour, 0.9 + this.done * 0.25)
      effects.gate(at, { colour: this.colour, size: 0.6 + this.done * 0.1, strength: 0.3 + this.done * 0.2, hold: 6 })
      if (this.done >= BOND.pulses) this.decide()
    }
    hud.hold(Math.min(1, (this.done + this.held / BOND.pulse) / BOND.pulses))
  }

  decide() {
    const { at, game } = this
    const { hud, effects } = game
    hud.hold(0)
    hud.guide('')
    this.wait = 0
    at.t = 0
    if (Math.random() < this.chance) {
      this.end = 'joined'
      game.joins()
      at.act = 'happy'
      play('bond'); play('chirp', { ...at, y: this.high })
      hud.call('계약을 맺었다!', '', 'good', 2)
      effects.gate(at, { colour: this.colour, size: 1, hold: 1.6 })
      effects.cheer({ x: at.x, y: this.high + 0.2, z: at.z }, this.colour, 130)
    } else if (this.fed) { // no circle brought it here: it hops away as it came
      this.end = 'fled'
      at.act = 'hop'; at.length = 0.45
      play('chirp', { ...at, y: this.high })
      hud.call('깡충 달아났다', this.chance >= 0.7 ? '마음이 흔들렸던 것 같아요' : '더 가까이에서 주면 확률이 더 높아요', 'warn', 2)
    } else {
      this.end = 'fled'
      at.act = 'dig'
      at.length = 1.5
      play('dig', at)
      effects.openHole(at, this.colour)
      effects.dust(at, 40)
      hud.call('소환진으로 달아났다', '다음에는 확률이 더 올라가요', 'warn', 2)
    }
  }

  finish(dt) {
    const { at } = this
    if (this.end === 'joined' && Math.floor((this.wait + dt) / 0.16) > Math.floor(this.wait / 0.16) && this.wait < 1.6) this.love(1)
    this.wait += dt
    if (this.end === 'fled' && this.fed) { at.yaw = turn(at.yaw, angleTo(this.game.body, at), dt * 8); at.speed = 1.8; at.x += Math.sin(at.yaw) * 1.8 * dt; at.z += Math.cos(at.yaw) * 1.8 * dt; at.veil = Math.min(1, this.wait / 1.2); if (at.t > at.length) at.t = 0 }
    if (this.end === 'fled' && this.wait > 1.5) { this.beast.root.visible = false; this.game.effects.closeHole() }
    if (this.wait > 2.3 && !this.told) { this.told = true; this.game.bondOver(this.end) }
  }

  love(n) { for (let i = 0; i < n; i++) this.game.hud.float(this.game.stage.onScreen(this.at, this.high + 0.3), '♥', 'love') }
  tap() { }
  dispose() { this.game.effects.closeHole(); this.beast.dispose(); this.petBeast?.dispose(); this.game.hud.hold(0); this.game.hud.guide(''); this.game.hud.arrow(null); this.game.hud.crosshair('off') }
}
