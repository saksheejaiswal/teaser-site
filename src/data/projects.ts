import type { Project } from "../framer-code/ProjectStack"

// Images are served from Framer's asset host for now.
const img = (file: string) => "https://framerusercontent.com/images/" + file

// Project links and buttons are switched off for now. Set to true to bring them back.
const LINKS_ON = false

// Images load small: they are shown heavily blurred, so detail would be wasted bandwidth.
const small = (p: Project): Project => (p.image ? { ...p, image: { ...p.image, src: p.image.src + "?scale-down-to=512" } } : p)

// Content of the Home page "Project Stack" instance in Framer, in the same order.
export const allProjects: Project[] = [
    {
        title: "Async Learning Gamification",
        line: "A visual progress system for ALLEN Digital’s Async self-study platform, built for Grades 6 to 8.",
        category: "Visual system",
        year: "2026",
        color: "#3A4A5C",
        image: { src: img("wvO9dREBGT06AaFCrVR4IA4lth4.png"), alt: "Gamified Learning Journey: Upgrade your gear screens" },
        link: "/work/async-learning-gamification",
    },
    {
        title: "Alcyon",
        line: "A design system faster to build and easier to trust, for ALLEN’s app and web.",
        category: "Design system",
        year: "2026",
        color: "#5C4A3A",
        image: { src: img("uayI9ePYbpJK33TEBwJA6r2ZU3o.png"), alt: "Alcyon design system" },
        link: "mailto:saksheerie@gmail.com?subject=Walkthrough%20request%3A%20Alcyon%20design%20system&body=Hi%20Sakshee%2C%0A%0AI%E2%80%99d%20like%20a%20walkthrough%20of%20the%20Alcyon%20design%20system%20case%20study.%0A%0AName%3A%0ACompany%20and%20role%3A%0AA%20few%20times%20that%20work%20for%20me%3A%0A%0AThanks%2C%0A",
        cta: "Request walkthrough",
    },
    {
        title: "Product illustrations at ALLEN",
        line: "Illustration systems for ALLEN’s product, from wellbeing flows to quiz feedback states.",
        category: "Illustration",
        year: "2026",
        color: "#5C3A45",
        image: { src: img("NZ5pcIPisx07RFWdxTLW4tPWQE.png"), alt: "Product illustrations at ALLEN" },
        link: "/work/product-illustrations",
    },
    {
        title: "Elo",
        line: "A playful companion app that helps parents carry speech therapy home for autistic children.",
        category: "Product and brand",
        year: "2023",
        color: "#4A5C4E",
        image: { src: img("L3SxsMebOd56s5YDMIiuKGwa8s.png"), alt: "Elo" },
        link: "/elo",
    },
    {
        title: "Design & the City",
        line: "Branding and art direction for an exhibition on NID’s 60 years in Ahmedabad.",
        category: "Branding",
        year: "2022",
        color: "#6B6A63",
        image: { src: img("K6ICuwHo78pzY0FiNUsjZPltgU.jpg"), alt: "Design & the City exhibition wall render" },
        link: "/design-and-the-city",
    },
    {
        title: "Illustration archive",
        line: "A selection of illustration work from 2017 to 2022.",
        category: "Illustration",
        year: "2017–2022",
        color: "#4A5C4E",
        image: { src: img("xsjBcl3xtJPAJCS3fDJ7r7kF4.png"), alt: "Illustration archive" },
        link: "/illustration-archive",
        cta: "View archive",
    },
]

export const homeProjects: Project[] = allProjects.map((p) => small(LINKS_ON ? p : { ...p, link: undefined, cta: undefined }))
