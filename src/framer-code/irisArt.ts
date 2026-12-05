// Hidden art for the hero scope: an eye drawn like a galaxy. Thousands of fine light strands
// leave a dark pupil, drift along a slow spiral and curl apart toward a ragged outer edge.
// Baked once into a canvas; the scope rotates it slowly while drawing.

export type Rand = () => number

// Smooth pseudo-noise from layered sines: cheap, deterministic, good enough for flowing fibres
function flow(x: number, y: number, s: number) {
    return (
        Math.sin(x * 1.7 + Math.cos(y * 1.3 + s)) * 0.5 +
        Math.sin(y * 2.3 - Math.cos(x * 1.9 - s * 0.7)) * 0.35 +
        Math.sin((x + y) * 3.1 + s * 1.3) * 0.15
    )
}

// Draws the eye centred in a square canvas of side 2 * (Ri * 1.15) css px.
export function bakeIris(rand: Rand, Ri: number, dpr: number, color: string, detail = 1): HTMLCanvasElement {
    const half = Ri * 1.15
    const c = document.createElement("canvas")
    c.width = Math.round(half * 2 * dpr)
    c.height = Math.round(half * 2 * dpr)
    const ctx = c.getContext("2d")
    if (!ctx) return c
    ctx.setTransform(dpr, 0, 0, dpr, half * dpr, half * dpr)
    ctx.strokeStyle = color
    ctx.lineCap = "round"
    ctx.lineJoin = "round"

    const r0 = Ri * 0.3 // pupil
    const seedS = rand() * 10
    // Bright bundles: a handful of angles where strands gather into thicker ropes
    const bundles = Array.from({ length: 40 }, () => rand() * Math.PI * 2)
    const nearBundle = (a: number) => {
        let best = 1
        for (const b of bundles) {
            const d = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
            if (d < best) best = d
        }
        return Math.exp(-best * best * 4000)
    }

    // Each strand runs outward. Its angle wanders with a noise field that grows stronger and finer toward
    // the rim, so fibres start straight at the pupil and tangle near the edge. Brightness changes along
    // the strand in short runs, which gives the patchy, lit-from-within look.
    const strand = (a0: number, rStart: number, rEnd: number, alpha: number, width: number, curl: number) => {
        const step = Math.max(0.8, Ri * 0.006)
        ctx.lineWidth = width / detail
        let r = rStart
        let px = 0
        let py = 0
        let first = true
        let k = 0
        const ph = rand() * 20
        while (r < rEnd) {
            const u = Math.max(0, (r - r0) / (Ri - r0))
            const amp = (0.015 + 0.09 * u * u) * curl
            const wav = flow(a0 * 3 + u * 2.5, u * (6 + 10 * u) + ph * 0.1, seedS) * amp + Math.sin(u * (18 + 30 * u) + ph) * amp * 0.35 * u
            const a = a0 + 0.12 * u * u + wav
            const x = Math.cos(a) * r
            const y = Math.sin(a) * r
            if (first) {
                first = false
            } else {
                if (k % 5 === 0) {
                    if (k) ctx.stroke()
                    const lum = 0.5 + 0.5 * flow(x / Ri * 4, y / Ri * 4, seedS + 2)
                    ctx.globalAlpha = Math.min(1, alpha * (0.25 + 1.5 * lum * lum))
                    ctx.beginPath()
                    ctx.moveTo(px, py)
                }
                ctx.lineTo(x, y)
                k++
            }
            px = x
            py = y
            r += step
        }
        if (k) ctx.stroke()
    }
    // Gaps between fibre groups: some angles carry far fewer strands
    const density = (a: number) => 0.35 + 0.65 * Math.pow(0.5 + 0.5 * flow(Math.cos(a) * 2.6, Math.sin(a) * 2.6, seedS + 9), 1.5)

    // Ragged outer edge: each angle ends at its own radius
    const edge = (a: number) => Ri * (0.86 + 0.1 * flow(Math.cos(a) * 3, Math.sin(a) * 3, seedS + 4) + 0.04 * Math.sin(a * 7 + seedS))

    // detail > 1 when the eye is shown magnified: more strands so it holds up up close
    const scale = Math.pow((Ri * detail) / 320, 2)
    // Fine radial hairs around the pupil (the collarette)
    const fine = Math.round(2600 * scale)
    for (let i = 0; i < fine; i++) {
        const a = rand() * Math.PI * 2
        strand(a, r0 * (1 + rand() * 0.04), r0 * (1.2 + rand() * 0.45), 0.12 + rand() * 0.2, 0.5, 0.4)
    }
    // Main fibres, full length, curling apart toward the rim
    const main = Math.round(4200 * scale)
    for (let i = 0; i < main; i++) {
        const a = rand() * Math.PI * 2
        if (rand() > density(a)) continue
        const b = nearBundle(a)
        strand(a, r0 * (1.02 + rand() * 0.3), edge(a) * (0.8 + rand() * 0.24), 0.06 + rand() * 0.14 + b * 0.2, 0.5 + b * 0.4, 1)
    }
    // Wisps past the edge, the loosest and faintest strands
    const wisps = Math.round(1400 * scale)
    for (let i = 0; i < wisps; i++) {
        const a = rand() * Math.PI * 2
        const e = edge(a)
        strand(a, e * (0.78 + rand() * 0.12), e * (1.0 + rand() * 0.1), 0.08 + rand() * 0.16, 0.5, 2.2)
    }
    // Keep the pupil clean and dark
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = "destination-out"
    const g = ctx.createRadialGradient(0, 0, r0 * 0.92, 0, 0, r0 * 1.03)
    g.addColorStop(0, "rgba(0,0,0,1)")
    g.addColorStop(1, "rgba(0,0,0,0)")
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, r0 * 1.03, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = "source-over"
    return c
}

// Blurred copies made by drawing into progressively smaller canvases; scaled back up with smoothing
// this reads as a soft gaussian-like blur and works in every browser. Index 0 is the sharp source.
export function blurLevels(src: HTMLCanvasElement, factors: number[]): HTMLCanvasElement[] {
    const out: HTMLCanvasElement[] = [src]
    let prev = src
    for (const f of factors) {
        const c = document.createElement("canvas")
        c.width = Math.max(1, Math.round(src.width / f))
        c.height = Math.max(1, Math.round(src.height / f))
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
