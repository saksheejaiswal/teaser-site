// Placeholder figure for the POC: a girl in a kitsune mask, standing in the meadow and holding a small
// star. Built from flat shapes so it sits with the clean, modern style; meant to be replaced by Saksh's
// own drawing.

export default function Kitsune({ visible, aside = false }: { visible: boolean; aside?: boolean }) {
    return (
        <div
            aria-hidden="true"
            className="kitsune"
            style={{
                position: "fixed",
                // during the game she steps to the side and watches
                // she stands on the hill's crest; during the game she steps aside to watch
                left: aside ? "16%" : "50%",
                bottom: aside ? "21.5vh" : "32.8vh",
                height: aside ? "24vh" : "28vh",
                aspectRatio: "200 / 420",
                transform: "translateX(-50%) translateY(" + (visible ? 0 : 14) + "px)",
                opacity: visible ? 1 : 0,
                transition: "opacity 1200ms ease, transform 1600ms cubic-bezier(.16,1,.3,1), left 1400ms cubic-bezier(.65,0,.35,1), bottom 1400ms cubic-bezier(.65,0,.35,1), height 1400ms cubic-bezier(.65,0,.35,1)",
                pointerEvents: "none",
                zIndex: 2,
            }}
        >
            <svg viewBox="0 0 200 420" width="100%" height="100%">
                <defs>
                    <radialGradient id="k-glow" cx="50%" cy="48%" r="50%">
                        <stop offset="0%" stopColor="#8FA2FF" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#8FA2FF" stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id="k-star" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                        <stop offset="40%" stopColor="#BFEAFF" stopOpacity="0.8" />
                        <stop offset="100%" stopColor="#BFEAFF" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="k-cloak" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#25307A" />
                        <stop offset="100%" stopColor="#141A45" />
                    </linearGradient>
                </defs>
                <ellipse cx="100" cy="220" rx="98" ry="200" fill="url(#k-glow)" />
                {/* hair, behind */}
                <g className="kitsune-hair">
                    <path d="M70,62 Q60,120 58,180 Q56,230 74,262 Q86,236 92,190 L108,190 Q116,240 136,270 Q148,220 142,170 Q138,110 130,62 Z" fill="#0D1131" />
                </g>
                {/* legs */}
                <path d="M89,325 L88,402 M111,325 L112,402" stroke="#0D1131" strokeWidth="7" strokeLinecap="round" />
                {/* cloak */}
                <path d="M68,128 Q100,114 132,128 L154,330 Q100,348 46,330 Z" fill="url(#k-cloak)" />
                <path d="M68,128 Q100,114 132,128" fill="none" stroke="#4655C4" strokeWidth="2" />
                <path d="M100,150 L100,332" stroke="#1D2766" strokeWidth="1.5" />
                {/* sleeves meeting at the star */}
                <path d="M72,140 Q74,190 96,198 L104,198 Q126,190 128,140" fill="#1E2868" />
                {/* the star she holds */}
                <g className="kitsune-star">
                    <circle cx="100" cy="196" r="26" fill="url(#k-star)" />
                    <path d="M100,184 L102,194 L112,196 L102,198 L100,208 L98,198 L88,196 L98,194 Z" fill="#FFFFFF" />
                </g>
                {/* hands */}
                <circle cx="92" cy="200" r="5" fill="#E9DCCD" />
                <circle cx="108" cy="200" r="5" fill="#E9DCCD" />
                {/* head */}
                <circle cx="100" cy="80" r="30" fill="#0D1131" />
                {/* kitsune mask */}
                <path d="M74,62 L70,26 L88,49 Q100,45 112,49 L130,26 L126,62 Q129,90 113,105 Q105,114 100,119 Q95,114 87,105 Q71,90 74,62 Z" fill="#F4F1EA" />
                <path d="M74,56 L72,33 L85,50 Z M126,56 L128,33 L115,50 Z" fill="#E0452B" />
                <path d="M80,70 Q88,61 96,68 M120,70 Q112,61 104,68" fill="none" stroke="#E0452B" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M82,78 Q88,73 95,79 M118,78 Q112,73 105,79" fill="none" stroke="#0B0D18" strokeWidth="2.6" strokeLinecap="round" />
                <ellipse cx="100" cy="58" rx="2.6" ry="5.5" fill="#E0452B" />
                <path d="M92,98 Q100,103 108,98" fill="none" stroke="#E0452B" strokeWidth="1.6" strokeLinecap="round" />
                <ellipse cx="100" cy="112" rx="3" ry="2" fill="#0B0D18" />
                {/* hair strands in front, framing the mask */}
                <path d="M72,58 Q64,96 66,150 Q70,120 78,96 Z M128,58 Q138,100 136,158 Q130,124 122,96 Z" fill="#0D1131" />
            </svg>
        </div>
    )
}
