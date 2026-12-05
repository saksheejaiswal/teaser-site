import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface Props {
    color: string
    fontFamily: string
    size: number
    hoverSize: number
    style?: React.CSSProperties
}

const HOVER_SELECTOR = "a, button, [role='button'], [data-cursor='hover']"

/**
 * Typographic cursor: * by default, <*> over links and anything marked data-cursor="hover".
 * Hidden on touch devices. Place once per page; it positions itself against the viewport.
 * Updates the DOM directly (no React re-renders) so it never competes with animations.
 */
export default function StarCursor(props: Props) {
    const { color, fontFamily, size, hoverSize, style } = props
    const isCanvas = RenderTarget.current() === RenderTarget.canvas
    const dotRef = React.useRef<HTMLDivElement>(null)
    const starRef = React.useRef<HTMLSpanElement>(null)
    const hoverRef = React.useRef<HTMLSpanElement>(null)

    React.useEffect(() => {
        if (isCanvas) return
        if (!window.matchMedia?.("(pointer: fine)").matches) return

        const styleTag = document.createElement("style")
        styleTag.textContent = "html, body, * { cursor: none !important; }"
        document.head.appendChild(styleTag)

        let hover = false
        let pressed = false
        let zone = false
        let active = false

        const paint = () => {
            const d = dotRef.current
            const s = starRef.current
            const hv = hoverRef.current
            if (!d || !s || !hv) return
            d.style.opacity = active ? "1" : "0"
            const showStar = !hover && !zone
            s.style.opacity = showStar ? "1" : "0"
            s.style.transform = "translate(-50%, -30%) scale(" + (showStar ? (pressed ? 0.8 : 1) : 0.6) + ")"
            hv.style.opacity = hover ? "1" : "0"
            hv.style.transform = "translate(-50%, -50%) scale(" + (hover ? (pressed ? 0.8 : 1) : 0.6) + ")"
        }

        const onMove = (e: PointerEvent) => {
            if (e.pointerType === "touch") return
            const d = dotRef.current
            if (d) d.style.transform = "translate3d(" + e.clientX + "px," + e.clientY + "px,0)"
            const target = e.target as Element | null
            const hv = !!(target && target.closest && target.closest(HOVER_SELECTOR))
            if (hv !== hover || !active) {
                hover = hv
                active = true
                paint()
            }
        }
        const onDown = () => {
            pressed = true
            paint()
        }
        const onUp = () => {
            pressed = false
            paint()
        }
        const onLeave = () => {
            active = false
            paint()
        }
        const onZone = (e: Event) => {
            const v = !!(e as CustomEvent).detail
            if (v !== zone) {
                zone = v
                paint()
            }
        }

        paint()
        window.addEventListener("pointermove", onMove, { passive: true })
        window.addEventListener("pointerdown", onDown)
        window.addEventListener("pointerup", onUp)
        window.addEventListener("starcursor:hide", onZone)
        document.documentElement.addEventListener("mouseleave", onLeave)
        return () => {
            styleTag.remove()
            window.removeEventListener("pointermove", onMove)
            window.removeEventListener("pointerdown", onDown)
            window.removeEventListener("pointerup", onUp)
            window.removeEventListener("starcursor:hide", onZone)
            document.documentElement.removeEventListener("mouseleave", onLeave)
        }
    }, [isCanvas])

    const glyph: React.CSSProperties = {
        position: "absolute",
        left: 0,
        top: 0,
        opacity: 0,
        transition: "opacity 160ms ease, transform 220ms cubic-bezier(.2,.8,.2,1)",
        fontFamily,
        lineHeight: 1,
        color,
        whiteSpace: "nowrap",
        letterSpacing: "-0.04em",
    }

    if (isCanvas) {
        return (
            <div style={{ ...style, width: 40, height: 40, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", fontFamily, fontSize: size, color, lineHeight: 1 }}>
                *
            </div>
        )
    }

    return (
        <div style={{ ...style, width: 1, height: 1, pointerEvents: "none" }} aria-hidden="true">
            <div ref={dotRef} style={{ position: "fixed", left: 0, top: 0, zIndex: 2147483647, pointerEvents: "none", opacity: 0, transition: "opacity 200ms ease", willChange: "transform" }}>
                <span ref={starRef} style={{ ...glyph, fontSize: size }}>
                    *
                </span>
                <span ref={hoverRef} style={{ ...glyph, fontSize: hoverSize }}>
                    {"<*>"}
                </span>
            </div>
        </div>
    )
}

StarCursor.defaultProps = { color: "#EDE9E1", fontFamily: "Geist Mono, ui-monospace, monospace", size: 28, hoverSize: 16 }

addPropertyControls(StarCursor, {
    color: { type: ControlType.Color, title: "Color", defaultValue: "#EDE9E1" },
    fontFamily: { type: ControlType.String, title: "Font", defaultValue: "Geist Mono, ui-monospace, monospace" },
    size: { type: ControlType.Number, title: "Size", min: 8, max: 80, unit: "px", defaultValue: 28 },
    hoverSize: { type: ControlType.Number, title: "Hover Size", min: 8, max: 80, unit: "px", defaultValue: 16 },
})
