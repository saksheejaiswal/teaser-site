import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface Props {
    background: string
    moonColor: string
    earthshine: string
    moonSize: number
    phaseMs: number
    zoomMs: number
    landX: number
    landY: number
    oncePerSession: boolean
    style?: React.CSSProperties
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const expoInOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2)
const smooth = (t: number) => {
    const x = clamp(t, 0, 1)
    return x * x * (3 - 2 * x)
}

function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, p: number, moonColor: string, earthshine: string, glow: number) {
    ctx.save()
    ctx.translate(x, y)
    if (R <= 3) {
        ctx.fillStyle = moonColor
        ctx.beginPath()
        ctx.arc(0, 0, R, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
        return
    }
    // Mirror so the moon fills from the left
    ctx.scale(-1, 1)
    const base = ctx.globalAlpha
    if (glow > 0 && p > 0.6) {
        const halo = ctx.createRadialGradient(0, 0, R, 0, 0, R * 1.9)
        halo.addColorStop(0, "rgba(237,233,225,0.06)")
        halo.addColorStop(1, "rgba(237,233,225,0)")
        ctx.globalAlpha = base * glow * smooth((p - 0.6) / 0.4)
        ctx.fillStyle = halo
        ctx.fillRect(-R * 1.9, -R * 1.9, R * 3.8, R * 3.8)
        ctx.globalAlpha = base
    }
    // Earthshine: the unlit side, faintly visible
    ctx.fillStyle = earthshine
    ctx.beginPath()
    ctx.arc(0, 0, R, 0, Math.PI * 2)
    ctx.fill()
    // Lit side: right limb plus a terminator ellipse, waxing from new to full
    if (p > 0.002) {
        const k = Math.cos(Math.PI * p)
        const crescent = k > 0
        ctx.beginPath()
        ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false)
        ctx.ellipse(0, 0, Math.max(0.0001, R * Math.abs(k)), R, 0, Math.PI / 2, crescent ? -Math.PI / 2 : Math.PI * 1.5, crescent)
        ctx.closePath()
        ctx.fillStyle = moonColor
        ctx.fill()
    }
    ctx.restore()
}

/**
 * Page loader: a small moon waxes from new to full while the page loads, then shrinks and travels
 * to a point in the hero star field and becomes a star as the overlay fades.
 * Place once per page; it covers the viewport itself.
 */
