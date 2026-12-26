// After a win: walk up to the tired monster and hold the phone still in front of it.
// The chance is shown before the player tries.
import { dist, angleTo, turn, wrap } from '../game/math.js'
import { play } from '../view/sound.js'

export const BOND = { near: 0.95, still: 0.35, pulse: 0.95, pulses: 3, facing: 0.42 }

export class BondMode {
  constructor(game, { beast, foe, chance }) {
    Object.assign(this, { game, beast, chance })
    this.at = { x: foe.x, z: foe.z, yaw: foe.yaw, speed: 0, act: 'down', phase: '', t: 0, length: 3, calm: true }
    this.held = 0
    this.done = 0
    this.before = null
    this.speed = 0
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
    if (!body.steady) { this.before = null; hud.arrow(null) } else if (!this.end) this.reach(dt)
    else this.finish(dt)
    if (this.beast) beast.update(body.steady ? dt : 0, at, this.end === 'fled' ? null : body)
    effects.update(dt, null, body)
    stage.lightAt(at)
  }

  reach(dt) {
    const { at, game } = this
    const { body, hud, stage, effects } = game
    const moved = this.before ? Math.hypot(body.x - this.before.x, body.y - this.before.y, body.z - this.before.z) / Math.max(dt, 1e-3) : 0
    this.before = { x: body.x, y: body.y, z: body.z }
    this.speed += (moved - this.speed) * Math.min(1, dt * 6)
    const d = stage.look()
    const near = dist(body, at) < BOND.near
    const facing = Math.abs(wrap(Math.atan2(d.x, d.z) - angleTo(body, at))) < BOND.facing && d.y < -0.15
    const still = this.speed < BOND.still
    hud.arrow(near ? null : stage.onScreen(at))
    if (!near) hud.guide('천천히 다가가세요', `한 걸음 앞까지 · 따라올 확률 ${Math.round(this.chance * 100)}%`)
    else if (!facing) hud.guide('얼굴을 비춰 주세요', '')
    else if (!still) hud.guide('폰을 가만히 들고 있으세요', '움직이면 놀라요')
    else hud.guide('그대로…', `${this.done} / ${BOND.pulses}`)
    if (near && facing && still) this.held += dt
    else this.held = Math.max(0, this.held - dt * 1.5)
    if (this.held >= BOND.pulse) {
      this.held = 0
      this.done++
      play('beat', { ...at, y: 0.4 })
      effects.ring(at, 0xffa63d, 0.9 + this.done * 0.25)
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
      at.act = 'happy'
      play('bond'); play('chirp', { ...at, y: 0.4 })
      hud.call('마음을 열었다', '', 'good', 2)
      effects.burst({ x: at.x, y: 0.6, z: at.z }, { count: 60, colour: 0xffb04d, speed: 1.4, size: 0.06, life: 1.2, fall: 0.4 })
    } else {
      this.end = 'fled'
      at.act = 'dig'
      at.length = 1.5
      play('dig', at)
      effects.openHole(at)
      effects.dust(at, 40)
      hud.call('땅속으로 숨었다', '다음에는 확률이 더 올라가요', 'warn', 2)
    }
  }

  finish(dt) {
    this.wait += dt
    if (this.end === 'fled' && this.wait > 1.5) { this.beast.root.visible = false; this.game.effects.closeHole() }
    if (this.wait > 2.3 && !this.told) { this.told = true; this.game.bondOver(this.end) }
  }

  tap() { }
  dispose() { this.beast.dispose(); this.game.hud.hold(0); this.game.hud.guide(''); this.game.hud.arrow(null); this.game.hud.crosshair('off') }
}
