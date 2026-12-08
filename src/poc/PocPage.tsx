import * as React from "react"
import { useNavigate } from "react-router-dom"
import EyeIntro from "./EyeIntro"
import Meadow from "./Meadow"
import Kitsune from "./Kitsune"
import Dialogue, { type Choice } from "./Dialogue"
import Misfits from "./Misfits"
import Systems from "./Systems"
import Grain from "../components/Grain"
import "./poc.css"

// POC of the new opening: eye → big bang → warp → a night meadow, a masked girl, and a choice.

type Beat = "intro" | "world" | "hello" | "game" | "solved" | "systems"

export default function PocPage() {
    const navigate = useNavigate()
    const [beat, setBeat] = React.useState<Beat>("intro")
    const [world, setWorld] = React.useState(false)
    const [girl, setGirl] = React.useState(false)

    const onLanding = React.useCallback(() => setWorld(true), [])
    const onDone = React.useCallback(() => setBeat("world"), [])

    // after landing: the girl appears, then she speaks
    React.useEffect(() => {
        if (!world) return
        const a = setTimeout(() => setGirl(true), 500)
        const b = setTimeout(() => setBeat((x) => (x === "world" || x === "intro" ? "hello" : x)), 1700)
        return () => {
            clearTimeout(a)
            clearTimeout(b)
        }
    }, [world])

    const hello: { text: string; choices: Choice[] } = {
        text: "Hi, I’m Saksh. I design systems, and I draw and write stories. Before you look around, how much time do you have?",
        choices: [
            { label: "Let’s play a game", onPick: () => setBeat("game") },
            { label: "I’m in a bit of a hurry. Show me the work.", onPick: () => navigate("/work") },
        ],
    }
    const game: { text: string; choices: Choice[] } = {
        text: "Some of these don’t quite fit. Find them, and set them right.",
        choices: [{ label: "I give up. Just show me.", onPick: () => setBeat("solved") }],
    }
    const solved: { text: string; choices: Choice[] } = {
        text: "Bothered, aren’t you? So am I, when something doesn’t quite fit. That feeling is most of my work.",
        choices: [
            { label: "Show me what you built", onPick: () => setBeat("systems") },
            { label: "Take me to all the work", onPick: () => navigate("/work") },
        ],
    }
    const talk = beat === "game" ? game : beat === "solved" ? solved : hello
    const onSolved = React.useCallback(() => setBeat("solved"), [])

    return (
        <div className="poc">
            <Meadow visible={world} />
            <Kitsune visible={girl} aside={beat === "game" || beat === "solved"} />
            <Misfits visible={beat === "game"} onSolved={onSolved} />
            <header className="poc-head" style={{ opacity: world ? 1 : 0 }}>
                <span>Sakshee Jaiswal</span>
                <a href="/work" onClick={(e) => (e.preventDefault(), navigate("/work"))}>
                    Work
                </a>
            </header>
            <Dialogue visible={beat === "hello" || beat === "game" || beat === "solved"} speaker="Saksh" text={talk.text} choices={talk.choices} />
            <Systems visible={beat === "systems"} onBack={() => setBeat("hello")} />
            {beat === "intro" ? <EyeIntro onLanding={onLanding} onDone={onDone} /> : null}
            <Grain opacity={0.07} />
        </div>
    )
}