export default function MoonLoader(props: Props) {
    const { background, moonColor, earthshine, moonSize, phaseMs, zoomMs, landX, landY, oncePerSession, style } = props
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const rootRef = React.useRef<HTMLDivElement>(null)
    const canvasRef = React.useRef<HTMLCanvasElement>(null)
    const [done, setDone] = React.useState(false)

    React.useEffect(() => {
        const canvas = canvasRef.current
        const root = rootRef.current
        if (!canvas || !root) return
        const ctx = canvas.getContext("2d")
        if (!ctx) return

        if (isCanvas) {
            const s = 40
            canvas.width = s * 2
            canvas.height = s * 2
            ctx.setTransform(2, 0, 0, 2, 0, 0)
            ctx.fillStyle = background
            ctx.fillRect(0, 0, s, s)
            drawMoon(ctx, s / 2, s / 2, 12, 0.7, moonColor, earthshine, 1)
            return
        }

        if (oncePerSession) {
            try {
                if (window.sessionStorage.getItem("moon-loader-seen")) {
                    setDone(true)
                    return
                }
                window.sessionStorage.setItem("moon-loader-seen", "1")
            } catch (e) {}
        }

        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        const html = document.documentElement
        const prevOverflow = html.style.overflow
        html.style.overflow = "hidden"
        let unlocked = false
        const unlock = () => {
            if (unlocked) return
            unlocked = true
            html.style.overflow = prevOverflow
            root.style.pointerEvents = "none"
        }
        try {
            if ("scrollRestoration" in history) history.scrollRestoration = "manual"
        } catch (e) {}
        window.scrollTo(0, 0)

        let loaded = document.readyState === "complete"
        let fontsReady = false
        const onLoad = () => {
            loaded = true
        }
        window.addEventListener("load", onLoad)
        const fonts = (document as any).fonts
        if (fonts && fonts.ready) fonts.ready.then(() => (fontsReady = true))
        else fontsReady = true
        // Hold until the hero scope is running smoothly, if this page has one
        let scopeReady = !!(window as any).__scopeReady || !document.querySelector("[data-scope-field]")
        const onScopeReady = () => {
            scopeReady = true
        }
        window.addEventListener("scope:ready", onScopeReady)
        const fallback = setTimeout(() => {
            loaded = true
            fontsReady = true
            scopeReady = true
        }, 6000)

        let w = 0
        let h = 0
        let dpr = 1
        const resize = () => {
            w = window.innerWidth
            h = window.innerHeight
            dpr = Math.min(window.devicePixelRatio || 1, 2)
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
        }
        resize()
        window.addEventListener("resize", resize)
        // The canvas now paints the background itself
        root.style.background = "transparent"

        const t0 = performance.now()
        // After everything reports ready, also wait until the page itself renders smoothly
        // (hydration, images and code components settle), so the hero is responsive the moment it shows
        let lastFrame = t0
        let calm = 0
        let readyAt = -1
        let shownP = 0
        let zoomAt = -1
        let raf = 0

        const tick = (now: number) => {
            const el = now - t0
            const raw = now - lastFrame
            lastFrame = now
            const reported = loaded && fontsReady && scopeReady
            if (reported) {
                if (readyAt < 0) readyAt = now
                calm = raw < 20 ? calm + 1 : 0
            }
            const ready = reported && (calm >= 30 || now - readyAt > 2500)
            let target = reduce ? 1 : easeInOut(Math.min(1, el / phaseMs))
            if (!ready) target = Math.min(target, 0.9)
            shownP += (target - shownP) * 0.18
            if (target === 1 && shownP > 0.995) shownP = 1
            if (zoomAt < 0 && ready && shownP === 1) zoomAt = now + (reduce ? 0 : 250)

            let z = 0
            if (zoomAt > 0 && now >= zoomAt) {
                unlock()
                z = Math.min(1, (now - zoomAt) / (reduce ? 400 : zoomMs))
            }
            const ez = reduce ? 0 : expoInOut(z)
            // Always shrinks in place at the centre of the viewport
            const cx = w / 2
            const cy = h / 2
            const R = moonSize + (1.5 - moonSize) * ez
            const bgAlpha = 1 - smooth((z - 0.12) / 0.62)

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.globalAlpha = 1
            ctx.clearRect(0, 0, w, h)
            ctx.globalAlpha = bgAlpha
            ctx.fillStyle = background
            ctx.fillRect(0, 0, w, h)

            let moonAlpha = reduce ? bgAlpha : 1
            if (z >= 1) {
                const tail = (now - zoomAt - (reduce ? 400 : zoomMs)) / 300
                moonAlpha = reduce ? 0 : 1 - clamp(tail, 0, 1)
                if (tail >= 1 || reduce) {
                    setDone(true)
                    return
                }
            }
            ctx.globalAlpha = moonAlpha
            drawMoon(ctx, cx, cy, R, shownP, moonColor, earthshine, 1 - ez)
            raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)

        return () => {
            cancelAnimationFrame(raf)
            clearTimeout(fallback)
            window.removeEventListener("load", onLoad)
            window.removeEventListener("scope:ready", onScopeReady)
            window.removeEventListener("resize", resize)
            unlock()
        }
    }, [isCanvas, background, moonColor, earthshine, moonSize, phaseMs, zoomMs, landX, landY, oncePerSession])

    if (isCanvas) {
        return (
            <div style={{ ...style, width: 40, height: 40, position: "relative", overflow: "hidden" }}>
                <div ref={rootRef} style={{ position: "absolute", inset: 0 }}>
                    <canvas ref={canvasRef} style={{ width: 40, height: 40, display: "block" }} />
                </div>
            </div>
        )
    }

    if (done) return <div style={{ ...style, width: 1, height: 1, pointerEvents: "none" }} aria-hidden="true" />

    return (
        <div style={{ ...style, width: 1, height: 1 }} aria-hidden="true">
            <div ref={rootRef} style={{ position: "fixed", inset: 0, zIndex: 2147483000, background, pointerEvents: "auto" }}>
                <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
            </div>
        </div>
    )
}

MoonLoader.defaultProps = {
    background: "#0E0D0B",
    moonColor: "#EDE9E1",
    earthshine: "rgba(150, 160, 175, 0.10)",
    moonSize: 44,
    phaseMs: 1800,
    zoomMs: 1200,
    landX: 0.5,
    landY: 0.5,
    oncePerSession: false,
}

addPropertyControls(MoonLoader, {
    background: { type: ControlType.Color, title: "Background", defaultValue: "#0E0D0B" },
    moonColor: { type: ControlType.Color, title: "Moon", defaultValue: "#EDE9E1" },
    earthshine: { type: ControlType.Color, title: "Earthshine", defaultValue: "rgba(150, 160, 175, 0.10)" },
    moonSize: { type: ControlType.Number, title: "Moon Size", min: 16, max: 120, step: 2, unit: "px", defaultValue: 44 },
    phaseMs: { type: ControlType.Number, title: "Phases", min: 600, max: 5000, step: 100, unit: "ms", defaultValue: 1800 },
    zoomMs: { type: ControlType.Number, title: "Zoom Out", min: 400, max: 3000, step: 100, unit: "ms", defaultValue: 1200 },
    oncePerSession: { type: ControlType.Boolean, title: "Once / Session", defaultValue: false },
})
