import * as React from "react"

// The game: a tidy pattern of star tiles where a few don't quite fit. Clicking a misfit sets it right,
// but the pattern never quite settles: after the first couple of fixes, something else slips out of line.
// Once the visitor has made enough fixes, or spent long enough, onStuck fires so the story can move on.

type Flaw = "size" | "tilt" | "shade" | "offset" | "corner" | "points"
const FLAWS: Flaw[] = ["size", "tilt", "shade", "offset", "corner", "points"]
const COLS = 6
const ROWS = 4
const START: [number, Flaw][] = [
    [3, "size"],
    [7, "tilt"],
    [10, "shade"],
    [14, "offset"],
    [19, "corner"],
    [22, "points"],
]

function Star({ points, colour }: { points: number; colour: string }) {
    // a sparkle: long and short rays alternating
    const d: string[] = []
    const n = points * 2
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        const r = i % 2 === 0 ? (i % 4 === 0 ? 16 : 11) : 3.2
        d.push((i ? "L" : "M") + (Math.cos(a) * r).toFixed(2) + "," + (Math.sin(a) * r).toFixed(2))
    }
    return (
        <svg viewBox="-20 -20 40 40" width="50%" height="50%" aria-hidden="true">
            <path d={d.join(" ") + "Z"} fill={colour} />
        </svg>
    )
}

export default function Misfits({ visible, onStuck, stuckAfterFixes = 5, stuckAfterMs = 25000 }: { visible: boolean; onStuck: () => void; stuckAfterFixes?: number; stuckAfterMs?: number }) {
    const [flaws, setFlaws] = React.useState<Map<number, Flaw>>(() => new Map(START))
    const [fixes, setFixes] = React.useState(0)
    const [fixedGlow, setFixedGlow] = React.useState<Set<number>>(() => new Set())
    const [shake, setShake] = React.useState<number | null>(null)
    const [slip, setSlip] = React.useState<number | null>(null)
    const stuckRef = React.useRef(false)
    const startRef = React.useRef(0)

    const stuck = React.useCallback(() => {
        if (stuckRef.current) return
        stuckRef.current = true
        onStuck()
    }, [onStuck])

    React.useEffect(() => {
        if (!visible) return
        startRef.current = performance.now()
        const id = setTimeout(stuck, stuckAfterMs)
        return () => clearTimeout(id)
    }, [visible, stuck, stuckAfterMs])

    React.useEffect(() => {
        if (fixes >= stuckAfterFixes) {
            const id = setTimeout(stuck, 900)
            return () => clearTimeout(id)
        }
    }, [fixes, stuckAfterFixes, stuck])

    const pick = (i: number) => {
        if (stuckRef.current) return
        if (!flaws.has(i)) {
            setShake(i)
            setTimeout(() => setShake((s) => (s === i ? null : s)), 380)
            return
        }
        const next = new Map(flaws)
        next.delete(i)
        setFlaws(next)
        setFixes((n) => n + 1)
        setFixedGlow((g) => new Set(g).add(i))
        setTimeout(() => setFixedGlow((g) => {
            const c = new Set(g)
            c.delete(i)
            return c
        }), 900)
        // after the first two fixes, something else slips out of line
        if (fixes >= 1) {
            setTimeout(() => {
                setFlaws((cur) => {
                    const clean: number[] = []
                    for (let k = 0; k < COLS * ROWS; k++) if (!cur.has(k) && k !== i) clean.push(k)
                    const at = clean[Math.floor(Math.random() * clean.length)]
                    const m = new Map(cur)
                    m.set(at, FLAWS[Math.floor(Math.random() * FLAWS.length)])
                    setSlip(at)
                    setTimeout(() => setSlip((s) => (s === at ? null : s)), 700)
                    return m
                })
            }, 650)
        }
    }

    return (
        <div className={"game" + (visible ? " game-on" : "")} aria-hidden={!visible}>
            <div className="game-top">
                <span>Find what doesn’t fit</span>
                <span>
                    Fixed {fixes} · {flaws.size} left
                </span>
            </div>
            <div className="game-grid" style={{ gridTemplateColumns: "repeat(" + COLS + ", 1fr)" }}>
                {Array.from({ length: COLS * ROWS }, (_, i) => {
                    const f = flaws.get(i) || null
                    const cls = "tile" + (f ? " flaw-" + f : "") + (fixedGlow.has(i) ? " is-fixed" : "") + (shake === i ? " is-shake" : "") + (slip === i ? " is-slip" : "")
                    return (
                        <button key={i} type="button" className={cls} onClick={() => pick(i)} aria-label={"Tile " + (i + 1)}>
                            <Star points={f === "points" ? 3 : 4} colour={f === "shade" ? "#B9A6FF" : "#DCE2FF"} />
                        </button>
                    )
                })}
            </div>
        </div>
    )
}
