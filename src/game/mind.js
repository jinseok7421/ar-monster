// What a monster learns about the player while they fight. It only learns where there was a choice:
// a sweep can only be ducked, so ducking is no habit. Four things can be read:
//   side  - always stepping out of a charge to the same side
//   look  - always turning the same way from the light
//   near  - always coming to its feet when the lightning is called (there it strikes next, and says so)
//   break - always stopping the same attack with the pet (`break:charge`, ...)
// Doing something else surprises it: it forgets, and has to learn anew.
export const MIND = {
  need: { side: 2, look: 2, near: 2, break: 1.5 },
  fade: 0.5, // an attack that was not stopped this time makes that habit weaker
  notice: 0.95, // seconds between the sign and the lane
  aside: 0.48, // how far beside the player the lane then runs: whoever stays where they are is safe
  turn: 0.62, // how far around the player it moves with its light
  move: 0.8, stay: 1.35, // seconds for moving, and for standing still afterwards
}

export class Mind {
  // keen: once is enough for it. knows: what it has seen of the player before this fight.
  // heard: what others saw and how often, below zero for the other way: may be too little yet to act on.
  constructor(on = true, { keen = false, knows = null, heard = null } = {}) {
    this.on = on
    this.keen = keen
    this.habits = {}
    for (const [habit, way] of Object.entries(knows || {})) if (Object.hasOwn(MIND.need, habit) && (way === 1 || way === -1)) this.habits[habit] = { way, n: MIND.need[habit] }
    for (const [habit, n] of Object.entries(Object(heard))) if (Object.hasOwn(MIND.need, habit.split(':')[0]) && Number.isFinite(n) && n) this.habits[habit] = { way: Math.sign(n), n: Math.min(MIND.need[habit.split(':')[0]], Math.abs(n)) }
    this.reads = 0 // how often it acted on what it had learned
    this.fooled = 0 // how often the player did something else then
    this.caught = null // the habit that cost a heart last
  }

  // The player did it again. `way`: 1 or -1.
  saw(habit, way = 1) {
    if (!this.on) return
    const h = this.habits[habit]
    this.habits[habit] = h && h.way === way ? { way, n: h.n + 1 } : { way, n: 1 }
  }

  missed(habit) {
    const h = this.habits[habit]
    if (h && (h.n -= MIND.fade) <= 0) delete this.habits[habit]
  }

  forget(habit) { delete this.habits[habit] }

  // Which way the player always goes, 0 if it cannot tell yet.
  knows(habit) {
    const h = this.habits[habit]
    return h && h.n >= (this.keen ? 1 : MIND.need[habit.split(':')[0]]) ? h.way : 0
  }

  // All of it and how often, with what the pet was used against.
  get tale() { return Object.fromEntries(Object.entries(this.habits).map(([k, h]) => [k, h.way * Math.min(h.n, MIND.need[k.split(':')[0]])])) }
  // What is worth telling the next one: which side, which way of looking, whether it comes near.
  get lore() { return Object.fromEntries(Object.entries(this.habits).filter(([k]) => !k.includes(':')).map(([k, h]) => [k, h.way])) }
}
