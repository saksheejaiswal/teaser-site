import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter, Route, Routes } from "react-router-dom"
import "./styles.css"
import Home from "./pages/Home"
import FramerFallback from "./pages/FramerFallback"
import Option2 from "./pages/Option2"
import PocPage from "./poc/PocPage"
import WorkGrid from "./poc/WorkGrid"

ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/option-2" element={<Option2 />} />
                <Route path="/poc" element={<PocPage />} />
                <Route path="/work" element={<WorkGrid />} />
                {/* Pages not rebuilt yet open on the live Framer site */}
                <Route path="*" element={<FramerFallback />} />
            </Routes>
        </BrowserRouter>
    </React.StrictMode>
)
