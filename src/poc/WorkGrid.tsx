import { Link } from "react-router-dom"
import { allProjects } from "../data/projects"
import "./poc.css"

// The "I'm in a hurry" path: every project at a glance, as a clean grid.
export default function WorkGrid() {
    return (
        <main className="work">
            <header className="work-head">
                <Link to="/poc">Sakshee Jaiswal</Link>
                <span>Visual designer · Bengaluru</span>
            </header>
            <h1 className="work-title">
                Work<sup>{String(allProjects.length).padStart(2, "0")}</sup>
            </h1>
            <section className="work-grid">
                {allProjects.map((p) => (
                    <article className="card" key={p.title}>
                        <div className="card-media" style={{ ["--c" as string]: p.color }}>
                            {p.image ? <img src={p.image.src + "?scale-down-to=1024"} alt={p.image.alt || p.title} loading="lazy" decoding="async" /> : null}
                        </div>
                        <div className="card-meta">
                            <b>{p.category}</b>
                            <span>{p.year}</span>
                        </div>
                        <h2 className="card-name">{p.title}</h2>
                        <p className="card-line">{p.line}</p>
                    </article>
                ))}
            </section>
        </main>
    )
}
