// Hidden art for the hero scope: a seated thinker and orchid arrangements, all drawn as fine grain.
// Static parts (figure, stems, leaves, vessels) are baked once; flower petals are drawn live so their
// patterns can keep shifting.

export type Rand = () => number

// ---------- shape helpers (signed distance: negative inside) ----------

function sdCapsule(px: number, py: number, ax: number, ay: number, bx: number, by: number, r: number) {
    const pax = px - ax
    const pay = py - ay
    const bax = bx - ax
    const bay = by - ay
    const h = Math.min(1, Math.max(0, (pax * bax + pay * bay) / (bax * bax + bay * bay)))
    return Math.hypot(pax - bax * h, pay - bay * h) - r
}

function sdEllipse(px: number, py: number, cx: number, cy: number, rx: number, ry: number, rot: number) {
    const c = Math.cos(rot)
    const s = Math.sin(rot)
    const dx = px - cx
    const dy = py - cy
    const x = dx * c + dy * s
    const y = -dx * s + dy * c
    const k = Math.hypot(x / rx, y / ry)
    return (k - 1) * Math.min(rx, ry)
}

function sdRoundBox(px: number, py: number, cx: number, cy: number, hw: number, hh: number, r: number) {
    const qx = Math.abs(px - cx) - hw + r
    const qy = Math.abs(py - cy) - hh + r
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

function smin(a: number, b: number, k: number) {
    const h = Math.max(k - Math.abs(a - b), 0) / k
    return Math.min(a, b) - h * h * k * 0.25
}

// ---------- the thinker ----------
// Seated figure facing left, back hunched, chin on the back of the right hand, right elbow on the left knee.
// Units: figure height = 1, x centred, y down; the ground is at 1.

type Part = ["c" | "e", number, number, number, number, number, number?]
const BODY: Part[] = [
    ["e", -0.115, 0.225, 0.055, 0.065, 0.35], // head, bowed
    ["c", -0.02, 0.28, -0.075, 0.245, 0.03], // neck
    ["c", 0.0, 0.32, 0.13, 0.6, 0.08], // torso
    ["e", -0.01, 0.37, 0.085, 0.07, -0.6], // chest
    ["e", 0.065, 0.335, 0.095, 0.07, 0.35], // hunched back
    ["e", 0.13, 0.63, 0.1, 0.055, 0.1], // pelvis
    ["c", 0.1, 0.63, -0.17, 0.585, 0.055], // near thigh
    ["c", -0.17, 0.585, -0.175, 0.9, 0.04], // near shin
    ["c", -0.175, 0.93, -0.265, 0.95, 0.025], // near foot
    ["c", 0.14, 0.65, -0.06, 0.655, 0.05], // far thigh
    ["c", -0.06, 0.655, 0.0, 0.9, 0.037], // far shin
    ["c", 0.0, 0.93, -0.08, 0.95, 0.022], // far foot
    ["c", -0.015, 0.32, -0.16, 0.545, 0.033], // thinking arm, upper
    ["c", -0.16, 0.545, -0.125, 0.31, 0.028], // forearm up to the chin
    ["e", -0.12, 0.29, 0.032, 0.022, -0.3], // hand
    ["c", 0.06, 0.33, 0.1, 0.49, 0.033], // resting arm, upper
    ["c", 0.1, 0.49, -0.07, 0.58, 0.028], // forearm on the knee
]

const partD = (x: number, y: number, p: Part) => (p[0] === "c" ? sdCapsule(x, y, p[1], p[2], p[3], p[4], p[5]) : sdEllipse(x, y, p[1], p[2], p[3], p[4], p[5]))

function thinkerSdf(x: number, y: number) {
    let d = partD(x, y, BODY[0])
    for (let i = 1; i < BODY.length; i++) d = smin(d, partD(x, y, BODY[i]), 0.02)
    // rock seat
    return Math.min(d, sdRoundBox(x, y, 0.17, 0.82, 0.15, 0.15, 0.05))
}

// Inside the figure, true where another limb's edge passes: thins the grain there so limbs read as separate forms
function onInnerEdge(x: number, y: number, d: number) {
    // only arms and legs: torso parts are blended into one mass
    for (let i = 6; i < BODY.length; i++) {
        const di = partD(x, y, BODY[i])
        if (di > -0.004 && di < 0.001 && di > d + 0.008) return true
    }
    return false
}

// Returns grains as [x, y, alpha] triples in pixels, relative to the figure's ground-centre point.
export function thinkerGrains(rand: Rand, H: number): Float32Array {
    const target = Math.round(34000 * Math.pow(H / 600, 2))
    const out: number[] = []
    const e = 0.004
    // light from the upper left
    const lx = -0.6
    const ly = -0.8
    let tries = 0
    while (out.length / 3 < target && tries < target * 8) {
        tries++
        const x = -0.36 + rand() * 0.7
        const y = 0.12 + rand() * 0.9
        const d = thinkerSdf(x, y)
        let density: number
        if (d < 0) {
            const nx = thinkerSdf(x + e, y) - thinkerSdf(x - e, y)
            const ny = thinkerSdf(x, y + e) - thinkerSdf(x, y - e)
            const nl = Math.hypot(nx, ny) || 1
            const lit = Math.max(0, (nx * lx + ny * ly) / nl)
            density = 0.42 + 0.58 * lit
            if (onInnerEdge(x, y, d)) density *= 0.3
            // the rock sits back, a little dimmer than the figure
            if (y > 0.67 && x > 0.03 && sdRoundBox(x, y, 0.17, 0.82, 0.15, 0.15, 0.05) < 0 && d === sdRoundBox(x, y, 0.17, 0.82, 0.15, 0.15, 0.05)) density *= 0.55
        } else {
            // soft spray beyond the edge
            density = 0.4 * Math.exp(-d / 0.008)
        }
        if (rand() < density) out.push(x * H, (y - 1) * H, 0.3 + 0.65 * rand())
    }
    return new Float32Array(out)
}

// ---------- orchids ----------

export type Flower = {
    cx: number
    cy: number
    r: number
    seed: number
    // per grain (stride 10): x, y, base alpha, lip flag, then precomputed pattern terms:
    // lx*7.3, cos(ly*5.1), sin(veinPhase), cos(veinPhase), radial falloff, blush amplitude ... see makeFlower
    g: Float32Array
}

// Phalaenopsis seen from the front, in units of the flower radius
const PETALS: [number, number, number, number, number, number][] = [
    // cx, cy, rx, ry, rotation, isLip
    [0, -0.55, 0.27, 0.45, 0, 0], // dorsal sepal
    [-0.32, 0.47, 0.21, 0.42, 0.55, 0], // lateral sepals
    [0.32, 0.47, 0.21, 0.42, -0.55, 0],
    [-0.5, -0.05, 0.47, 0.42, 0.25, 0], // petals
    [0.5, -0.05, 0.47, 0.42, -0.25, 0],
    [0, 0.3, 0.17, 0.22, 0, 1], // lip
]

export function makeFlower(rand: Rand, cx: number, cy: number, r: number, tilt: number): Flower {
    const out: number[] = []
    const perArea = 1.9 // grains per square pixel of petal, before falloff
    const c = Math.cos(tilt)
    const s = Math.sin(tilt)
    for (const [pcx, pcy, rx, ry, rot, lip] of PETALS) {
        const n = Math.round(Math.PI * rx * ry * r * r * perArea * 0.35)
        const pc = Math.cos(rot)
        const ps = Math.sin(rot)
        for (let i = 0; i < n; i++) {
            // uniform point in the unit disc, then into the petal ellipse
            const a = rand() * Math.PI * 2
            const k = Math.sqrt(rand())
            const ex = Math.cos(a) * k * rx
            const ey = Math.sin(a) * k * ry
            const lx = pcx + ex * pc - ey * ps
            const ly = pcy + ex * ps + ey * pc
            // soft, slightly brighter rim
            const keep = k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15
            if (rand() > keep * 0.95) continue
            const base = lip ? 0.6 : 0.16 + 0.3 * k * k
            const dist = Math.hypot(lx, ly)
            const vein = Math.atan2(ly, lx) * 16 + dist * 4
            const bl = dist * 22
            out.push(
                cx + (lx * c - ly * s) * r,
                cy + (lx * s + ly * c) * r,
                base,
                lip,
                lx * 7.3,
                ly * 6.7,
                Math.sin(vein),
                Math.cos(vein),
                Math.min(1, dist * 2),
                Math.max(0, 1 - dist * 1.4),
                Math.sin(bl),
                Math.cos(bl),
                ly * 5.1,
                lx * 4.3
            )
        }
    }
    return { cx, cy, r, seed: rand() * 100, g: new Float32Array(out) }
}

// Static grain for stems, buds, leaves and vessels: [x, y, alpha] triples in pixels
function sprayLine(out: number[], rand: Rand, pts: [number, number][], width: number, density: number) {
    for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i]
        const [bx, by] = pts[i + 1]
        const len = Math.hypot(bx - ax, by - ay)
        const n = Math.round(len * width * density)
        for (let j = 0; j < n; j++) {
            const t = rand()
            const off = (rand() + rand() + rand() - 1.5) * width
            const nx = -(by - ay) / (len || 1)
            const ny = (bx - ax) / (len || 1)
            out.push(ax + (bx - ax) * t + nx * off, ay + (by - ay) * t + ny * off, 0.3 + 0.6 * rand())
        }
    }
}

