import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

type Pt = [number, number]

// Paper plane ("send") figure, local coords in -0.5..0.5.
const NODES: Pt[] = [
    [0.5, -0.42], // 0 tip
    [-0.5, -0.02], // 1 tail
    [-0.1, 0.1], // 2 fold
    [0.02, 0.46], // 3 keel
]
// Nodes: 0 tip, 1 top point, 2 inner fold, 3 bottom point.
// Two passes, each drawn fresh as one stroke and cleared as soon as it completes:
// blue: fold to tip, tip to top, top to fold, fold to bottom, bottom to tip
// green: tip to fold, fold to top, top to tip, tip to bottom, bottom to fold
const PASSES: [number, number][][] = [
    [[2, 0], [0, 1], [1, 2], [2, 3], [3, 0]],
    [[0, 2], [2, 1], [1, 0], [0, 3], [3, 2]],
]
// Time weight of each line in a pass: it sets off quickly and slows a little at every star it reaches
const WEIGHTS = [0.5, 0.6, 0.95, 1.3, 1.7]
const CUM = WEIGHTS.reduce((acc, wt) => acc.concat(acc[acc.length - 1] + wt), [0] as number[])
const TOTAL = CUM[CUM.length - 1]
// Fraction of a pass (0..1) to position along it in lines (0..5)
const stepPos = (u: number) => {
    const t = Math.min(1, Math.max(0, u)) * TOTAL
    let k = 0
    while (k < WEIGHTS.length - 1 && t > CUM[k + 1]) k++
    return k + Math.min(1, (t - CUM[k]) / WEIGHTS[k])
}

const FLASH_MS = 520

