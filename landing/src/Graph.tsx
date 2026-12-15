import { useEffect, useRef, type ReactNode } from 'react'
import { PauseButton } from './ui'
import { clamp01, springEase, useScene, type Scene } from './scene'
import './styles/graph.css'

// The company's context as a slowly turning cloud of points. Four short
// stories play in turn, nine seconds each: an agent walks a blue trail to the
// thing it works on, the camera turns towards it and leans in, what it looks
// up lights up around it, and, when it writes something, a new point appears
// that waits for a person and then turns green.

type V3 = { x: number; y: number; z: number }
type Kind = 'ring' | 'faint' | 'dot' | 'focus'
type WebNode = V3 & { r: number; kind: Kind }
type Tone = 'green' | 'red'
type Logo = 'claude' | 'chatgpt' | 'own'

type Story = {
  focus: V3
  badge: string
  agent: { name: string; logo: Logo }
  task: string
  answer?: string
  marks: { text: string; tone?: Tone }[]
  writes?: { title: string; waiting: string; done: string }
}

const STORIES: Story[] = [
  {
    focus: { x: -0.44, y: -0.1, z: 0.36 },
    badge: 'Kvitto · 2340 kr',
    agent: { name: 'Claude', logo: 'claude' },
    task: 'Bokför kvittot från WhatsApp',
    marks: [{ text: 'Bankrad 3 nov', tone: 'green' }, { text: 'Konto 5410' }, { text: 'Moms 25 %' }],
    writes: { title: 'Förslag V-1043', waiting: 'Väntar på er', done: 'Godkänt' },
  },
  {
    focus: { x: 0.48, y: -0.38, z: -0.24 },
    badge: 'Leverantör · Molnhallen AB',
    agent: { name: 'ChatGPT', logo: 'chatgpt' },
    task: 'Vad lägger vi på servrar?',
    answer: '1240 kr per månad, enligt avtalet.',
    marks: [{ text: '12 fakturor i år' }, { text: 'Löper tills vidare' }, { text: 'Konto 6540' }],
  },
  {
    focus: { x: -0.32, y: 0.4, z: -0.34 },
    badge: 'Bankrad −12,400 kr',
    agent: { name: 'Inbyggd agent', logo: 'own' },
    task: 'Stäm av banken',
    answer: '6 stämmer, 1 att titta på.',
    marks: [{ text: 'Faktura 2045 · stämmer', tone: 'green' }, { text: 'Leverantörsskulder · titta på', tone: 'red' }, { text: 'Verifikat V-1107' }],
  },
  {
    focus: { x: 0.42, y: 0.32, z: 0.38 },
    badge: 'Att betala · 2 fakturor',
    agent: { name: 'Claude', logo: 'claude' },
    task: 'Betala leverantörsfakturorna',
    marks: [{ text: 'Serverhyra · attesterad' }, { text: 'Lokalhyra · attesterad' }, { text: 'Företagskonto 1930' }],
    writes: { title: 'Betalning 19,240 kr', waiting: 'Väntar på BankID', done: 'Signerad' },
  },
]

// The beats of one story, in milliseconds from its start.
const STORY_MS = 9000
const LOOP_MS = STORY_MS * STORIES.length
const MARKS_AT = 3100 // lines out to what the agent looks up, 230 ms apart
const WRITE_AT = 4700 // the new point and its label
const DONE_AT = 6200 // a person approves it
const FADE_AT = 7900 // everything of this story fades

const BLUE = '#2563eb'
const BLUE_RGB = '37, 99, 235'
const TONE: Record<Tone, string> = { green: '#1f8a4c', red: '#d23c32' }

/** Springy 0..1 from `start` over `ms` (the same curve as the rest of the site). */
const beat = (t: number, start: number, ms = 450) => springEase((t - start) / ms)
const smooth = (v: number) => {
  const c = clamp01(v)
  return c * c * (3 - 2 * c)
}

/* ---------- The cloud, built once ---------- */

function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const gap = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const unit = (v: V3) => {
  const l = Math.hypot(v.x, v.y, v.z) || 1
  return { x: v.x / l, y: v.y / l, z: v.z / l }
}
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z

/** A walk through the cloud: node indexes plus the distance covered at each. */
type Walk = { nodes: number[]; at: number[]; length: number }

function walkOf(points: V3[], nodes: number[]): Walk {
  const at = [0]
  for (let i = 1; i < nodes.length; i++) at.push(at[i - 1] + gap(points[nodes[i - 1]], points[nodes[i]]))
  return { nodes, at, length: at[at.length - 1] || 1 }
}