function sprayEllipse(out: number[], rand: Rand, cx: number, cy: number, rx: number, ry: number, rot: number, density: number, rib: boolean) {
    const n = Math.round(Math.PI * rx * ry * density)
    const c = Math.cos(rot)
    const s = Math.sin(rot)
    for (let i = 0; i < n; i++) {
        const a = rand() * Math.PI * 2
        const k = Math.sqrt(rand())
        let ex = Math.cos(a) * k * rx
        let ey = Math.sin(a) * k * ry
        // leaves taper to a point at both ends
        if (rib) ey *= Math.sqrt(Math.max(0, 1 - (ex / rx) * (ex / rx))) * 0.9 + 0.1
        // denser along the midrib and the rim, like an x-ray
        const rim = Math.abs(ey) / ry
        const keep = rib ? 0.35 + 0.65 * Math.max(Math.exp(-rim * 14), rim * rim) : 0.4 + 0.6 * k * k
        if (rand() > keep) continue
        out.push(cx + ex * c - ey * s, cy + ex * s + ey * c, 0.25 + 0.6 * rand())
    }
}

function bezier(p0: number[], p1: number[], p2: number[], p3: number[], t: number): [number, number] {
    const u = 1 - t
    return [
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]
}

// A strap leaf curving away from its base: denser along the midrib and the rim
function sprayLeaf(out: number[], rand: Rand, bx: number, by: number, ang: number, len: number, wid: number, curve: number) {
    const n = Math.round(len * wid * 1.6)
    const dx = Math.cos(ang)
    const dy = Math.sin(ang)
    for (let i = 0; i < n; i++) {
        const t = rand()
        const sv = rand() * 2 - 1
        const rim = Math.abs(sv)
        const keep = 0.25 + 0.75 * Math.max(Math.exp(-rim * 12), Math.pow(rim, 6))
        if (rand() > keep) continue
        const half = wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.6)
        // the centreline bends with the curve
        const cx = bx + dx * len * t - dy * curve * len * t * t
        const cy = by + dy * len * t + dx * curve * len * t * t
        out.push(cx - dy * sv * half, cy + dx * sv * half, 0.25 + 0.6 * rand())
    }
}

