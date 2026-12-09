import * as React from "react"

// The landing: mostly sky. A dense star field with a Milky Way band, coloured and flaring stars,
// the odd shooting star, and a low dark hill with a handful of small glowing flowers near the top.
// The still parts are painted once; stars twinkle, a few fireflies drift, the view leans with the pointer.

function mulberry32(a: number) {
    return function () {
        a |= 0
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(Math.max(1e-6, r()))) * Math.cos(2 * Math.PI * r())

// Hilltop height (fraction of the view) at a given x fraction; the girl stands at its crest
export const hillY = (u: number) => 0.66 + 0.24 * Math.pow(Math.abs(u - 0.5) * 2, 1.8)

type Spark = { x: number; y: number; r: number; ph: number; sp: number; cross: boolean; tint: string }
type Fly = { x: number; y: number; ph: number; sp: number; amp: number; blink: number }
type Glow = { x: number; y: number; s: number; ph: number }
type Shoot = { x: number; y: number; vx: number; vy: number; life: number } | null

export default function StarWorld({ visible, onReady }: { visible: boolean; onReady?: () => void }) {
    const canvasRef = React.useRef<HTMLCanvasElement>(null)
    const readyRef = React.useRef(onReady)
    readyRef.current = onReady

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
        let flowers: Glow[] = []
        let shoot: Shoot = null
        let nextShoot = 4
        const lean = { x: 0, y: 0, tx: 0, ty: 0 }
        const PAD = 40

        const paint = () => {
            w = window.innerWidth
            h = window.innerHeight
            dpr = Math.min(window.devicePixelRatio || 1, 2)
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            const W = w + PAD * 2
            const H = h + PAD * 2
            const c = document.createElement("canvas")
            c.width = Math.round(W * dpr)
            c.height = Math.round(H * dpr)
            const g = c.getContext("2d")
            if (!g) return
            g.setTransform(dpr, 0, 0, dpr, 0, 0)
            const rand = mulberry32(5)
            // sky: deep blue-black, a touch lighter near the horizon
            const sky = g.createLinearGradient(0, 0, 0, H)
            sky.addColorStop(0, "#03040A")
            sky.addColorStop(0.7, "#0A1022")
            sky.addColorStop(1, "#111A33")
            g.fillStyle = sky
            g.fillRect(0, 0, W, H)
            // Milky Way: a diagonal band of soft glow and dense fine stars
            const ax = W * 0.05
            const ay = H * 0.95
            const bx = W * 0.95
            const by = H * 0.02
            const len = Math.hypot(bx - ax, by - ay)
            const dx = (bx - ax) / len
            const dy = (by - ay) / len
            for (let i = 0; i < 70; i++) {
                const tt = rand()
                const off = gauss(rand) * H * 0.07
                const x = ax + dx * len * tt - dy * off
                const y = ay + dy * len * tt + dx * off
                const r = H * (0.06 + rand() * 0.1)
                const gl = g.createRadialGradient(x, y, 0, x, y, r)
                const hue = rand() < 0.5 ? "120,140,255" : "200,170,255"
                gl.addColorStop(0, "rgba(" + hue + ",0.05)")
                gl.addColorStop(1, "rgba(" + hue + ",0)")
                g.fillStyle = gl
                g.fillRect(x - r, y - r, r * 2, r * 2)
            }
            for (let i = 0; i < 9000; i++) {
                const tt = rand()
                const off = gauss(rand) * H * 0.06
                g.globalAlpha = 0.08 + rand() * 0.4
                g.fillStyle = rand() < 0.15 ? "#C9D3FF" : "#FFFFFF"
                g.fillRect(ax + dx * len * tt - dy * off, ay + dy * len * tt + dx * off, 0.8, 0.8)
            }
            // dust lane through the band
            for (let i = 0; i < 40; i++) {
                const tt = 0.15 + rand() * 0.7
                const off = gauss(rand) * H * 0.015
                const x = ax + dx * len * tt - dy * off
                const y = ay + dy * len * tt + dx * off
                const r = H * (0.02 + rand() * 0.04)
                const gl = g.createRadialGradient(x, y, 0, x, y, r)
                gl.addColorStop(0, "rgba(3,4,10,0.35)")
                gl.addColorStop(1, "rgba(3,4,10,0)")
                g.globalAlpha = 1
                g.fillStyle = gl
                g.fillRect(x - r, y - r, r * 2, r * 2)
            }
            // stars everywhere, a few tinted
            for (let i = 0; i < 2600; i++) {
                const big = rand() < 0.06
                g.globalAlpha = big ? 0.8 : 0.12 + rand() * 0.55
                const k = rand()
                g.fillStyle = k < 0.06 ? "#FFD9A8" : k < 0.16 ? "#BFD0FF" : "#FFFFFF"
                g.beginPath()
                g.arc(rand() * W, rand() * H * 0.8, big ? 1.2 + rand() * 0.5 : 0.5 + rand() * 0.4, 0, Math.PI * 2)
                g.fill()
            }
            g.globalAlpha = 1
            // the hill: a broad dark dome, with fine grass along its crest
            g.fillStyle = "#04060C"
            g.beginPath()
            g.moveTo(0, H)
            for (let x = 0; x <= W; x += 6) g.lineTo(x, PAD + h * hillY((x - PAD) / w))
            g.lineTo(W, H)
            g.closePath()
            g.fill()
            g.strokeStyle = "#0B1222"
            for (let i = 0; i < 1400; i++) {
                const x = rand() * W
                const y = PAD + h * hillY((x - PAD) / w) + 1
                const L = 2 + rand() * 7
                g.globalAlpha = 0.6
                g.lineWidth = 0.7
                g.beginPath()
                g.moveTo(x, y)
                g.lineTo(x + (rand() - 0.5) * L * 0.8, y - L)
                g.stroke()
            }
            // a faint glow along the horizon line
            const rim = g.createLinearGradient(0, PAD + h * 0.64, 0, PAD + h * 0.74)
            rim.addColorStop(0, "rgba(110,130,255,0)")
            rim.addColorStop(0.6, "rgba(110,130,255,0.06)")
            rim.addColorStop(1, "rgba(110,130,255,0)")
            g.globalAlpha = 1
            g.fillStyle = rim
            g.fillRect(0, PAD + h * 0.64, W, h * 0.1)
            still = c

            const r2 = mulberry32(17)
            sparks = Array.from({ length: 90 }, () => {
                const k = r2()
                return { x: r2() * w, y: r2() * h * 0.75, r: 0.7 + r2() * 1.3, ph: r2() * 6, sp: 0.5 + r2() * 1.6, cross: r2() < 0.3, tint: k < 0.15 ? "#FFE2B8" : k < 0.35 ? "#CFE0FF" : "#FFFFFF" }
            })
            // only a handful of flowers, near the girl at the crest
            flowers = Array.from({ length: 9 }, (_, i) => {
                const u = 0.5 + (i - 4) * 0.022 + (r2() - 0.5) * 0.012
                return { x: u * w, y: h * hillY(u) + 2 + r2() * 6, s: 2.2 + r2() * 1.8, ph: r2() * 6 }
            })
            flies = Array.from({ length: 12 }, () => ({ x: w * (0.3 + r2() * 0.4), y: h * (0.48 + r2() * 0.18), ph: r2() * 6, sp: 0.2 + r2() * 0.5, amp: 8 + r2() * 18, blink: r2() * 6 }))
        }
        paint()
        readyRef.current?.()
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
            if (still) ctx.drawImage(still, -PAD - lean.x * 12, -PAD - lean.y * 6, w + PAD * 2, h + PAD * 2)
            // twinkling and flaring stars
            for (const s of sparks) {
                const tw = reduce ? 0.8 : 0.5 + 0.5 * Math.sin(t * s.sp + s.ph)
                const x = s.x - lean.x * 7
                const y = s.y - lean.y * 4
                ctx.globalAlpha = 0.35 + 0.6 * tw
                ctx.fillStyle = s.tint
                ctx.beginPath()
                ctx.arc(x, y, s.r, 0, Math.PI * 2)
                ctx.fill()
                if (s.cross) {
                    ctx.strokeStyle = s.tint
                    ctx.lineWidth = 0.6
                    ctx.globalAlpha = 0.35 * tw
                    const L = 4 + 8 * tw
                    ctx.beginPath()
                    ctx.moveTo(x - L, y)
                    ctx.lineTo(x + L, y)
                    ctx.moveTo(x, y - L)
                    ctx.lineTo(x, y + L)
                    ctx.stroke()
                }
            }
            // the odd shooting star
            if (!reduce) {
                if (!shoot && t > nextShoot) {
                    shoot = { x: w * (0.2 + Math.random() * 0.6), y: h * (0.05 + Math.random() * 0.25), vx: -(380 + Math.random() * 260), vy: 160 + Math.random() * 120, life: 1 }
                    nextShoot = t + 6 + Math.random() * 8
                }
                if (shoot) {
                    shoot.life -= dt * 1.4
                    shoot.x += shoot.vx * dt
                    shoot.y += shoot.vy * dt
                    if (shoot.life <= 0) shoot = null
                    else {
                        const tail = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 0.18, shoot.y - shoot.vy * 0.18)
                        tail.addColorStop(0, "rgba(255,255,255," + 0.9 * shoot.life + ")")
                        tail.addColorStop(1, "rgba(255,255,255,0)")
                        ctx.globalAlpha = 1
                        ctx.strokeStyle = tail
                        ctx.lineWidth = 1.2
                        ctx.beginPath()
                        ctx.moveTo(shoot.x, shoot.y)
                        ctx.lineTo(shoot.x - shoot.vx * 0.18, shoot.y - shoot.vy * 0.18)
                        ctx.stroke()
                    }
                }
            }
            // a few small glowing flowers at the crest
            for (const f of flowers) {
                const x = f.x - lean.x * 12
                const y = f.y - lean.y * 6
                const pulse = reduce ? 0.8 : 0.7 + 0.3 * Math.sin(t * 1.1 + f.ph)
                const gl = ctx.createRadialGradient(x, y, 0, x, y, f.s * 5)
                gl.addColorStop(0, "rgba(120,130,255," + 0.35 * pulse + ")")
                gl.addColorStop(1, "rgba(120,130,255,0)")
                ctx.globalAlpha = 1
                ctx.fillStyle = gl
                ctx.fillRect(x - f.s * 5, y - f.s * 5, f.s * 10, f.s * 10)
                ctx.fillStyle = "#8C94FF"
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2
                    ctx.beginPath()
                    ctx.arc(x + Math.cos(a) * f.s * 0.55, y + Math.sin(a) * f.s * 0.45, f.s * 0.42, 0, Math.PI * 2)
                    ctx.fill()
                }
                ctx.fillStyle = "#F2C24B"
                ctx.beginPath()
                ctx.arc(x, y, f.s * 0.3, 0, Math.PI * 2)
                ctx.fill()
            }
            // fireflies, only a few
            for (const f of flies) {
                const x = f.x + Math.sin(t * f.sp + f.ph) * f.amp - lean.x * 16
                const y = f.y + Math.cos(t * f.sp * 0.8 + f.ph) * f.amp * 0.6 - lean.y * 8
                const glow = reduce ? 0.6 : Math.max(0, Math.sin(t * 1.2 + f.blink))
                const r = 5 + glow * 6
                const gl = ctx.createRadialGradient(x, y, 0, x, y, r)
                gl.addColorStop(0, "rgba(255,216,107," + (0.5 * glow + 0.08) + ")")
                gl.addColorStop(1, "rgba(255,216,107,0)")
                ctx.globalAlpha = 1
                ctx.fillStyle = gl
                ctx.fillRect(x - r, y - r, r * 2, r * 2)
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
    }, [])

    return <canvas ref={canvasRef} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", display: "block", opacity: visible ? 1 : 0, transition: "opacity 900ms ease" }} />
}
