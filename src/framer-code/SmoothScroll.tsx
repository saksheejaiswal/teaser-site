import * as React from "react"
import { addPropertyControls, ControlType, RenderTarget } from "framer"

interface Props {
    ease: number
    speed: number
    style?: React.CSSProperties
}

/**
 * Eases mouse-wheel and trackpad scrolling so the page glides instead of jumping.
 * Touch, keyboard and scrollbar scrolling stay native. Off for reduced motion.
 * Place once per page.
 */
export default function SmoothScroll(props: Props) {
    const { ease, speed, style } = props
    const isCanvas = RenderTarget.current() === RenderTarget.canvas

    React.useEffect(() => {
        if (isCanvas) return
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
        if (!window.matchMedia?.("(pointer: fine)").matches) return

        let target = window.scrollY
        let current = window.scrollY
        let running = false
        let raf = 0
        const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
        const go = (y: number) => window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior })

        const step = () => {
            current += (target - current) * ease
            if (Math.abs(target - current) < 0.5) current = target
            go(current)
            if (current !== target) raf = requestAnimationFrame(step)
            else running = false
        }

        const onWheel = (e: WheelEvent) => {
            if (e.ctrlKey || e.deltaY === 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
            const html = document.documentElement
            if (html.style.overflow === "hidden" || document.body.style.overflow === "hidden") return
            // Leave nested scroll areas alone
            let el = e.target as HTMLElement | null
            while (el && el !== document.body && el !== html) {
                const oy = getComputedStyle(el).overflowY
                if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return
                el = el.parentElement
            }
            e.preventDefault()
            const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
            if (!running) {
                current = window.scrollY
                target = current
            }
            target = Math.min(maxScroll(), Math.max(0, target + dy * speed))
            if (!running) {
                running = true
                raf = requestAnimationFrame(step)
            }
        }

        // Anything else that scrolls the page (links, snapping, keyboard) becomes the new resting point
        const onScroll = () => {
            if (!running && Math.abs(window.scrollY - current) > 2) {
                current = window.scrollY
                target = current
            }
        }

        window.addEventListener("wheel", onWheel, { passive: false })
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener("wheel", onWheel)
            window.removeEventListener("scroll", onScroll)
        }
    }, [ease, speed, isCanvas])

    return <div style={{ ...style, width: 1, height: 1, pointerEvents: "none" }} aria-hidden="true" />
}

SmoothScroll.defaultProps = { ease: 0.09, speed: 0.85 }

addPropertyControls(SmoothScroll, {
    ease: { type: ControlType.Number, title: "Smoothness", min: 0.03, max: 0.4, step: 0.01, defaultValue: 0.09 },
    speed: { type: ControlType.Number, title: "Speed", min: 0.3, max: 2, step: 0.05, defaultValue: 0.85 },
})
