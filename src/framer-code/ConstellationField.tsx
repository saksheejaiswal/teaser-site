import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"
import { bakeGrid, blurLevels, drawGalaxy, makeGalaxies, type Galaxy } from "./skyArt"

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
    weight: number
    focusTime: number
    readout: boolean
    idleWander: boolean
    seed: number
    artColor: string
    showFocus: boolean
    style?: React.CSSProperties
}

type Star = { x: number; y: number; r: number; a: number; ph: number; sp: number; z: number; band?: number }
type Layer = { canvas: HTMLCanvasElement; z: number }

// Depth bands for the pre-rendered field. Each band moves as one image.
// Blur steps inside the scope: 0 is sharp, 4 is the softest
const MAX_LEVEL = 4
// The scope magnifies what it looks at
const MAG = 1.7
// Focal depths: each star and galaxy sits at one of these; the focus ring brings one depth sharp at a time
const FOCALS = [-0.8, -0.4, 0, 0.4, 0.8]
const nearestFocal = (v: number) => FOCALS.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a))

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
    const { background, starColor, lineColor, density, hiddenDensity, scopeRadius, depth, landX, landY, reticle, crosshair, follow, weight, focusTime, readout, idleWander, seed, artColor, showFocus, style } = props
    const rootRef = React.useRef<HTMLDivElement>(null)
    const canvasRef = React.useRef<HTMLCanvasElement>(null)
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    // Focus ring: target is where the visitor set it, value eases toward it with some weight
    const focusRef = React.useRef({ value: 0, target: 0 })
    const sliderRef = React.useRef<HTMLDivElement>(null)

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
        // Inside the scope: one layer per focal depth, each with a sharp copy and four blurred copies
        let bands: { z: number; focal: number; levels: HTMLCanvasElement[] }[] = []
        let galaxies: Galaxy[] = []
        // Galaxies as the naked eye sees them outside the scope: faint smudges
        let smudge: HTMLCanvasElement | null = null
        let gridLayer: HTMLCanvasElement | null = null
        const revealAll = typeof location !== "undefined" && new URLSearchParams(location.search).has("reveal")
        const focus = focusRef.current
        // Turning the focus ring: hold the pointer down, the scope holds still, drag around it to turn
        const view = { left: 0, top: 0, k: 1, sx: 0, sy: 0 }
        const grab = { on: false, ang: 0, x: 0, used: false, glow: 0 }
        const lock = { err: 0, glow: 1 }
        const TURN = Math.PI * 0.8 // a turn of ~145 degrees runs focus across its full range
        const pointer = { cx: -9999, cy: -9999, last: -1e9, touch: false, frozen: false }
        const scope = { x: 0, y: 0, vx: 0, vy: 0, ready: false, speed: 0, focus: isCanvas ? 1 : 0 }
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

        const makeScope = (stars: Star[]) => {
            const lw = w + depth * 2
            const lh = h + depth * 2
            const bd = Math.min(dpr, 1.25)
            galaxies = makeGalaxies(mulberry32(seed * 17 + 3), w, h, 7, FOCALS)
            bands = FOCALS.map((fc, k) => {
                // Galaxies blur by averaging down; stars are redrawn per step as wider, dimmer discs,
                // the way a defocused star spreads its light instead of disappearing
                const g0 = document.createElement("canvas")
                g0.width = Math.max(1, Math.round(lw * bd))
                g0.height = Math.max(1, Math.round(lh * bd))
                const gc = g0.getContext("2d")
                if (gc) {
                    gc.setTransform(bd, 0, 0, bd, 0, 0)
                    for (const g of galaxies) if (g.focal === fc) drawGalaxy(gc, g, starColor, depth, depth)
                }
                const gal = blurLevels(g0, [2, 2, 2, 2])
                const mine = stars.filter((st) => st.band === k)
                // Every blurred step is drawn at half resolution so discs stay round and smooth
                const hb = bd / 2
                const levels = gal.map((gimg, L) => {
                    let c = gimg
                    if (L > 0) {
                        c = document.createElement("canvas")
                        c.width = Math.max(1, Math.round(lw * hb))
                        c.height = Math.max(1, Math.round(lh * hb))
                    }
                    const lc = c.getContext("2d")
                    if (lc) {
                        lc.imageSmoothingQuality = "high"
                        if (L > 0) lc.drawImage(gimg, 0, 0, c.width, c.height)
                        const sc = L > 0 ? hb : bd
                        lc.setTransform(sc, 0, 0, sc, 0, 0)
                        lc.fillStyle = starColor
                        const grow = L * 0.55 + L * L * 0.3
                        for (const st of mine) {
                            const a = Math.min(1, (st.a * 1.1) / (1 + L * 1.1))
                            const r = st.r + grow
                            // soft disc: faint wide halo plus a denser middle
                            lc.globalAlpha = a * (L > 0 ? 0.55 : 1)
                            lc.beginPath()
                            lc.arc(st.x + depth, st.y + depth, r, 0, Math.PI * 2)
                            lc.fill()
                            if (L > 0) {
                                lc.globalAlpha = a * 0.45
                                lc.beginPath()
                                lc.arc(st.x + depth, st.y + depth, r * 0.55, 0, Math.PI * 2)
                                lc.fill()
                            }
                        }
                    }
                    return c
                })
                // nearer depths shift more with the scope
                return { z: 0.1 + k * 0.12, focal: fc, levels }
            })
            const sm = document.createElement("canvas")
            sm.width = Math.max(1, Math.round(lw / 3))
            sm.height = Math.max(1, Math.round(lh / 3))
            const sc = sm.getContext("2d")
            if (sc) {
                sc.setTransform(1 / 3, 0, 0, 1 / 3, 0, 0)
                for (const g of galaxies) drawGalaxy(sc, g, starColor, depth, depth)
            }
            smudge = blurLevels(sm, [2])[1]
            gridLayer = bakeGrid(w, h, dpr, lineColor)
        }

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
            // Every star gets a focal depth; live (bright) stars keep theirs for their defocus discs
            for (const st of field) st.band = Math.floor(rand() * FOCALS.length)
            for (const st of hidden) st.band = Math.floor(rand() * FOCALS.length)
            moonStar.band = 2
            makeScope(quiet.concat(hidden))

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
            // The focus ring turns with some resistance, like a real focuser
            focus.value += (focus.target - focus.value) * (1 - Math.exp(-dt / 140))
            if (Math.abs(focus.target - focus.value) < 0.0005) focus.value = focus.target
            // One layout read per frame
            const cr = canvas.getBoundingClientRect()
            view.left = cr.left
            view.top = cr.top
            view.k = cr.width / Math.max(1, w)
            view.sx = scope.x
            view.sy = scope.y

            // Where the scope is heading
            let px = w / 2
            let py = h / 2
            if (!isCanvas && pointer.last > 0) {
                const fx = (pointer.cx - cr.left) / Math.max(1, cr.width)
                const fy = (pointer.cy - cr.top) / Math.max(1, cr.height)
                if (!pointer.touch && !pointer.frozen) setInside(fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1)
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
            const ox = scope.x
            const oy = scope.y
            if (isCanvas || reduce || weight <= 0) {
                const k = isCanvas || reduce ? 1 : 1 - Math.pow(1 - follow, dt / 16.7)
                scope.x += (px - scope.x) * k
                scope.y += (py - scope.y) * k
                scope.vx = 0
                scope.vy = 0
            } else {
                // Weighted scope: a damped spring, so it takes a moment to get going and eases to a stop
                // with a slight settle, like a heavy instrument on a mount. Stepped in fixed 4ms slices
                // so the feel is the same at 60Hz and 120Hz and never overshoots on a slow frame.
                const wn = 16 - 10 * Math.min(1, weight)
                const zeta = 0.93 - 0.04 * Math.min(1, weight)
                let left = dt
                while (left > 0) {
                    const s = Math.min(4, left) / 1000
                    scope.vx += (wn * wn * (px - scope.x) - 2 * zeta * wn * scope.vx) * s
                    scope.vy += (wn * wn * (py - scope.y) - 2 * zeta * wn * scope.vy) * s
                    scope.x += scope.vx * s
                    scope.y += scope.vy * s
                    left -= 4
                }
                // Keep the whole scope inside the field even during the settle
                scope.x = Math.min(Math.max(scope.x, edgeR), w - edgeR)
                scope.y = Math.min(Math.max(scope.y, edgeR), h - edgeR)
            }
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
            if (sliderRef.current) sliderRef.current.setAttribute("aria-valuenow", focus.target.toFixed(2))

            // Depth offsets
            const nx = reduce ? 0 : (sx - w / 2) / (w / 2)
            const ny = reduce ? 0 : (sy - h / 2) / (h / 2)
            const ofx = (z: number) => -nx * depth * z
            const ofy = (z: number) => -ny * depth * z
            const lw = w + depth * 2
            const lh = h + depth * 2

            const drawField = (boost: number, mult = 1) => {
                ctx.globalAlpha = mult
                for (const L of fieldLayers) ctx.drawImage(L.canvas, -depth + ofx(L.z), -depth + ofy(L.z), lw, lh)
                ctx.fillStyle = starColor
                for (const s of live) {
                    const tw = reduce ? 1 : 0.65 + 0.35 * Math.sin(t * s.sp + s.ph)
                    ctx.globalAlpha = Math.min(1, s.a * tw * boost) * mult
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
            if (smudge) {
                ctx.globalAlpha = 0.9
                ctx.drawImage(smudge, -depth + ofx(0.4), -depth + ofy(0.4), lw, lh)
            }
            if (gridLayer) {
                ctx.globalAlpha = fade
                ctx.drawImage(gridLayer, 0, 0, w, h)
            }
            ctx.globalAlpha = 1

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
            ctx.globalAlpha = 0.045
            ctx.fillRect(sx - R, sy - R, R * 2, R * 2)
            ctx.globalAlpha = 1
            // A real eyepiece: the view inside is magnified about the scope's centre, so a small move of the
            // scope sweeps the sky past quickly, and it carries a faint tremor that grows while the scope moves.
            const shake = reduce ? 0 : 0.35 + Math.min(1.5, scope.speed * 3)
            const jx = (Math.sin(t * 7.3) * 0.6 + Math.sin(t * 13.1 + 1.7) * 0.4) * shake
            const jy = (Math.sin(t * 6.1 + 0.9) * 0.6 + Math.sin(t * 11.7 + 2.3) * 0.4) * shake
            ctx.save()
            ctx.translate(sx + jx, sy + jy)
            ctx.scale(MAG, MAG)
            ctx.translate(-sx, -sy)
            // Focus by depth: each depth is sharp at its own focal setting and blurs with distance from it,
            // so turning the ring brings different stars and galaxies into focus. Moving the scope softens all.
            const soft = (1 - f) * 0.45
            for (const band of bands) {
                const d = Math.abs(focus.value - band.focal) / 0.4 + soft
                const m = Math.min(MAX_LEVEL, d * 1.7)
                const i0 = Math.min(MAX_LEVEL, Math.floor(m))
                const fr = m - i0
                const bx = -depth + ofx(band.z)
                const by = -depth + ofy(band.z)
                const put = (lv: number, wgt: number) => {
                    const c = band.levels[lv]
                    if (!c || wgt <= 0.002) return
                    // blurred light spreads, so it is lifted a little to stay visible
                    ctx.globalAlpha = Math.min(1, wgt * (1 + lv * 0.12))
                    ctx.drawImage(c, bx, by, lw, lh)
                }
                put(i0, 1 - fr)
                if (i0 < MAX_LEVEL) put(i0 + 1, fr)
            }
            // Bright stars: sharp points at their own depth, soft discs away from it
            ctx.fillStyle = starColor
            for (const st of live) {
                const fc = FOCALS[st.band ?? 2]
                const dd = Math.abs(focus.value - fc) / 0.4 + soft
                const tw = reduce ? 1 : 0.65 + 0.35 * Math.sin(t * st.sp + st.ph)
                ctx.globalAlpha = Math.min(1, (st.a * tw * 1.05) / (1 + dd * dd * 2.2))
                ctx.beginPath()
                ctx.arc(st.x + ofx(st.z), st.y + ofy(st.z), st.r * (1 + dd * 2.4), 0, Math.PI * 2)
                ctx.fill()
            }
            ctx.globalAlpha = 1
            ctx.restore()
            // Eyepiece vignette: the view darkens toward the rim
            const vg = ctx.createRadialGradient(sx, sy, R * 0.55, sx, sy, R)
            vg.addColorStop(0, "rgba(0,0,0,0)")
            vg.addColorStop(1, "rgba(0,0,0,0.6)")
            ctx.globalAlpha = 1
            ctx.fillStyle = vg
            ctx.fillRect(sx - R, sy - R, R * 2, R * 2)
            if (gridLayer) {
                ctx.globalAlpha = 0.6 * fade
                ctx.drawImage(gridLayer, 0, 0, w, h)
                ctx.globalAlpha = 1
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

            ctx.globalAlpha = 1

            // Preview aid: add ?reveal to the URL to see all the hidden art at once
            if (revealAll) {
                for (const band of bands) ctx.drawImage(band.levels[0], -depth, -depth, lw, lh)
            }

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
            // Focus lock: how far the ring is from the nearest focal depth (0 = locked)
            const near = nearestFocal(focus.value)
            const err = Math.min(1, Math.abs(focus.value - near) / 0.2)
            lock.err += (err - lock.err) * (1 - Math.exp(-dt / 90))
            const locked = lock.err < 0.08
            lock.glow += ((locked ? 1 : 0) - lock.glow) * (1 - Math.exp(-dt / 160))
            // The gap between the rim and the second ring opens as focus drifts and closes when it locks
            const gap = 4 + 10 * lock.err
            ctx.globalAlpha = crosshair * reticle * fade
            ctx.beginPath()
            ctx.arc(sx, sy, R, 0, Math.PI * 2)
            ctx.moveTo(sx + R + gap, sy)
            ctx.arc(sx, sy, R + gap, 0, Math.PI * 2)
            ctx.stroke()
            // Outer ring: closes in on the scope as focus locks, backs away as it drifts
            grab.glow += ((grab.on ? 1 : 0) - grab.glow) * (1 - Math.exp(-dt / 120))
            {
                const ro = R + gap + 7 + 34 * lock.err
                ctx.lineWidth = 0.6 + 0.5 * lock.glow
                ctx.globalAlpha = (0.16 + 0.3 * lock.glow + 0.2 * grab.glow) * reticle * fade
                ctx.beginPath()
                ctx.arc(sx, sy, ro, 0, Math.PI * 2)
                ctx.stroke()
                ctx.lineWidth = 0.6
            }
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
                const txt = "RA " + String(raH).padStart(2, "0") + "h " + String(raM).padStart(2, "0") + "m   DEC " + (dec >= 0 ? "+" : "-") + String(Math.abs(dec)).padStart(2, "0") + "°   FOCUS " + (focus.value >= 0 ? "+" : "−") + Math.abs(focus.value).toFixed(2) + (locked ? "  LOCK" : "")
                ctx.globalAlpha = 0.6 * reticle * fade
                ctx.fillStyle = starColor
                ctx.font = "11px 'Geist Mono', ui-monospace, monospace"
                ctx.textAlign = "center"
                // Readout sits below the scope, or above it when there is no room below
                const off = gap + 7 + 34 * lock.err + 14
                const below = sy + R + off + 34 <= h
                ctx.textBaseline = below ? "top" : "bottom"
                ctx.fillText(txt, sx, below ? sy + R + off : sy - R - off)
                // Guidance stays on; it steps back a little once the visitor has tried it
                if (!pointer.touch) {
                    ctx.globalAlpha = (grab.used ? 0.28 : 0.45) * reticle * fade
                    ctx.fillText("DRAG AND HOLD TO FOCUS", sx, below ? sy + R + off + 16 : sy - R - off - 16)
                }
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
        const angleAt = (x: number, y: number) => Math.atan2(y - (view.top + view.sy * view.k), x - (view.left + view.sx * view.k))
        const onDown = (e: PointerEvent) => {
            if (e.pointerType === "touch" || e.button !== 0) return
            const tgt = e.target as Element | null
            if (!tgt || !root.contains(tgt) || (tgt.closest && tgt.closest("a, button, [role='slider']"))) return
            e.preventDefault()
            grab.on = true
            grab.used = true
            grab.ang = angleAt(e.clientX, e.clientY)
            grab.x = e.clientX
        }
        const onUp = () => {
            if (grab.on) {
                // Let go near a focal depth and the ring settles into it
                const near = nearestFocal(focus.target)
                if (Math.abs(focus.target - near) < 0.09) focus.target = near
            }
            grab.on = false
        }
        const onMove = (e: PointerEvent) => {
            if (grab.on) {
                // Near the scope's centre the angle is unstable, so fall back to sideways movement there
                const dx = e.clientX - (view.left + view.sx * view.k)
                const dy = e.clientY - (view.top + view.sy * view.k)
                const a = angleAt(e.clientX, e.clientY)
                let d: number
                if (Math.hypot(dx, dy) > 40) {
                    d = Math.atan2(Math.sin(a - grab.ang), Math.cos(a - grab.ang)) / TURN
                } else {
                    d = (e.clientX - grab.x) / 120
                }
                grab.ang = a
                grab.x = e.clientX
                focus.target = Math.min(1, Math.max(-1, focus.target + d))
                return
            }
            pointer.frozen = false
            pointer.cx = e.clientX
            pointer.cy = e.clientY
            pointer.touch = e.pointerType === "touch"
            pointer.last = performance.now()
        }
        const onTouch = (e: TouchEvent) => {
            const tch = e.touches[0]
            if (!tch) return
            const tgt = e.target as Element | null
            if (tgt && tgt.closest && tgt.closest("[data-scope-ignore]")) return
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
        const onKey = (e: KeyboardEvent) => {
            const el = document.activeElement as HTMLElement | null
            if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return
            if (e.key === "[") focus.target = Math.max(-1, focus.target - 0.1)
            else if (e.key === "]") focus.target = Math.min(1, focus.target + 0.1)
        }
        window.addEventListener("keydown", onKey)
        root.addEventListener("pointerdown", onDown)
        window.addEventListener("pointerup", onUp)
        window.addEventListener("pointercancel", onUp)
        window.addEventListener("blur", onUp)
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
            window.removeEventListener("keydown", onKey)
            root.removeEventListener("pointerdown", onDown)
            window.removeEventListener("pointerup", onUp)
            window.removeEventListener("pointercancel", onUp)
            window.removeEventListener("blur", onUp)
            window.removeEventListener("pointermove", onMove)
            window.removeEventListener("pointerover", onMove)
            window.removeEventListener("touchstart", onTouch)
            window.removeEventListener("touchmove", onTouch)
        }
    }, [background, starColor, lineColor, density, hiddenDensity, scopeRadius, depth, landX, landY, reticle, crosshair, follow, weight, focusTime, readout, idleWander, seed, artColor, isCanvas])

    const nudge = (d: number) => {
        const f = focusRef.current
        f.target = Math.min(1, Math.max(-1, f.target + d))
    }
    const onSliderKey = (e: React.KeyboardEvent) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") nudge(-0.05)
        else if (e.key === "ArrowRight" || e.key === "ArrowUp") nudge(0.05)
        else if (e.key === "Home" || e.key === "0") focusRef.current.target = 0
        else return
        e.preventDefault()
    }
    // Keeps the keyboard focus control available while staying out of sight
    const srOnly: React.CSSProperties = { position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden", clip: "rect(0,0,0,0)", whiteSpace: "nowrap", border: 0 }

    return (
        <div ref={rootRef} data-scope-field="" style={{ ...style, position: "relative", width: "100%", height: "100%", minHeight: 200, overflow: "hidden", background }}>
            <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, display: "block", pointerEvents: "none" }} />
            {showFocus && !isCanvas ? (
                <div ref={sliderRef} role="slider" tabIndex={0} aria-label="Scope focus. Use arrow keys to turn the focus ring." aria-valuemin={-1} aria-valuemax={1} aria-valuenow={0} onKeyDown={onSliderKey} style={srOnly} />
            ) : null}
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
    weight: 0.6,
    artColor: "#EDE9E1",
    showFocus: true,
}

addPropertyControls(ConstellationField, {
    background: { type: ControlType.Color, title: "Background", defaultValue: "#0E0D0B" },
})
