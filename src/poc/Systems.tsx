import { Link } from "react-router-dom"
import { allProjects } from "../data/projects"

// After the game: the systems work. Numbers are placeholders until Saksh supplies the real ones.
const STATS = [
    { value: "[00]", label: "components in the Alcyon design system" },
    { value: "[00]%", label: "faster to build a new screen" },
    { value: "[00]", label: "designers and teams working from it" },
]
const SYSTEM_PROJECTS = ["Alcyon", "Async Learning Gamification"]

export default function Systems({ visible, onBack }: { visible: boolean; onBack: () => void }) {
    const projects = allProjects.filter((p) => SYSTEM_PROJECTS.includes(p.title))
    return (
        <section className={"sys" + (visible ? " sys-on" : "")} aria-hidden={!visible}>
            <header className="sys-head">
                <button type="button" onClick={onBack}>
                    ← Back to the meadow
                </button>
                <Link to="/work">All work</Link>
            </header>
            <p className="sys-kicker">Systems</p>
            <h2 className="sys-title">Over the years I’ve built systems that make life a little less miserable for designers.</h2>
            <div className="sys-stats">
                {STATS.map((s) => (
                    <div className="stat" key={s.label}>
                        <b className="tbd">{s.value}</b>
                        <span>{s.label}</span>
                    </div>
                ))}
            </div>
            <div className="sys-projects">
                {projects.map((p) => (
                    <article className="card" key={p.title}>
                        <div className="card-media" style={{ ["--c" as string]: p.color }}>
                            {p.image ? <img src={p.image.src + "?scale-down-to=1024"} alt={p.image.alt || p.title} loading="lazy" decoding="async" /> : null}
                        </div>
                        <div className="card-meta">
                            <b>{p.category}</b>
                            <span>{p.year}</span>
                        </div>
                        <h3 className="card-name">{p.title}</h3>
                        <p className="card-line">{p.line}</p>
                    </article>
                ))}
            </div>
            <div className="sys-next">
                <span>Next: the drawing side. Visual design and illustration.</span>
                <span>Coming next</span>
            </div>
        </section>
    )
}
