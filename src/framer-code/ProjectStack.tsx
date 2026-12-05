import * as React from "react"
import { useNavigate } from "react-router-dom"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

// Ported from Framer: internal links now use React Router instead of Framer's router.

export interface Project {
    title: string
    line: string
    category: string
    year: string
    color: string
    image?: { src: string; alt?: string }
    video?: string
    link?: string
    cta?: string
}

interface Props {
    projects: Project[]
    stepHeight: number
    snap: boolean
    peek: number
    textColor: string
    mutedColor: string
    titleFont: string
    labelFont: string
    ctaLabel: string
    heading: string
    previewIndex: number
    mediaBlur: number
    mediaGrain: number
    grainUrl?: string | null
    style?: React.CSSProperties
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (x: number) => {
    const t = clamp(x, 0, 1)
    return t * t * (3 - 2 * t)
}
// Holds each project for most of its scroll distance, then moves quickly to the next.
const dwell = (raw: number) => {
    const i = Math.floor(raw)
    const f = raw - i
    return i + smooth((f - 0.3) / 0.4)
}
// Extra scroll, in project steps, spent holding the first project before moving on and the last before the exit
const HOLD_START = 0.4
const HOLD_END = 0.8

// Visible band of a full-bleed panel at offset d from the active position, as [topInset, bottomInset].
// Active fills the middle; next shows as a strip at the bottom, previous as a strip at the top.
function band(d: number, h: number, P: number): [number, number] {
    const mid = h - 2 * P
    if (d >= 0 && d <= 1) return [P + d * mid, P - d * P]
    if (d < 0 && d >= -1) {
        const u = -d
        return [P - u * P, P + u * mid]
    }
    if (d > 1) {
        const v = Math.min(d - 1, 1)
        return [h - P * (1 - v), 0]
    }
    const v = Math.min(-d - 1, 1)
    return [0, h - P * (1 - v)]
}

/**
 * Full-bleed stacked project scroll: the active project fills the screen, neighbours show as strips
 * at the top and bottom edges, and scrolling wipes the next project up into place.
 */
export default function ProjectStack(props: Props) {
    const { projects, stepHeight, snap, peek, textColor, mutedColor, titleFont, labelFont, ctaLabel, heading, previewIndex, mediaBlur, mediaGrain, grainUrl, style } = props
    const list = projects && projects.length ? projects : []
    const n = list.length
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const rootRef = React.useRef<HTMLDivElement>(null)
    const stageRef = React.useRef<HTMLDivElement>(null)
    const [pos, setPos] = React.useState(isCanvas ? clamp(previewIndex, 0, Math.max(0, n - 1)) : 0)
    const [size, setSize] = React.useState({ w: 1200, h: 800 })

    React.useEffect(() => {
        if (isCanvas) setPos(clamp(previewIndex, 0, Math.max(0, n - 1)))
    }, [isCanvas, previewIndex, n])

    React.useEffect(() => {
        const stage = stageRef.current
        if (!stage) return
        const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
        ro.observe(stage)
        return () => ro.disconnect()
    }, [])

    // Entry and exit, keyed to where the section's edges sit in the viewport (fraction of viewport height).
    // Entry: the first panel grows up from the bottom as a card (25% at START, 80% at MID) and opens to full-bleed
    // as the section pins. Exit mirrors it from the section's bottom edge as the footer arrives.
    const FROM = 0.25
    const MID_SCALE = 0.8
    const START = 0.54
    // Exit: the last panel fades out over this fraction of a viewport of scroll
    const OUT_FADE = 0.85
    const MID = 0.25
    const [introS, setIntroS] = React.useState(isCanvas ? { s: 1, o: 1, h: 1, top: false, lk: 0, sk: 1 } : { s: FROM, o: 0, h: 0, top: false, lk: 0, sk: 1 })

    React.useEffect(() => {
        if (isCanvas) return
        const root = rootRef.current
        if (!root) return
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
            setIntroS({ s: 1, o: 1, h: 1, top: false, lk: 0, sk: 1 })
            return
        }
        let raf = 0
        // Lock: once the section's bottom rises past the viewport bottom, hold the stage in place.
        // Written straight to the DOM on scroll (and each frame) so it never lags a frame behind and jitters.
        const lock = () => {
            const stg = stageRef.current
            if (!stg) return
            const v = Math.max(0, window.innerHeight - root.getBoundingClientRect().bottom)
            const tf = v > 0 ? "translate3d(0," + v + "px,0)" : ""
            if (stg.style.transform !== tf) stg.style.transform = tf
        }
        window.addEventListener("scroll", lock, { passive: true })
        let st = root.getBoundingClientRect().top / window.innerHeight
        let sb = root.getBoundingClientRect().bottom / window.innerHeight
        let last = { s: -1, o: -1, h: -1, top: false, lk: -1, sk: -1 }
        const scaleFor = (u: number) => {
            if (u <= 0) return 1
            if (u <= MID) return 1 - (1 - MID_SCALE) * (u / MID)
            if (u <= START) return MID_SCALE - (MID_SCALE - FROM) * ((u - MID) / (START - MID))
            return FROM
        }
        const tick = () => {
            const rect = root.getBoundingClientRect()
            const t = rect.top / window.innerHeight
            const b = rect.bottom / window.innerHeight
            st += (t - st) * 0.22
            sb += (b - sb) * 0.22
            if (Math.abs(t - st) < 0.0005) st = t
            if (Math.abs(b - sb) < 0.0005) sb = b
            const uIn = Math.max(0, st)
            const uOut = Math.max(0, 1 - sb)
            const outro = uOut > 0
            const u = outro ? uOut : uIn
            // Entry grows the first card; exit keeps the last panel full size and only fades it
            const fadeOut = 1 - smooth(uOut / OUT_FADE)
            const sc = outro ? 1 : scaleFor(u)
            const o = outro ? fadeOut : clamp((START + 0.2 - u) / 0.2, 0, 1)
            const hd = outro ? fadeOut : clamp((START - u) / START, 0, 1)
            // Lock: once the section's bottom rises past the viewport bottom, hold the stage where it is
            lock()
            const lk = 0
            // Gone: the last card has fully faded; the footer takes over the sky and the line stays put
            const gone = outro && fadeOut <= 0.001
            const sk = gone ? 0 : 1
            ;(window as any).__workExit = uOut
            ;(window as any).__workGone = gone
            if (Math.abs(sc - last.s) > 0.0005 || Math.abs(o - last.o) > 0.002 || Math.abs(hd - last.h) > 0.002 || outro !== last.top || Math.abs(lk - last.lk) > 0.5 || Math.abs(sk - last.sk) > 0.01) {
                last = { s: sc, o, h: hd, top: outro, lk, sk }
                setIntroS(last)
            }
            raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener("scroll", lock)
        }
    }, [isCanvas])

