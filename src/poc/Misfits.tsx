import * as React from "react"

// The game: a tidy pattern of tiles where a few don't quite fit. Click a misfit to set it right.
// Clicking a correct tile makes it shake. When every misfit is fixed, onSolved fires.

type Flaw = "size" | "tilt" | "shade" | "offset" | "corner" | "petals"
const FLAWS: Flaw[] = ["size", "tilt", "shade", "offset", "corner", "petals"]
const COLS = 6
const ROWS = 4
// fixed positions so every visitor gets the same puzzle
const SPOTS = [3, 7, 10, 14, 19, 22]

function Flower({ petals, colour }: { petals: number; colour: string }) {
    return (
        <svg viewBox="-20 -20 40 40" width="46%" height="46%" aria-hidden="true">
            {Array.from({ length: petals }, (_, i) => (
                <ellipse key={i} cx="0" cy="-9" rx="4.6" ry="9" fill={colour} transform={"rotate(" + (i * 360) / petals + ")"} />
            ))}
            <circle r="4" fill="#F2C24B" />
        </svg>
    )
}

export default function Misfits({ visible, onSolved, hintAfter = 15000 }: { visible: boolean; onSolved: () => void; hintAfter?: number }) {
    const [fixed, setFixed] = React.useState<Set<number>>(() => new Set())
    const [shake, setShake] = React.useState<number | null>(null)
    const [hint, setHint] = React.useState<number | null>(null)
    const solvedRef = React.useRef(false)
    const flawAt = (i: number): Flaw | null => {
        const k = SPOTS.indexOf(i)
        return k >= 0 ? FLAWS[k] : null
    }

    React.useEffect(() => {
        if (!visible) return
        // after a while, point gently at one misfit that's still out
        const id = setTimeout(() => {
            const left = SPOTS.find((s) => !fixed.has(s))
            if (left !== undefined) setHint(left)
        }, hintAfter)
        return () => clearTimeout(id)
    }, [visible, fixed, hintAfter])

    React.useEffect(() => {
        if (fixed.size === SPOTS.length && !solvedRef.current) {
            solvedRef.current = true
            const id = setTimeout(onSolved, 700)
            return () => clearTimeout(id)
        }
    }, [fixed, onSolved])

    const pick = (i: number) => {
        const f = flawAt(i)
        if (f && !fixed.has(i)) {
            setFixed((prev) => new Set(prev).add(i))
            if (hint === i) setHint(null)
        } else if (!f) {
            setShake(i)
            setTimeout(() => setShake((s) => (s === i ? null : s)), 380)
        }
    }

    return (
        <div className={"game" + (visible ? " game-on" : "")} aria-hidden={!visible}>
            <div className="game-top">
                <span>Find what doesn’t fit</span>
                <span>
                    {fixed.size} / {SPOTS.length}
                </span>
            </div>
            <div className="game-grid" style={{ gridTemplateColumns: "repeat(" + COLS + ", 1fr)" }}>
                {Array.from({ length: COLS * ROWS }, (_, i) => {
                    const f = flawAt(i)
                    const off = f && !fixed.has(i) ? f : null
                    const cls = "tile" + (off ? " flaw-" + off : "") + (f && fixed.has(i) ? " is-fixed" : "") + (shake === i ? " is-shake" : "") + (hint === i ? " is-hint" : "")
                    return (
                        <button key={i} type="button" className={cls} onClick={() => pick(i)} aria-label={"Tile " + (i + 1)}>
                            <Flower petals={off === "petals" ? 5 : 6} colour={off === "shade" ? "#8A6CF0" : "#6E5CF5"} />
                        </button>
                    )
                })}
            </div>
        </div>
    )
}
