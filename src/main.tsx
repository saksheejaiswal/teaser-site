import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter, Route, Routes } from "react-router-dom"
import "./styles.css"
import Home from "./pages/Home"
import FramerFallback from "./pages/FramerFallback"

ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Home />} />
                {/* Pages not rebuilt yet open on the live Framer site */}
                <Route path="*" element={<FramerFallback />} />
            </Routes>
        </BrowserRouter>
    </React.StrictMode>
)
