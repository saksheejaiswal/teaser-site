import * as React from "react"

// Fine film grain over the whole site. One small noise tile is generated once,
// repeated across a fixed layer and shifted a few times a second so it shimmers.
let tileUrl: string | null = null
function grainTile(): string {
    if (tileUrl) return tileUrl
    const size = 160
    const c = document.createElement("canvas")
    c.width = size
    c.height = size
    const ctx = c.getContext("2d")
    if (!ctx) return ""
    const img = ctx.createImageData(size, size)
    for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255
        img.data[i] = v
        img.data[i + 1] = v
        img.data[i + 2] = v
        img.data[i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    tileUrl = c.toDataURL("image/png")
    return tileUrl
}

export function useGrainTile() {
    const [url, setUrl] = React.useState<string | null>(null)
    React.useEffect(() => setUrl(grainTile()), [])
    return url
}

export default function Grain({ opacity = 0.07 }: { opacity?: number }) {
    const url = useGrainTile()
    if (!url) return null
    return <div aria-hidden="true" className="grain-overlay" style={{ backgroundImage: "url(" + url + ")", opacity }} />
}
