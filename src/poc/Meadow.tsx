import * as React from "react"

// A night meadow on a world like Earth but softer: a sky crowded with stars, a low dark ridge,
// a field of violet-blue flowers with gold centres running toward you, and fireflies drifting.
// The still parts are painted once; stars twinkle, fireflies move, and the view leans with the pointer.

function mulberry32(a: number) {
    return function () {
        a |= 0
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export const MEADOW = {
    skyTop: "#04060E",
    skyLow: "#0C1626",
    ridge: "#060912",
    fieldFar: "#0B1A22",
    fieldNear: "#0F2129",
    petals: ["#5B4BE0", "#6E5CF5", "#4A57E8", "#7F63F2", "#3F49D6"],
    centre: "#F2C24B",
    firefly: "#FFD86B",
}

type Fly = { x: number; y: number; ph: number; sp: number; amp: number; blink: number }
type Spark = { x: number; y: number; r: number; ph: number; sp: number; cross: boolean }

function drawFlower(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, petal: string) {
    if (s < 2.2) {
        ctx.fillStyle = petal
        ctx.beginPath()
        ctx.arc(x, y, Math.max(0.6, s * 0.6), 0, Math.PI * 2)
        ctx.fill()
        return
    }
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    // seen a little from above: flatten vertically
    ctx.scale(1, 0.78)
    ctx.fillStyle = petal
    for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3)
        ctx.beginPath()
        ctx.ellipse(0, -s * 0.52, s * 0.24, s * 0.5, 0, 0, Math.PI * 2)
        ctx.fill()
    }
    ctx.fillStyle = MEADOW.centre
    ctx.beginPath()
    ctx.arc(0, 0, s * 0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
}

export default function Meadow({ visible, horizon = 0.46 }: { visible: boolean; horizon?: number }) {
    const canvasRef = React.useRef<HTMLCanvasElement>(null)

    React.useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        let w = 0
        let h = 0
        let dpr = 1
        let still: HTMLCanvasElement | null = null
        let sparks: Spark[] = []
        let flies: Fly[] = []
        const lean = { x: 0, y: 0, tx: 0, ty: 0 }

        const paint = () => {
            w = window.innerWidth
            h = window.innerHeight
            dpr = Math.min(window.devicePixelRatio || 1, 2)
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            // the still scene is painted a little larger than the view so it can lean
            const pad = 40
            const W = w + pad * 2
            const H = h + pad * 2
            const c = document.createElement("canvas")
            c.width = Math.round(W * dpr)
            c.height = Math.round(H * dpr)
            const g = c.getContext("2d")
            if (!g) return
            g.setTransform(dpr, 0, 0, dpr, 0, 0)
            const rand = mulberry32(9)
            const hy = H * horizon
            // sky
            const sky = g.createLinearGradient(0, 0, 0, hy)
            sky.addColorStop(0, MEADOW.skyTop)
            sky.addColorStop(1, MEADOW.skyLow)
            g.fillStyle = sky
            g.fillRect(0, 0, W, hy + 2)
            // a faint band of the galaxy across the sky
            for (let i = 0; i < 2600; i++) {
                const u = rand()
                const bx = u * W
                const by = hy * (0.15 + 0.5 * u) + (rand() - 0.5) * (rand() - 0.5) * hy * 0.9
                g.globalAlpha = 0.05 + rand() * 0.25
                g.fillStyle = rand() < 0.2 ? "#B9C4FF" : "#FFFFFF"
                g.fillRect(bx, by, 0.9, 0.9)
            }
            // stars everywhere
            for (let i = 0; i < 1500; i++) {
                g.globalAlpha = 0.15 + rand() * 0.6
                g.fillStyle = "#FFFFFF"
                const r = rand() < 0.08 ? 1.3 : 0.6
                g.beginPath()
                g.arc(rand() * W, rand() * hy, r, 0, Math.PI * 2)
                g.fill()
            }
            g.globalAlpha = 1
            // low ridge on the horizon
            g.fillStyle = MEADOW.ridge
            g.beginPath()
            g.moveTo(0, hy + 4)
            for (let x = 0; x <= W; x += 8) {
                const y = hy - 10 - Math.sin(x * 0.004 + 1.2) * 14 - Math.sin(x * 0.011) * 6 - Math.max(0, Math.sin(x * 0.0022 - 0.4)) * 26
                g.lineTo(x, y)
            }
            g.lineTo(W, hy + 4)
            g.closePath()
            g.fill()
            // field
            const field = g.createLinearGradient(0, hy, 0, H)
            field.addColorStop(0, MEADOW.fieldFar)
            field.addColorStop(1, MEADOW.fieldNear)
            g.fillStyle = field
            g.fillRect(0, hy, W, H - hy)
            // grass strokes, finer in the distance
            g.strokeStyle = "#1B3A40"
            for (let i = 0; i < 5200; i++) {
                const y = hy + Math.pow(rand(), 0.8) * (H - hy)
                const depth = (y - hy) / (H - hy)
                const x = rand() * W
                const len = 3 + depth * 26
                g.globalAlpha = 0.18 + depth * 0.4
                g.lineWidth = 0.5 + depth
                g.beginPath()
                g.moveTo(x, y)
                g.quadraticCurveTo(x + (rand() - 0.5) * len * 0.5, y - len * 0.6, x + (rand() - 0.5) * len * 0.7, y - len)
                g.stroke()
            }
            // flowers: a drift of them toward the viewer, small and dense far away, large and sparse up close
            const flowers: { x: number; y: number; s: number; rot: number; c: string }[] = []
            for (let i = 0; i < 1500; i++) {
                const depth = Math.pow(rand(), 1.35)
                const y = hy + 6 + depth * (H - hy - 6)
                // a soft path of flowers winding toward the centre-bottom
                const band = Math.sin(depth * 3.4 + 0.6) * 0.18 + 0.5
                const spread = 0.15 + depth * 0.55
                const x = W * (band + (rand() - 0.5) * spread * 2)
                if (rand() > 0.75 + 0.25 * (1 - Math.abs(x / W - band) / spread)) continue
                flowers.push({ x, y, s: 1 + Math.pow(depth, 2.2) * 24, rot: rand() * Math.PI, c: MEADOW.petals[Math.floor(rand() * MEADOW.petals.length)] })
            }
            flowers.sort((a, b) => a.y - b.y)
            g.globalAlpha = 1
            for (const f of flowers) drawFlower(g, f.x, f.y, f.s, f.rot, f.c)
            // soft haze where the field meets the ridge
            const haze = g.createLinearGradient(0, hy - 30, 0, hy + 60)
            haze.addColorStop(0, "rgba(90,110,200,0)")
            haze.addColorStop(0.5, "rgba(90,110,200,0.10)")
            haze.addColorStop(1, "rgba(90,110,200,0)")
            g.fillStyle = haze
            g.fillRect(0, hy - 30, W, 90)
            still = c

            const r2 = mulberry32(21)
            sparks = Array.from({ length: 70 }, () => ({ x: r2() * w, y: r2() * h * horizon * 0.95, r: 0.8 + r2() * 1.2, ph: r2() * 6, sp: 0.6 + r2() * 1.5, cross: r2() < 0.25 }))
            flies = Array.from({ length: 70 }, () => ({ x: r2() * w, y: h * (horizon - 0.1 + r2() * 0.6), ph: r2() * 6, sp: 0.2 + r2() * 0.6, amp: 6 + r2() * 18, blink: r2() * 6 }))
        }
        paint()
        const onResize = () => paint()
        window.addEventListener("resize", onResize)
        const onMove = (e: PointerEvent) => {
            lean.tx = (e.clientX / Math.max(1, w) - 0.5) * 2
            lean.ty = (e.clientY / Math.max(1, h) - 0.5) * 2
        }
        window.addEventListener("pointermove", onMove, { passive: true })

        let raf = 0
        let prev = performance.now()
        const tick = (now: number) => {
            const t = now / 1000
            const dt = Math.min(0.05, (now - prev) / 1000)
            prev = now
            lean.x += (lean.tx - lean.x) * (1 - Math.exp(-dt * 2.5))
            lean.y += (lean.ty - lean.y) * (1 - Math.exp(-dt * 2.5))
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.globalAlpha = 1
            if (still) ctx.drawImage(still, -40 - lean.x * 14, -40 - lean.y * 8, w + 80, h + 80)
            // twinkling stars, some with soft cross flares
            for (const s of sparks) {
                const tw = reduce ? 0.8 : 0.5 + 0.5 * Math.sin(t * s.sp + s.ph)
                const x = s.x - lean.x * 6
                const y = s.y - lean.y * 4
                ctx.globalAlpha = 0.35 + 0.6 * tw
                ctx.fillStyle = "#FFFFFF"
                ctx.beginPath()
                ctx.arc(x, y, s.r, 0, Math.PI * 2)
                ctx.fill()
                if (s.cross) {
                    ctx.strokeStyle = "#CFE6FF"
                    ctx.lineWidth = 0.6
                    ctx.globalAlpha = 0.3 * tw
                    const L = 4 + 6 * tw
                    ctx.beginPath()
                    ctx.moveTo(x - L, y)
                    ctx.lineTo(x + L, y)
                    ctx.moveTo(x, y - L)
                    ctx.lineTo(x, y + L)
                    ctx.stroke()
                }
            }
            // fireflies
            for (const f of flies) {
                const x = f.x + Math.sin(t * f.sp + f.ph) * f.amp - lean.x * 20
                const y = f.y + Math.cos(t * f.sp * 0.8 + f.ph) * f.amp * 0.6 - lean.y * 10
                const glow = reduce ? 0.7 : Math.max(0, Math.sin(t * 1.3 + f.blink))
                const r = 6 + glow * 6
                const g = ctx.createRadialGradient(x, y, 0, x, y, r)
                g.addColorStop(0, "rgba(255,216,107," + (0.55 * glow + 0.1) + ")")
                g.addColorStop(1, "rgba(255,216,107,0)")
                ctx.globalAlpha = 1
                ctx.fillStyle = g
                ctx.fillRect(x - r, y - r, r * 2, r * 2)
                ctx.fillStyle = MEADOW.firefly
                ctx.globalAlpha = 0.6 + 0.4 * glow
                ctx.beginPath()
                ctx.arc(x, y, 1.2, 0, Math.PI * 2)
                ctx.fill()
            }
            ctx.globalAlpha = 1
            raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener("resize", onResize)
            window.removeEventListener("pointermove", onMove)
        }
    }, [horizon])

    return <canvas ref={canvasRef} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", display: "block", opacity: visible ? 1 : 0, transition: "opacity 900ms ease" }} />
}
