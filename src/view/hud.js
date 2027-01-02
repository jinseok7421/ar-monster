// Everything flat on the screen.
import { mayFlash } from './flash.js'
import { ICONS, SIGNS } from './icons.js'

const $ = (id) => document.getElementById(id)

export class Hud {
  constructor() {
    this.vessel(6)
    this.callTimer = 0
    this.markTimer = 0
    this.guided = ''
    this.keys()
    for (const [id, one] of [['taunt', 'gaze'], ['slam', 'ram']]) $(id).firstElementChild.insertAdjacentHTML('beforebegin', ICONS[one])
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
    $('call').classList.remove('on'); $('glad').replaceChildren()
    s.className = 'sheet' + (parts.solid ? ' solid' : '') + (parts.home ? ' home' : '') + (parts.warm ? ' warm' : '')
    const add = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; s.append(e); return e }
    // A picture that comes when it is drawn; its place is kept, so nothing jumps.
    const picture = (parent, one, cls) => { const i = document.createElement('img'); i.className = cls + (one.dark ? ' dark' : '') + (one.shape ? ' shape' : ''); i.alt = one.alt || ''; parent.append(i); if (one.soon) queueMicrotask(() => { // its face until the whole of it is drawn; after the rest of the page, so that nothing else moves
      if (i.classList.contains('on') || !i.isConnected) return
      const f = add('img', undefined, 'soon'); f.alt = ''; f.src = one.soon
      f.style.left = `${i.offsetLeft + i.offsetWidth / 2}px`; f.style.top = `${i.offsetTop + i.offsetHeight / 2}px`; i.away = f
    })
    one.into((url) => { i.src = url; i.classList.add('on'); i.away?.classList.add('gone') }, () => !i.isConnected, (canvas) => { // it moves: laid right over the still one
      const lie = () => { if (!i.isConnected) return canvas.remove(); for (const [k, v] of [['x', i.offsetLeft], ['y', i.offsetTop], ['w', i.offsetWidth], ['h', i.offsetHeight]]) canvas.style.setProperty(`--${k}`, `${v}px`) }
      canvas.className = 'living'; canvas.setAttribute('aria-hidden', 'true'); s.append(canvas); lie(); new ResizeObserver(lie).observe(i); i.classList.add('still')
    }) }
    if (parts.picture) picture(s, parts.picture, 'portrait')
    if (parts.emblem) { const [icon, tone] = parts.emblem, e = add('div', undefined, 'emblem'); e.setAttribute('aria-hidden', 'true'); e.style.setProperty('--tone', tone); e.innerHTML = ICONS[icon] }
    if (parts.medal) { // whoever came along, in a ring of the colour of its grade, and how well it was won
      const m = add('div', undefined, parts.medal.small ? 'medal small' : 'medal'), i = document.createElement('img'), t = document.createElement('b'), stars = document.createElement('span')
      i.src = parts.medal.src; i.alt = ''; t.textContent = parts.medal.text; m.style.setProperty('--tone', parts.medal.colour); m.append(i, t)
      if (parts.medal.stars) { stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', `별 셋 가운데 ${parts.medal.stars}개`); stars.innerHTML = [0, 1, 2].map((k) => `<svg viewBox="0 0 24 24" class="${k < parts.medal.stars ? 'on' : ''}" style="--i:${k}"><path d="M12 2.500l2.900 6 6.600.900-4.800 4.600 1.200 6.500L12 17.300 6.100 20.500l1.200-6.500L2.500 9.400l6.600-.900z"/></svg>`).join(''); m.append(stars) }
    }
    if (parts.photo) { const i = add('img', undefined, 'photo'); i.src = parts.photo.url; i.alt = parts.photo.alt }
    if (parts.chance !== undefined) add('div', parts.chance, 'chance')
    if (parts.logo) add('div', parts.logo, 'logo')
    if (parts.title) add('h1', parts.title)
    if (parts.big) add('p', parts.big, 'big')
    if (parts.text) add('p', parts.text)
    if (parts.grow) { // how far it is to its next shape
      const g = add('div', undefined, 'grow'), i = document.createElement('i'), t = document.createElement('span')
      g.style.setProperty('--k', parts.grow.k); t.textContent = parts.grow.text; g.append(i, t)
      if (parts.grow.next) { const n = document.createElement('img'), ring = document.createElement('em'); n.src = parts.grow.next; n.alt = ''; ring.append(n); g.classList.add('has'); g.append(ring) } // in the dark: who will that be?
    }
    if (parts.wish) { const w = add('div', undefined, 'wish'), t = document.createElement('b'), n = document.createElement('small'); t.textContent = parts.wish.text; n.textContent = parts.wish.note; w.append(n, t) }
    if (parts.input) { const i = add('input'); Object.assign(i, { type: 'text', enterKeyHint: 'done', maxLength: 10, value: parts.input.value, autocomplete: 'off' }); i.setAttribute('aria-label', parts.input.label); parts.input.ref(i) }
    if (parts.area) { const t = add('textarea'); Object.assign(t, { rows: 4, value: parts.area.value || '', readOnly: !!parts.area.value, spellcheck: false, placeholder: parts.area.hint || '' }); t.setAttribute('aria-label', parts.area.label); parts.area.ref?.(t) }
    if (parts.facts) { // a sentence goes below its name, not squeezed beside it
      const d = add('dl', undefined, 'facts')
      for (const [k, v] of parts.facts) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; if (String(v).length > 13) a.className = b.className = 'long'; d.append(a, b) }
    }
    if (parts.swatches) {
      const row = add('div', undefined, 'swatches')
      for (const c of parts.swatches) { const e = document.createElement('button'); e.id = c.id; e.className = c.on ? 'on' : ''; e.setAttribute('aria-label', c.label); e.setAttribute('aria-pressed', !!c.on); c.colours.forEach((v, i) => e.style.setProperty(`--c${i}`, `#${v.toString(16).padStart(6, '0')}`)); e.onclick = c.do; row.append(e) }
    }
    if (parts.goals) { // how far along each is: a bar that fills, a gold one when it is done
      const list = add('ul', undefined, 'goals')
      for (const g of parts.goals) {
        const e = document.createElement('li'), b = document.createElement('b'), t = document.createElement('span'), n = document.createElement('small'), bar = document.createElement('i')
        b.textContent = g.name; t.textContent = g.text; n.textContent = g.now >= g.of ? '해냈어요' : `${g.now} / ${g.of}`; bar.style.setProperty('--part', Math.min(1, g.now / g.of)); bar.setAttribute('aria-hidden', 'true')
        e.className = g.now >= g.of ? 'done' : ''; e.append(b, n, t, bar); list.append(e)
      }
    }
    if (parts.long) {
      const d = add('dl', undefined, 'long')
      for (const [k, v] of parts.long) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; if (String(v).length > 13) a.className = b.className = 'long'; d.append(a, b) }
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
        for (const [name, on] of c.marks) { const t = document.createElement('em'); t.textContent = name; if (on) t.className = 'on'; if (name !== '?') { t.setAttribute('role', 'img'); t.setAttribute('aria-label', `${name} 모습 ${on ? '모았어요' : '아직'}`) } m.append(t) }
        e.append(b, m); g.append(e)
      }
    }
    for (const c of parts.cards || []) {
      const e = add('button', undefined, 'card'), b = document.createElement('b'), t = document.createElement('span')
      b.textContent = c.title; t.textContent = c.text; if (c.on !== undefined) { e.classList.toggle('on', c.on); e.setAttribute('aria-pressed', c.on) } if (c.picture) { e.classList.add('faced'); picture(e, c.picture, 'face') } if (SIGNS[c.sign]) { const [icon, tone] = SIGNS[c.sign], k = document.createElement('i'); k.innerHTML = ICONS[icon]; e.style.setProperty('--tone', tone); e.classList.add('signed'); e.append(k) } e.append(b, t); e.onclick = () => c.do(e); if (c.id) e.id = c.id
    }
    let links = null, tiles = null, signs = null // small ones stand side by side, those with a picture in a row of their own
    for (const b of [...(parts.buttons || []), parts.extra].filter(Boolean)) {
      const e = document.createElement('button')
      if (b.sign) { // two to choose from, of one size, side by side
        const t = document.createElement('b'), n = document.createElement('small'); t.textContent = b.text; n.textContent = b.note; e.className = 'sign'; e.style.setProperty('--tone', b.colour); e.innerHTML = ICONS.hunt; e.append(t, n); if (b.heart) { const h = document.createElement('em'); h.textContent = '♥ 소원'; e.append(h) }
        ;(signs ||= add('div', undefined, 'signs')).append(e)
      } else if (b.tile) {
        const t = document.createElement('span'); t.textContent = b.text; e.className = 'tile' + (b.marked ? ' marked' : ''); e.innerHTML = ICONS[b.tile]; e.append(t)
        if (b.note) { const n = document.createElement('small'); n.textContent = b.note; e.append(n) }
        ;(tiles ||= add('div', undefined, 'tiles')).append(e)
      } else {
        e.className = b.quiet ? 'quiet' + (b.marked ? ' marked' : '') : 'go' + (b.plain ? ' plain' : '') + (b.icon ? ' drawn' : '')
        if (b.icon) { const t = document.createElement('span'); t.textContent = b.text; e.innerHTML = ICONS[b.icon]; e.append(t) } else e.textContent = b.text
        if (b.quiet) (links ||= add('div', undefined, 'links')).append(e); else { links = null; s.append(e) }
      }
      e.onclick = () => b.do(e); if (b.id) e.id = b.id
    }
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
  // A wish that came true: said in a place of its own, since the fight has much to say at that moment.
  glad(text) { const e = document.createElement('b'); e.textContent = text; $('glad').replaceChildren(e); e.onanimationend = () => e.remove() }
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
  // How much a hit took, rising from where it landed. Several at once are added up.
  pop(at, amount, kind) {
    if (this.mute || !at || at.behind || Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return
    const now = performance.now(), one = this.popped
    if (one && now - one.at < 90) { one.sum += amount; if (kind === 'core') one.e.className = 'pop core'; one.e.textContent = Math.max(1, Math.round(one.sum * 10)); return }
    this.pops ||= Array.from({ length: 6 }, () => { const e = document.createElement('div'); e.className = 'pop'; e.setAttribute('aria-hidden', 'true'); $('hud').append(e); return e })
    const e = this.pops[this.turn = ((this.turn ?? -1) + 1) % 6], x = (at.x * 0.5 + 0.5) * innerWidth + [0, -66, 66, -36, 36, 0][this.turn] + (Math.random() - 0.5) * 12, y = (0.5 - at.y * 0.5) * innerHeight - 16 - [0, 10, 10, 42, 42, 74][this.turn] // side by side: laid over each other nothing could be read
    e.className = `pop ${kind}`; e.textContent = Math.max(1, Math.round(amount * 10)); this.popped = { e, at: now, sum: amount }
    const big = this.calm ? 1 : 1.5, to = `translate(${x}px,${y}px) translate(-50%,-50%)`
    e.getAnimations?.().forEach((a) => a.cancel())
    e.animate?.([{ transform: `${to} scale(${big})`, opacity: 1 }, { transform: `${to} scale(1)`, opacity: 1, offset: 0.2 }, { transform: `${to} translateY(-46px) scale(.9)`, opacity: 0 }], { duration: 750, easing: 'ease-out' })
  }
  // A heart, a z: something small that rises from the pet and is gone.
  float(at, sign, kind, wait = 0) {
    if (!at || at.behind || Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return
    const e = document.createElement('div'), x = (at.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 70, y = (0.5 - at.y * 0.5) * innerHeight, side = (Math.random() - 0.5) * 50
    if (!e.animate) return
    e.className = `pop ${kind}`; e.textContent = sign; e.setAttribute('aria-hidden', 'true'); $('hud').append(e)
    const at0 = `translate(${x}px,${y}px) translate(-50%,-50%)`, way = this.calm ? 30 : 90
    e.animate([{ transform: `${at0} scale(.3)`, opacity: 0 }, { transform: `${at0} translate(${side * 0.3}px,${-way * 0.25}px) scale(1.1)`, opacity: 1, offset: 0.2 }, { transform: `${at0} translate(${side}px,${-way}px) scale(.9)`, opacity: 0 }], { duration: 1500, delay: wait * 1000, fill: 'backwards', easing: 'ease-out' }).onfinish = () => e.remove()
  }
  // Name and mood of the pet while the two rest.
  mood(name, n, tie = '') {
    const m = $('mood')
    m.hidden = name === null
    if (name === null) return
    m.firstElementChild.textContent = name; m.children[1].textContent = tie ? `${tie} · 기분` : '기분'
    m.lastElementChild.replaceChildren(...[0, 1, 2].map((k) => { const i = document.createElement('i'); if (k < n) i.className = 'on'; return i }))
    m.lastElementChild.setAttribute('aria-label', `기분 ${n} / 3`)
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
    $('bar').classList.toggle('many', (list?.length || 0) > 4)
    $('bar').classList.toggle('three', !!list?.some((b) => b.id === 'strike')) // their words grow while one walks: always one line
    $('bar').replaceChildren(...(list || []).map((b) => { const e = document.createElement('button'); if (b.icon) { const t = document.createElement('span'); t.textContent = b.text; e.innerHTML = ICONS[b.icon]; e.append(t) } else e.textContent = b.text; e.onclick = () => b.do(e); if (b.main) e.className = 'main'; if (b.off) e.disabled = true; if (b.id) e.id = b.id; return e }))
  }
  waiting(on) { $('waiting').hidden = !on }
  lost(on, resting = false) {
    $('lostPlace').hidden = !on
    if (on) $('lostPlace').lastElementChild.textContent = resting ? '다시 설 자리에 서서 화면을 누르면 이어져요' : '바닥을 비추고 천천히 움직이면 이어져요'
  }
}