function mulberry32(a: number) {
    return function () {
        a |= 0
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function toRgb(c: string): string {
    const m = /^#?([0-9a-f]{6})$/i.exec(c.trim())
    if (m) {
        const n = parseInt(m[1], 16)
        return ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255)
    }
    const open = c.indexOf("(")
    const close = c.indexOf(")")
    if (open >= 0 && close > open) return c.slice(open + 1, close).split(",").slice(0, 3).map((p) => p.trim()).join(",")
    return "237,233,225"
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

// Quick attack, slower settle
function flash(dt: number) {
    if (dt < 0 || dt > FLASH_MS) return 0
    if (dt < 70) return dt / 70
    const k = 1 - (dt - 70) / (FLASH_MS - 70)
    return k * k
}

interface Props {
    background: string
    starColor: string
    lineColor: string
    density: number
    figureX: number
    figureY: number
    figureSize: number
    anchor: string
    inset: number
    gap: number
    arrowWidth: number
    showFigure: boolean
    drawMs: number
    holdMs: number
    fadeMs: number
    delayMs: number
    restMs: number
    seed: number
    links: { label: string; link?: string }[]
    textColor: string
    linkFont: string
    style?: React.CSSProperties
}

/**
 * Full-bleed star field with a paper-plane constellation drawn as one moving stroke: bright at the head,
 * dimmer behind. Each star flashes briefly as the stroke reaches it. Holds, fades and repeats.
 */
export default function ContactSky(props: Props) {
    const { background, starColor, lineColor, density, figureX, figureY, figureSize, anchor, inset, gap, arrowWidth, showFigure, drawMs, holdMs, fadeMs, delayMs, restMs, seed, links, textColor, linkFont, style } = props
    const rootRef = React.useRef<HTMLDivElement>(null)
    const canvasRef = React.useRef<HTMLCanvasElement>(null)
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const [box, setBox] = React.useState({ w: 1200, h: 800 })
    React.useEffect(() => {
        const root = rootRef.current
        if (!root) return
        const ro = new ResizeObserver(() => setBox({ w: root.clientWidth, h: root.clientHeight }))
        ro.observe(root)
        return () => ro.disconnect()
    }, [])
    // Links sit centred under the figure's lowest star
    const figSize = figureSize * Math.min(box.w, box.h)
    const linksTop = figureY * box.h + 0.46 * figSize + 48
    const linksLeft = figureX * box.w

    React.useEffect(() => {
        const root = rootRef.current
        const canvas = canvasRef.current
        if (!root || !canvas) return
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        const rgb = toRgb(lineColor)

        let w = 0
        let h = 0
        let dpr = 1
        let stars: { x: number; y: number; r: number; a: number; ph: number; sp: number }[] = []
        let raf = 0
        let visible = true
        let shown = true
        let t0 = performance.now()

        const build = () => {
            w = Math.max(1, root.clientWidth)
            h = Math.max(1, root.clientHeight)
            dpr = Math.min(window.devicePixelRatio || 1, 2)
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            const rand = mulberry32(seed)
            stars = Array.from({ length: Math.round((density * w * h) / (1440 * 900)) }, () => {
                const big = rand() < 0.08
                return { x: rand() * w, y: rand() * h, r: big ? 1.1 + rand() * 0.6 : 0.4 + rand() * 0.6, a: big ? 0.75 : 0.2 + rand() * 0.45, ph: rand() * Math.PI * 2, sp: 0.4 + rand() * 1.2 }
            })
        }

        const draw = (now: number) => {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.globalAlpha = 1
            ctx.fillStyle = background
            ctx.fillRect(0, 0, w, h)
            const t = now / 1000
            ctx.fillStyle = starColor
            for (const s of stars) {
                ctx.globalAlpha = s.a * (reduce || isCanvas ? 1 : 0.65 + 0.35 * Math.sin(t * s.sp + s.ph))
                ctx.beginPath()
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
                ctx.fill()
            }

            // Archived: the send figure is switched off; only the star field draws
            if (!showFigure) {
                ctx.globalAlpha = 1
                return
            }
            const size = figureSize * Math.min(w, h)
            // Bottom-left: the tail star sits on the left inset, the keel star on the bottom inset
            const cx = anchor === "bottomLeft" ? inset + 0.5 * size : figureX * w
            const cy = anchor === "bottomLeft" ? h - inset - 0.46 * size : figureY * h
            let pts = NODES.map(([nx, ny]) => [cx + nx * size, cy + ny * size] as Pt)
            if (anchor === "bottomLeft") {
                // Arrowhead flush to the right edge, its point and inner fold on the work section's progress line
                // (same formula as ProjectStack).
                const horizon = Math.round(h - Math.min(88, h * 0.2) - 172)
                const half = Math.max(30, Math.min(arrowWidth * 0.506, horizon - 120, h - horizon - 20))
                const S = half / 0.506
                // Sits to the left of the headline, its point a gap short of the headline's left edge (pointing at it)
                let head: Element | null = null
                let up: Element | null = root.parentElement
                for (let i = 0; i < 5 && up && !head; i++) {
                    head = up.querySelector("h2")
                    up = up.parentElement
                }
                const hb = head ? head.getBoundingClientRect() : null
                const tipX = hb ? Math.max(S + 2, hb.left - root.getBoundingClientRect().left - gap) : w - 2
                pts = [
                    [tipX, horizon],
                    [tipX - S, horizon - half],
                    [tipX - S * 0.707, horizon],
                    [tipX - S, horizon + half],
                ]
            }
            const segs = WEIGHTS.length
            const arrive = (k: number) => (CUM[k + 1] / TOTAL) * drawMs
            const passLen = drawMs + holdMs + fadeMs
            const slot = passLen + restMs

            const cycle = PASSES.length * slot
            const since = now - t0 - delayMs
            const still = isCanvas || reduce
            const el = still ? drawMs + 1 : since < 0 ? -1 : since % cycle
            const slotI = el < 0 ? -1 : Math.floor(el / slot)
            const inPass = el >= 0 && el - slotI * slot < passLen
            const pi = still ? 0 : inPass ? slotI : -1
            const active = pi >= 0 && pi < PASSES.length
            const edges = active ? PASSES[pi] : PASSES[0]
            const lt = still ? el : active ? el - pi * slot : -1
            const pos = lt < 0 ? 0 : stepPos(lt / drawMs)
            const fade = !active ? 0 : lt < drawMs + holdMs ? 1 : Math.max(0, 1 - (lt - drawMs - holdMs) / fadeMs)
            const moving = active && !still && pos < segs
            const at = (a: Pt, b: Pt, f: number): Pt => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]

            ctx.lineWidth = 0.9
            ctx.lineCap = "round"
            if (active) {
                edges.forEach(([ai, bi], k) => {
                    const f = clamp01(pos - k)
                    if (f <= 0.001) return
                    const a = pts[ai]
                    const hd = at(a, pts[bi], f)
                    const live = moving && k === Math.floor(pos)
                    const g = ctx.createLinearGradient(a[0], a[1], hd[0], hd[1])
                    g.addColorStop(0, "rgba(" + rgb + "," + (0.05 * fade).toFixed(3) + ")")
                    g.addColorStop(1, "rgba(" + rgb + "," + ((live ? 0.5 : 0.32) * fade).toFixed(3) + ")")
                    ctx.globalAlpha = 1
                    ctx.strokeStyle = g
                    ctx.beginPath()
                    ctx.moveTo(a[0], a[1])
                    ctx.lineTo(hd[0], hd[1])
                    ctx.stroke()
                })
            }

            ctx.fillStyle = starColor
            ctx.strokeStyle = starColor
            pts.forEach(([x, y], i) => {
                let fl = 0
                if (!still && active) {
                    if (i === edges[0][0]) fl = flash(lt)
                    edges.forEach((e, k) => {
                        if (e[1] === i) fl = Math.max(fl, flash(lt - arrive(k)))
                    })
                }
                ctx.globalAlpha = 0.45 + 0.25 * fl
                ctx.beginPath()
                ctx.arc(x, y, 1.3 + 0.9 * fl, 0, Math.PI * 2)
                ctx.fill()
                if (fl > 0.02) {
                    const L = 2 + 5 * fl
                    ctx.globalAlpha = 0.35 * fl
                    ctx.lineWidth = 0.8
                    ctx.beginPath()
                    ctx.moveTo(x - L, y)
                    ctx.lineTo(x + L, y)
                    ctx.moveTo(x, y - L)
                    ctx.lineTo(x, y + L)
                    ctx.stroke()
                    const glow = ctx.createRadialGradient(x, y, 0, x, y, 10 + 8 * fl)
                    glow.addColorStop(0, "rgba(" + rgb + "," + (0.14 * fl).toFixed(3) + ")")
                    glow.addColorStop(1, "rgba(" + rgb + ",0)")
                    ctx.globalAlpha = 1
                    ctx.fillStyle = glow
                    ctx.fillRect(x - 20, y - 20, 40, 40)
                    ctx.fillStyle = starColor
                }
            })

            if (moving) {
                const k = Math.floor(pos)
                const hd = at(pts[edges[k][0]], pts[edges[k][1]], pos - k)
                ctx.globalAlpha = 0.55
                ctx.beginPath()
                ctx.arc(hd[0], hd[1], 1.2, 0, Math.PI * 2)
                ctx.fill()
            }
            ctx.globalAlpha = 1
        }

        // The plane waits until the section fills the viewport (the work section has scrolled fully away),
        // then starts after its delay; scrolling back out puts it back to waiting
        let fullyIn = false
        const loop = (now: number) => {
            const work = document.getElementById("work")
            const inNow = !work || work.getBoundingClientRect().bottom <= 1
            if (inNow !== fullyIn) {
                fullyIn = inNow
                t0 = now
            }
            if (!fullyIn && !isCanvas) t0 = now
            draw(now)
            if (!isCanvas && visible && shown) raf = requestAnimationFrame(loop)
        }
        // The footer reveal tells us when the section is actually on show; draw from the start each time
        const onShow = (e: Event) => {
            const v = !!(e as CustomEvent).detail
            if (v && !shown) {
                shown = true
                t0 = performance.now()
                cancelAnimationFrame(raf)
                raf = requestAnimationFrame(loop)
            } else if (!v) shown = false
        }
        window.addEventListener("contact:show", onShow)

        build()
        const ro = new ResizeObserver(() => {
            build()
            if (isCanvas) draw(performance.now())
        })
        ro.observe(root)

        if (isCanvas) {
            draw(performance.now())
            return () => ro.disconnect()
        }

        const io = new IntersectionObserver(([entry]) => {
            const was = visible
            visible = entry.isIntersecting
            if (visible && !was && shown) raf = requestAnimationFrame(loop)
        })
        io.observe(root)
        raf = requestAnimationFrame(loop)
        return () => {
            cancelAnimationFrame(raf)
            ro.disconnect()
            io.disconnect()
            window.removeEventListener("contact:show", onShow)
        }
    }, [background, starColor, lineColor, density, figureX, figureY, figureSize, anchor, inset, gap, arrowWidth, showFigure, drawMs, holdMs, fadeMs, delayMs, restMs, seed, isCanvas])

    return (
        <div ref={rootRef} style={{ ...style, position: "relative", width: "100%", height: "100%", minHeight: 200, overflow: "hidden", background }}>
            <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", pointerEvents: "none" }} />
            <div style={{ position: "absolute", left: linksLeft, top: linksTop, transform: "translateX(-50%)", display: "flex", gap: 36, whiteSpace: "nowrap" }}>
                {(links || []).map((l, i) => {
                    const st: React.CSSProperties = { fontFamily: linkFont, fontSize: 17, lineHeight: 1.3, color: textColor, textDecoration: "underline", textUnderlineOffset: 5, textDecorationThickness: 1, textDecorationColor: "rgba(237,233,225,0.35)" }
                    return l.link ? (
                        <a key={i} href={l.link} target={l.link.indexOf("mailto:") === 0 ? undefined : "_blank"} rel="noopener" style={st}>
                            {l.label}
                        </a>
                    ) : (
                        <span key={i} style={{ ...st, textDecoration: "none" }}>
                            {l.label}
                        </span>
                    )
                })}
            </div>
        </div>
    )
}

ContactSky.defaultProps = {
    background: "#0E0D0B",
    starColor: "#EDE9E1",
    lineColor: "#EDE9E1",
    density: 260,
    figureX: 0.3,
    figureY: 0.62,
    figureSize: 0.5,
    anchor: "bottomLeft",
    inset: 32,
    gap: 96,
    arrowWidth: 220,
    showFigure: false,
    drawMs: 3200,
    holdMs: 150,
    fadeMs: 450,
    delayMs: 1200,
    restMs: 5000,
    seed: 23,
    links: [],
    textColor: "#EDE9E1",
    linkFont: "Newsreader, Georgia, serif",
}

addPropertyControls(ContactSky, {
    background: { type: ControlType.Color, title: "Background", defaultValue: "#0E0D0B" },
})
