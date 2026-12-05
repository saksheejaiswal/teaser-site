import * as React from "react"
import ConstellationField from "../framer-code/ConstellationField"
import ProjectStack from "../framer-code/ProjectStack"
import ContactSky from "../framer-code/ContactSky"
import StarCursor from "../framer-code/StarCursor"
import MoonLoader from "../framer-code/MoonLoader"
import SmoothScroll from "../framer-code/SmoothScroll"
import { withFadeBeforeWork, withFooterReveal, withScaleInRight } from "../framer-code/HeroFade"
import { homeProjects } from "../data/projects"
import Grain, { useGrainTile } from "../components/Grain"

// A plain element that accepts a ref and style, so Framer code overrides can wrap it.
const Div = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>((p, ref) => <div ref={ref} {...p} />)
const H2 = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>((p, ref) => <h2 ref={ref} {...p} />)

const HeroMeta = withFadeBeforeWork(Div)
const Footer = withFooterReveal(Div)
const Headline = withScaleInRight(H2)


export default function Home() {
    const grainUrl = useGrainTile()
    const toWork = (e: React.MouseEvent) => {
        const work = document.getElementById("work")
        if (!work) return
        e.preventDefault()
        work.scrollIntoView({ behavior: "smooth" })
    }

    return (
        <div style={{ background: "var(--bg)", display: "flex", flexDirection: "column", alignItems: "flex-start", width: "100%" }}>
            {/* Header */}
            <header style={{ position: "fixed", top: 0, left: 0, width: "100%", zIndex: 6, padding: "24px 32px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <p className="t-body">Sakshee Jaiswal</p>
                <nav style={{ display: "flex", alignItems: "center", gap: 28 }}>
                    <a className="t-body nav-link" href="/#work" onClick={toWork}>
                        Work
                    </a>
                    <p className="t-body nav-link">About</p>
                </nav>
            </header>

            {/* Introduction */}
            <section style={{ position: "relative", zIndex: 1, width: "100%", height: "100vh", overflow: "clip", background: "var(--bg)", padding: "24px 32px 28px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end" }}>
                <div style={{ position: "absolute", inset: 0, zIndex: 0 }}>
                    <ConstellationField
                        background="#0E0D0B"
                        starColor="#EDE9E1"
                        lineColor="#EDE9E1"
                        density={260}
                        hiddenDensity={1600}
                        scopeRadius={260}
                        depth={36}
                        landX={0.5}
                        landY={0.5}
                        reticle={1}
                        crosshair={0.28}
                        follow={1}
                        focusTime={450}
                        readout={true}
                        idleWander={true}
                        seed={7}
                        weight={0.82}
                        artColor="#EDE9E1"
                        showFocus={true}
                    />
                </div>
                <HeroMeta style={{ position: "relative", zIndex: 1, width: "100%", pointerEvents: "none", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
                    <div style={{ flex: "1 0 0", display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                        <p className="t-body">Based in Bengaluru</p>
                    </div>
                    <div style={{ flex: "1 0 0", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                        <p className="t-body">Visual designer</p>
                        <p className="t-body">at ALLEN</p>
                    </div>
                </HeroMeta>
            </section>

            {/* Work */}
            <section id="work" style={{ position: "relative", zIndex: 1, width: "100%" }}>
                <ProjectStack
                    projects={homeProjects}
                    stepHeight={100}
                    snap={false}
                    peek={0}
                    textColor="#EDE9E1"
                    mutedColor="#B5AFA4"
                    titleFont="Newsreader, Georgia, serif"
                    labelFont="Geist Mono, ui-monospace, monospace"
                    ctaLabel="View project"
                    heading="Selected works"
                    previewIndex={0}
                    mediaBlur={70}
                    mediaGrain={0.35}
                    grainUrl={grainUrl}
                />
            </section>

            {/* Footer */}
            <Footer style={{ position: "sticky", bottom: 0, zIndex: 0, width: "100%", height: "100vh", overflow: "clip", background: "var(--bg)", padding: "120px 32px 32px", display: "flex", flexDirection: "column", alignItems: "flex-end", justifyContent: "flex-end" }}>
                <div style={{ position: "absolute", inset: 0, zIndex: 0 }}>
                    <ContactSky
                        background="#0E0D0B"
                        starColor="#EDE9E1"
                        lineColor="#EDE9E1"
                        density={260}
                        figureX={0.3}
                        figureY={0.62}
                        figureSize={0.5}
                        anchor="bottomLeft"
                        inset={32}
                        gap={96}
                        arrowWidth={220}
                        showFigure={false}
                        drawMs={3200}
                        holdMs={150}
                        fadeMs={450}
                        delayMs={1200}
                        restMs={1400}
                        seed={23}
                        links={[]}
                        textColor="#EDE9E1"
                        linkFont="Newsreader, Georgia, serif"
                    />
                </div>
                <p className="t-label" style={{ position: "relative", zIndex: 1 }}>
                    © 2026 Sakshee Jaiswal
                </p>
                <div style={{ position: "absolute", left: 0, bottom: 195, zIndex: 1, width: "100%", paddingLeft: 138, display: "flex", alignItems: "flex-end" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 27 }}>
                        <Headline className="t-display-italic" style={{ textAlign: "left" }}>
                            Have our stars aligned?
                        </Headline>
                        <div style={{ display: "flex", alignItems: "center", gap: 46 }}>
                            {/* In Framer this button has no link set */}
                            <div className="cta-rect" role="button" tabIndex={0}>
                                <span className="t-label">Get in touch</span>
                            </div>
                        </div>
                    </div>
                </div>
            </Footer>

            {/* Site-wide pieces */}
            <Grain opacity={0.09} />
            <div style={{ position: "fixed", left: 0, top: 0, zIndex: 10 }}>
                <StarCursor color="#EDE9E1" fontFamily="Geist Mono, ui-monospace, monospace" size={28} hoverSize={16} />
            </div>
            <div style={{ position: "fixed", right: 0, bottom: 0, zIndex: 11 }}>
                <MoonLoader background="#0E0D0B" moonColor="#EDE9E1" earthshine="rgba(150, 160, 175, 0.10)" moonSize={44} phaseMs={1800} zoomMs={1200} landX={0.5} landY={0.5} oncePerSession={false} />
            </div>
            <div style={{ position: "fixed", left: 0, bottom: 0, zIndex: 1 }}>
                <SmoothScroll ease={0.09} speed={0.85} />
            </div>
        </div>
    )
}

