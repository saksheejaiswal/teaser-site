import * as React from "react"
import { useNavigate } from "react-router-dom"
import EyeIntro from "./EyeIntro"
import StarWorld from "./StarWorld"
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
    const [worldReady, setWorldReady] = React.useState(false)
    const onWorldReady = React.useCallback(() => setWorldReady(true), [])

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
    // the game never settles; when the visitor is stuck, she says what they feel, then the story moves on
    const toSystems = React.useCallback(() => setBeat("systems"), [])
    const game = { text: "Some of these don’t quite fit. Find them, and set them right.", choices: [] as Choice[] }
    const solved = { text: "Bothered, aren’t you? So am I, when something doesn’t quite fit. That feeling is most of my work.", choices: [] as Choice[] }
    const talk = beat === "game" ? game : beat === "solved" ? solved : hello
    const onStuck = React.useCallback(() => setBeat("solved"), [])

    return (
        <div className="poc">
            <StarWorld visible={world} onReady={onWorldReady} />
            <Kitsune visible={girl} aside={beat === "game" || beat === "solved"} />
            <Misfits visible={beat === "game"} onStuck={onStuck} />
            <header className="poc-head" style={{ opacity: world ? 1 : 0 }}>
                <span>Sakshee Jaiswal</span>
                <a href="/work" onClick={(e) => (e.preventDefault(), navigate("/work"))}>
                    All work
                </a>
            </header>
            <Dialogue visible={beat === "hello" || beat === "game" || beat === "solved"} speaker="Saksh" text={talk.text} choices={talk.choices} onContinue={beat === "solved" ? toSystems : undefined} autoMs={beat === "solved" ? 2600 : undefined} />
            <Systems visible={beat === "systems"} onBack={() => setBeat("hello")} />
            {beat === "intro" ? <EyeIntro ready={worldReady} onLanding={onLanding} onDone={onDone} /> : null}
            <Grain opacity={0.07} />
        </div>
    )
}