// One ikebana arrangement: a low vessel, two or three broad leaves, and arching flower spikes.
export function arrangement(rand: Rand, x: number, baseY: number, H: number, dir: 1 | -1, still: number[], flowers: Flower[]) {
    // vessel: a shallow suiban, rim brighter than the body
    sprayEllipse(still, rand, x, baseY, H * 0.2, H * 0.022, 0, 1.6, false)
    sprayEllipse(still, rand, x, baseY + H * 0.03, H * 0.17, H * 0.03, 0, 0.5, false)
    // broad leaves fanning low from the base, alternating sides
    const leaves = 3 + Math.floor(rand() * 2)
    for (let i = 0; i < leaves; i++) {
        const side = i % 2 ? -dir : dir
        const ang = side === 1 ? -0.15 - rand() * 0.45 : Math.PI + 0.15 + rand() * 0.45
        sprayLeaf(still, rand, x + side * H * 0.01, baseY - H * 0.035, ang, H * (0.2 + rand() * 0.12), H * (0.028 + rand() * 0.012), side * (0.25 + rand() * 0.25))
    }
    // spikes
    const spikes = 1 + Math.floor(rand() * 2)
    for (let sIdx = 0; sIdx < spikes; sIdx++) {
        const h = H * (sIdx === 0 ? 1 : 0.6 + rand() * 0.15)
        const d = sIdx === 0 ? dir : (-dir as 1 | -1)
        const p0 = [x + d * H * 0.02, baseY - H * 0.04]
        const p1 = [x + d * h * 0.05, baseY - h * 0.65]
        const p2 = [x + d * h * 0.2, baseY - h * 1.05]
        const p3 = [x + d * h * (0.62 + rand() * 0.12), baseY - h * (0.78 + rand() * 0.1)]
        const pts: [number, number][] = []
        for (let i = 0; i <= 40; i++) pts.push(bezier(p0, p1, p2, p3, i / 40))
        sprayLine(still, rand, pts, Math.max(1.2, h * 0.006), 2.2)
        // flowers hang just below the arc, shrinking toward the tip
        const count = sIdx === 0 ? 5 + Math.floor(rand() * 2) : 3
        for (let i = 0; i < count; i++) {
            const t = 0.42 + (i / (count - 1 || 1)) * 0.44
            const [fx, fy] = bezier(p0, p1, p2, p3, t)
            const r = h * (0.085 - i * 0.007) * (0.9 + rand() * 0.2)
            flowers.push(makeFlower(rand, fx + (rand() - 0.5) * r * 0.4, fy + r * 0.55, r, (rand() - 0.5) * 0.5))
        }
        // buds at the tip
        for (let i = 0; i < 3; i++) {
            const [bx, by] = bezier(p0, p1, p2, p3, 0.9 + i * 0.035)
            sprayEllipse(still, rand, bx, by + h * 0.012, h * (0.018 - i * 0.004), h * (0.014 - i * 0.003), 0.4 * d, 2.4, false)
        }
    }
}

