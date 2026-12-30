// Lids for painted eyes. The eyes are only a picture on the skin; over the places lids.js knows, lids are drawn in the colour of the
// skin around them, from above and below, meeting in a line that hangs down in sleep and arches up in joy.
import { Color, Vector2, Vector3 } from 'three'
import { clamp } from '../game/math.js'
import { LIDS } from '../game/lids.js'

export const LID_VARS = 'uniform vec3 eyeL, eyeR, lidTone; uniform vec2 eyeLr, eyeRr; uniform float shut, bow, frown; varying vec3 vRest;\n'
export const LID_CODE = `
  float lid = 0., lash = 0., orb = 0., spark = 0.; vec3 iris = vec3(0.);
  { bool one = distance(vRest.xy, eyeL.xy) < distance(vRest.xy, eyeR.xy); vec3 c = one ? eyeL : eyeR; vec2 r = one ? eyeLr : eyeRr, e = (vRest.xy - c.xy) / r;
    float d = length(e);
    if (d < 1.25 && vRest.z > c.z - 2.2 * max(r.x, r.y)) {
      float arc = sqrt(max(0., 1. - e.x * e.x)) * 1.16 + .02, line = bow * (1. - e.x * e.x), inner = clamp(.5 - e.x * sign(c.x) * .5, 0., 1.);
      float up = mix(arc, line, shut) - frown * inner * inner, low = mix(-arc, line, shut), some = smoothstep(0., .12, shut + frown);
      lid = max(smoothstep(-.05, .05, e.y - up), smoothstep(-.05, .05, low - e.y)) * (1. - smoothstep(1.08, 1.22, d)) * some;
      lash = (1. - smoothstep(.07, .16, abs(e.y - up))) * (1. - smoothstep(.96, 1.08, d)) * some;
      diffuseColor.rgb = mix(diffuseColor.rgb, lidTone * diffuse * (.98 - .22 * smoothstep(.55, 0., e.y - up)), lid);
      diffuseColor.rgb *= 1. - .82 * lash;
      #ifdef USE_MAP
        iris = sampledDiffuseColor.rgb;
        orb = (1. - smoothstep(.86, 1.06, d)) * (1. - max(lid, lash));
        spark = max(1. - smoothstep(.15, .24, distance(e * vec2(1., r.y / r.x), vec2(-.26, .36 * r.y / r.x))), .7 * (1. - smoothstep(.06, .12, distance(e, vec2(.3, -.36))))) * orb;
      #endif
    } }
`
// Lit like skin, the dark of an eye turns grey. It keeps its painted colour, deeper, takes only as much light as there is in the room, and always has a gleam in it.
export const EYE_CODE = `
  if (orb > 0.) {
    float day = clamp(dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.33)) / max(dot(diffuseColor.rgb, vec3(.33)), .02), .45, 1.05), pale = dot(iris, vec3(.3, .55, .15));
    vec3 deep = iris * mix(.42, 1., smoothstep(.02, .3, pale));
    outgoingLight = mix(outgoingLight, deep * day + vec3(1., .98, .94) * spark * max(.6, day) * (1. - smoothstep(.3, .6, pale)) + flash * .3, orb * (1. - dusk) * (1. - stony)); }
`

export class Gaze {
  constructor(id) {
    const at = LIDS[id]
    this.has = !!at
    const [x, y, z, rx, ry, X, Y, Z, RX, RY, tone] = at || [99, 99, 99, 1, 1, 99, 99, 99, 1, 1, 0]
    this.uniforms = { eyeL: { value: new Vector3(x, y, z) }, eyeLr: { value: new Vector2(rx, ry) }, eyeR: { value: new Vector3(X, Y, Z) }, eyeRr: { value: new Vector2(RX, RY) }, lidTone: { value: new Color(tone) }, shut: { value: 0 }, bow: { value: -0.45 }, frown: { value: 0 } }
    this.next = 1 + Math.random() * 3
    this.blink = 9
    this.wince = 0
  }

  hit() { this.wince = 0.16 }

  update(dt, s) {
    if (!this.has) return
    const u = this.uniforms, warns = ['warn', 'aim'].includes(s.phase)
    this.wince = Math.max(0, this.wince - dt)
    this.blink += dt
    if ((this.next -= dt) < 0) { this.blink = 0; this.next = Math.random() < 0.2 ? 0.28 : 1.8 + Math.random() * 3.6 } // now and then twice
    let shut = 0, bow = -0.45, frown = 0, quick = 14, blinks = true
    switch (s.act) {
      case 'sleep': shut = 1; quick = 3; break
      case 'down': shut = 0.62; quick = 5; break
      case 'stroked': shut = 1; bow = 0.42; quick = 8; break
      case 'happy': shut = Math.sin((s.t || 0) * 2.1) > -0.4 ? 1 : 0; bow = 0.42; break
      case 'sing': shut = 1; break
      case 'sit': shut = 0.12; break
      case 'stagger': shut = 0.42; break
      case 'hush': shut = s.phase === 'open' ? 0 : 1; break
      case 'still': shut = s.phase === 'stare' ? 0 : 1; blinks = false; quick = 24; if (s.phase === 'open') { shut = 0.3; blinks = true } break // while it looks nothing may move
      case 'creep': blinks = s.phase !== 'run'; frown = 0.4; break
      case 'gaze': case 'flash': blinks = false; break
      case 'mend': shut = 0.8; break
      case 'taunt': case 'charge': case 'slam': case 'leap': case 'dive': case 'rear': shut = 0.1; frown = 0.55; break
      default: if (warns) { shut = 0.08; frown = 0.5 }
    }
    if (s.phase === 'open' && s.act !== 'hush' && s.act !== 'still') { shut = Math.max(shut, 0.3); frown = 0 } // out of breath
    if (this.wince > 0) { shut = Math.max(shut, 0.9); quick = 40 }
    if (blinks && this.blink < 0.15) { shut = 1; quick = 34 } else if (this.blink < 0.4) quick = Math.max(quick, 20)
    const glide = 1 - Math.exp(-quick * dt)
    u.shut.value = clamp(u.shut.value + (shut - u.shut.value) * glide, 0, 1)
    if (u.shut.value < 0.15 || Math.abs(bow - u.bow.value) > 0.01) u.bow.value += (bow - u.bow.value) * glide
    u.frown.value += (frown - u.frown.value) * glide
  }
}
