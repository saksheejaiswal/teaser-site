import * as React from "react"

// Orchid flowers drawn on one WebGL canvas, with the petal pigment moving like ink on a butterfly wing:
// magenta bleeds outward from the centre, the crimson rim creeps inward with feathered, flame-like edges,
// and a faint blue and orange band runs along each ink front. The pointer makes the ink bloom nearby.

export type Flower = {
    x: number // centre, in canvas px
    y: number
    h: number // image height on screen, px
    rot: number // radians
    flip: boolean
    seed: number
}

type Props = {
    layout: (w: number, h: number) => Flower[]
    src?: string
    parallax?: number // how far the flowers drift outward per px of page scroll
    style?: React.CSSProperties
    className?: string
}

const IMG_ASPECT = 752 / 621 // width / height of orchid.webp
const MAX_FLOWERS = 3

const VERT = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`

const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uIntro;
uniform vec2 uPtr;
uniform float uPtrAmt;
uniform float uCount;
uniform vec4 uF[${MAX_FLOWERS}];   // x, y, h, rot
uniform vec2 uG[${MAX_FLOWERS}];   // flip, seed
const float A = ${IMG_ASPECT.toFixed(5)};
const vec2 C = vec2(0.487, 0.539);  // column of the flower, in image uv

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return v;
}
float pig(vec3 c){ return clamp((max(c.r, c.b) - c.g) * 1.5, 0.0, 1.0); }
vec2 rot(vec2 v, float a){ float s = sin(a), c = cos(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec2 toUv(vec2 P, vec4 f, float flip){
    vec2 d = rot(P - f.xy, -f.w) / f.z;
    vec2 uv = vec2(d.x / A + 0.5, d.y + 0.5);
    if (flip > 0.5) uv.x = 1.0 - uv.x;
    return uv;
}

vec4 shade(vec2 uv, vec2 ptrUv, float seed){
    vec4 tex = texture2D(uTex, uv);
    if (tex.a < 0.004) return vec4(0.0);
    float t = uTime;
    float p0 = pig(tex.rgb);

    // flow: drift away from the column, bent and stirred by slow noise
    vec2 dir = (uv - C) * vec2(A, 1.0);
    dir = normalize(dir + 1e-4);
    vec2 q = uv * 2.6 + seed * 7.0;
    float n1 = fbm(q + vec2(t * 0.022, -t * 0.018));
    float n2 = fbm(q + vec2(5.2, 1.3) - vec2(t * 0.017, t * 0.021));

    // each region breathes at its own pace; the pointer makes the ink bloom
    float grow = 0.5 + 0.5 * sin(t * 0.3 + n1 * 6.2831 + seed * 3.0);
    vec2 pd = (uv - ptrUv) * vec2(A, 1.0);
    grow += uPtrAmt * 1.2 * exp(-dot(pd, pd) / 0.02);
    grow *= uIntro;

    // wet-on-wet: the whole petal colour is read from a slowly displaced, softened spot,
    // so neighbouring colours run into each other while the flower's outline stays put
    vec2 q2 = uv * 1.5 + seed * 3.0;
    float w1 = fbm(q2 + vec2(t * 0.03, t * 0.012));
    float w2 = fbm(q2 + vec2(3.7, 8.1) - vec2(t * 0.014, t * 0.027));
    vec2 off = dir * 0.035 * grow + (vec2(n1, n2) - 0.5) * 0.09 * (0.4 + grow) + (vec2(w1, w2) - 0.5) * 0.12 * uIntro;
    vec2 su = uv - off;
    float rad = 0.006 + 0.012 * grow;
    vec4 a0 = texture2D(uTex, su);
    vec4 a1 = texture2D(uTex, su + vec2(rad, 0.0));
    vec4 a2 = texture2D(uTex, su - vec2(rad, 0.0));
    vec4 a3 = texture2D(uTex, su + vec2(0.0, rad));
    vec4 a4 = texture2D(uTex, su - vec2(0.0, rad));
    vec4 avg = a0 * 0.36 + (a1 + a2 + a3 + a4) * 0.16;
    // where the displaced spot falls outside the flower, fall back to pale petal
    vec3 flow = mix(vec3(0.975, 0.962, 0.968), avg.rgb / max(avg.a, 0.001), clamp(avg.a * 1.4, 0.0, 1.0));
    float ink = pig(flow);

    // fine feathering where colour meets white
    float e = fbm(uv * 34.0 + vec2(t * 0.04, -t * 0.03) + seed * 11.0);
    float m = smoothstep(0.06, 0.5, ink + (e - 0.5) * 0.14);
    vec3 col = mix(vec3(0.975, 0.962, 0.968), flow, smoothstep(0.0, 0.25, m) * 0.25 + m * 0.75);

    // wing-like fringe along the front: blue outside, warm orange just inside
    float outer = smoothstep(0.02, 0.3, m) * (1.0 - smoothstep(0.3, 0.55, m));
    float inner = smoothstep(0.5, 0.68, m) * (1.0 - smoothstep(0.68, 0.86, m));
    col = mix(col, vec3(0.32, 0.48, 0.92), outer * 0.13);
    col = mix(col, vec3(1.0, 0.64, 0.34), inner * 0.08);

    // a few pale specks in the deepest colour, like the dots on the wing
    vec2 cell = floor(uv * 260.0);
    float sp = step(0.9975, hash(cell + seed)) * smoothstep(0.85, 1.0, m) * step(0.5, 1.0 - dot(flow, vec3(0.333)));
    col = mix(col, vec3(1.0, 0.97, 0.94), sp * 0.75);

    // keep the lip and column as photographed
    vec2 lp = (uv - vec2(0.49, 0.70)) * vec2(A, 1.0);
    float keep = 1.0 - smoothstep(0.12, 0.2, length(lp * vec2(0.95, 0.8)));
    vec2 cp = (uv - C) * vec2(A, 1.0);
    keep = max(keep, 1.0 - smoothstep(0.045, 0.08, length(cp)));
    col = mix(col, tex.rgb, keep);

    return vec4(col * tex.a, tex.a);
}

void main(){
    vec2 P = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec4 outc = vec4(0.0);
    for (int i = 0; i < ${MAX_FLOWERS}; i++) {
        if (float(i) >= uCount) break;
        vec4 f = uF[i];
        vec2 uv = toUv(P, f, uG[i].x);
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
        vec4 c = shade(uv, toUv(uPtr, f, uG[i].x), uG[i].y);
        outc = c + outc * (1.0 - c.a);
    }
    gl_FragColor = outc;
}
`