    React.useEffect(() => {
        if (isCanvas || n < 2) return
        let raf = 0
        let shown = 0
        let lastPos = -1
        let snapTimer: ReturnType<typeof setTimeout> | undefined

        const progress = () => {
            const root = rootRef.current
            if (!root) return null
            const rect = root.getBoundingClientRect()
            const range = rect.height - window.innerHeight
            if (range <= 0) return null
            return { rect, range, p: clamp(-rect.top / range, 0, 1) }
        }

        const tick = () => {
            const pr = progress()
            if (pr) {
                const span = n - 1 + HOLD_START + HOLD_END
                const target = dwell(clamp(pr.p * span - HOLD_START, 0, n - 1))
                shown += (target - shown) * 0.16
                if (Math.abs(target - shown) < 0.0005) shown = target
                if (Math.abs(shown - lastPos) > 0.0002) {
                    lastPos = shown
                    setPos(shown)
                }
            }
            raf = requestAnimationFrame(tick)
        }

        const onScroll = () => {
            if (!snap) return
            if (snapTimer) clearTimeout(snapTimer)
            snapTimer = setTimeout(() => {
                const pr = progress()
                if (!pr) return
                if (pr.rect.top > 0 || pr.rect.bottom < window.innerHeight) return
                const span = n - 1 + HOLD_START + HOLD_END
                const idx = clamp(Math.round(pr.p * span - HOLD_START), 0, n - 1)
                const delta = ((idx + HOLD_START) / span - pr.p) * pr.range
                if (Math.abs(delta) > 2) window.scrollTo({ top: window.scrollY + delta, behavior: "smooth" })
            }, 160)
        }

        raf = requestAnimationFrame(tick)
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => {
            cancelAnimationFrame(raf)
            if (snapTimer) clearTimeout(snapTimer)
            window.removeEventListener("scroll", onScroll)
        }
    }, [isCanvas, n, snap])

