import * as React from "react"
import OrchidInk, { type Flower } from "../option2/OrchidInk"
import StarCursor from "../framer-code/StarCursor"
import SmoothScroll from "../framer-code/SmoothScroll"
import Grain from "../components/Grain"
import { homeProjects } from "../data/projects"
import "../option2/option2.css"

// Option 2 of the Teaser home page: light editorial layout with a large name,
// and two zoomed orchids bleeding off the left and right edges with ink-like motion.

const heroFlowers = (w: number, h: number): Flower[] => {
    const narrow = w < 760
    if (narrow) {
        return [
            { x: -w * 0.16, y: h * 0.1, h: h * 0.44, rot: -0.28, flip: false, seed: 1.3 },
            { x: w * 1.1, y: h * 0.77, h: h * 0.42, rot: 0.34, flip: true, seed: 4.7 },
        ]
    }
    const s = Math.max(h, w * 0.56)
    return [
        { x: -s * 0.11, y: h * 0.32, h: s * 1.0, rot: -0.22, flip: false, seed: 1.3 },
        { x: w + s * 0.12, y: h * 0.76, h: s * 0.95, rot: 0.3, flip: true, seed: 4.7 },
    ]
}

const footerFlower = (w: number, h: number): Flower[] => [
    { x: w * 0.97, y: h * 0.86, h: Math.min(w * 0.75, h * 1.25), rot: -0.5, flip: false, seed: 8.2 },
]

const experience = [
    { org: "ALLEN", role: "Visual Designer" },
    { org: "NID Ahmedabad", role: "M.Des, Graphic Design" },
    { org: "Banaras Hindu University", role: "BFA, gold medal" },
]

export default function Option2() {
    // light page background, including overscroll
    React.useEffect(() => {
        const prev = [document.documentElement.style.background, document.body.style.background]
        document.documentElement.style.background = "var(--o2-bg)"
        document.body.style.background = "var(--o2-bg)"
        return () => {
            document.documentElement.style.background = prev[0]
            document.body.style.background = prev[1]
        }
    }, [])

    const [hover, setHover] = React.useState<number | null>(null)
    const previewRef = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => {
        let x = 0, y = 0, cx = 0, cy = 0, raf = 0
        const move = (e: PointerEvent) => {
            x = e.clientX
            y = e.clientY
        }
        const tick = () => {
            cx += (x - cx) * 0.14
            cy += (y - cy) * 0.14
            if (previewRef.current) previewRef.current.style.transform = `translate3d(${cx + 28}px, ${cy - 120}px, 0)`
            raf = requestAnimationFrame(tick)
        }
        window.addEventListener("pointermove", move, { passive: true })
        raf = requestAnimationFrame(tick)
        return () => {
            window.removeEventListener("pointermove", move)
            cancelAnimationFrame(raf)
        }
    }, [])

    const toWork = (e: React.MouseEvent) => {
        e.preventDefault()
        document.getElementById("o2-work")?.scrollIntoView({ behavior: "smooth" })
    }
    const toContact = (e: React.MouseEvent) => {
        e.preventDefault()
        document.getElementById("o2-contact")?.scrollIntoView({ behavior: "smooth" })
    }
    const active = hover !== null ? homeProjects[hover] : null

    return (
        <div className="o2">
            {/* Hero */}
            <section className="o2-hero">
                <div className="o2-orchids">
                    <OrchidInk layout={heroFlowers} parallax={0.35} />
                </div>

                <p className="o2-tagline o2-in" style={{ animationDelay: "200ms" }}>
                    A designer
                    <br />
                    of systems
                    <br />& stories
                </p>

                <nav className="o2-nav o2-in" style={{ animationDelay: "300ms" }}>
                    <a href="#o2-work" onClick={toWork}>Work</a>
                    <span>About</span>
                    <a href="#o2-contact" onClick={toContact}>Contact</a>
                </nav>

                <ul className="o2-exp o2-in" style={{ animationDelay: "450ms" }}>
                    {experience.map((x) => (
                        <li key={x.org}>
                            <strong>{x.org}</strong>
                            <span>{x.role}</span>
                        </li>
                    ))}
                </ul>

                <p className="o2-bio o2-in" style={{ animationDelay: "550ms" }}>
                    Visual designer at ALLEN, working across brand, visual systems and product design. Finishing an M.Des in Graphic Design at NID Ahmedabad.
                    <br />
                    <br />
                    Based in Bengaluru.
                </p>

                <h1 className="o2-name" aria-label="Sakshee Jaiswal">
                    {["SAKSHEE", "JAISWAL"].map((w, wi) => (
                        <React.Fragment key={w}>
                            {wi > 0 ? " " : null}
                            <span className="o2-word">
                                {w.split("").map((c, i) => (
                                    <span key={i} style={{ animationDelay: 500 + (wi * 8 + i) * 35 + "ms" }}>
                                        {c}
                                    </span>
                                ))}
                            </span>
                        </React.Fragment>
                    ))}
                </h1>
            </section>

            {/* Work index */}
            <section id="o2-work" className="o2-work">
                <div className="o2-work-head">
                    <span className="o2-label">Selected work</span>
                    <span className="o2-label">{String(homeProjects.length).padStart(2, "0")}</span>
                </div>
                <ol className="o2-list" onPointerLeave={() => setHover(null)}>
                    {homeProjects.map((p, i) => (
                        <li key={p.title} className={"o2-row" + (hover === i ? " is-on" : "") + (hover !== null && hover !== i ? " is-off" : "")} onPointerEnter={() => setHover(i)} data-cursor="hover">
                            <span className="o2-num">{String(i + 1).padStart(2, "0")}</span>
                            <div className="o2-title">
                                <h3>{p.title}</h3>
                                <p>{p.line}</p>
                            </div>
                            <span className="o2-cat">{p.category}</span>
                            <span className="o2-year">{p.year}</span>
                        </li>
                    ))}
                </ol>
                <div ref={previewRef} className={"o2-preview" + (active ? " is-on" : "")} aria-hidden="true">
                    {homeProjects.map((p, i) => (
                        <div key={p.title} className="o2-preview-card" style={{ background: p.color, opacity: hover === i ? 1 : 0 }}>
                            {p.image ? <img src={p.image.src} alt="" loading="lazy" /> : null}
                        </div>
                    ))}
                </div>
            </section>

            {/* Contact */}
            <footer id="o2-contact" className="o2-footer">
                <div className="o2-footer-orchid">
                    <OrchidInk layout={footerFlower} />
                </div>
                <span className="o2-label">Get in touch</span>
                <a className="o2-mail" href="mailto:saksheerie@gmail.com">
                    saksheerie@gmail.com
                </a>
                <div className="o2-footer-row">
                    <a className="o2-link" href="https://www.linkedin.com/in/saksheejaiswal" target="_blank" rel="noreferrer">
                        LinkedIn
                    </a>
                    <span className="o2-label">© 2026 Sakshee Jaiswal</span>
                </div>
            </footer>

            <Grain opacity={0.05} />
            <div style={{ position: "fixed", left: 0, top: 0, zIndex: 10 }}>
                <StarCursor color="#141414" fontFamily="Geist Mono, ui-monospace, monospace" size={28} hoverSize={16} />
            </div>
            <div style={{ position: "fixed", left: 0, bottom: 0, zIndex: 1 }}>
                <SmoothScroll ease={0.09} speed={0.85} />
            </div>
        </div>
    )
}
