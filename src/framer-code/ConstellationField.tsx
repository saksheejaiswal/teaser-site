import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

type Pt = [number, number]
type Shape = { cx: number; cy: number; scale: number; nodes: Pt[]; edges: [number, number][] }

// Nodes are local coords in -0.5..0.5, placed at (cx, cy) in the field.
// Figures go here once the constellation brief is ready.
const SHAPES: Shape[] = []

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function mulberry32(a: number) {
    return function () {
        a |= 0
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

interface Props {
    background: string
    starColor: string
    lineColor: string
    density: number
    hiddenDensity: number
    scopeRadius: number
    depth: number
    landX: number
    landY: number
    reticle: number
    crosshair: number
    follow: number
    focusTime: number
    readout: boolean
    idleWander: boolean
    seed: number
    message: string
    messageSize: number
    style?: React.CSSProperties
}

type Star = { x: number; y: number; r: number; a: number; ph: number; sp: number; z: number }
type Layer = { canvas: HTMLCanvasElement; z: number }

// Depth bands for the pre-rendered field. Each band moves as one image.
const FIELD_BANDS: [number, number][] = [
    [0.25, 0.5],
    [0.5, 0.75],
    [0.75, 1.0],
]

/**
 * Star field explored through a circular telescope scope that follows the pointer.
 * Nothing connects outside the scope. When the scope settles on an area it comes into focus
 * and shows what is hidden there. Hides the site's StarCursor while the pointer is over the field.
 * Performance: small stars are pre-rendered into a few depth layers; only bright stars are drawn live.
 */
export default function ConstellationField(props: Props) {
    const { background, starColor, lineColor, density, hiddenDensity, scopeRadius, depth, landX, landY, reticle, crosshair, follow, focusTime, readout, idleWander, seed, message, messageSize, style } = props
    const rootRef = React.useRef<HTMLDivElement>(null)
    const canvasRef = React.useRef<HTMLCanvasElement>(null)
    const isCanvas = RenderTarget.current() === RenderTarget.canvas

    React.useEffect(() => {
        const root = rootRef.current
        const canvas = canvasRef.current
        if (!root || !canvas) return
        const ctx = canvas.getContext("2d")
        if (!ctx) return

        const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        let w = 0
        let h = 0
        let dpr = 1
        let live: Star[] = []
        let fieldLayers: Layer[] = []
        let hiddenLayer: Layer | null = null
        let textLayer: HTMLCanvasElement | null = null
        const pointer = { cx: -9999, cy: -9999, last: -1e9, touch: false }
        const scope = { x: 0, y: 0, ready: false, speed: 0, focus: isCanvas ? 1 : 0 }
        let inside = false
        let raf = 0
        let visible = true
        let prev = performance.now()
        // Ready signal for the loader: fires once frames have run smoothly for a moment
        const startedAt = performance.now()
        let steady = 0
        let announced = false
        const announce = () => {
            if (announced) return
            announced = true
            ;(window as any).__scopeReady = true
            window.dispatchEvent(new Event("scope:ready"))
        }

        const setInside = (v: boolean) => {
            if (v === inside) return
            inside = v
            window.dispatchEvent(new CustomEvent("starcursor:hide", { detail: v }))
        }

        const makeLayer = (list: Star[], z: number): Layer => {
            const c = document.createElement("canvas")
            const lw = w + depth * 2
            const lh = h + depth * 2
            c.width = Math.max(1, Math.round(lw * dpr))
            c.height = Math.max(1, Math.round(lh * dpr))
            const lc = c.getContext("2d")
            if (lc) {
                lc.setTransform(dpr, 0, 0, dpr, 0, 0)
                lc.fillStyle = starColor
                for (const s of list) {
                    lc.globalAlpha = s.a
                    lc.beginPath()
                    lc.arc(s.x + depth, s.y + depth, s.r, 0, Math.PI * 2)
                    lc.fill()
                }
            }
            return { canvas: c, z }
        }

        // Hidden message: set once into its own layer, shown only inside the scope
        const makeText = () => {
            const text = (message || "").trim()
            if (!text) {
                textLayer = null
                return
            }
            const c = document.createElement("canvas")
            c.width = Math.max(1, Math.round(w * dpr))
            c.height = Math.max(1, Math.round(h * dpr))
            const lc = c.getContext("2d")
            if (!lc) return
            lc.setTransform(dpr, 0, 0, dpr, 0, 0)
            let size = messageSize > 0 ? messageSize : Math.max(24, Math.min(44, Math.round(w * 0.028)))
            const forced = text.split(/\n/).map((s) => s.trim()).filter(Boolean)
            if (forced.length > 1) {
                // Explicit lines: grow to fit the widest line across ~86% of the field
                lc.font = "italic 300 100px Newsreader, Georgia, serif"
                const widest = Math.max(...forced.map((s) => lc.measureText(s).width))
                const fitW = Math.floor((w * 0.86 * 100) / Math.max(1, widest))
                const fitH = Math.floor((h * 0.86) / (forced.length * 1.08))
                const fit = Math.min(fitW, fitH)
                size = messageSize > 0 ? Math.min(messageSize, fit) : fit
            }
            lc.font = "italic 300 " + size + "px Newsreader, Georgia, serif"
            lc.fillStyle = starColor
            lc.textAlign = "center"
            lc.textBaseline = "middle"
            const maxW = Math.min(w * 0.74, 1120)
            const lines: string[] = []
            let line = ""
            if (forced.length > 1) forced.forEach((s) => lines.push(s))
            else for (const word of text.split(" ")) {
                const test = line ? line + " " + word : word
                if (line && lc.measureText(test).width > maxW) {
                    lines.push(line)
                    line = word
                } else line = test
            }
            if (line) lines.push(line)
            const lh = size * (forced.length > 1 ? 1.08 : 1.3)
            const top = h / 2 - ((lines.length - 1) * lh) / 2
            lines.forEach((l, i) => lc.fillText(l, w / 2, top + i * lh))
            textLayer = c
        }
        const fontSet = (document as any).fonts
        if (fontSet && fontSet.load) fontSet.load("italic 300 40px Newsreader").then(() => w && makeText()).catch(() => {})

        const build = () => {
            // Layout size, not the on-screen size: previews and zoom can scale the page with a transform
            w = Math.max(1, root.clientWidth)
            h = Math.max(1, root.clientHeight)
            // 1.5x is visually the same for hairlines and dots on dark, with ~45% fewer pixels than 2x
            dpr = Math.min(window.devicePixelRatio || 1, 1.5)
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            canvas.style.width = "100%"
            canvas.style.height = "100%"
            const rand = mulberry32(seed)
            const area = (w * h) / (1440 * 900)
            const field: Star[] = Array.from({ length: Math.round(density * area) }, () => {
                const big = rand() < 0.08
                return { x: -depth + rand() * (w + depth * 2), y: -depth + rand() * (h + depth * 2), r: big ? 1.1 + rand() * 0.6 : 0.4 + rand() * 0.6, a: big ? 0.75 : 0.2 + rand() * 0.45, ph: rand() * Math.PI * 2, sp: 0.4 + rand() * 1.2, z: 0.25 + rand() * 0.75 }
            })
            // The star the loading moon becomes. Keep Land X / Y in step with the Moon Loader.
            const moonStar: Star = { x: landX * w, y: landY * h, r: 1.5, a: 0.95, ph: Math.PI / 2, sp: 0, z: 0.3 }
            const hidden: Star[] = Array.from({ length: Math.round(hiddenDensity * area) }, () => ({ x: -depth + rand() * (w + depth * 2), y: -depth + rand() * (h + depth * 2), r: 0.35 + rand() * 0.6, a: 0.35 + rand() * 0.55, ph: 0, sp: 0, z: 0.05 + rand() * 0.35 }))

            // Bright stars stay live so they can twinkle; the rest are baked into depth bands
            live = field.filter((s) => s.r > 1.05)
            live.push(moonStar)
            const quiet = field.filter((s) => s.r <= 1.05)
            fieldLayers = FIELD_BANDS.map(([lo, hi]) => makeLayer(quiet.filter((s) => s.z >= lo && (s.z < hi || hi === 1)), (lo + hi) / 2))
            hiddenLayer = makeLayer(hidden, 0.2)
            makeText()

            if (!scope.ready) {
                scope.x = w / 2
                scope.y = h / 2
                scope.ready = true
            }
        }

        const shapeNodes = (s: Shape) => {
            const size = s.scale * Math.min(w, h) * 1.25
            return s.nodes.map(([nx, ny]) => [s.cx * w + nx * size, s.cy * h + ny * size] as Pt)
        }

        const draw = (now: number, dt: number) => {
            const t = now / 1000
            // One layout read per frame
            const cr = canvas.getBoundingClientRect()

            // Where the scope is heading
            let px = w / 2
            let py = h / 2
            if (!isCanvas && pointer.last > 0) {
                const fx = (pointer.cx - cr.left) / Math.max(1, cr.width)
                const fy = (pointer.cy - cr.top) / Math.max(1, cr.height)
                if (!pointer.touch) setInside(fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1)
                px = clamp01(fx) * w
                py = clamp01(fy) * h
            } else if (!isCanvas && idleWander && !reduce) {
                // Drift only until the visitor first moves; after that the scope stays on the cursor
                px = w * (0.5 + 0.34 * Math.sin(t * 0.11))
                py = h * (0.5 + 0.3 * Math.sin(t * 0.17 + 1.3))
            }
            // Full size; the outer edge (ticks included) stops at the hero's bounds
            const baseR = Math.min(scopeRadius, Math.min(w, h) * 0.36)
            const edgeR = baseR + 13
            px = Math.min(Math.max(px, edgeR), w - edgeR)
            py = Math.min(Math.max(py, edgeR), h - edgeR)
            const k = isCanvas || reduce ? 1 : 1 - Math.pow(1 - follow, dt / 16.7)
            const ox = scope.x
            const oy = scope.y
            scope.x += (px - scope.x) * k
            scope.y += (py - scope.y) * k
            const v = Math.hypot(scope.x - ox, scope.y - oy) / Math.max(dt, 1)
            scope.speed += (v - scope.speed) * 0.2
            if (!isCanvas) {
                const settled = scope.speed < 0.12
                const rate = dt / (settled ? focusTime : focusTime * 0.3)
                scope.focus = settled ? Math.min(1, scope.focus + rate) : Math.max(0, scope.focus - rate)
            }
            const f = reduce ? 1 : scope.focus * scope.focus * (3 - 2 * scope.focus)
            const sx = scope.x
            const sy = scope.y

            // Scope retires as the hero scrolls away
            const exit = isCanvas ? 0 : clamp01(-cr.top / Math.max(1, cr.height))
            const ex = exit * exit * (3 - 2 * exit)
            const fade = 1 - Math.min(1, ex * 1.6)
            const R = Math.max(2, baseR * (1 - 0.9 * ex))

            // Depth offsets
            const nx = reduce ? 0 : (sx - w / 2) / (w / 2)
            const ny = reduce ? 0 : (sy - h / 2) / (h / 2)
            const ofx = (z: number) => -nx * depth * z
            const ofy = (z: number) => -ny * depth * z
            const lw = w + depth * 2
            const lh = h + depth * 2

            const drawField = (boost: number) => {
                for (const L of fieldLayers) ctx.drawImage(L.canvas, -depth + ofx(L.z), -depth + ofy(L.z), lw, lh)
                ctx.fillStyle = starColor
                for (const s of live) {
                    const tw = reduce ? 1 : 0.65 + 0.35 * Math.sin(t * s.sp + s.ph)
                    ctx.globalAlpha = Math.min(1, s.a * tw * boost)
                    ctx.beginPath()
                    ctx.arc(s.x + ofx(s.z), s.y + ofy(s.z), s.r, 0, Math.PI * 2)
                    ctx.fill()
                }
                ctx.globalAlpha = 1
            }

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.globalAlpha = 1
            ctx.fillStyle = background
            ctx.fillRect(0, 0, w, h)
            drawField(1)

            const allPts = SHAPES.map(shapeNodes)
            ctx.fillStyle = starColor
            for (const pts of allPts)
                for (const [x, y] of pts) {
                    ctx.globalAlpha = 0.7
                    ctx.beginPath()
                    ctx.arc(x, y, 1.3, 0, Math.PI * 2)
                    ctx.fill()
                }

            // Inside the scope
            ctx.save()
            ctx.beginPath()
            ctx.arc(sx, sy, R, 0, Math.PI * 2)
            ctx.clip()
            ctx.globalAlpha = 1
            ctx.fillStyle = background
            ctx.fillRect(sx - R, sy - R, R * 2, R * 2)
            ctx.fillStyle = starColor
            ctx.globalAlpha = 0.08
            ctx.fillRect(sx - R, sy - R, R * 2, R * 2)
            ctx.globalAlpha = 1
            drawField(1.25)
            if (hiddenLayer && f > 0.01) {
                ctx.globalAlpha = f
                ctx.drawImage(hiddenLayer.canvas, -depth + ofx(hiddenLayer.z), -depth + ofy(hiddenLayer.z), lw, lh)
            }
            // The message stays still (no depth shift) so it reads; legible while moving, crisp once focused
            if (textLayer) {
                ctx.globalAlpha = 0.45 + 0.5 * f
                ctx.drawImage(textLayer, 0, 0, w, h)
            }
            if (allPts.length) {
                ctx.strokeStyle = lineColor
                ctx.lineWidth = 0.8
                ctx.globalAlpha = 0.65 * f
                ctx.beginPath()
                SHAPES.forEach((s, i) => {
                    const pts = allPts[i]
                    for (const [a, b] of s.edges) {
                        ctx.moveTo(pts[a][0], pts[a][1])
                        ctx.lineTo(pts[b][0], pts[b][1])
                    }
                })
                ctx.stroke()
            }
            ctx.restore()

            // Crosshair across the whole field, broken around the scope
            const hx = Math.round(sx) + 0.5
            const hy = Math.round(sy) + 0.5
            const cg = R + 16
            ctx.strokeStyle = lineColor
            ctx.lineWidth = 0.6
            ctx.globalAlpha = crosshair * fade
            ctx.beginPath()
            ctx.moveTo(hx, 0)
            ctx.lineTo(hx, sy - cg)
            ctx.moveTo(hx, sy + cg)
            ctx.lineTo(hx, h)
            ctx.moveTo(0, hy)
            ctx.lineTo(sx - cg, hy)
            ctx.moveTo(sx + cg, hy)
            ctx.lineTo(w, hy)
            ctx.stroke()

            // Reticle: two rings at the same thin weight
            ctx.globalAlpha = crosshair * reticle * fade
            ctx.beginPath()
            ctx.arc(sx, sy, R, 0, Math.PI * 2)
            ctx.moveTo(sx + R + 7, sy)
            ctx.arc(sx, sy, R + 7, 0, Math.PI * 2)
            ctx.stroke()
            // Ticks where the crosshair crosses the rings
            ctx.lineWidth = 2
            ctx.globalAlpha = Math.min(1, crosshair * 2.2) * reticle * fade
            ctx.beginPath()
            ctx.moveTo(sx + R - 6, sy)
            ctx.lineTo(sx + R + 13, sy)
            ctx.moveTo(sx - R + 6, sy)
            ctx.lineTo(sx - R - 13, sy)
            ctx.moveTo(sx, sy + R - 6)
            ctx.lineTo(sx, sy + R + 13)
            ctx.moveTo(sx, sy - R + 6)
            ctx.lineTo(sx, sy - R - 13)
            ctx.stroke()
            ctx.lineWidth = 0.6
            ctx.globalAlpha = 0.3 * reticle * fade
            ctx.beginPath()
            ctx.moveTo(sx - R * 0.55, sy)
            ctx.lineTo(sx - R * 0.12, sy)
            ctx.moveTo(sx + R * 0.12, sy)
            ctx.lineTo(sx + R * 0.55, sy)
            ctx.moveTo(sx, sy - R * 0.55)
            ctx.lineTo(sx, sy - R * 0.12)
            ctx.moveTo(sx, sy + R * 0.12)
            ctx.lineTo(sx, sy + R * 0.55)
            ctx.stroke()

            if (readout) {
                const ra = (sx / w) * 24
                const raH = Math.floor(ra)
                const raM = Math.floor((ra - raH) * 60)
                const dec = Math.round(90 - (sy / h) * 180)
                const txt = "RA " + String(raH).padStart(2, "0") + "h " + String(raM).padStart(2, "0") + "m   DEC " + (dec >= 0 ? "+" : "-") + String(Math.abs(dec)).padStart(2, "0") + "°"
                ctx.globalAlpha = 0.6 * reticle * fade
                ctx.fillStyle = starColor
                ctx.font = "11px 'Geist Mono', ui-monospace, monospace"
                ctx.textAlign = "center"
                // Readout sits below the scope, or above it when there is no room below
                const below = sy + R + 34 <= h
                ctx.textBaseline = below ? "top" : "bottom"
                ctx.fillText(txt, sx, below ? sy + R + 18 : sy - R - 18)
            }
            ctx.globalAlpha = 1
        }

        const loop = (now: number) => {
            const raw = now - prev
            const dt = Math.min(64, raw)
            prev = now
            draw(now, dt)
            if (!announced) {
                steady = raw < 24 ? steady + 1 : 0
                if (steady >= 20 || now - startedAt > 3500) announce()
            }
            if (!isCanvas && visible) raf = requestAnimationFrame(loop)
        }

        // Input handlers only record the position; all layout reads happen once per frame in draw()
        const onMove = (e: PointerEvent) => {
            pointer.cx = e.clientX
            pointer.cy = e.clientY
            pointer.touch = e.pointerType === "touch"
            pointer.last = performance.now()
        }
        const onTouch = (e: TouchEvent) => {
            const tch = e.touches[0]
            if (!tch) return
            pointer.cx = tch.clientX
            pointer.cy = tch.clientY
            pointer.touch = true
            pointer.last = performance.now()
        }

        build()
        const ro = new ResizeObserver(() => {
            build()
            if (isCanvas) draw(performance.now(), 16)
        })
        ro.observe(root)

        if (isCanvas) {
            draw(performance.now(), 16)
            return () => ro.disconnect()
        }

        const io = new IntersectionObserver(([entry]) => {
            const was = visible
            visible = entry.isIntersecting
            if (!visible) setInside(false)
            if (visible && !was) {
                prev = performance.now()
                raf = requestAnimationFrame(loop)
            }
        })
        io.observe(root)
        window.addEventListener("pointermove", onMove, { passive: true })
        // Browsers fire "over" events when the element under a still cursor changes (e.g. the loader lifting),
        // which gives the cursor position without waiting for the first mouse move
        window.addEventListener("pointerover", onMove, { passive: true })
        window.addEventListener("touchstart", onTouch, { passive: true })
        window.addEventListener("touchmove", onTouch, { passive: true })
        raf = requestAnimationFrame(loop)

        return () => {
            cancelAnimationFrame(raf)
            ro.disconnect()
            io.disconnect()
            setInside(false)
            window.removeEventListener("pointermove", onMove)
            window.removeEventListener("pointerover", onMove)
            window.removeEventListener("touchstart", onTouch)
            window.removeEventListener("touchmove", onTouch)
        }
    }, [background, starColor, lineColor, density, hiddenDensity, scopeRadius, depth, landX, landY, reticle, crosshair, follow, focusTime, readout, idleWander, seed, message, messageSize, isCanvas])

    return (
        <div ref={rootRef} data-scope-field="" aria-hidden="true" style={{ ...style, position: "relative", width: "100%", height: "100%", minHeight: 200, overflow: "hidden", background }}>
            <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, display: "block", pointerEvents: "none" }} />
        </div>
    )
}

ConstellationField.defaultProps = {
    background: "#0E0D0B",
    starColor: "#EDE9E1",
    lineColor: "#EDE9E1",
    density: 260,
    hiddenDensity: 620,
    scopeRadius: 260,
    depth: 36,
    landX: 0.5,
    landY: 0.5,
    reticle: 1,
    crosshair: 0.28,
    follow: 1,
    focusTime: 450,
    readout: true,
    idleWander: true,
    seed: 7,
    message: "From patterns of thought\nto poetry of form.",
    messageSize: 0,
}

addPropertyControls(ConstellationField, {
    background: { type: ControlType.Color, title: "Background", defaultValue: "#0E0D0B" },
})