    const goTo = (i: number) => {
        const root = rootRef.current
        if (!root || n < 2) return
        const rect = root.getBoundingClientRect()
        const range = rect.height - window.innerHeight
        window.scrollTo({ top: window.scrollY + rect.top + ((i + HOLD_START) / (n - 1 + HOLD_START + HOLD_END)) * range, behavior: "smooth" })
    }

    const { w, h } = size
    const P = Math.min(peek, h * 0.2)
    const colX = Math.max(32, Math.round(w * 0.022))
    const mainX = Math.round(w * 0.257)
    // Info band along the bottom of the active panel; the picture above stays clear
    // Fixed info-band position, independent of the peek, so the line still meets the footer horizon
    const lineY = Math.round(h - Math.min(88, h * 0.2) - 172)
    const headSize = clamp(Math.round(w * 0.02), 22, 34)
    const headMax = Math.max(240, Math.min(w - mainX - colX, 760))
    // Progress through the projects, 1/n at the first and full at the last
    const progress = clamp((pos + 1) / Math.max(1, n), 0, 1)
    // Once the last card is gone the line becomes the footer's horizon: thinner and dimmer, so the plane's stroke reads over it
    // k runs 0 to 1 with the last panel's fade, and eases the line in step with it
    const k = introS.top ? 1 - introS.o : 0
    const lineScale = k > 0 ? "scaleY(" + (1 - 0.5 * k).toFixed(3) + ")" : "none"
    const rootHeight = isCanvas ? 800 : "calc(" + (Math.max(0, n - 1) + HOLD_START + HOLD_END) * stepHeight + "vh + 100vh)"

