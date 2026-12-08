import * as React from "react"

// Modern RPG dialogue: a name tab, text that types itself out, and choices you pick with the
// arrow keys, number keys, Enter, or a click.

export type Choice = { label: string; onPick: () => void }

export default function Dialogue({ visible, speaker, text, choices }: { visible: boolean; speaker: string; text: string; choices: Choice[] }) {
    const [shown, setShown] = React.useState(0)
    const [active, setActive] = React.useState(0)
    const done = shown >= text.length

    // type the text out, restarting when it changes
    React.useEffect(() => {
        setShown(0)
        setActive(0)
    }, [text])
    React.useEffect(() => {
        if (!visible || done) return
        const id = setTimeout(() => setShown((n) => Math.min(text.length, n + 2)), 22)
        return () => clearTimeout(id)
    }, [visible, shown, done, text])

    React.useEffect(() => {
        if (!visible) return
        const onKey = (e: KeyboardEvent) => {
            if (!done) {
                if (e.key === "Enter" || e.key === " ") {
                    setShown(text.length)
                    e.preventDefault()
                }
                return
            }
            if (e.key === "ArrowDown") setActive((a) => (a + 1) % choices.length)
            else if (e.key === "ArrowUp") setActive((a) => (a - 1 + choices.length) % choices.length)
            else if (e.key === "Enter") choices[active]?.onPick()
            else if (/^[1-9]$/.test(e.key) && choices[Number(e.key) - 1]) choices[Number(e.key) - 1].onPick()
            else return
            e.preventDefault()
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [visible, done, choices, active, text])

    return (
        <div className={"dlg" + (visible ? " dlg-on" : "")} role="dialog" aria-label={speaker + " says"} onClick={() => !done && setShown(text.length)}>
            <div className="dlg-tab">{speaker}</div>
            <p className="dlg-text" aria-live="polite">
                {text.slice(0, shown)}
                <span className="dlg-caret" style={{ opacity: done ? 0 : 1 }} />
            </p>
            <ul className="dlg-choices" style={{ opacity: done ? 1 : 0, pointerEvents: done ? "auto" : "none" }}>
                {choices.map((c, i) => (
                    <li key={c.label}>
                        <button type="button" className={"dlg-choice" + (i === active ? " is-active" : "")} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={c.onPick}>
                            <span className="dlg-key">{i + 1}</span>
                            {c.label}
                        </button>
                    </li>
                ))}
            </ul>
            <div className="dlg-hint" style={{ opacity: done ? 1 : 0 }}>
                ↑ ↓ to choose · Enter to select
            </div>
        </div>
    )
}