function compile(gl: WebGLRenderingContext, type: number, src: string) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
    return s
}

export default function OrchidInk({ layout, src = "/orchid.webp", parallax = 0, style, className }: Props) {
    const ref = React.useRef<HTMLCanvasElement>(null)
    const layoutRef = React.useRef(layout)
    layoutRef.current = layout

    React.useEffect(() => {
        const canvas = ref.current
        if (!canvas) return
        const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false })
        if (!gl) return
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

        const prog = gl.createProgram()!
        gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT))
        gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG))
        gl.linkProgram(prog)
        gl.useProgram(prog)
        const buf = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, buf)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW)
        const aPos = gl.getAttribLocation(prog, "aPos")
        gl.enableVertexAttribArray(aPos)
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
        const U = (n: string) => gl.getUniformLocation(prog, n)
        const uRes = U("uRes"), uTime = U("uTime"), uIntro = U("uIntro"), uPtr = U("uPtr"), uPtrAmt = U("uPtrAmt"), uCount = U("uCount"), uF = U("uF"), uG = U("uG")

        const tex = gl.createTexture()
        let ready = false
        const img = new Image()
        img.onload = () => {
            gl.bindTexture(gl.TEXTURE_2D, tex)
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
            ready = true
            start = performance.now()
            canvas.style.opacity = "1"
        }
        img.src = src

        let dpr = 1, W = 0, H = 0
        const resize = () => {
            dpr = Math.min(window.devicePixelRatio || 1, 1.5)
            const r = canvas.getBoundingClientRect()
            W = r.width
            H = r.height
            canvas.width = Math.max(1, Math.round(W * dpr))
            canvas.height = Math.max(1, Math.round(H * dpr))
            gl.viewport(0, 0, canvas.width, canvas.height)
        }
        resize()
        const ro = new ResizeObserver(resize)
        ro.observe(canvas)

        // pointer, eased; amount rises with movement and settles back
        let px = -9999, py = -9999, tx = -9999, ty = -9999, amt = 0, moved = 0
        const onMove = (e: PointerEvent) => {
            const r = canvas.getBoundingClientRect()
            const nx = e.clientX - r.left, ny = e.clientY - r.top
            if (tx > -9000) moved = Math.min(1, moved + Math.hypot(nx - tx, ny - ty) / 160)
            tx = nx
            ty = ny
            if (px < -9000) { px = nx; py = ny }
        }
        window.addEventListener("pointermove", onMove, { passive: true })

        let visible = true
        const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting))
        io.observe(canvas)

        let start = performance.now()
        let raf = 0
        const fl = new Float32Array(MAX_FLOWERS * 4)
        const fg = new Float32Array(MAX_FLOWERS * 2)
        const frame = (now: number) => {
            raf = requestAnimationFrame(frame)
            if (!ready || !visible) return
            const t = reduce ? 8 : (now - start) / 1000
            const intro = reduce ? 1 : Math.min(1, t / 2.6)
            const ease = 1 - Math.pow(1 - intro, 3)
            px += (tx - px) * 0.12
            py += (ty - py) * 0.12
            amt += (moved - amt) * 0.05
            moved *= 0.96

            const flowers = layoutRef.current(W, H).slice(0, MAX_FLOWERS)
            const scroll = parallax ? window.scrollY * parallax : 0
            flowers.forEach((f, i) => {
                // zoom in from slightly larger on load, then a slow breath
                const zoom = 1 + 0.1 * (1 - ease) + 0.012 * Math.sin(t * 0.25 + f.seed * 2)
                const out = f.x < W / 2 ? -scroll : scroll
                fl.set([(f.x + out) * dpr, (f.y - scroll * 0.4) * dpr, f.h * zoom * dpr, f.rot + 0.02 * Math.sin(t * 0.18 + f.seed)], i * 4)
                fg.set([f.flip ? 1 : 0, f.seed], i * 2)
            })
            gl.uniform2f(uRes, canvas.width, canvas.height)
            gl.uniform1f(uTime, t)
            gl.uniform1f(uIntro, ease)
            gl.uniform2f(uPtr, px * dpr, py * dpr)
            gl.uniform1f(uPtrAmt, reduce ? 0 : amt)
            gl.uniform1f(uCount, flowers.length)
            gl.uniform4fv(uF, fl)
            gl.uniform2fv(uG, fg)
            gl.clearColor(0, 0, 0, 0)
            gl.clear(gl.COLOR_BUFFER_BIT)
            gl.drawArrays(gl.TRIANGLES, 0, 6)
            if (reduce && intro >= 1) cancelAnimationFrame(raf)
        }
        raf = requestAnimationFrame(frame)

        return () => {
            cancelAnimationFrame(raf)
            ro.disconnect()
            io.disconnect()
            window.removeEventListener("pointermove", onMove)
            gl.getExtension("WEBGL_lose_context")?.loseContext()
        }
    }, [src, parallax])

    return <canvas ref={ref} aria-hidden="true" className={className} style={{ display: "block", width: "100%", height: "100%", opacity: 0, transition: "opacity 900ms ease", ...style }} />
}
