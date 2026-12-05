# Teaser site

Vercel copy of the Framer "Teaser Showcase" site (saksh.framer.website).

- `src/framer-code/` – code components copied from Framer. Their `framer` imports resolve to `src/framer-shim.ts`.
- `src/pages/` – pages rebuilt from the Framer canvas.
- `src/data/` – content that lives in Framer controls and the CMS.
- Paths not rebuilt yet redirect to the same path on the Framer site (`src/pages/FramerFallback.tsx`).

```
npm install
npm run dev
```