// ---------- live petal patterns ----------

const BUCKETS = 6
const STRIDE = 14
const bucketXY: number[][] = Array.from({ length: BUCKETS }, () => [])

// Draws the flowers that fall inside the scope. Each flower's pattern drifts between
// spots, fine veins and a speckled centre, at its own pace.
export function drawFlowers(ctx: CanvasRenderingContext2D, flowers: Flower[], t: number, sx: number, sy: number, R: number, ox: number, oy: number, alpha: number, color: string, still: boolean) {
    for (const b of bucketXY) b.length = 0
    for (const f of flowers) {
        const fx = f.cx + ox
        const fy = f.cy + oy
        if (Math.hypot(fx - sx, fy - sy) > R + f.r * 1.3) continue
        const tt = still ? 0 : t
        const ph = tt * 0.07 + f.seed
        // weights for the three patterns, cycling smoothly
        let w0 = 0.5 + 0.5 * Math.cos(Math.PI * 2 * ph)
        let w1 = 0.5 + 0.5 * Math.cos(Math.PI * 2 * (ph - 1 / 3))
        let w2 = 0.5 + 0.5 * Math.cos(Math.PI * 2 * (ph - 2 / 3))
        w0 *= w0
        w1 *= w1
        w2 *= w2
        const ws = w0 + w1 + w2
        w0 /= ws
        w1 /= ws
        w2 /= ws
        const sa = Math.sin(tt * 0.31 + f.seed) * 2.2
        const sb = Math.cos(tt * 0.23 + f.seed * 1.7) * 2.4
        // vein and blush phases shift per flower, applied by angle addition so each grain needs no trig for them
        const vB = -tt * 0.5 + f.seed
        const vs = Math.sin(vB)
        const vc = Math.cos(vB)
        const bB = -tt * 1.1 + f.seed
        const bs = Math.sin(bB)
        const bc = Math.cos(bB)
        const t4 = tt * 0.4
        const t3 = tt * 0.3
        const g = f.g
        const R2 = R * R
        for (let i = 0; i < g.length; i += STRIDE) {
            const x = g[i] + ox
            const y = g[i + 1] + oy
            const dx = x - sx
            const dy = y - sy
            if (dx * dx + dy * dy > R2) continue
            let a = g[i + 2]
            if (g[i + 3] < 0.5) {
                // spots that wander
                const n = Math.sin(g[i + 4] + sa + Math.cos(g[i + 12] + t4)) * Math.sin(g[i + 5] + sb + Math.cos(g[i + 13] - t3))
                const spots = n > 0.42 ? Math.min(1, (n - 0.42) * 3) : 0
                // radiating veins that slowly turn
                const v = g[i + 6] * vc + g[i + 7] * vs
                const veins = v > 0.75 ? (v - 0.75) * 4 * g[i + 8] : 0
                // speckled centre that pulses outward
                const blush = g[i + 9] * (0.5 + 0.5 * (g[i + 10] * bc + g[i + 11] * bs))
                a += 0.7 * (w0 * spots + w1 * veins + w2 * blush)
            }
            const k = Math.min(BUCKETS - 1, Math.floor(Math.min(1, a) * BUCKETS))
            bucketXY[k].push(x, y)
        }
    }
    ctx.fillStyle = color
    for (let k = 0; k < BUCKETS; k++) {
        const arr = bucketXY[k]
        if (!arr.length) continue
        ctx.globalAlpha = alpha * ((k + 0.6) / BUCKETS)
        ctx.beginPath()
        for (let i = 0; i < arr.length; i += 2) ctx.rect(arr[i], arr[i + 1], 1, 1)
        ctx.fill()
    }
    ctx.globalAlpha = 1
}

// Bakes [x, y, alpha] grain triples onto a canvas, offset by (dx, dy)
export function bakeGrains(lc: CanvasRenderingContext2D, grains: Float32Array | number[], dx: number, dy: number, color: string) {
    lc.fillStyle = color
    for (let k = 0; k < BUCKETS; k++) {
        lc.globalAlpha = (k + 0.6) / BUCKETS
        lc.beginPath()
        for (let i = 0; i < grains.length; i += 3) {
            const a = grains[i + 2]
            if (Math.min(BUCKETS - 1, Math.floor(a * BUCKETS)) !== k) continue
            lc.rect(grains[i] + dx, grains[i + 1] + dy, 1, 1)
        }
        lc.fill()
    }
    lc.globalAlpha = 1
}
