import { forwardRef, useEffect, useRef, type ComponentType } from "react"

// Fades the hero's bottom labels from the first scroll: they fade and drift up
// as the work section (element id "work") rises, and are gone once its top is 45% down the viewport.
export function withFadeBeforeWork(Component: ComponentType<any>): ComponentType<any> {
    return forwardRef<any, any>(function FadeBeforeWork(props, ref) {
        const local = useRef<HTMLElement | null>(null)
        useEffect(() => {
            let raf = 0
            let lastP = -1
            const tick = () => {
                const el = local.current
                const work = document.getElementById("work")
                if (el && work) {
                    // 0 at the top of the page, 1 once the work section's top is 45% down the viewport
                    const t = work.getBoundingClientRect().top / window.innerHeight
                    const raw = Math.min(1, Math.max(0, (1 - t) / (1 - 0.45)))
                    const p = raw * raw * (3 - 2 * raw)
                    if (Math.abs(p - lastP) > 0.001) {
                        lastP = p
                        el.style.opacity = String(1 - p)
                        el.style.transform = "translate3d(0," + (-p * 12).toFixed(2) + "px,0)"
                    }
                }
                raf = requestAnimationFrame(tick)
            }
            raf = requestAnimationFrame(tick)
            return () => cancelAnimationFrame(raf)
        }, [])
        const setRefs = (node: any) => {
            local.current = node
            if (typeof ref === "function") ref(node)
            else if (ref) (ref as any).current = node
        }
        return <Component {...props} ref={setRefs} style={{ ...props.style }} />
    })
}


// Footer that waits, fixed behind the work section, and appears in place once the last card has fully faded.
export function withFooterReveal(Component: ComponentType<any>): ComponentType<any> {
    return forwardRef<any, any>(function FooterReveal(props, ref) {
        const local = useRef<HTMLElement | null>(null)
        useEffect(() => {
            let raf = 0
            let on: boolean | null = null
            const tick = () => {
                const el = local.current
                const work = document.getElementById("work")
                if (el && work) {
                    // Only once the last project card has fully faded out (set by ProjectStack)
                    const show = !!(window as any).__workGone
                    if (show !== on) {
                        on = show
                        el.style.opacity = show ? "1" : "0"
                        el.style.pointerEvents = show ? "auto" : "none"
                        window.dispatchEvent(new CustomEvent("contact:show", { detail: show }))
                    }
                }
                raf = requestAnimationFrame(tick)
            }
            raf = requestAnimationFrame(tick)
            return () => cancelAnimationFrame(raf)
        }, [])
        const setRefs = (node: any) => {
            local.current = node
            if (typeof ref === "function") ref(node)
            else if (ref) (ref as any).current = node
        }
        return <Component {...props} ref={setRefs} style={{ ...props.style, opacity: 0, transition: "opacity 280ms ease" }} />
    })
}


// Headline that fades in while growing to full size each time the footer appears
export function withScaleInRight(Component: ComponentType<any>): ComponentType<any> {
    return forwardRef<any, any>(function ScaleInRight(props, ref) {
        const local = useRef<HTMLElement | null>(null)
        useEffect(() => {
            const set = (on: boolean) => {
                const el = local.current
                if (!el) return
                el.style.opacity = on ? "1" : "0"
                el.style.transform = on ? "none" : "scale(0.92)"
            }
            const onShow = (e: Event) => set(!!(e as CustomEvent).detail)
            window.addEventListener("contact:show", onShow)
            return () => window.removeEventListener("contact:show", onShow)
        }, [])
        const setRefs = (node: any) => {
            local.current = node
            if (typeof ref === "function") ref(node)
            else if (ref) (ref as any).current = node
        }
        return <Component {...props} ref={setRefs} style={{ ...props.style, opacity: 0, transform: "scale(0.92)", transformOrigin: "0% 100%", transition: "opacity 1100ms cubic-bezier(.33,0,.2,1) 120ms, transform 1400ms cubic-bezier(.16,1,.3,1) 120ms", willChange: "transform" }} />
    })
}
