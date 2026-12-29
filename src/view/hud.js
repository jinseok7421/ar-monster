// Everything flat on the screen.
import { mayFlash } from './flash.js'

const $ = (id) => document.getElementById(id)

export class Hud {
  constructor() {
    this.vessel(6)
    this.callTimer = 0
    this.markTimer = 0
    this.guided = ''
    this.keys()
  }

  // An iPhone lays its keyboard over the page without telling the layout. While something is typed the sheet keeps to
  // what can be seen, and afterwards the page goes back to where it was: the phone sometimes leaves it pushed up.
  keys() {
    const s = $('sheet'), see = globalThis.visualViewport
    if (!see) return
    const typing = () => { const a = document.activeElement; return s.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !a.readOnly ? a : null }
    const fit = (e) => {
      const field = typing(), under = $('hud').parentElement.clientHeight - see.height - see.offsetTop, on = !!field && see.height < $('hud').parentElement.clientHeight - 80
      s.style.top = on ? `${Math.max(0, see.offsetTop)}px` : ''
      s.style.bottom = on ? `${Math.max(0, under)}px` : ''
      if (on && e?.type !== 'scroll') field.scrollIntoView({ block: 'nearest' })
    }
    see.addEventListener('resize', fit)
    see.addEventListener('scroll', fit)
    s.addEventListener('focusin', fit)
    s.addEventListener('focusout', () => setTimeout(() => { if (!typing()) { fit(); window.scrollTo(0, 0) } }, 60))
    s.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.target.tagName === 'INPUT') e.target.blur() })
  }

  show(on) { $('hud').hidden = !on }
  soften(on) { this.calm = on; $('hud').classList.toggle('calm', on) }

  // ---- sheets --------------------------------------------------------------
  // parts: {picture, title, text, big, facts, html, small, buttons: [{text, do, plain, quiet}]}
  sheet(parts) {
    const s = $('sheet'), stood = parts?.keep ? s.scrollTop : 0 // a list that only changed its marks stays where it was
    s.replaceChildren()
    s.hidden = !parts
    if (!parts) return s
    $('call').classList.remove('on')
    s.className = 'sheet' + (parts.solid ? ' solid' : '')
    const add = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; s.append(e); return e }
    // A picture that comes when it is drawn; its place is kept, so nothing jumps.
    const picture = (parent, one, cls) => { const i = document.createElement('img'); i.className = cls + (one.dark ? ' dark' : ''); i.alt = one.alt || ''; parent.append(i); one.into((url) => { i.src = url; i.classList.add('on') }, () => !i.isConnected) }
    if (parts.picture) picture(s, parts.picture, 'portrait')
    if (parts.photo) { const i = add('img', undefined, 'photo'); i.src = parts.photo.url; i.alt = parts.photo.alt }
    if (parts.chance !== undefined) add('div', parts.chance, 'chance')
    if (parts.title) add('h1', parts.title)
    if (parts.big) add('p', parts.big, 'big')
    if (parts.text) add('p', parts.text)
    if (parts.input) { const i = add('input'); Object.assign(i, { type: 'text', enterKeyHint: 'done', maxLength: 10, value: parts.input.value, autocomplete: 'off' }); i.setAttribute('aria-label', parts.input.label); parts.input.ref(i) }
    if (parts.area) { const t = add('textarea'); Object.assign(t, { rows: 4, value: parts.area.value || '', readOnly: !!parts.area.value, spellcheck: false, placeholder: parts.area.hint || '' }); t.setAttribute('aria-label', parts.area.label); parts.area.ref?.(t) }
    if (parts.facts) {
      const d = add('dl', undefined, 'facts')
      for (const [k, v] of parts.facts) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b) }
    }
    if (parts.swatches) {
      const row = add('div', undefined, 'swatches')
      for (const c of parts.swatches) { const e = document.createElement('button'); e.id = c.id; e.className = c.on ? 'on' : ''; e.setAttribute('aria-label', c.label); e.setAttribute('aria-pressed', !!c.on); c.colours.forEach((v, i) => e.style.setProperty(`--c${i}`, `#${v.toString(16).padStart(6, '0')}`)); e.onclick = c.do; row.append(e) }
    }
    if (parts.long) {
      const d = add('dl', undefined, 'long')
      for (const [k, v] of parts.long) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b) }
    }
    if (parts.tabs) {
      const row = add('div', undefined, 'tabs')
      for (const t of parts.tabs) { const e = document.createElement('button'); e.id = t.id; e.textContent = t.text; e.className = t.on ? 'on' : ''; e.setAttribute('aria-pressed', !!t.on); if (t.colour) e.style.setProperty('--tone', t.colour); e.onclick = t.do; row.append(e) }
    }
    if (parts.grid) {
      const g = add('div', undefined, 'grid')
      for (const c of parts.grid) {
        const e = document.createElement('button'), b = document.createElement('b'), m = document.createElement('span')
        e.className = c.dim ? 'cell dim' : 'cell'; e.id = c.id; e.disabled = !c.do; e.onclick = c.do || null
        if (c.picture) picture(e, c.picture, 'shot'); else { const q = document.createElement('i'); q.className = 'shot on'; q.textContent = '?'; e.append(q) }
        b.textContent = c.title
        if (c.tag) { const t = document.createElement('small'); t.textContent = c.tag[0]; e.style.setProperty('--tone', c.tag[1]); e.classList.add('toned'); e.append(t) }
        for (const [name, on] of c.marks) { const t = document.createElement('em'); t.textContent = name; if (on) t.className = 'on'; if (name !== '?') { t.setAttribute('role', 'img'); t.setAttribute('aria-label', `${name} 자람 ${on ? '모았어요' : '아직'}`) } m.append(t) }
        e.append(b, m); g.append(e)
      }
    }
    for (const c of parts.cards || []) {
      const e = add('button', undefined, 'card'), b = document.createElement('b'), t = document.createElement('span')
      b.textContent = c.title; t.textContent = c.text; if (c.on !== undefined) { e.classList.toggle('on', c.on); e.setAttribute('aria-pressed', c.on) } if (c.picture) { e.classList.add('faced'); picture(e, c.picture, 'face') } e.append(b, t); e.onclick = () => c.do(e); if (c.id) e.id = c.id
    }
    let links = null // small ones stand side by side
    for (const b of [...(parts.buttons || []), parts.extra].filter(Boolean)) { const e = add('button', b.text, b.quiet ? 'quiet' + (b.marked ? ' marked' : '') : 'go' + (b.plain ? ' plain' : '')); if (b.quiet) (links ||= add('div', undefined, 'links')).append(e); else links = null; e.onclick = () => b.do(e); if (b.id) e.id = b.id }
    if (parts.small) add('small', parts.small)
    s.scrollTop = stood
    // The second half of a double tap must not choose something on a page nobody has read yet.
    s.classList.add('fresh')
    clearTimeout(this.freshTimer)
    this.freshTimer = setTimeout(() => s.classList.remove('fresh'), 350)
    return s
  }

  // ---- words on the screen -------------------------------------------------
  // mute: a vow of the deep gates. Nobody says what to do; the signs in the room are still there.
  call(text, sub = '', tone = '', seconds = 1.1) {
    if (this.mute) { if (tone === 'warn' || tone === 'read') return; sub = tone.includes('told') ? sub : '' }
    const c = $('call')
    c.className = 'on ' + tone
    c.firstElementChild.textContent = text
    c.lastElementChild.textContent = sub
    this.callTimer = seconds
  }
  // The ring round the aim: one piece for every shot it can hold.
  vessel(n) {
    if (this.energyArcs?.length === n) return
    const gap = 0.16
    $('energy').replaceChildren(...(this.energyArcs = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 6.283 - 1.571 + gap / 2, b = ((i + 1) / n) * 6.283 - 1.571 - gap / 2
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      p.setAttribute('d', `M${Math.cos(a) * 26} ${Math.sin(a) * 26}A26 26 0 0 1 ${Math.cos(b) * 26} ${Math.sin(b) * 26}`)
      return p
    })))
  }
  // A word left over from the last shot must not speak against what is asked now.
  unmark() { const m = $('mark'); if (m.textContent) m.textContent = '' }
  mark(text, colour = '#fff') { if (this.mute && text === '지금!') return; const m = $('mark'); m.textContent = text; m.style.color = colour; m.classList.add('on'); this.markTimer = 0.5 }
  guide(title, text = '') {
    if (this.mute) title = text = ''
    if (this.guided === title + text) return
    this.guided = title + text
    const g = $('guide')
    g.classList.toggle('on', !!title)
    if (title) { g.firstElementChild.textContent = title; g.lastElementChild.textContent = text }
  }
  update(dt) {
    if (this.callTimer > 0 && (this.callTimer -= dt) <= 0) $('call').classList.remove('on')
    if (this.markTimer > 0 && (this.markTimer -= dt) <= 0) $('mark').classList.remove('on')
  }

  // ---- fight ---------------------------------------------------------------
  fight(on, { name = '', pet = null } = {}) {
    for (const id of ['foe', 'hearts', 'pause']) $(id).hidden = !on
    for (const id of ['taunt', 'slam']) $(id).hidden = !(on && pet)
    $('foeName').textContent = name
    if (pet) { $('taunt').lastElementChild.textContent = pet[0][1]; $('slam').lastElementChild.textContent = pet[1][1] }
    $('hud').classList.remove('slow')
    $('guide').classList.toggle('above', on) // clear of the two round buttons
    this.crosshair(on ? 'fight' : 'off')
    if (!on) { this.arrow(null); this.guide(''); this.duck(null); this.tilt(null) }
  }
  crosshair(kind) { $('aim').style.display = kind === 'off' ? 'none' : ''; $('aim').classList.toggle('quiet', kind !== 'fight') }
  weapon(spell) { $('aim').dataset.spell = spell }
  hold(k) { $('hold').style.strokeDasharray = `${Math.round(k * 100)} 100`; $('hold').style.opacity = k > 0 ? 1 : 0 }
  state(f) {
    const left = f.foe.hp / f.foe.hpMax
    $('foeFill').style.transform = $('foeTrail').style.transform = `scaleX(${left})`
    for (const e of $('plates').children) e.style.setProperty('--left', Math.max(0, f.foe.plates[e.dataset.plate] / f.plateMax))
    this.vessel(f.energyMax)
    this.energyArcs.forEach((p, i) => p.classList.toggle('full', i < f.energy))
    $('aim').classList.toggle('strong', f.focus > 0)
    $('aim').classList.toggle('hot', f.heat > 0)
    $('hud').classList.toggle('slow', f.slow > 0)
    const h = $('hearts')
    if (h.children.length !== f.heartsMax) h.replaceChildren(...Array.from({ length: f.heartsMax }, () => document.createElement('i')))
    ;[...h.children].forEach((e, i) => e.classList.toggle('gone', i >= f.hearts))
    if (f.pet) for (const [id, wait, every] of [['taunt', f.pet.tauntWait, f.pet.tauntEvery || 13], ['slam', f.pet.slamWait, f.pet.slamEvery || 11]]) {
      $(id).style.setProperty('--wait', Math.min(1, wait / every)); $(id).classList.toggle('wait', wait > 0 || f.pet.act !== 'follow')
    }
  }
  // k: how much of the needed crouch is done; null hides it. up: lift the phone instead
  duck(k, up = false) {
    const d = $('duck')
    d.hidden = k === null
    if (k === null) return
    d.classList.toggle('up', up)
    d.style.setProperty('--y', `${Math.min(1.55, k) * 110}px`)
    d.classList.toggle('safe', k >= 1)
  }
  // A line that stands still on the screen: the blade must come to lie along it. right: it does.
  tilt(right) { const t = $('tilt'); t.hidden = right === null; t.classList.toggle('safe', !!right) }
  // The burst of light: blinding to whoever looked, a glint to the others.
  // calm: for eyes that do not bear flashes it comes up slowly and stays a pale veil.
  white(strength) { if (!mayFlash()) return; const w = $('white'); if (this.calm) { w.style.transition = 'opacity .35s'; w.style.opacity = strength * 0.4; clearTimeout(this.whiteTimer); this.whiteTimer = setTimeout(() => { w.style.transition = 'opacity .9s'; w.style.opacity = 0 }, 380); return } w.style.transition = 'none'; w.style.opacity = strength; requestAnimationFrame(() => requestAnimationFrame(() => { w.style.transition = `opacity ${0.4 + strength}s`; w.style.opacity = 0 })) }
  hurt() { if (!mayFlash()) return; const v = $('veil'); v.classList.add('now'); requestAnimationFrame(() => requestAnimationFrame(() => v.classList.remove('now'))) }

  // Points towards something out of view. at: result of Stage.onScreen
  arrow(at, danger = false) {
    const a = $('arrow')
    a.hidden = !at || at.inside
    if (a.hidden) return
    let x = at.x, y = at.y
    if (at.behind) { x = -x; y = -Math.abs(y) - 0.2 }
    const n = Math.max(Math.abs(x), Math.abs(y)) || 1
    x /= n; y /= n
    const w = innerWidth / 2 - 46, h = Math.max(44, innerHeight / 2 - 150)
    a.classList.toggle('danger', danger)
    a.style.transform = `translate(${x * w}px, ${-y * h}px) rotate(${Math.atan2(x * w, y * h)}rad)`
  }

  // One of the two pet buttons asks to be pressed.
  beckon(id) { for (const one of ['taunt', 'slam']) $(one).classList.toggle('now', one === id) }

  buttons(list) {
    $('bar').replaceChildren(...(list || []).map((b) => { const e = document.createElement('button'); e.textContent = b.text; e.onclick = () => b.do(e); if (b.main) e.className = 'main'; if (b.off) e.disabled = true; if (b.id) e.id = b.id; return e }))
  }
  waiting(on) { $('waiting').hidden = !on }
  lost(on, resting = false) {
    $('lostPlace').hidden = !on
    if (on) $('lostPlace').lastElementChild.textContent = resting ? '다시 설 자리에 서서 화면을 누르면 이어져요' : '바닥을 비추고 천천히 움직이면 이어져요'
  }
}
