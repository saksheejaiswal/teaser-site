// Galaxies and the sky grid for the hero star field.

export type Rand = () => number

export type Galaxy = {
    x: number
    y: number
    size: number // radius in css px
    rot: number
    tilt: number // 1 = face on, small = edge on
    kind: "spiral" | "elliptical" | "edgeOn"
    arms: number
    wind: number
    seed: number
    bright: number
    focal: number // focal depth, -1..1
}

const gauss = (rand: Rand) => {
    // Box–Muller
    const u = Math.max(1e-6, rand())
    const v = rand()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

function mulberry32(a: number) {
    return function () {
        a |= 0
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export function makeGalaxies(rand: Rand, w: number, h: number, count: number, focals: number[]): Galaxy[] {
    const out: Galaxy[] = []
    let guard = 0
    while (out.length < count && guard++ < 400) {
        const size = Math.min(w, h) * (0.025 + rand() * 0.045)
        const x = w * (0.06 + rand() * 0.88)
        const y = h * (0.08 + rand() * 0.78)
        // keep them apart
        if (out.some((g) => Math.hypot(g.x - x, g.y - y) < (g.size + size) * 2.6)) continue
        const r = rand()
        const kind: Galaxy["kind"] = r < 0.5 ? "spiral" : r < 0.78 ? "elliptical" : "edgeOn"
        out.push({
            x,
            y,
            size,
            rot: rand() * Math.PI,
            tilt: kind === "edgeOn" ? 0.13 + rand() * 0.08 : kind === "elliptical" ? 0.55 + rand() * 0.4 : 0.4 + rand() * 0.6,
            kind,
            arms: rand() < 0.75 ? 2 : 3,
            wind: 2.4 + rand() * 1.6,
            seed: Math.floor(rand() * 1e6),
            bright: 0.7 + rand() * 0.3,
            focal: focals[Math.floor(rand() * focals.length)],
        })
    }
    return out
}

// Draws a galaxy as fine grains plus a soft core, onto a context already scaled to css px.
export function drawGalaxy(ctx: CanvasRenderingContext2D, g: Galaxy, color: string, ox: number, oy: number) {
    const rand = mulberry32(g.seed)
    const c = Math.cos(g.rot)
    const s = Math.sin(g.rot)
    const put = (lx: number, ly: number, a: number, size: number) => {
        const y2 = ly * g.tilt
        ctx.globalAlpha = Math.min(1, a * g.bright)
        ctx.fillRect(g.x + ox + lx * c - y2 * s, g.y + oy + lx * s + y2 * c, size, size)
    }
    ctx.fillStyle = color
    const n = Math.round(1600 * Math.pow(g.size / 40, 1.4))
    if (g.kind === "spiral") {
        for (let i = 0; i < n; i++) {
            const arm = i % g.arms
            const t = Math.pow(rand(), 0.75)
            const ang = (arm / g.arms) * Math.PI * 2 + t * g.wind * Math.PI + gauss(rand) * (0.32 - 0.12 * t)
            const r = t * g.size + gauss(rand) * g.size * 0.04
            put(Math.cos(ang) * r, Math.sin(ang) * r, 0.1 + 0.4 * (1 - t), 0.9)
        }
        // dusty disc between the arms
        for (let i = 0; i < n * 0.4; i++) {
            const ang = rand() * Math.PI * 2
            const r = Math.abs(gauss(rand)) * g.size * 0.45
            put(Math.cos(ang) * r, Math.sin(ang) * r, 0.08, 0.8)
        }
    } else if (g.kind === "elliptical") {
        for (let i = 0; i < n; i++) {
            const lx = gauss(rand) * g.size * 0.38
            const ly = gauss(rand) * g.size * 0.38
            const d = Math.hypot(lx, ly) / g.size
            put(lx, ly, 0.08 + 0.5 * Math.exp(-d * 4), 0.8)
        }
    } else {
        for (let i = 0; i < n; i++) {
            const lx = gauss(rand) * g.size * 0.45
            const ly = gauss(rand) * g.size * 0.45
            // dark dust lane along the middle
            const lane = Math.abs(ly * g.tilt) < g.size * 0.012 && Math.abs(lx) < g.size * 0.7
            if (lane && rand() < 0.85) continue
            const d = Math.hypot(lx, ly) / g.size
            put(lx, ly, 0.1 + 0.4 * Math.exp(-d * 3), 0.8)
        }
    }
    // bright core
    const core = ctx.createRadialGradient(g.x + ox, g.y + oy, 0, g.x + ox, g.y + oy, g.size * (g.kind === "elliptical" ? 0.35 : 0.2))
    core.addColorStop(0, color)
    core.addColorStop(1, "rgba(0,0,0,0)")
    ctx.globalAlpha = 0.55 * g.bright
    ctx.fillStyle = core
    ctx.save()
    ctx.translate(g.x + ox, g.y + oy)
    ctx.rotate(g.rot)
    ctx.scale(1, Math.max(0.3, g.tilt))
    ctx.translate(-(g.x + ox), -(g.y + oy))
    ctx.fillRect(g.x + ox - g.size, g.y + oy - g.size, g.size * 2, g.size * 2)
    ctx.restore()
    ctx.globalAlpha = 1
}

// A faint right ascension / declination grid, as seen projected onto the view: parallels are arcs
// around a celestial pole above the frame, meridians run toward it.
export function bakeGrid(w: number, h: number, dpr: number, color: string): HTMLCanvasElement {
    const c = document.createElement("canvas")
    c.width = Math.round(w * dpr)
    c.height = Math.round(h * dpr)
    const ctx = c.getContext("2d")
    if (!ctx) return c
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const px = w * 0.42
    const py = -h * 1.35
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 0.6
    ctx.font = "10px 'Geist Mono', ui-monospace, monospace"
    ctx.textBaseline = "middle"
    // parallels (declination), every 10 degrees
    const r0 = Math.hypot(w - px, h - py) + 40
    const step = h * 0.32
    for (let i = 0; i < 6; i++) {
        const r = r0 - i * step
        if (r < h * 0.2) break
        ctx.globalAlpha = 0.14
        ctx.setLineDash([2, 6])
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI)
        ctx.stroke()
        // label where the arc meets the left edge
        const dy = Math.sqrt(Math.max(0, r * r - (0 - px) * (0 - px)))
        const ly = py + dy
        if (ly > 16 && ly < h - 16) {
            ctx.setLineDash([])
            ctx.globalAlpha = 0.32
            ctx.fillText((i * 10 - 10 >= 0 ? "+" : "−") + Math.abs(i * 10 - 10) + "°", 10, ly - 8)
        }
    }
    // meridians (right ascension), every hour
    ctx.setLineDash([2, 6])
    const span = Math.atan2(w, h * 2.4)
    for (let k = -4; k <= 4; k++) {
        const a = Math.PI / 2 + (k / 4) * span
        ctx.globalAlpha = 0.14
        ctx.beginPath()
        ctx.moveTo(px + Math.cos(a) * (r0 - step * 5), py + Math.sin(a) * (r0 - step * 5))
        ctx.lineTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0)
        ctx.stroke()
        // label near the top edge
        const t = (0 - py) / Math.sin(a)
        const lx = px + Math.cos(a) * t
        if (lx > 20 && lx < w - 40) {
            ctx.setLineDash([])
            ctx.globalAlpha = 0.32
            ctx.fillText(String(12 - k).padStart(2, "0") + "h", lx + 6, 84)
            ctx.setLineDash([2, 6])
        }
    }
    ctx.setLineDash([])
    ctx.globalAlpha = 1
    return c
}

// Blurred copies made by drawing into progressively smaller canvases.
export function blurLevels(src: HTMLCanvasElement, factors: number[]): HTMLCanvasElement[] {
    const out: HTMLCanvasElement[] = [src]
    let prev = src
    for (const f of factors) {
        const c = document.createElement("canvas")
        c.width = Math.max(1, Math.round(prev.width / f))
        c.height = Math.max(1, Math.round(prev.height / f))
        const cx = c.getContext("2d")
        if (cx) {
            cx.imageSmoothingEnabled = true
            cx.imageSmoothingQuality = "high"
            cx.drawImage(prev, 0, 0, c.width, c.height)
        }
        out.push(c)
        prev = c
    }
    return out
}