    return (
        <div ref={rootRef} style={{ ...style, position: "relative", width: "100%", height: rootHeight }}>
            <div ref={stageRef} style={{ position: isCanvas ? "absolute" : "sticky", top: 0, left: 0, width: "100%", height: isCanvas ? "100%" : "100vh", overflow: "hidden", background: "transparent", pointerEvents: introS.top && introS.o < 0.5 ? "none" : undefined }}>
                <StarBackdrop color={textColor} opacity={introS.sk} />
                {list.map((p, i) => {
                    const d = i - pos
                    const ad = Math.abs(d)
                    if (ad > 2.05) return null
                    let [t, b] = band(d, h, P)
                    // Entry/exit: the edge panel is a card that opens to full-bleed
                    const edgeIn = i === 0 && !introS.top && introS.s < 1
                    const edgeOut = i === n - 1 && introS.top && introS.s < 1
                    let lx = 0
                    if (edgeIn || edgeOut) {
                        const fullH = h - 2 * P
                        lx = (w * (1 - introS.s)) / 2
                        if (edgeIn) {
                            b = Math.max(b, P)
                            t = Math.max(t, h - P - fullH * introS.s)
                        } else {
                            t = Math.max(t, P)
                            b = Math.max(b, h - P - fullH * introS.s)
                        }
                    }
                    const panelOpacity = introS.top || edgeIn ? introS.o : introS.s < 1 ? clamp((introS.s - 0.8) / 0.2, 0, 1) : 1
                    const textIn = clamp((introS.s - 0.85) / 0.15, 0, 1)
                    // Exit: shrink slightly about the centre of the visible panel while it fades
                    const outScale = introS.top ? 1 - 0.08 * (1 - introS.o) : 1
                    const outT = outScale < 1 ? { transform: "scale(" + outScale.toFixed(4) + ")", transformOrigin: "50% " + Math.round(t + (h - t - b) / 2) + "px" } : {}
                    const dim = 0.38 * Math.min(ad, 1)
                    const par = d * h * 0.12
                    const textOpacity = clamp(1 - ad * 1.6, 0, 1)
                    const isActive = ad < 0.5
                    // Heavy blur leaves only the image's colours, as a soft gradient. Scaled up so the
                    // blurred edges stay outside the panel.
                    const blurStyle: React.CSSProperties = mediaBlur > 0 ? { filter: "blur(" + mediaBlur + "px) saturate(1.15)", transform: "scale(1.35)", willChange: "transform" } : {}
                    const media = p.video && ad < 1 ? (
                        <video src={p.video} muted loop playsInline autoPlay style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", ...blurStyle }} />
                    ) : p.image?.src ? (
                        <img src={p.image.src} alt={p.image.alt || p.title} decoding="async" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", ...blurStyle }} />
                    ) : null
                    const label: React.CSSProperties = { position: "absolute", left: colX, fontFamily: "Inter, system-ui, sans-serif", fontSize: 15, lineHeight: 1.4, color: textColor, whiteSpace: "nowrap" }
                    return (
                        <div
                            key={i}
                            onClick={isActive ? undefined : () => goTo(i)}
                            data-cursor={isActive ? undefined : "hover"}
                            style={{ position: "absolute", inset: 0, clipPath: "inset(" + t + "px " + lx + "px " + b + "px " + lx + "px)", background: p.color, zIndex: 10 + i, opacity: panelOpacity, ...outT }}
                        >
                            <div style={{ position: "absolute", left: 0, right: 0, top: -h * 0.15, bottom: -h * 0.15, transform: "translate3d(0," + par + "px,0)", willChange: "transform" }}>
                                {media}
                            </div>
                            {grainUrl && mediaGrain > 0 ? <div aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: "url(" + grainUrl + ")", backgroundSize: "160px 160px", mixBlendMode: "overlay", opacity: mediaGrain, pointerEvents: "none" }} /> : null}
                            <div style={{ position: "absolute", inset: 0, background: "#000", opacity: dim, pointerEvents: "none" }} />
                            <div style={{ position: "absolute", left: 0, right: 0, top: lineY - 140, bottom: 0, background: "linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.5))", opacity: textOpacity * textIn, pointerEvents: "none" }} />

                            <div style={{ position: "absolute", inset: 0, opacity: textOpacity * textIn, pointerEvents: isActive && textIn > 0.5 ? "auto" : "none" }}>
                                <div style={{ ...label, top: lineY + 24 }}>{p.title}</div>
                                <div style={{ ...label, top: lineY + 52, fontFamily: labelFont, fontSize: 11, lineHeight: 1.4, letterSpacing: "0.06em", textTransform: "uppercase", color: mutedColor }}>{p.year}</div>

                                <div style={{ position: "absolute", left: mainX, top: lineY - 48, padding: "7px 14px", borderRadius: 999, background: "rgba(237,233,225,0.16)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", fontFamily: labelFont, fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase", lineHeight: 1.2, color: textColor, whiteSpace: "nowrap" }}>
                                    {p.category}
                                </div>

                                <div style={{ position: "absolute", left: mainX, top: lineY + 20, width: headMax, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 18 }}>
                                    <div style={{ maxWidth: headMax, fontFamily: titleFont, fontSize: headSize, lineHeight: 1.12, letterSpacing: "-0.01em", color: textColor, textWrap: "balance", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } as React.CSSProperties}>{p.line}</div>
                                    {/* Only projects with a link get a button, so nothing looks clickable that isn't */}
                                    {p.link ? <Cta label={p.cta || ctaLabel} href={p.link} color={textColor} font={labelFont} /> : null}
                                </div>
                            </div>
                        </div>
                    )
                })}

                {/* Progress line: dim track, bright fill that grows with each project */}
                <div style={{ position: "absolute", left: 0, right: 0, top: lineY, height: 1, background: textColor, opacity: introS.top ? 0.28 * (1 - k) : 0.28 * introS.h, transform: lineScale, zIndex: 200, pointerEvents: "none" }} />
                <div style={{ position: "absolute", left: 0, top: lineY, height: 1, width: w * progress, background: textColor, opacity: introS.top ? 0.9 - 0.58 * k : 0.9 * introS.h, transform: lineScale, zIndex: 200, pointerEvents: "none" }} />

                <div style={{ position: "absolute", left: colX, top: lineY - 42, fontFamily: labelFont, fontSize: 11, lineHeight: 1.4, letterSpacing: "0.06em", textTransform: "uppercase", color: textColor, opacity: introS.h, zIndex: 200, pointerEvents: "none", whiteSpace: "nowrap" }}>
                    {heading}
                </div>
            </div>
        </div>
    )
}

