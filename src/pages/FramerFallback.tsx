import { useEffect } from "react"
import { useLocation } from "react-router-dom"

// Temporary: until a page is rebuilt here, send visitors to the same path on the Framer site.
const FRAMER_SITE = "https://saksh.framer.website"

export default function FramerFallback() {
    const { pathname, search, hash } = useLocation()
    useEffect(() => {
        window.location.replace(FRAMER_SITE + pathname + search + hash)
    }, [pathname, search, hash])
    return null
}
