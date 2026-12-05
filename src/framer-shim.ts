// Stand-in for the "framer" package so components copied from Framer run unchanged.
// Property controls only matter inside the Framer editor, so they are no-ops here.
export function addPropertyControls(_component: unknown, _controls: unknown) {}

export const ControlType = new Proxy({} as Record<string, string>, {
    get: (_t, key) => String(key),
})

export const RenderTarget = {
    canvas: "CANVAS",
    preview: "PREVIEW",
    export: "EXPORT",
    thumbnail: "THUMBNAIL",
    current: () => "PREVIEW",
}