// Static star field behind the panels, so the sky carries on around the card during entry and exit
function StarBackdrop(props: { color: string; opacity?: number }) {
    const { color, opacity = 1 } = props
    const ref = React.useRef<HTMLCanvasElement>(null)
    React.useEffect(() => {
        const canvas = ref.current
        if (!canvas) return
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        const drawStars = () => {
            const w = Math.max(1, canvas.clientWidth)
            const h = Math.max(1, canvas.clientHeight)
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
            canvas.width = Math.round(w * dpr)
            canvas.height = Math.round(h * dpr)
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            ctx.clearRect(0, 0, w, h)
            let a = 91
            const rand = () => {
                a = (a * 16807) % 2147483647
                return a / 2147483647
            }
            const count = Math.round((260 * (w * h)) / (1440 * 900))
            ctx.fillStyle = color
            for (let i = 0; i < count; i++) {
                const big = rand() < 0.08
                ctx.globalAlpha = big ? 0.6 : 0.15 + rand() * 0.35
                const x = rand() * w
                const y = rand() * h
                const r = big ? 1.1 + rand() * 0.5 : 0.4 + rand() * 0.6
                ctx.beginPath()
                ctx.arc(x, y, r, 0, Math.PI * 2)
                ctx.fill()
            }
        }
        drawStars()
        const ro = new ResizeObserver(drawStars)
        ro.observe(canvas)
        return () => ro.disconnect()
    }, [color])
    return <canvas ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", pointerEvents: "none", opacity, transition: "opacity 280ms ease" }} />
}

// Filled rectangle, matching the CTA / Rectangle component; on hover it inverts to an outline with light text
function Cta(props: { label: string; href?: string; color: string; font: string }) {
    const { label, href, color, font } = props
    const [hov, setHov] = React.useState(false)
    const navigate = useNavigate()
    const st: React.CSSProperties = {
        ...cta(color, font),
        background: hov ? "transparent" : color,
        color: hov ? color : "#0E0D0B",
        boxShadow: "inset 0 0 0 1px " + color,
        transition: "background-color 200ms ease, color 200ms ease",
    }
    const handlers = { onMouseEnter: () => setHov(true), onMouseLeave: () => setHov(false), onFocus: () => setHov(true), onBlur: () => setHov(false) }
    const internal = !!href && (href.charAt(0) === "/" || href.charAt(0) === ".")
    if (internal) {
        const onClick = (e: React.MouseEvent) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return
            e.preventDefault()
            navigate(href as string)
        }
        return (
            <a href={href} onClick={onClick} style={st} {...handlers}>{label}</a>
        )
    }
    return href ? (
        <a href={href} target={href.indexOf("http") === 0 ? "_blank" : undefined} rel="noopener" style={st} {...handlers}>
            {label}
        </a>
    ) : (
        <span data-cursor="hover" tabIndex={0} style={st} {...handlers}>
            {label}
        </span>
    )
}

function cta(color: string, font: string): React.CSSProperties {
    return { display: "inline-flex", alignItems: "center", padding: "15px 24px", borderRadius: 0, background: color, color: "#0E0D0B", fontFamily: font, fontSize: 11, lineHeight: 1.4, letterSpacing: "0.06em", textTransform: "uppercase", textDecoration: "none", whiteSpace: "nowrap" }
}

ProjectStack.defaultProps = {
    projects: [],
    stepHeight: 100,
    snap: false,
    peek: 88,
    textColor: "#EDE9E1",
    mutedColor: "#B5AFA4",
    titleFont: "Newsreader, Georgia, serif",
    labelFont: "Geist Mono, ui-monospace, monospace",
    ctaLabel: "View project",
    heading: "Selected works",
    previewIndex: 0,
    mediaBlur: 0,
    mediaGrain: 0,
}

addPropertyControls(ProjectStack, {
    stepHeight: { type: ControlType.Number, title: "Scroll / Item", defaultValue: 100 },
})