function pointOn(points: V3[], w: Walk, f: number): V3 {
  const d = clamp01(f) * w.length
  let i = 1
  while (i < w.at.length - 1 && w.at[i] < d) i++
  const a = points[w.nodes[i - 1]]
  const b = points[w.nodes[i]] ?? a
  const k = clamp01((d - w.at[i - 1]) / (w.at[i] - w.at[i - 1] || 1))
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }
}

function buildCloud() {
  const rand = random(20261210)
  const loose: WebNode[] = []
  for (let tries = 0; loose.length < 92 && tries < 6000; tries++) {
    const p = { x: (rand() * 2 - 1) * 1.15, y: (rand() * 2 - 1) * 0.82, z: rand() * 2 - 1 }
    if ((p.x / 1.15) ** 2 + (p.y / 0.82) ** 2 + p.z ** 2 > 1) continue
    if (loose.some((n) => gap(n, p) < 0.19)) continue
    const roll = rand()
    const kind: Kind = roll < 0.22 ? 'ring' : roll < 0.36 ? 'faint' : 'dot'
    loose.push({ ...p, kind, r: kind === 'faint' ? 1.8 : 2.2 + 1.8 * rand() })
  }
  // Room around each story's point, then the points themselves.
  const nodes = loose.filter((n) => STORIES.every((s) => gap(n, s.focus) > 0.17))
  const focus = STORIES.map((s) => nodes.push({ ...s.focus, r: 4.2, kind: 'focus' }) - 1)

  // Every point is joined to its three nearest.
  const seen = new Set<string>()
  nodes.forEach((n, i) => {
    nodes
      .map((m, j) => ({ j, d: gap(n, m) }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .forEach(({ j }) => seen.add(i < j ? `${i}-${j}` : `${j}-${i}`))
  })
  const edges = Array.from(seen, (k) => k.split('-').map(Number) as [number, number])
  const next: number[][] = nodes.map(() => [])
  edges.forEach(([a, b]) => {
    next[a].push(b)
    next[b].push(a)
  })

  // What each story looks up: points at a middling distance, spread out in direction.
  const taken = new Set(focus)
  const marks = STORIES.map((s, si) => {
    const home = nodes[focus[si]]
    const options = nodes
      .map((n, j) => ({ j, d: gap(n, home), dir: unit({ x: n.x - home.x, y: n.y - home.y, z: n.z - home.z }) }))
      .filter((o) => o.d > 0.3 && o.d < 0.72 && !taken.has(o.j) && nodes[o.j].kind !== 'faint')
    const picked: typeof options = []
    s.marks.forEach(() => {
      let best: (typeof options)[number] | null = null
      let bestScore = -Infinity
      for (const o of options) {
        if (picked.includes(o)) continue
        const spread = picked.length ? Math.min(...picked.map((p) => 1 - dot(p.dir, o.dir))) : 1
        const score = 2 * spread - Math.abs(o.d - 0.48)
        if (score > bestScore) {
          bestScore = score
          best = o
        }
      }
      if (best) picked.push(best)
    })
    picked.forEach((p) => taken.add(p.j))
    return picked.map((p) => p.j)
  })

  // The agent's trail: from a point four to seven steps away, the shortest way in.
  const trails = STORIES.map((_, si) => {
    const start = focus[si]
    const cost = nodes.map(() => Infinity)
    const prev = nodes.map(() => -1)
    const hops = nodes.map(() => 0)
    const done = nodes.map(() => false)
    cost[start] = 0
    for (;;) {
      let u = -1
      cost.forEach((c, i) => {
        if (!done[i] && c < Infinity && (u < 0 || c < cost[u])) u = i
      })
      if (u < 0) break
      done[u] = true
      for (const v of next[u]) {
        const c = cost[u] + gap(nodes[u], nodes[v])
        if (c < cost[v]) {
          cost[v] = c
          prev[v] = u
          hops[v] = hops[u] + 1
        }
      }
    }
    let far = -1
    nodes.forEach((n, i) => {
      if (hops[i] >= 4 && hops[i] <= 7 && cost[i] < Infinity && (far < 0 || gap(n, nodes[start]) > gap(nodes[far], nodes[start]))) far = i
    })
    const path: number[] = []
    for (let i = far; i >= 0; i = prev[i]) path.push(i)
    return walkOf(nodes, path.length >= 2 ? path : [start, start])
  })

  // Where a written thing appears: beside the story's point, a little above it.
  const written = STORIES.map((s) => {
    if (!s.writes) return null
    const out = unit({ x: s.focus.x, y: 0, z: s.focus.z })
    const side = { x: out.z, y: 0, z: -out.x }
    return { x: s.focus.x + 0.3 * side.x, y: s.focus.y - 0.2, z: s.focus.z + 0.3 * side.z }
  })

  // Small blue packets that wander along the lines all the time.
  const wander = random(4471)
  const packets = Array.from({ length: 7 }, () => {
    let at = Math.floor(wander() * nodes.length)
    let from = -1
    const path = [at]
    for (let k = 0; k < 24; k++) {
      const ways = next[at].filter((v) => v !== from)
      const pick = ways.length ? ways : next[at]
      if (!pick.length) break
      from = at
      at = pick[Math.floor(wander() * pick.length)]
      path.push(at)
    }
    return { walk: walkOf(nodes, path.concat(path.slice(0, -1).reverse())), phase: wander() }
  })

  return { nodes, edges, focus, marks, trails, written, packets }
}

const CLOUD = buildCloud()

/* ---------- Looking at it ---------- */

type Camera = { yaw: number; pitch: number; c: V3; f: number; w: number; h: number }
type Seen = { x: number; y: number; s: number; z: number }

function look(p: V3, cam: Camera): Seen {
  const x = p.x - cam.c.x
  const y = p.y - cam.c.y
  const z = p.z - cam.c.z
  const cy = Math.cos(cam.yaw)
  const sy = Math.sin(cam.yaw)
  const across = x * cy + z * sy
  const deep = -x * sy + z * cy
  const cp = Math.cos(cam.pitch)
  const sp = Math.sin(cam.pitch)
  const near = y * sp + deep * cp
  const s = cam.f / (3.4 - near)
  return { x: cam.w / 2 + across * s, y: cam.h / 2 + (y * cp - deep * sp) * s, s, z: near }
}

/** 0 at the back of the cloud, 1 at the front. */
const depth = (z: number) => clamp01((z + 1.15) / 2.3)

type State = {
  frame: HTMLElement
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  dpr: number
  narrow: boolean
  drag: { yaw: number }
  agents: HTMLElement[]
  marks: HTMLElement[][]
  written: (HTMLElement | null)[]
  badge: HTMLElement
  badgeText: HTMLElement
  shownStory: number
}

const byKey = (root: Element, k: string) => root.querySelector(`[data-k="${k}"]`) as HTMLElement

function fade(el: HTMLElement | null, v: number) {
  if (!el) return
  const s = v.toFixed(3)
  if (el.style.opacity !== s) el.style.opacity = s
}
function place(el: HTMLElement, x: number, y: number) {
  const t = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
  if (el.style.transform !== t) el.style.transform = t
}
function flag(el: HTMLElement, key: string, v: string) {
  if (el.dataset[key] !== v) el.dataset[key] = v
}

const DRAGS = new WeakMap<HTMLElement, { yaw: number }>()

const SCENE: Scene<State> = {
  length: LOOP_MS,
  still: DONE_AT + 600,
  prepare: (root) => {
    const canvas = byKey(root, 'canvas') as unknown as HTMLCanvasElement
    return {
      frame: root,
      canvas,
      ctx: canvas.getContext('2d') as CanvasRenderingContext2D,
      w: 0,
      h: 0,
      dpr: 1,
      narrow: false,
      drag: DRAGS.get(root) ?? { yaw: 0 },
      agents: STORIES.map((_, i) => byKey(root, `agent${i}`)),
      marks: STORIES.map((s, i) => s.marks.map((_, j) => byKey(root, `m${i}-${j}`))),
      written: STORIES.map((s, i) => (s.writes ? byKey(root, `w${i}`) : null)),
      badge: byKey(root, 'badge'),
      badgeText: byKey(root, 'badgeText'),
      shownStory: -1,
    }
  },
  measure: (s) => {
    const box = s.canvas.getBoundingClientRect()
    s.dpr = Math.min(2, window.devicePixelRatio || 1)
    s.w = box.width
    s.h = box.height
    s.canvas.width = Math.round(box.width * s.dpr)
    s.canvas.height = Math.round(box.height * s.dpr)
    s.narrow = box.width < 520
  },
  draw: (s, t) => {
    const { ctx } = s
    if (!s.w) return
    const n = Math.floor(t / STORY_MS) % STORIES.length
    const e = t - n * STORY_MS
    const story = STORIES[n]
    const trail = CLOUD.trails[n]
    const alive = 1 - beat(e, FADE_AT, 600)
    const lean = beat(e, 2100, 1400) * (1 - beat(e, FADE_AT, 1000))

    // The camera turns once around per loop and swings to face each story.
    const spin = (t / LOOP_MS) * Math.PI * 2
    let face = Math.atan2(-story.focus.x, story.focus.z)
    const spinThen = ((n * STORY_MS + 2800) / LOOP_MS) * Math.PI * 2
    face += 2 * Math.PI * Math.round((spinThen - face) / (2 * Math.PI))
    const unitSize = 0.4 * Math.min(s.w, s.h)
    const cam: Camera = {
      yaw: spin + (face - spin) * lean + s.drag.yaw,
      pitch: -0.34 + 0.2 * lean,
      c: { x: 0.8 * story.focus.x * lean, y: 0.8 * story.focus.y * lean, z: 0.8 * story.focus.z * lean },
      f: unitSize * 3.4 * (1 + 0.55 * lean),
      w: s.w,
      h: s.h,
    }
    const at = CLOUD.nodes.map((p) => look(p, cam))

    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0)
    ctx.clearRect(0, 0, s.w, s.h)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    // Lines between points, fainter at the back.
    ctx.lineWidth = 1
    for (const [a, b] of CLOUD.edges) {
      const d = (depth(at[a].z) + depth(at[b].z)) / 2
      ctx.strokeStyle = `rgba(26, 20, 16, ${(0.035 + 0.13 * d).toFixed(3)})`
      ctx.beginPath()
      ctx.moveTo(at[a].x, at[a].y)
      ctx.lineTo(at[b].x, at[b].y)
      ctx.stroke()
    }

    // Packets wandering along the lines.
    for (const p of CLOUD.packets) {
      const q = look(pointOn(CLOUD.nodes, p.walk, (t / LOOP_MS + p.phase) % 1), cam)
      const d = depth(q.z)
      ctx.fillStyle = `rgba(${BLUE_RGB}, ${(0.12 + 0.3 * d).toFixed(3)})`
      ctx.beginPath()
      ctx.arc(q.x, q.y, 1.6 + 1.2 * d, 0, Math.PI * 2)
      ctx.fill()
    }

    // The agent's blue trail, drawn up to where it has got to.
    const walked = smooth((e - 700) / 2100)
    const head = look(pointOn(CLOUD.nodes, trail, walked), cam)
    if (walked > 0.001 && alive > 0.001) {
      ctx.save()
      ctx.globalAlpha = alive
      ctx.shadowColor = `rgba(${BLUE_RGB}, 0.55)`
      ctx.shadowBlur = 10
      ctx.strokeStyle = BLUE
      ctx.lineWidth = 2.2
      ctx.beginPath()
      const first = at[trail.nodes[0]]
      ctx.moveTo(first.x, first.y)
      const reach = walked * trail.length
      for (let i = 1; i < trail.nodes.length; i++) {
        if (trail.at[i] <= reach) {
          const p = at[trail.nodes[i]]
          ctx.lineTo(p.x, p.y)
        } else {
          ctx.lineTo(head.x, head.y)
          break
        }
      }
      ctx.stroke()
      ctx.restore()
    }

    // Lines out to what the agent looks up.
    const home = at[CLOUD.focus[n]]
    const marks = CLOUD.marks[n]
    marks.forEach((j, k) => {
      const grow = beat(e, MARKS_AT + 230 * k, 650)
      if (grow < 0.001 || alive < 0.001) return
      const to = at[j]
      const x = home.x + (to.x - home.x) * grow
      const y = home.y + (to.y - home.y) * grow
      const tone = story.marks[k]?.tone
      ctx.save()
      ctx.globalAlpha = alive
      ctx.strokeStyle = tone ? TONE[tone] : 'rgba(26, 20, 16, 0.85)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(home.x, home.y)
      ctx.lineTo(x, y)
      ctx.stroke()
      if (grow < 0.985) {
        ctx.fillStyle = BLUE
        ctx.beginPath()
        ctx.arc(x, y, 3, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    })

    // A written thing: dashed lines to the story's point and the first thing looked up.
    const spot = CLOUD.written[n]
    const w = spot ? look(spot, cam) : null
    const appear = spot ? beat(e, WRITE_AT, 500) : 0
    const approved = spot ? beat(e, DONE_AT, 400) : 0
    if (w && appear > 0.001 && alive > 0.001) {
      ctx.save()
      ctx.globalAlpha = alive * appear
      ctx.setLineDash([4, 4])
      ctx.strokeStyle = approved > 0.5 ? TONE.green : BLUE
      ctx.lineWidth = 1.4
      for (const p of [home, at[marks[0]]]) {
        if (!p) continue
        ctx.beginPath()
        ctx.moveTo(w.x, w.y)
        ctx.lineTo(p.x, p.y)
        ctx.stroke()
      }
      ctx.restore()
    }

    // The points, back to front, with rings where something happens.
    const passed = new Set<number>()
    const reach = walked * trail.length
    if (walked > 0.001) trail.nodes.forEach((j, i) => trail.at[i] <= reach + 1e-6 && passed.add(j))
    const order = at.map((_, i) => i).sort((a, b) => at[a].z - at[b].z)
    for (const i of order) {
      const node = CLOUD.nodes[i]
      const p = at[i]
      const d = depth(p.z)
      const scale = p.s / unitSize
      const r = node.r * scale
      const a = node.kind === 'faint' ? 0.1 + 0.25 * d : 0.16 + 0.84 * d
      const ink = `rgba(26, 20, 16, ${a.toFixed(3)})`
      if (node.kind === 'ring') {
        ctx.fillStyle = '#fff'
        ctx.strokeStyle = ink
        ctx.lineWidth = 1.3
        ctx.beginPath()
        ctx.arc(p.x, p.y, r + 2.4 * scale, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = ink
        ctx.beginPath()
        ctx.arc(p.x, p.y, 0.65 * r, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillStyle = ink
        ctx.beginPath()
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      let ring = passed.has(i) ? alive : 0
      let color = BLUE
      if (i === CLOUD.focus[n]) ring = Math.max(ring, beat(e, 2700, 300) * alive)
      const k = marks.indexOf(i)
      if (k >= 0) {
        const v = beat(e, MARKS_AT + 230 * k + 350, 400) * alive
        if (v > ring) {
          ring = v
          const tone = story.marks[k]?.tone
          color = tone ? TONE[tone] : 'rgba(26, 20, 16, 0.9)'
        }
      }
      if (ring > 0.01) {
        ctx.save()
        ctx.globalAlpha = ring
        ctx.strokeStyle = color
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(p.x, p.y, r + 6 * Math.max(0.8, scale), 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
    }

    // The written point itself, blue while it waits, green once approved.
    if (w && appear > 0.001 && alive > 0.001) {
      const size = (w.s / unitSize) * (0.6 + 0.4 * appear)
      ctx.save()
      ctx.globalAlpha = alive * appear
      ctx.shadowColor = approved > 0.5 ? 'rgba(31, 138, 76, 0.5)' : `rgba(${BLUE_RGB}, 0.5)`
      ctx.shadowBlur = 12
      ctx.fillStyle = approved > 0.5 ? TONE.green : BLUE
      ctx.beginPath()
      ctx.arc(w.x, w.y, 6.5 * size, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(w.x, w.y, 2.4 * size, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // The words on top: the badge at the story's point, the agent at the
    // head of its trail, labels at what it looked up and at what it wrote.
    if (s.shownStory !== n) {
      s.badgeText.textContent = story.badge
      s.shownStory = n
    }
    place(s.badge, home.x, home.y)
    fade(s.badge, beat(e, 2950, 400) * alive)
    STORIES.forEach((st, i) => {
      const agent = s.agents[i]
      const labels = s.marks[i]
      const note = s.written[i]
      if (i !== n) {
        fade(agent, 0)
        labels.forEach((l) => fade(l, 0))
        fade(note, 0)
        return
      }
      const arrive = beat(e, 2800, 450)
      const ax = head.x - 26 * arrive
      place(agent, ax, head.y - 26 * arrive)
      flag(agent, 'side', ax > 0.55 * s.w ? 'left' : 'right')
      const leaveAt = st.writes ? WRITE_AT - 100 : st.answer ? FADE_AT : s.narrow ? 3200 : FADE_AT
      fade(agent, beat(e, 150, 350) * (1 - beat(e, leaveAt, 350)))
      flag(agent, 'answer', st.answer && e >= WRITE_AT ? '1' : '')
      const bubble = agent.querySelector('[data-bubble]') as HTMLElement | null
      fade(bubble, st.answer ? 1 : 1 - beat(e, 3100, 300))
      labels.forEach((l, k) => {
        const j = CLOUD.marks[i][k]
        if (j === undefined) return
        const p = at[j]
        place(l, p.x, p.y)
        flag(l, 'side', p.x > s.w - 190 ? 'left' : p.x < 190 ? 'right' : p.x < home.x ? 'left' : 'right')
        fade(l, beat(e, MARKS_AT + 230 * k + 350, 400) * alive)
      })
      if (note && w) {
        place(note, w.x, w.y)
        flag(note, 'done', e >= DONE_AT ? '1' : '')
        fade(note, beat(e, WRITE_AT + 150, 400) * alive)
      }
    })
  },
}

/* ---------- The agents' marks ---------- */

const LOGOS: Record<Logo, ReactNode> = {
  claude: (
    <span className="cg-logo" style={{ background: '#d97757' }}>
      <svg viewBox="0 0 16 16" aria-hidden>
        <path d="M8 2.4v11.2M2.4 8h11.2M4 4l8 8M12 4l-8 8" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </span>
  ),
  chatgpt: (
    <span className="cg-logo" style={{ background: '#10a37f' }}>
      <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round">
        <circle cx="8" cy="8" r="2.3" />
        <path d="M8 2.6a3 3 0 0 1 3 3M13.4 8a3 3 0 0 1-3 3M8 13.4a3 3 0 0 1-3-3M2.6 8a3 3 0 0 1 3-3" />
      </svg>
    </span>
  ),
  own: (
    <span className="cg-logo" style={{ background: '#1a1410' }}>
      <span className="cg-logo-b">b</span>
    </span>
  ),
}

/** The context cloud with its four stories. Drag sideways to turn it. */
export default function Graph() {
  const frame = useRef<HTMLDivElement>(null)
  // The drag lives outside the scene so turning survives a re-measure.
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const drag = { yaw: 0 }
    DRAGS.set(el, drag)
    let down = false
    let lastX = 0
    let lastY = 0
    const start = (ev: PointerEvent) => {
      if ((ev.target as HTMLElement).closest('button')) return
      down = true
      lastX = ev.clientX
      lastY = ev.clientY
      el.dataset.dragging = '1'
    }
    const move = (ev: PointerEvent) => {
      if (!down) return
      const dx = ev.clientX - lastX
      const dy = ev.clientY - lastY
      lastX = ev.clientX
      lastY = ev.clientY
      // On touch, a mostly vertical move is a scroll, not a turn.
      if (ev.pointerType === 'touch' && Math.abs(dx) < Math.abs(dy)) return
      drag.yaw += 0.008 * dx
    }
    const end = () => {
      down = false
      el.dataset.dragging = ''
    }
    el.addEventListener('pointerdown', start)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      el.removeEventListener('pointerdown', start)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }, [])
  const { paused, toggle } = useScene(frame, SCENE, 'graf')
  return (
    <div ref={frame} className="cg-frame">
      <canvas data-k="canvas" className="cg-canvas" aria-hidden />
      {STORIES.map((s, i) =>
        s.marks.map((m, j) => (
          <span key={`m${i}-${j}`} data-k={`m${i}-${j}`} className="cg-mark" data-tone={m.tone} style={{ opacity: 0 }} aria-hidden>
            {m.text}
          </span>
        )),
      )}
      <span data-k="badge" className="cg-badge" style={{ opacity: 0 }} aria-hidden>
        <span data-k="badgeText">{STORIES[0].badge}</span>
      </span>
      {STORIES.map((s, i) =>
        s.writes ? (
          <span key={`w${i}`} data-k={`w${i}`} className="cg-note" style={{ opacity: 0 }} aria-hidden>
            <span className="cg-note-title">{s.writes.title}</span>
            <span className="cg-note-waiting">{s.writes.waiting}</span>
            <span className="cg-note-done">
              <svg viewBox="0 0 16 16" aria-hidden>
                <path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {s.writes.done}
            </span>
          </span>
        ) : null,
      )}
      {STORIES.map((s, i) => (
        <span key={`agent${i}`} data-k={`agent${i}`} className="cg-agent" style={{ opacity: 0 }} aria-hidden>
          {LOGOS[s.agent.logo]}
          <span data-bubble="" className="cg-bubble">
            <span className="cg-bubble-name">{s.agent.name}</span>
            <span className="cg-bubble-task">{s.task}</span>
            {s.answer && <span className="cg-bubble-answer">{s.answer}</span>}
          </span>
        </span>
      ))}
      <PauseButton paused={paused} onToggle={toggle} className="absolute bottom-0 right-0" />
    </div>
  )
}
