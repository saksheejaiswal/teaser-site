import * as React from "react"
import { bakeIris } from "./irisArt"

// Intro: an eye with crosshairs; the pupil dilates and pushes the iris outward until it bursts
// like a big bang. A line appears in the debris, then the stars streak past and slow into the world.

const LINE = "It began, as most things do, with something that didn’t quite fit."

function mulberry32(a: number) {
    return function () {
        a |= 0
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t: number) => t * t * (3 - 2 * t)
const easeIn = (t: number) => t * t * t

// The eye is the loader: its pupil dilates with real loading progress and the bang waits until the
// page is ready. Everything after the bang is timed from the bang, in seconds.
const EYE_IN = 0.8
const MIN_LOAD = 1.6
const T = { bang: 0, lineIn: 0.6, lineOut: 3.3, warp: 3.1, warpPeak: 4.1, land: 4.8, end: 5.4 }

type Particle = { x: number; y: number; vx: number; vy: number; hue: number; life: number; size: number }
type WarpStar = { x: number; y: number; z: number; pz: number }

export default function EyeIntro({ ready, onDone, onLanding }: { ready: boolean; onDone: () => void; onLanding?: () => void }) {
    const canvasRef = React.useRef<HTMLCanvasElement>(null)
    const lineRef = React.useRef<HTMLDivElement>(null)
    const doneRef = React.useRef(false)
    const readyRef = React.useRef(ready)
    readyRef.current = ready
    const [loaded, setLoaded] = React.useState(false)

    const finish = React.useCallback(() => {
        if (doneRef.current) return
        doneRef.current = true
        onDone()
    }, [onDone])

    React.useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        if (reduce) {
            onLanding?.()
            finish()
            return
        }
        let w = 0
        let h = 0
        let dpr = 1
        let iris: HTMLCanvasElement | null = null
        let Ri = 0
        const resize = () => {
            w = window.innerWidth
            h = window.innerHeight
            dpr = Math.min(window.devicePixelRatio || 1, 2)
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            Ri = Math.min(w, h) * 0.26
            iris = bakeIris(mulberry32(11), Ri, dpr, "#FFFFFF")
        }
        resize()
        window.addEventListener("resize", resize)

        const rand = mulberry32(42)
        let particles: Particle[] = []
        const spawnBang = () => {
            const n = Math.round(4200 * Math.min(1.4, (w * h) / (1440 * 900)))
            particles = Array.from({ length: n }, () => {
                const a = rand() * Math.PI * 2
                // most debris is slow, a few pieces fly far: a long-tailed speed distribution
                const sp = Math.pow(rand(), 2.2) * Math.max(w, h) * 1.6 + 30
                const r0 = Ri * (0.85 + rand() * 0.3)
                return { x: w / 2 + Math.cos(a) * r0, y: h / 2 + Math.sin(a) * r0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, hue: rand(), life: 0.6 + rand() * 0.4, size: rand() < 0.1 ? 1.8 : 0.9 }
            })
        }
        const warp: WarpStar[] = Array.from({ length: 700 }, () => {
            const z = rand()
            return { x: (rand() - 0.5) * 2, y: (rand() - 0.5) * 2, z, pz: z }
        })

        const t0 = performance.now()
        let prev = t0
        let progress = 0
        let bangAt = -1
        let winLoaded = document.readyState === "complete"
        const onWin = () => (winLoaded = true)
        window.addEventListener("load", onWin)
        let fontsReady = false
        ;(document as any).fonts?.ready?.then(() => (fontsReady = true)) ?? (fontsReady = true)
        let banged = false
        let landed = false
        let raf = 0

        const tick = (now: number) => {
            const clock = (now - t0) / 1000
            const dt = Math.min(0.05, (now - prev) / 1000)
            prev = now
            // loading: creep toward 85% on time alone, finish only once everything is ready
            const allReady = readyRef.current && winLoaded && fontsReady
            const target = allReady && clock > MIN_LOAD ? 1 : Math.min(0.85, clock / 3.2)
            progress += (target - progress) * (1 - Math.exp(-dt * (allReady ? 3.5 : 1.6)))
            if (bangAt < 0 && allReady && progress > 0.985 && clock > MIN_LOAD) {
                bangAt = clock
                setLoaded(true)
            }
            // t: time since the bang (negative while loading)
            const t = bangAt < 0 ? -1 : clock - bangAt
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            const cx = w / 2
            const cy = h / 2

            // Background: black, then the deep blue of the young universe after the bang
            const after = clamp((t - T.bang) / 1.5)
            ctx.globalAlpha = 1
            ctx.fillStyle = "#000"
            ctx.fillRect(0, 0, w, h)
            if (after > 0) {
                const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.8)
                g.addColorStop(0, "rgba(40,48,120," + 0.55 * after + ")")
                g.addColorStop(1, "rgba(6,8,20," + after + ")")
                ctx.fillStyle = g
                ctx.fillRect(0, 0, w, h)
            }

            // 1. The eye, dilating with the loading progress
            if (t < T.bang + 0.15 && iris) {
                const fadeIn = ease(clamp(clock / EYE_IN))
                const d = easeIn(clamp(progress))
                // the pupil grows and the iris is pushed outward, getting thinner and brighter
                const push = 1 + d * 0.9
                const shake = d * d * 3
                const sx = cx + (Math.random() - 0.5) * shake
                const sy = cy + (Math.random() - 0.5) * shake
                const half = Ri * 1.15 * push
                ctx.save()
                ctx.translate(sx, sy)
                ctx.rotate(clock * 0.05)
                ctx.globalAlpha = fadeIn
                ctx.drawImage(iris, -half, -half, half * 2, half * 2)
                ctx.globalCompositeOperation = "lighter"
                ctx.globalAlpha = fadeIn * (0.55 + d * 0.6)
                ctx.drawImage(iris, -half, -half, half * 2, half * 2)
                ctx.globalCompositeOperation = "source-over"
                ctx.restore()
                // the bright band around the pupil, like the reference
                const pr = Ri * 0.3 * push + Ri * 0.62 * d
                const band = ctx.createRadialGradient(sx, sy, pr, sx, sy, pr + Ri * 0.38 * (1 - d * 0.6))
                band.addColorStop(0, "rgba(235,238,245," + 0.55 * fadeIn + ")")
                band.addColorStop(1, "rgba(235,238,245,0)")
                ctx.globalAlpha = 1
                ctx.fillStyle = band
                ctx.beginPath()
                ctx.arc(sx, sy, pr + Ri * 0.4, 0, Math.PI * 2)
                ctx.fill()
                // pupil
                ctx.fillStyle = "#000"
                ctx.beginPath()
                ctx.arc(sx, sy, pr, 0, Math.PI * 2)
                ctx.fill()
                // crosshairs through the eye
                ctx.strokeStyle = "rgba(255,255,255," + 0.55 * fadeIn + ")"
                ctx.lineWidth = 1
                const L = half * 1.08
                ctx.beginPath()
                ctx.moveTo(sx - L, sy)
                ctx.lineTo(sx - pr, sy)
                ctx.moveTo(sx + pr, sy)
                ctx.lineTo(sx + L, sy)
                ctx.moveTo(sx, sy - L)
                ctx.lineTo(sx, sy - pr)
                ctx.moveTo(sx, sy + pr)
                ctx.lineTo(sx, sy + L)
                ctx.stroke()
            }

            // 2. The bang: a flash, then debris flying out and slowing into a field of stars
            if (bangAt >= 0 && t >= T.bang && !banged) {
                banged = true
                spawnBang()
            }
            if (banged) {
                // a short, tight flash so the debris reads straight away
                const fl = Math.pow(clamp(1 - (t - T.bang) / 0.32), 2)
                if (fl > 0) {
                    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * (0.18 + (1 - fl) * 0.4))
                    g.addColorStop(0, "rgba(255,255,255," + 0.9 * fl + ")")
                    g.addColorStop(1, "rgba(255,255,255,0)")
                    ctx.globalAlpha = 1
                    ctx.fillStyle = g
                    ctx.fillRect(0, 0, w, h)
                }
                const drag = Math.exp(-dt * 2.6)
                const fadeDebris = 1 - clamp((t - T.warp) / 0.6)
                ctx.lineCap = "round"
                for (const p of particles) {
                    const ox = p.x
                    const oy = p.y
                    p.vx *= drag
                    p.vy *= drag
                    p.x += p.vx * dt
                    p.y += p.vy * dt
                    const sp = Math.hypot(p.vx, p.vy)
                    // colour: white hot at first, cooling to blue and violet
                    const cool = clamp((t - T.bang) / 1.8)
                    const r = Math.round(255 - cool * (p.hue < 0.5 ? 165 : 120))
                    const gg = Math.round(255 - cool * (p.hue < 0.5 ? 150 : 175))
                    const b = 255
                    ctx.strokeStyle = "rgb(" + r + "," + gg + "," + b + ")"
                    ctx.globalAlpha = p.life * fadeDebris * (0.5 + 0.5 * clamp(sp / 400))
                    ctx.lineWidth = p.size
                    ctx.beginPath()
                    ctx.moveTo(ox, oy)
                    // streaks while fast, dots once slow
                    ctx.lineTo(p.x + (sp < 20 ? 0.1 : 0), p.y)
                    ctx.stroke()
                }
            }

            // 3. Warp: stars stream toward the viewer, then slow into the landing
            if (bangAt >= 0 && t >= T.warp) {
                const into = clamp((t - T.warp) / (T.warpPeak - T.warp))
                const out = clamp((t - T.warpPeak) / (T.land - T.warpPeak))
                const speed = (easeIn(into) * (1 - ease(out)) * 2.4 + 0.05) * dt
                ctx.lineCap = "round"
                for (const s of warp) {
                    s.pz = s.z
                    s.z -= speed
                    if (s.z <= 0.02) {
                        s.z = 1
                        s.pz = 1
                        s.x = (rand() - 0.5) * 2
                        s.y = (rand() - 0.5) * 2
                    }
                    const k = Math.max(w, h) * 0.5
                    const x1 = cx + (s.x / s.z) * k
                    const y1 = cy + (s.y / s.z) * k
                    const x0 = cx + (s.x / s.pz) * k
                    const y0 = cy + (s.y / s.pz) * k
                    ctx.globalAlpha = clamp(1 - s.z) * clamp(into * 2) * (1 - out * 0.7)
                    ctx.strokeStyle = "#E8ECFF"
                    ctx.lineWidth = 0.6 + (1 - s.z) * 1.6
                    ctx.beginPath()
                    ctx.moveTo(x0, y0)
                    ctx.lineTo(x1, y1)
                    ctx.stroke()
                }
            }

            // the line in the debris
            const ln = lineRef.current
            if (ln) {
                const a = bangAt < 0 ? 0 : clamp((t - T.lineIn) / 0.9) * (1 - clamp((t - T.lineOut) / 0.5))
                ln.style.opacity = String(a)
                ln.style.transform = "translate3d(0," + (1 - ease(clamp((t - T.lineIn) / 1.2))) * 10 + "px,0)"
            }

            // fade to the world
            if (bangAt >= 0 && t >= T.land && !landed) {
                landed = true
                onLanding?.()
            }
            const cover = bangAt < 0 ? 0 : clamp((t - T.land) / (T.end - T.land))
            canvas.style.opacity = String(1 - cover)
            if (bangAt >= 0 && t >= T.end) {
                finish()
                return
            }
            raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener("resize", resize)
            window.removeEventListener("load", onWin)
        }
    }, [finish, onLanding])

    return (
        <div style={{ position: "fixed", inset: 0, zIndex: 50, pointerEvents: "none" }}>
            <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
            <div ref={lineRef} style={{ position: "absolute", left: 0, right: 0, top: "50%", marginTop: -20, textAlign: "center", padding: "0 24px", opacity: 0, fontFamily: "'Newsreader', Georgia, serif", fontStyle: "italic", fontWeight: 300, fontSize: "clamp(22px, 2.6vw, 38px)", letterSpacing: "-0.01em", color: "#F1EEE8" }}>
                {LINE}
            </div>
            <button
                type="button"
                className="skip-intro"
                onClick={() => {
                    onLanding?.()
                    finish()
                }}
                style={{ opacity: loaded ? 1 : 0, pointerEvents: loaded ? "auto" : "none", transition: "opacity 400ms ease", position: "absolute", right: 28, bottom: 24, background: "none", border: "none", color: "rgba(241,238,232,0.6)", fontFamily: "'Geist Mono', ui-monospace, monospace", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", cursor: "pointer", padding: 8 }}
            >
                Skip intro
            </button>
        </div>
    )
}
