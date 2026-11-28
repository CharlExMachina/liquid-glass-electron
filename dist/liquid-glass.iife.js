"use strict";
var LiquidGlass = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    DEFAULTS: () => DEFAULTS,
    GlassContainer: () => GlassContainer,
    VARIANTS: () => VARIANTS,
    autoGlass: () => autoGlass,
    container: () => container,
    getEnvironment: () => getEnvironment,
    glass: () => glass,
    glassButton: () => glassButton,
    glassGroup: () => glassGroup,
    glassOf: () => glassOf,
    materialize: () => materialize,
    morph: () => morph,
    refreshAll: () => refreshAll,
    scrollEdge: () => scrollEdge,
    setEnvironment: () => setEnvironment,
    uncontainer: () => uncontainer,
    unglass: () => unglass,
    union: () => union2
  });

  // src/options.ts
  var DEFAULTS = {
    blurAmount: 0,
    refraction: 0.69,
    chromAberration: 0.05,
    edgeHighlight: 0.05,
    specular: 0,
    fresnel: 1,
    distortion: 0,
    cornerRadius: null,
    zRadius: 40,
    opacity: 1,
    saturation: 0,
    tintStrength: 0,
    brightness: 0,
    baseBrightness: 0.06,
    shadowOpacity: 0.3,
    shadowSpread: 10,
    shadowOffsetY: 1,
    floating: false,
    elasticity: 0.15,
    button: false,
    bevelMode: 0,
    strength: 1,
    variant: null,
    backdrop: null,
    backdropSource: null,
    tint: null,
    fill: null,
    surface: null,
    colorMatrix: null,
    outline: 0,
    outlineTop: 0,
    keyLight: null,
    shape: "rect",
    path: null,
    pathBox: null,
    interactive: false,
    press: null,
    pressBulge: 0.25,
    smooth: true,
    magnify: true,
    adaptive: true,
    group: true
  };
  var MACOS = {
    bevelMode: 4,
    zRadius: 20,
    chromAberration: 0,
    edgeHighlight: 0,
    fresnel: 0,
    specular: 0,
    shadowOpacity: 0,
    baseBrightness: 0,
    saturation: 0,
    magnify: false,
    colorMatrix: "auto"
  };
  var VARIANTS = {
    // frosted (σ ≈ 8 px on large glass, and a wider blur laid over it), saturated and lightened (or darkened): legible over anything
    regular: { ...MACOS, blurAmount: 1.097, refraction: 0.9, outline: 0.295, outlineTop: 0.194 },
    // more frost (σ ≈ 20 px on large glass), less colour: what's behind shows through as light, not detail
    clear: { ...MACOS, blurAmount: 2.665, refraction: 0.9, outline: 0.345, outlineTop: 0 },
    // no glass at all: for switching it off without changing the layout
    identity: { refraction: 0, chromAberration: 0, edgeHighlight: 0, fresnel: 0, specular: 0, shadowOpacity: 0 }
  };
  var NUMBERS = [
    "blurAmount",
    "refraction",
    "chromAberration",
    "edgeHighlight",
    "specular",
    "fresnel",
    "distortion",
    "cornerRadius",
    "zRadius",
    "opacity",
    "saturation",
    "tintStrength",
    "brightness",
    "baseBrightness",
    "shadowOpacity",
    "shadowSpread",
    "shadowOffsetY",
    "bevelMode",
    "pressBulge",
    "strength",
    "elasticity",
    "outline",
    "outlineTop",
    "keyLight"
  ];
  var BOOLEANS = ["floating", "button", "interactive", "smooth", "magnify", "adaptive", "group"];
  var STRINGS = ["variant", "tint", "fill", "surface", "shape", "press", "path", "pathBox", "backdrop", "backdropSource", "colorMatrix"];
  var ALL = [...NUMBERS, ...BOOLEANS, ...STRINGS];
  var ALIASES = {
    bevel: "zRadius",
    aberration: "chromAberration",
    edge: "edgeHighlight",
    dome: "bevelMode",
    blur: "blurAmount",
    radius: "cornerRadius"
  };
  var kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  var UNSET = -99999;
  var IN_PX = ["cornerRadius", "zRadius", "shadowSpread", "shadowOffsetY"];
  var NUMBER_PROPERTIES = NUMBERS.filter((k) => k !== "strength").map((k) => ({ name: `--glass-${kebab(k)}`, syntax: IN_PX.includes(k) ? "<number> | <length>" : "<number>" }));
  function coerce(key, raw) {
    const v = raw.trim();
    if (NUMBERS.includes(key)) {
      if (key === "cornerRadius" && (v === "" || v === "auto")) return null;
      const n = parseFloat(v);
      if (n <= UNSET / 2) return void 0;
      return Number.isFinite(n) ? n : void 0;
    }
    if (BOOLEANS.includes(key)) {
      const n = parseFloat(v);
      return Number.isFinite(n) ? n > 0 : v === "" || v === "true" || v === "yes";
    }
    if (v === "" || v === "none" || v === "null") return null;
    if (key === "surface") {
      const urls = [...v.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gs)].map((m) => m[2]);
      return urls.length === 2 ? urls : void 0;
    }
    return v;
  }
  function fromCss(style) {
    const out = {};
    for (const key of ALL) {
      const raw = style.getPropertyValue(`--glass-${kebab(key)}`);
      if (raw.trim() !== "") {
        const v = coerce(key, raw);
        if (v !== void 0) out[key] = v;
      }
    }
    for (const [alias, key] of Object.entries(ALIASES)) {
      if (key in out) continue;
      const raw = style.getPropertyValue(`--glass-${alias}`);
      if (raw.trim() === "") continue;
      const v = coerce(key, raw);
      if (v !== void 0) out[key] = v;
    }
    return out;
  }
  function fromData(el) {
    const out = {};
    const main = el.dataset.glass?.trim();
    if (main) {
      if (main.startsWith("{")) {
        try {
          Object.assign(out, JSON.parse(main));
        } catch {
          console.warn("liquid-glass-electron: data-glass is not valid JSON:", main);
        }
      } else if (main in VARIANTS) {
        out.variant = main;
      }
    }
    for (const key of [...ALL, ...Object.keys(ALIASES)]) {
      const attr = el.getAttribute(`data-glass-${kebab(key)}`);
      if (attr === null) continue;
      const name = ALIASES[key] ?? key;
      const v = coerce(name, attr);
      if (v !== void 0) out[name] = v;
    }
    return out;
  }
  function resolve(sources, env) {
    const merged = { ...DEFAULTS };
    const variant = sources.reduce((v, s) => s.variant !== void 0 ? s.variant : v, null);
    if (variant && VARIANTS[variant]) Object.assign(merged, VARIANTS[variant]);
    for (const s of sources) {
      for (const [k, v] of Object.entries(s)) if (v !== void 0) merged[k] = v;
    }
    merged.variant = variant;
    if (merged.button && merged.press === null) merged.press = "flatten";
    if (merged.interactive && merged.press === null) merged.press = "bulge";
    if (merged.variant === "identity" || !merged.adaptive) return finishFill(merged, env);
    if (env.appearance === "tinted") {
      merged.blurAmount = Math.max(merged.blurAmount, 0.8);
      merged.saturation = Math.max(merged.saturation, 0.3);
      merged.fill ??= "auto-tinted";
      if (merged.fill === "auto") merged.fill = "auto-tinted";
    }
    if (env.reduceTransparency) {
      merged.blurAmount = Math.max(merged.blurAmount, 2);
      merged.chromAberration = 0;
      merged.distortion = 0;
      merged.fill = merged.fill && !merged.fill.startsWith("auto") ? merged.fill : "auto-opaque";
    }
    if (env.increaseContrast) {
      merged.edgeHighlight = Math.max(merged.edgeHighlight, 0.6);
      merged.chromAberration = 0;
      if (!merged.fill || merged.fill === "auto") merged.fill = "auto-tinted";
    }
    return finishFill(merged, env);
  }
  var MACOS_COLOUR = {
    regular: {
      p3: [
        [1.0109, -0.4446, -0.0421, 0.4042, -0.1385, 0.708, -0.0456, 0.4057, -0.1392, -0.4553, 1.1175, 0.4056],
        [1.0335, -0.2837, 79e-4, 0.0945, -0.0441, 0.7589, 0.0284, 0.0977, -0.07, -0.3057, 1.1334, 0.097]
      ],
      srgb: [
        [1.0352, -0.4969, -0.0143, 0.4039, -0.1223, 0.6788, -0.0302, 0.4021, -0.1298, -0.4899, 1.145, 0.4024],
        [1.0531, -0.3563, 0.0411, 0.0911, -0.0428, 0.704, 0.0665, 0.0921, -0.0715, -0.3338, 1.1377, 0.0976]
      ]
    },
    clear: {
      p3: [
        [0.8511, -0.1598, -0.0136, 0.2778, -0.0474, 0.7405, -0.0154, 0.2783, -0.0498, -0.1609, 0.8886, 0.278],
        [0.9006, -0.1663, -0.0195, 0.0955, -0.048, 0.7818, -0.0187, 0.0955, -0.0514, -0.1679, 0.9342, 0.0957]
      ],
      srgb: [
        [0.83, -0.1351, -0.0215, 0.2832, -0.0361, 0.7286, -0.0149, 0.2785, -0.053, -0.1526, 0.8823, 0.2793],
        [0.917, -0.2103, 0.0107, 0.0921, -0.045, 0.7741, -0.013, 0.0941, -0.0407, -0.1883, 0.9461, 0.0931]
      ]
    }
  };
  var MACOS_COLOUR_ACTIVE = {
    // regular glass 160 px and larger (smaller, see MACOS_SMALL_ACTIVE), brighter than in a window that isn't focused;
    // dark, under a cap on its luma a little higher than there (lens.ts)
    regular: {
      p3: [
        [1.0274, -0.3707, -0.0325, 0.415, -0.1186, 0.7848, -0.0419, 0.4163, -0.1104, -0.3791, 1.1137, 0.415],
        [1.0179, -0.3306, -0.0207, 0.1435, -0.0294, 0.6636, 0.0137, 0.1425, -0.0952, -0.3172, 1.089, 0.1434]
      ],
      srgb: [
        [0.9786, -0.3594, -0.0255, 0.4315, -0.0908, 0.7529, -0.035, 0.4137, -0.0895, -0.3818, 1.0725, 0.4247],
        [1.013, -0.3208, -0.0283, 0.1408, -0.04, 0.6694, 0.0154, 0.142, -0.1095, -0.3186, 1.1051, 0.1367]
      ]
    },
    clear: {
      p3: [
        [1.0394, -0.0766, -71e-4, 0.1246, -0.0229, 0.9865, -79e-4, 0.1247, -0.0209, -0.0755, 1.0521, 0.1248],
        [1.0394, -0.0766, -71e-4, 0.1246, -0.0229, 0.9865, -79e-4, 0.1247, -0.0209, -0.0755, 1.0521, 0.1248]
      ],
      srgb: [
        [1.0035, -0.0599, -64e-4, 0.1392, -0.011, 0.969, -66e-4, 0.1283, -0.0158, -0.0661, 1.0232, 0.1354],
        [1.0035, -0.0599, -64e-4, 0.1392, -0.011, 0.969, -66e-4, 0.1283, -0.0158, -0.0661, 1.0232, 0.1354]
      ]
    }
  };
  var MACOS_SMALL_ACTIVE = {
    p3: [
      [1.0389, -0.405, -0.0388, 0.4036, -0.1215, 0.7577, -0.0411, 0.4039, -0.1196, -0.403, 1.1183, 0.4035],
      [1.0699, -0.3265, -0.0383, 0.1598, -0.0506, 0.7588, -82e-4, 0.1569, -0.1053, -0.3247, 1.1382, 0.1616]
    ],
    srgb: [
      [1.013, -0.4117, -0.0347, 0.4179, -0.0941, 0.7274, -0.0341, 0.4003, -0.0995, -0.4193, 1.0947, 0.4113],
      [1.0743, -0.3315, -0.0434, 0.1561, -0.0557, 0.7591, -49e-4, 0.1554, -0.1168, -0.3384, 1.1617, 0.1545]
    ]
  };
  var MACOS_SMALL_DARK = {
    p3: [1.097, -0.2822, 69e-4, 0.093, -0.035, 0.8139, 0.0322, 0.095, -0.0641, -0.2836, 1.1696, 0.0934],
    srgb: [1.1322, -0.3705, 0.0417, 0.0906, -0.0471, 0.8063, 0.0327, 0.0978, -0.0684, -0.3061, 1.176, 0.0961]
  };
  var DARK_OUTLINE = { regular: [0.498, 0.339], clear: [0.49, 0] };
  var ACTIVE_OUTLINE = {
    regular: [[0.444, 0.183], [0.576, 0.089]],
    clear: [[0.393, 0], [0.393, 0]]
  };
  function finishFill(o, env) {
    const active = env.active !== false;
    if (o.colorMatrix === "auto") {
      const table = (active ? MACOS_COLOUR_ACTIVE : MACOS_COLOUR)[o.variant === "clear" ? "clear" : "regular"];
      o.colorMatrix = table[env.wideGamut === false ? "srgb" : "p3"][env.dark ? 1 : 0];
    } else if (o.colorMatrix !== null) {
      const m = typeof o.colorMatrix === "string" ? o.colorMatrix.split(/[\s,]+/).filter(Boolean).map(Number) : o.colorMatrix;
      o.colorMatrix = Array.isArray(m) && m.length === 12 && m.every(Number.isFinite) ? m : null;
    }
    if (active && o.variant === "clear" && o.blurAmount === VARIANTS.clear.blurAmount) o.blurAmount = 0;
    o.keyLight ??= active && (o.variant === "regular" || o.variant === "clear") ? 1 : 0;
    if (o.variant === "regular" || o.variant === "clear") {
      const v = VARIANTS[o.variant];
      if (o.outline === v.outline && o.outlineTop === v.outlineTop) {
        if (active) [o.outline, o.outlineTop] = ACTIVE_OUTLINE[o.variant][env.dark ? 1 : 0];
        else if (env.dark) [o.outline, o.outlineTop] = DARK_OUTLINE[o.variant];
      }
    }
    const fills = {
      auto: ["rgb(255 255 255 / 0.1)", "rgb(20 20 24 / 0.12)"],
      "auto-tinted": ["rgb(250 250 252 / 0.55)", "rgb(28 28 32 / 0.55)"],
      "auto-opaque": ["rgb(246 246 248 / 0.9)", "rgb(30 30 34 / 0.9)"]
    };
    if (o.fill && fills[o.fill]) o.fill = fills[o.fill][env.dark ? 1 : 0];
    return o;
  }

  // src/dom.ts
  var SVG_NS = "http://www.w3.org/2000/svg";
  var defs = null;
  function filterDefs() {
    if (defs?.isConnected) return defs;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("data-liquid-glass-defs", "");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    defs = document.createElementNS(SVG_NS, "defs");
    svg.append(defs);
    document.body.append(svg);
    return defs;
  }
  function svgEl(tag, attrs2 = {}, ...children) {
    const node = document.createElementNS(SVG_NS, tag);
    setAttrs(node, attrs2);
    node.append(...children);
    return node;
  }
  function setAttrs(node, attrs2) {
    for (const [k, v] of Object.entries(attrs2)) {
      const s = String(v);
      if (node.getAttribute(k) !== s) node.setAttribute(k, s);
    }
  }
  var canvas = null;
  function toDataURL(p) {
    canvas ??= document.createElement("canvas");
    canvas.width = p.width;
    canvas.height = p.height;
    const ctx = canvas.getContext("2d");
    ctx.putImageData(new ImageData(p.data, p.width, p.height), 0, 0);
    return canvas.toDataURL();
  }
  function greyDataURL(p, channel) {
    const data = new Uint8ClampedArray(p.data.length);
    for (let k = 0; k < data.length; k += 4) {
      data[k] = data[k + 1] = data[k + 2] = p.data[k + channel];
      data[k + 3] = 255;
    }
    return toDataURL({ width: p.width, height: p.height, data });
  }
  function mapNodes(raw, out, channels) {
    const images2 = Array.from({ length: channels }, (_, c) => svgEl("feImage", { preserveAspectRatio: "none", x: 0, y: 0, width: 1, height: 1, result: `${raw}_${c}` }));
    const table = (c, result) => svgEl(
      "feComponentTransfer",
      { in: `${raw}_${c}`, result },
      ...["feFuncR", "feFuncG", "feFuncB"].map((f2) => svgEl(f2, { type: "table", tableValues: "0 1" }))
    );
    const across = table(0, `${raw}_x`), down = table(1, `${raw}_y`);
    const cover = channels === 3 ? table(2, `${out}_c`) : null;
    const nodes = [...images2, across, down, ...cover ? [cover] : [], ...joinNodes(`${raw}_x`, `${raw}_y`, cover ? `${out}_c` : null, out)];
    return { images: images2, nodes, tables: [across, down], cover };
  }
  function joinNodes(across, down, cover, out) {
    const ALPHA = "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0";
    return [
      svgEl("feColorMatrix", { in: across, type: "matrix", values: ALPHA, result: `${out}_a` }),
      svgEl("feComposite", { in: down, in2: `${out}_a`, operator: "in", result: out }),
      ...cover ? [svgEl("feColorMatrix", { in: cover, type: "matrix", values: ALPHA, result: `${out}_cover` })] : []
    ];
  }
  function encodeTables(tableX, tableY, bias) {
    const at = (t, u) => {
      const k = u * (t.length - 1), i = Math.min(Math.floor(k), t.length - 2);
      return t[i] + (t[i + 1] - t[i]) * (k - i) - bias;
    };
    const encode = (t, from, zero) => Array.from({ length: 256 }, (_, k) => {
      const byte = Math.round((from + at(t, k / 255) / 2) * 255 + zero - (from + 0.25) * 255);
      return byte >= 255 ? 1 : +((Math.max(byte, 0) + 0.25) / 255).toFixed(6);
    }).join(" ");
    return { across: encode(tableX, 0.5, 192), down: encode(tableY, 0.25, 128) };
  }
  function zeroResidual(across) {
    const a = Math.floor(Number(across.split(" ")[128]) * 255 + 1e-6);
    return { x: a / 255 - 0.75, y: 0.25 / 255 };
  }
  var decoded = /* @__PURE__ */ new Set();
  async function predecode(url) {
    if (decoded.has(url)) return;
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
    }
    decoded.add(url);
    if (decoded.size > 512) decoded.clear();
  }
  var sheet = null;
  function installStyles() {
    if (sheet) return;
    sheet = new CSSStyleSheet();
    sheet.replaceSync(`
:where([data-liquid-glass]) { box-shadow: var(--lg-shadow, none); }
:where([data-liquid-glass][data-lg-pressable]) { cursor: pointer; -webkit-tap-highlight-color: transparent; transition: scale 0.32s cubic-bezier(0.3, 1.6, 0.5, 1); }
:where([data-liquid-glass][data-lg-interactive]) { background-image: radial-gradient(circle at var(--lg-x, 50%) var(--lg-y, 50%), rgb(255 255 255 / var(--lg-glow, 0)), transparent 70%); }
:where([data-liquid-glass][data-lg-layered]) { box-shadow: none; }
:where([data-liquid-glass][data-lg-interactive][data-lg-layered]) { background-image: none; }
:where([data-liquid-glass][data-lg-interactive]) > :where([data-lg-layer='glass']) { background-image: radial-gradient(circle at var(--lg-x, 50%) var(--lg-y, 50%), rgb(255 255 255 / var(--lg-glow, 0)), transparent 70%); }
:where([data-liquid-glass][data-lg-floating]) { touch-action: none; cursor: grab; user-select: none; }
:where([data-liquid-glass][data-lg-floating][data-lg-dragging]) { cursor: grabbing; }
`);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    const register = (name, syntax, inherits, initialValue) => {
      try {
        CSS.registerProperty({ name, syntax, inherits, initialValue });
      } catch {
      }
    };
    register("--glass-strength", "<number>", false, "1");
    for (const { name, syntax } of NUMBER_PROPERTIES) register(name, syntax, true, String(UNSET));
  }
  var detected = null;
  function engine() {
    if (detected) return detected;
    const ua = typeof navigator === "undefined" ? "" : navigator.userAgent, isChromium = chromium();
    const backdrop = isChromium && !globalThis.LIQUID_GLASS_MIRROR;
    const webkit = !isChromium && /AppleWebKit\//.test(ua);
    const read = isChromium ? (v) => Math.floor(v + 0.5) : webkit ? (v) => Math.trunc(v + 0.5) : Math.trunc;
    return detected = { backdrop, read, nudge: webkit ? 0.502 / 255 : 0, oddBlur: webkit, outsets: webkit, cuts: !webkit };
  }
  function chromium() {
    if (typeof navigator === "undefined") return false;
    const ua = navigator.userAgent;
    const brands = navigator.userAgentData?.brands ?? [];
    if (brands.some((b) => /Chromium|Google Chrome|Microsoft Edge|Electron/.test(b.brand))) return true;
    return /\b(Chrome|Chromium|Electron)\//.test(ua) && !/\bEdge\//.test(ua);
  }
  var blurOnly = () => !!globalThis.LIQUID_GLASS_FALLBACK;

  // src/optics.ts
  var IOR = 1.5;
  var FRINGE = 36;
  function fringeShare(fringe, chromAberration, rimPx, full) {
    if (!fringe || !rimPx || !full) return 1;
    return 1 + fringe * chromAberration * FRINGE / (rimPx * Math.abs(full));
  }
  function fringeShares(chromAberration, rimPx, full) {
    return [-1, 0, 1].map((c) => ({ x: fringeShare(c, chromAberration, rimPx, full), y: fringeShare(-c, chromAberration, rimPx, full) }));
  }
  var clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  var smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  var height = (d, zR) => d <= 0 ? 0 : d >= zR ? zR : Math.sqrt(d * (2 * zR - d));
  var slope = (d, zR) => (height(d + 2, zR) - height(d - 2, zR)) / 4;
  var clampRadii = (radii, w, h) => radii.map((r) => clamp(r, 0, Math.min(w, h) / 2));
  var SWITCH_LENS = [
    -0.2758,
    -0.1876,
    -0.1091,
    -0.0361,
    94e-4,
    0.0632,
    0.0725,
    0.1335,
    0.1415,
    0.1598,
    0.175,
    0.187,
    0.1954,
    0.201,
    0.2042,
    0.2049,
    0.2036,
    0.2004,
    0.1954,
    0.1893,
    0.1828,
    0.1764,
    0.1705,
    0.1648,
    0.1589,
    0.1528,
    0.1469,
    0.1413,
    0.1361,
    0.1314,
    0.1269,
    0.1222,
    0.1176,
    0.1132,
    0.1089,
    0.1047,
    0.1009,
    0.0971,
    0.0927,
    0.088,
    0.0838,
    0.0805,
    0.0772,
    0.0733,
    0.0696,
    0.0663,
    0.0628,
    0.0594,
    0.0567,
    0.0554,
    0.055
  ];
  function switchLens(d, half) {
    const t = clamp(d / half, 0, 1) * (SWITCH_LENS.length - 1), i = Math.min(Math.floor(t), SWITCH_LENS.length - 2);
    return (SWITCH_LENS[i] + (SWITCH_LENS[i + 1] - SWITCH_LENS[i]) * (t - i)) * half;
  }
  var MAC_LENS_T = [0, 0.025, 0.05, 0.075, 0.1, 0.125, 0.15, 0.175, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95];
  var MAC_LENS = [0.978, 0.873, 0.767, 0.691, 0.627, 0.574, 0.526, 0.484, 0.445, 0.376, 0.318, 0.267, 0.223, 0.183, 0.148, 0.118, 0.093, 0.071, 0.052, 0.035, 0.023, 0.013, 5e-3, 0];
  var MAC_LENS_REACH = 1;
  function macLens(d, amount, height2) {
    const t = Math.max(d, 0) / Math.max(height2, 0.01);
    if (t >= MAC_LENS_T[MAC_LENS_T.length - 1]) return 0;
    let i = 0;
    while (MAC_LENS_T[i + 1] < t) i++;
    const u = (t - MAC_LENS_T[i]) / (MAC_LENS_T[i + 1] - MAC_LENS_T[i]);
    return (MAC_LENS[i] + (MAC_LENS[i + 1] - MAC_LENS[i]) * u) * amount;
  }
  function macLensSize(s, clear, height2) {
    return { amount: Math.min((clear ? 0.65 : 0.5) * s, 60), height: Math.min((clear ? 0.36 : 0.25) * s, height2) };
  }
  function macFrost(s, clear, dark) {
    if (clear) return clamp(5 + (s - 48) * 5 / 72, 5, 10) / 10;
    const t = clamp((s - 64) / 96, 0, 1);
    return dark ? 0.583 + 0.489 * t : 0.466 + 0.534 * t;
  }
  function macMaxLuma(s) {
    return 0.158 + 0.833 * clamp(0.6 - 375e-5 * (s - 64), 0.45, 0.6);
  }
  function gradient(f2, x, y, zR) {
    const e = 2;
    const gx = (height(-f2.sdf(x + e, y), zR) - height(-f2.sdf(x - e, y), zR)) / (2 * e);
    const gy = (height(-f2.sdf(x, y + e), zR) - height(-f2.sdf(x, y - e), zR)) / (2 * e);
    return [gx, gy, -f2.sdf(x, y)];
  }
  function shiftAt(x, y, f2, o) {
    const zR = Math.max(o.bevel, 1);
    const [gx, gy, d] = gradient(f2, x, y, zR);
    const depth = smoothstep(0, zR, d);
    if (o.dome) {
      const [tx, ty] = f2.toward(x, y), k2 = o.refraction * depth * 0.35;
      return [tx * k2, ty * k2];
    }
    if (o.rim) {
      const t = clamp(d / zR, 0, 1), k2 = o.refraction * 0.5 * (1 - t) ** 2;
      const [tx, ty] = f2.toward(x, y);
      return [tx * k2, ty * k2];
    }
    if (o.mac) {
      const e = 0.05;
      const nx = f2.sdf(x + e, y) - f2.sdf(x - e, y), ny = f2.sdf(x, y + e) - f2.sdf(x, y - e), l = Math.hypot(nx, ny) || 1;
      const p = macLens(d, o.mac.amount, o.mac.height) * o.refraction;
      return [-nx / l * p, -ny / l * p];
    }
    if (o.minify) {
      const half = f2.shortHalf, e = 0.05;
      const nx = f2.sdf(x + e, y) - f2.sdf(x - e, y), ny = f2.sdf(x, y + e) - f2.sdf(x, y - e), l = Math.hypot(nx, ny) || 1;
      const p = switchLens(d, half) * o.refraction;
      const wide = f2.w >= f2.h, u = wide ? x - f2.w / 2 : y - f2.h / 2, straight = Math.max(f2.w, f2.h) / 2 - half;
      const across = Math.abs(wide ? ny / l : nx / l);
      const side = straight <= 0 ? 0 : Math.sign(u) * 0.0489 * half * Math.min(Math.abs(u) / straight, 1) * across ** 3 * o.refraction;
      return [nx / l * p + (wide ? side : 0), ny / l * p + (wide ? 0 : side)];
    }
    const k = (1 - 1 / IOR) * (2 + 0.5 * height(d, zR) / zR) * o.refraction * 30;
    const m = o.magnify ? o.refraction * 4 * depth : 0;
    const [px, py] = f2.pull(x, y);
    return [gx * k + px * m, gy * k + py * m];
  }
  var unit = (x, y, z) => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  };
  var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  var halfway = (l) => unit(l[0], l[1], l[2] + 1);
  var H1 = halfway(unit(0.4, 0.7, 1));
  var H2 = halfway(unit(-0.3, -0.5, 1));
  var L3 = unit(0.1, 0.3, 1);
  var H4 = halfway(unit(0, 0.9, 0.4));
  function lightAt(d, nx, ny, top, shortHalf, zR, o) {
    const s = d >= zR ? 0 : slope(d, zR);
    const N = unit(s * nx, s * ny, 1);
    const fres = (1 - Math.abs(N[2])) ** 4 * o.fresnel;
    const spec = (Math.max(dot(N, H1), 0) ** 90 + Math.max(dot(N, H2), 0) ** 50 * 0.3 + Math.max(dot(N, L3), 0) ** 6 * 0.1 + Math.max(dot(N, H4), 0) ** 120 * 0.6) * o.specular;
    const stroke = smoothstep(-2.5, -1.5, -d) * (1 - smoothstep(-1, 0, -d)) * (0.4 + 0.6 * top);
    const rim = smoothstep(shortHalf * 0.35, 0, d) * o.edge * 0.22;
    const glow = smoothstep(5, 0, d) * o.edge * 0.15;
    const env = (N[1] * 0.5 + 0.5) * fres * 0.08;
    const added = clamp(spec + rim + glow + stroke * o.edge * 0.55 + env, 0, 1);
    return 1 - (1 - added) * (1 - fres * 0.2);
  }
  var blurSigma = (blurAmount) => Math.max(blurAmount, 0) * Math.sqrt(3) * 1.75 * 2.5;
  function oddBlurs(sigma, dpr) {
    const k = 3 * Math.sqrt(2 * Math.PI) / 4, d = Math.floor(sigma * dpr * k + 0.5);
    if (d % 2 || d < 4) return [sigma, 0];
    const odd = (v) => 2 * Math.round((v - 1) / 2) + 1;
    return [(d - 1) / (k * dpr), odd(Math.sqrt((8 * d + 1) / 3)) / (k * dpr)];
  }
  function gaussianTaps(sigma) {
    const k = 3 * Math.sqrt(2 * Math.PI) / 4;
    if (Math.floor(sigma * k + 0.5) >= 4) return null;
    if (sigma <= 0) return [1];
    const r = Math.ceil(3 * sigma), taps = [];
    for (let i = -r; i <= r; i++) taps.push(Math.exp(-(i * i) / (2 * sigma * sigma)));
    const sum = taps.reduce((a, b) => a + b);
    return taps.map((t) => +(t / sum).toFixed(5));
  }
  function tintGains(strength, rgb = [0.92, 0.95, 1.05]) {
    return rgb.map((c) => 1 + (c - 1) * strength);
  }
  function colorMatrix(saturation, brightness, gains) {
    const s = 1 + saturation, b = 1 + brightness;
    const lr = 0.299 * (1 - s), lg = 0.587 * (1 - s), lb = 0.114 * (1 - s);
    const rows = [
      [lr + s, lg, lb],
      [lr, lg + s, lb],
      [lr, lg, lb + s]
    ];
    const m = [];
    rows.forEach((row, i) => m.push(...row.map((v) => v * b * gains[i]), 0, 0));
    m.push(0, 0, 0, 1, 0);
    return m;
  }
  function boxShadowAlpha(d, opacity, spread) {
    const s = Math.max(spread, 1), out = Math.max(-d - 1, 0) / s;
    const a = (0.65 * Math.exp(-out * out) + 0.35 * Math.exp(-2 * out)) * opacity;
    return a * a;
  }
  function outlineShadow(o, strength = 1, dpr = typeof devicePixelRatio === "number" ? devicePixelRatio : 1) {
    const side = o.outline * strength, top = o.outlineTop * strength, px = `${+(1 / Math.max(dpr, 1)).toFixed(3)}px`;
    const c = (a) => `rgb(0 0 0 / ${+a.toFixed(3)})`;
    return [side > 0 && `-${px} 0 0 0 ${c(side)}, ${px} 0 0 0 ${c(side)}`, top > 0 && `0 -${px} 0 0 ${c(top)}, 0 ${px} 0 0 ${c(top)}`].filter(Boolean).join(", ") || "none";
  }
  function boxShadow(opacity, spread, offsetY) {
    if (opacity <= 0) return "none";
    const s = Math.max(spread, 1);
    const px = (v) => `${+v.toFixed(2)}px`;
    const a = (k) => +Math.min(k * opacity * opacity, 1).toFixed(3);
    return `0 ${px(offsetY)} ${px(0.9 * s)} ${px(1 + 0.4 * s)} rgb(0 0 0 / ${a(0.666)}), 0 ${px(offsetY)} ${px(1.3 * s)} ${px(1 - 0.5 * s)} rgb(0 0 0 / ${a(2.066)})`;
  }

  // src/field.ts
  function rectSdf(px, py, hx, hy, radii) {
    const r = py < 0 ? px < 0 ? radii[0] : radii[1] : px < 0 ? radii[3] : radii[2];
    const qx = Math.abs(px) - hx + r, qy = Math.abs(py) - hy + r;
    return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r;
  }
  function roundedRect(w, h, radii) {
    const hx = w / 2, hy = h / 2;
    return {
      w,
      h,
      sdf: (x, y) => rectSdf(x - hx, y - hy, hx, hy, radii),
      pull: (x, y) => [-(x - hx) / Math.max(hx, 1), -(y - hy) / Math.max(hy, 1)],
      toward: (x, y) => [hx - x, hy - y],
      shortHalf: Math.min(hx, hy),
      probe: (axis, d) => axis === 0 ? [d, hy] : [hx, d]
    };
  }
  function union(w, h, members, spacing) {
    const k = Math.max(spacing, 0.01);
    const each = (x, y) => members.map((m) => rectSdf(x - m.x - m.w / 2, y - m.y - m.h / 2, m.w / 2, m.h / 2, m.radii));
    const smin = (a, b) => {
      const t = clamp((k - Math.abs(a - b)) / k, 0, 1);
      return Math.min(a, b) - t * t * k / 4;
    };
    const first = members[0] ?? { x: 0, y: 0, w, h, radii: [0, 0, 0, 0] };
    const blend = (x, y, of) => {
      const ds = each(x, y), lo = Math.min(...ds);
      let px = 0, py = 0, sum = 0;
      members.forEach((m, i) => {
        const wgt = Math.exp(-(ds[i] - lo) / (k / 4 + 1));
        const [a, b] = of(m);
        px += wgt * a;
        py += wgt * b;
        sum += wgt;
      });
      return sum ? [px / sum, py / sum] : [0, 0];
    };
    return {
      w,
      h,
      sdf: (x, y) => {
        const ds = each(x, y);
        return ds.length ? ds.reduce(smin) : 1e9;
      },
      pull: (x, y) => blend(x, y, (m) => [-(x - m.x - m.w / 2) / Math.max(m.w / 2, 1), -(y - m.y - m.h / 2) / Math.max(m.h / 2, 1)]),
      toward: (x, y) => blend(x, y, (m) => [m.x + m.w / 2 - x, m.y + m.h / 2 - y]),
      shortHalf: Math.min(...members.map((m) => Math.min(m.w, m.h) / 2), Math.min(w, h) / 2),
      probe: (axis, d) => axis === 0 ? [first.x + d, first.y + first.h / 2] : [first.x + first.w / 2, first.y + d]
    };
  }
  function squircle(w, h, radius, n = 5) {
    const hx = w / 2, hy = h / 2, r = Math.max(Math.min(radius * 1.25, hx, hy), 0.01);
    const level = (x, y) => {
      const qx = Math.abs(x - hx) - (hx - r), qy = Math.abs(y - hy) - (hy - r);
      if (qx <= 0 || qy <= 0) return Math.max(qx, qy) - r;
      return (qx ** n + qy ** n) ** (1 / n) - r;
    };
    const sdf = (x, y) => {
      const v = level(x, y), e = 0.01;
      const gx = (level(x + e, y) - level(x - e, y)) / (2 * e), gy = (level(x, y + e) - level(x, y - e)) / (2 * e);
      return v / Math.max(Math.hypot(gx, gy), 1e-6);
    };
    return {
      w,
      h,
      sdf,
      pull: (x, y) => [-(x - hx) / Math.max(hx, 1), -(y - hy) / Math.max(hy, 1)],
      toward: (x, y) => [hx - x, hy - y],
      shortHalf: Math.min(hx, hy),
      probe: (axis, d) => axis === 0 ? [d, hy] : [hx, d]
    };
  }
  function signedDistance(mask, gw, gh) {
    const INF = 1e20;
    const edt = (inside) => {
      const f2 = new Float64Array(gw * gh);
      for (let i = 0; i < f2.length; i++) f2[i] = mask[i] > 0 === inside ? 0 : INF;
      const line = (get, set, n) => {
        const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n);
        for (let q = 0; q < n; q++) g[q] = get(q);
        let k = 0;
        v[0] = 0;
        z[0] = -INF;
        z[1] = INF;
        for (let q = 1; q < n; q++) {
          let s = (g[q] + q * q - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
          while (s <= z[k]) {
            k--;
            s = (g[q] + q * q - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
          }
          k++;
          v[k] = q;
          z[k] = s;
          z[k + 1] = INF;
        }
        k = 0;
        for (let q = 0; q < n; q++) {
          while (z[k + 1] < q) k++;
          d[q] = (q - v[k]) ** 2 + g[v[k]];
        }
        for (let q = 0; q < n; q++) set(q, d[q]);
      };
      for (let x = 0; x < gw; x++) line((y) => f2[y * gw + x], (y, val) => f2[y * gw + x] = val, gh);
      for (let y = 0; y < gh; y++) line((x) => f2[y * gw + x], (x, val) => f2[y * gw + x] = val, gw);
      return f2;
    };
    const toOutside = edt(false), toInside = edt(true);
    const out = new Float32Array(gw * gh);
    for (let i = 0; i < out.length; i++) out[i] = mask[i] > 0 ? -(Math.sqrt(toOutside[i]) - 0.5) : Math.sqrt(toInside[i]) - 0.5;
    return out;
  }
  function gridField(w, h, grid, gw, gh, scale) {
    const hx = w / 2, hy = h / 2;
    const at = (x, y) => {
      const fx = Math.min(Math.max(x * scale - 0.5, 0), gw - 1), fy = Math.min(Math.max(y * scale - 0.5, 0), gh - 1);
      const i0 = Math.floor(fx), j0 = Math.floor(fy), i1 = Math.min(i0 + 1, gw - 1), j1 = Math.min(j0 + 1, gh - 1), tx = fx - i0, ty = fy - j0;
      const g = (i, j) => grid[j * gw + i];
      const v = (g(i0, j0) * (1 - tx) + g(i1, j0) * tx) * (1 - ty) + (g(i0, j1) * (1 - tx) + g(i1, j1) * tx) * ty;
      const ox = Math.max(-x, x - w, 0), oy = Math.max(-y, y - h, 0);
      return v / scale + Math.hypot(ox, oy);
    };
    let deepest = 0;
    for (const v of grid) deepest = Math.max(deepest, -v / scale);
    return {
      w,
      h,
      sdf: at,
      pull: (x, y) => [-(x - hx) / Math.max(hx, 1), -(y - hy) / Math.max(hy, 1)],
      toward: (x, y) => [hx - x, hy - y],
      shortHalf: Math.max(deepest, 1),
      // a straight edge for the tables: from the deepest row's left end, as good a guess as any for a free shape
      probe: (axis, d) => axis === 0 ? [d, hy] : [hx, d]
    };
  }

  // src/maps.ts
  var LIGHT_MID = 32;
  function lightImage(radii, bevel, shortHalf, o, scale, fill = null) {
    const lit = o.fresnel > 0 || o.edge > 0 || o.specular > 0;
    if (!lit && !fill) return null;
    const zR = Math.max(Math.min(bevel, shortHalf), 1);
    const e = Math.ceil(Math.max(...radii, zR, shortHalf * 0.35));
    const size = 2 * e + LIGHT_MID;
    const px = Math.max(1, Math.round(size * scale));
    const data = new Uint8ClampedArray(px * px * 4);
    const corner = (x, y, r) => {
      const u = r - x, v = r - y;
      if (u > 0 && v > 0) {
        const len = Math.hypot(u, v);
        return len > r + 1 ? null : [r - len, -u / len, -v / len];
      }
      return u > v ? [x, -1, 0] : [y, 0, -1];
    };
    const top = (y) => y < e ? 1 : y > size - e ? 0 : 1 - (y - e) / LIGHT_MID;
    for (let j = 0; j < px; j++) {
      for (let i = 0; i < px; i++) {
        const x = (i + 0.5) / scale, y = (j + 0.5) / scale;
        const right = x > size / 2, bottom = y > size / 2;
        const lx = right ? size - x : x, ly = bottom ? size - y : y;
        const r = radii[bottom ? right ? 2 : 3 : right ? 1 : 0];
        const hit = lx >= e && ly >= e ? [Infinity, 0, 0] : lx >= e ? [ly, 0, -1] : ly >= e ? [lx, -1, 0] : corner(lx, ly, r);
        if (!hit) continue;
        const [d, nx, ny] = hit;
        const a = lit ? lightAt(d, right ? -nx : nx, bottom ? -ny : ny, top(y), shortHalf, zR, o) : 0;
        const cover = Math.min(Math.max(d * scale + 0.5, 0), 1);
        paint(data, (j * px + i) * 4, cover, a, fill);
      }
    }
    return { width: px, height: px, data, slice: Math.round(e * scale), edge: e };
  }
  function paint(data, k, cover, a, fill) {
    const fa = fill ? fill[3] * cover : 0, la = a * cover;
    const A = la + fa * (1 - la);
    if (A <= 0) return;
    for (let c = 0; c < 3; c++) data[k + c] = Math.round((255 * la + (fill ? fill[c] : 0) * fa * (1 - la)) / A);
    data[k + 3] = Math.round(255 * A);
  }
  function ownGrid(w, h, scale, margin) {
    const width = Math.max(2, Math.round((w + 2 * margin) * scale)), height2 = Math.max(2, Math.round((h + 2 * margin) * scale));
    return { x: -margin, y: -margin, px: (w + 2 * margin) / width, py: (h + 2 * margin) / height2, width, height: height2 };
  }
  function tableMap(f2, o, scale, N = 256, profile = f2, grid = null) {
    const shift = (x, y) => shiftAt(x, y, f2, o);
    const zR = Math.min(Math.max(o.bevel, 1), f2.shortHalf);
    const margin = Math.ceil(2 / scale);
    const g = grid ?? ownGrid(f2.w, f2.h, scale, margin);
    if (o.dome || o.rim || o.minify) return smoothMap(f2, shift, g, margin, N, o.minify ? 0.05 : 0.5);
    const edgeShift = (axis, d) => {
      const [x, y] = profile.probe(axis, Math.max(d, 0.01));
      return (profile === f2 ? shift(x, y) : shiftAt(x, y, profile, o))[axis];
    };
    const K = 2048, iEdge = Math.round(zR / (zR + margin) * K);
    const tables = [0, 1].map((axis) => {
      const prof = new Float64Array(K + 1);
      for (let i = 0; i <= K; i++) prof[i] = edgeShift(axis, zR - (zR + margin) * (i / K));
      let peak = 0;
      for (let i = 1; i <= K; i++) if (prof[i] > prof[peak]) peak = i;
      const eps = 1e-6 * (prof[peak] + 1);
      for (let i = 1; i <= peak; i++) prof[i] = Math.max(prof[i], prof[i - 1] + eps);
      for (let i = peak + 1; i <= iEdge; i++) prof[i] = Math.min(prof[i], prof[i - 1] - eps);
      const start2 = Math.max(prof[0], 1e-6), W0 = start2 > 0.25 ? 0.12 : 0;
      const toW = (i) => W0 + i / K * (1 - W0);
      const forward = (w) => {
        if (w <= W0) return W0 ? w / W0 * start2 : 0;
        const t = (w - W0) / (1 - W0) * K, i = Math.min(Math.floor(t), K - 1);
        return prof[i] + (prof[i + 1] - prof[i]) * (t - i);
      };
      const search = (t, lo, hi) => {
        const up = prof[hi] > prof[lo];
        while (hi - lo > 1) {
          const m = lo + hi >> 1;
          if (prof[m] < t === up) lo = m;
          else hi = m;
        }
        return toW(lo + (t - prof[lo]) / (prof[hi] - prof[lo]));
      };
      const inverse = (t, d) => {
        const rising = W0 && t <= start2 ? t / start2 * W0 : t >= prof[peak] ? toW(peak) : search(t, 0, peak);
        const own2 = (zR - d) / (zR + margin) * K;
        if (own2 <= peak || peak >= iEdge || t >= prof[peak] || t < prof[iEdge]) return rising;
        const falling = search(t, peak, iEdge);
        return Math.abs(falling - toW(own2)) < Math.abs(rising - toW(own2)) ? falling : rising;
      };
      return { forward, inverse, top: prof[peak] };
    });
    const rimPx = Math.max(tables[0].top, tables[1].top, 1e-6);
    const encode = (axis, t, d) => 0.5 + 0.5 * Math.sign(t) * tables[axis].inverse(Math.abs(t), d);
    const valueAt = (x, y) => {
      const [sx, sy] = shift(x, y), d = -f2.sdf(x, y);
      return [encode(0, sx, d), encode(1, sy, d)];
    };
    const far = -(1.5 / scale + 1);
    const { width, height: height2, data } = sampleBox(f2, g, (x, y, d) => {
      if (d >= 0.5) return valueAt(x, y);
      if (d < far) return [0.5, 0.5];
      const n = normal(f2, x, y);
      const a = valueAt(x - n[0] * (0.5 - d), y - n[1] * (0.5 - d));
      const b = valueAt(x - n[0] * (1.5 - d), y - n[1] * (1.5 - d));
      return [a[0] + (a[0] - b[0]) * (0.5 - d), a[1] + (a[1] - b[1]) * (0.5 - d)];
    }, (v) => Math.round(Math.min(Math.max(v, 0), 1) * 255));
    const table = (axis) => Array.from({ length: N }, (_, k) => {
      const v = k / (N - 1), t = Math.sign(2 * v - 1) * tables[axis].forward(Math.abs(2 * v - 1));
      return +Math.min(0.5 + 0.5 * t / rimPx + 1 / 255, 1).toFixed(5);
    });
    return { width, height: height2, data, tableX: table(0), tableY: table(1), tableB: SHAPE_TABLE, rimPx, margin, bias: 1 / 255, rect: gridRect(g), grid: g };
  }
  var gridRect = (g) => ({ x: g.x, y: g.y, w: g.width * g.px, h: g.height * g.py });
  var SHAPE_STEPS = 8;
  var shapeByte = (d) => Math.round(Math.min(Math.max(128 + SHAPE_STEPS * d, 0), 255));
  var SHAPE_TABLE = Array.from({ length: 256 }, (_, k) => +Math.min(Math.max((k - 128) / SHAPE_STEPS + 0.5, 0), 1).toFixed(4));
  function sampleBox(f2, g, value, byte) {
    const { width, height: height2 } = g;
    const data = new Uint8ClampedArray(width * height2 * 4);
    for (let j = 0; j < height2; j++) {
      for (let i = 0; i < width; i++) {
        const x = g.x + (i + 0.5) * g.px, y = g.y + (j + 0.5) * g.py;
        const d = -f2.sdf(x, y);
        const v = value(x, y, d);
        const k = (j * width + i) * 4;
        data[k] = byte(v[0]);
        data[k + 1] = byte(v[1]);
        data[k + 2] = shapeByte(d);
        data[k + 3] = 255;
      }
    }
    return { width, height: height2, data };
  }
  function smoothMap(f2, shift, g, margin, N, edge) {
    const at = (x, y, d) => {
      if (d >= edge) return shift(x, y);
      const n = normal(f2, x, y);
      return shift(x - n[0] * (edge - d), y - n[1] * (edge - d));
    };
    let rimPx = 1e-6;
    sampleBox(f2, g, (x, y, d) => {
      const [sx, sy] = at(x, y, d);
      rimPx = Math.max(rimPx, Math.abs(sx), Math.abs(sy));
      return [0, 0];
    }, () => 0);
    const { width, height: height2, data } = sampleBox(f2, g, (x, y, d) => {
      const [sx, sy] = at(x, y, d);
      return [128 + 127 * sx / rimPx, 128 + 127 * sy / rimPx];
    }, (v) => Math.round(Math.min(Math.max(v, 0), 255)));
    const identity = Array.from({ length: N }, (_, k) => +Math.min(k / (N - 1) + 0.5 / 255, 1).toFixed(5));
    return { width, height: height2, data, tableX: identity, tableY: identity, tableB: SHAPE_TABLE, rimPx, margin, bias: 0.5 / 255, rect: gridRect(g), grid: g };
  }
  function normal(f2, x, y) {
    const e = 0.05;
    const gx = f2.sdf(x + e, y) - f2.sdf(x - e, y);
    const gy = f2.sdf(x, y + e) - f2.sdf(x, y - e);
    const l = Math.hypot(gx, gy) || 1;
    return [gx / l, gy / l];
  }
  var KEY_LIGHT = [103, 59, 21, 15, 12, 9, 7, 6, 4.5, 4, 3, 2, 1.2, 1, 0.8, 0.3, 0];
  function keyLightAt(d, deg) {
    if (d < -0.5) return 0;
    const t = Math.max(d - 0.5, 0), i = Math.min(Math.floor(t), KEY_LIGHT.length - 2);
    const p = KEY_LIGHT[i] + (KEY_LIGHT[i + 1] - KEY_LIGHT[i]) * Math.min(t - i, 1);
    const a = Math.min(Math.abs(deg), 90);
    const line = (1 - a / 90) ** (1.4 + 0.4 * Math.min(t, 1)), tail = Math.max(0, 1 - a / 48);
    const w = Math.min(Math.max(d - 1.5, 0), 1);
    return p / KEY_LIGHT[0] * (line * (1 - w) + tail * w);
  }
  function keyLightImage(f2, scale) {
    const width = Math.max(1, Math.round(f2.w * scale)), height2 = Math.max(1, Math.round(f2.h * scale));
    const data = new Uint8ClampedArray(width * height2 * 4);
    for (let j = 0; j < height2; j++) {
      for (let i = 0; i < width; i++) {
        const x = (i + 0.5) / scale, y = (j + 0.5) / scale, d = -f2.sdf(x, y) * scale, k = (j * width + i) * 4;
        data[k + 3] = 255;
        if (d > KEY_LIGHT.length - 0.5 || d < -0.5) continue;
        const [, ny] = normal(f2, x, y);
        data[k] = data[k + 1] = data[k + 2] = Math.round(keyLightAt(d, Math.acos(Math.min(Math.abs(ny), 1)) * 180 / Math.PI) * 255);
      }
    }
    return { width, height: height2, data };
  }
  var KEY_CLEAR_M = [0, 32, 47, 62, 78, 93, 108, 124, 139, 154, 169, 185, 200, 215, 231, 246, 255];
  var KEY_CLEAR_D = [0.81, 1, 1.09, 1.169, 1.253, 1.344, 1.412, 1.527, 1.56, 1.66, 1.576, 1.366, 1.113, 0.929, 0.676, 0.437, 0];
  var KEY_REGULAR = 0.585;
  function keyLightTable(clear, amount) {
    return Array.from({ length: 33 }, (_, k) => {
      const m = k / 32 * 255;
      let d = KEY_REGULAR;
      if (clear) {
        let i = 0;
        while (KEY_CLEAR_M[i + 1] < m) i++;
        d = KEY_CLEAR_D[i] + (KEY_CLEAR_D[i + 1] - KEY_CLEAR_D[i]) * ((m - KEY_CLEAR_M[i]) / (KEY_CLEAR_M[i + 1] - KEY_CLEAR_M[i]));
      }
      return +(d * KEY_LIGHT[0] * amount / 255).toFixed(4);
    });
  }
  function fieldLight(f2, bevel, o, shadow, scale, pad, fill = null) {
    const zR = Math.max(Math.min(bevel, f2.shortHalf), 1);
    const reach = Math.max(zR, f2.shortHalf * 0.35) + 2;
    const width = Math.max(1, Math.round((f2.w + 2 * pad) * scale)), height2 = Math.max(1, Math.round((f2.h + 2 * pad) * scale));
    const light = new Uint8ClampedArray(width * height2 * 4), shade = new Uint8ClampedArray(width * height2 * 4), mask = new Uint8ClampedArray(width * height2 * 4);
    const flat = lightAt(Infinity, 0, 0, 0.5, f2.shortHalf, zR, o);
    const lit = o.fresnel > 0 || o.edge > 0 || o.specular > 0;
    const shadowReach = Math.max(shadow.spread, 1) * 3 + Math.abs(shadow.offsetY) + 2;
    const cell = 8, cw = Math.ceil(width / cell), ch = Math.ceil(height2 / cell);
    const near2 = Math.max(reach, shadowReach) + cell / scale * Math.SQRT2;
    for (let cj = 0; cj < ch; cj++) {
      for (let ci = 0; ci < cw; ci++) {
        const i0 = ci * cell, j0 = cj * cell, i1 = Math.min(i0 + cell, width), j1 = Math.min(j0 + cell, height2);
        const cx = (i0 + i1) / 2 / scale - pad, cy = (j0 + j1) / 2 / scale - pad;
        const dc = -f2.sdf(cx, cy);
        if (dc < -near2) continue;
        const inside = dc > near2;
        for (let j = j0; j < j1; j++) {
          for (let i = i0; i < i1; i++) {
            const k = (j * width + i) * 4;
            if (inside) {
              mask[k + 3] = 255;
              if (lit || fill) paint(light, k, 1, lit ? flat : 0, fill);
              continue;
            }
            const x = (i + 0.5) / scale - pad, y = (j + 0.5) / scale - pad;
            const d = -f2.sdf(x, y);
            const cover = Math.min(Math.max(d * scale + 0.5, 0), 1);
            if (cover > 0) {
              mask[k + 3] = Math.round(255 * cover);
              if (lit || fill) {
                let a = lit ? flat : 0;
                if (lit && d < reach) {
                  const [nx, ny] = normal(f2, x, y);
                  a = lightAt(Math.max(d, 0), nx, ny, 1 - Math.min(Math.max(y / f2.h, 0), 1), f2.shortHalf, zR, o);
                }
                paint(light, k, cover, a, fill);
              }
            }
            if (cover < 1 && shadow.opacity > 0 && d > -shadowReach) {
              shade[k + 3] = Math.round(255 * (1 - cover) * boxShadowAlpha(-f2.sdf(x, y - shadow.offsetY), shadow.opacity, shadow.spread));
            }
          }
        }
      }
    }
    return { light: { width, height: height2, data: light }, shadow: { width, height: height2, data: shade }, mask: { width, height: height2, data: mask }, pad };
  }

  // src/reads.ts
  function mitchell(x) {
    x = Math.abs(x);
    return (x < 1 ? 7 * x ** 3 - 12 * x ** 2 + 16 / 3 : x < 2 ? -7 / 3 * x ** 3 + 12 * x ** 2 - 20 * x + 32 / 3 : 0) / 6;
  }
  function stretchMap(pixels, rect, w, h, dpr, cover = false) {
    const width = Math.max(1, Math.ceil(w * dpr - 1e-6)), height2 = Math.max(1, Math.ceil(h * dpr - 1e-6));
    const planes = Array.from({ length: cover ? 3 : 2 }, () => new Uint8Array(width * height2));
    const { width: W, height: H, data } = pixels;
    const cubic = W < rect.w * dpr && H < rect.h * dpr;
    const axis = (n, from, size, count) => {
      const at = new Int32Array(4 * n), weight = new Float64Array(4 * n);
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / dpr - from) / size * count - 0.5, f2 = Math.floor(u), t = u - f2;
        for (let k = 0; k < 4; k++) {
          at[4 * i + k] = Math.min(Math.max(f2 - 1 + k, 0), count - 1);
          weight[4 * i + k] = cubic ? mitchell(k - 1 - t) : k === 1 ? 1 - t : k === 2 ? t : 0;
        }
      }
      return { at, weight };
    };
    const cols = axis(width, rect.x, rect.w, W), rows = axis(height2, rect.y, rect.h, H);
    const column = new Float64Array(W), { at: ca, weight: cw } = cols;
    for (let ch = 0; ch < planes.length; ch++) {
      const plane = planes[ch];
      for (let j = 0, q = 0; j < height2; j++, q += 4) {
        const r0 = rows.at[q] * W * 4 + ch, r1 = rows.at[q + 1] * W * 4 + ch, r2 = rows.at[q + 2] * W * 4 + ch, r3 = rows.at[q + 3] * W * 4 + ch;
        const w0 = rows.weight[q], w1 = rows.weight[q + 1], w2 = rows.weight[q + 2], w3 = rows.weight[q + 3];
        for (let c = 0, o = 0; c < W; c++, o += 4) column[c] = w0 * data[r0 + o] + w1 * data[r1 + o] + w2 * data[r2 + o] + w3 * data[r3 + o];
        for (let i = 0, k = 0, p = j * width; i < width; i++, k += 4, p++) {
          const v = cw[k] * column[ca[k]] + cw[k + 1] * column[ca[k + 1]] + cw[k + 2] * column[ca[k + 2]] + cw[k + 3] * column[ca[k + 3]];
          plane[p] = Math.round(v < 0 ? 0 : v > 255 ? 255 : v);
        }
      }
    }
    return { width, height: height2, across: planes[0], down: planes[1], cover: planes[2] ?? null };
  }
  var tableBytes = (values, map = true) => Uint8Array.from(values.split(" "), (v) => Math.min(255, Math.round(Number(v) * 255 - (map ? 0.25 : 0))));
  function chromiumShifts(g, across, down, pass, dpr) {
    const n = g.width * g.height, x = new Int16Array(n), y = new Int16Array(n);
    const S = pass.scale * dpr, ox = Math.round(pass.dx * dpr), oy = Math.round(pass.dy * dpr);
    const q = +pass.down.toFixed(5), o = +(0.5 * (1 - q)).toFixed(5) * 255;
    const xs = new Int16Array(256);
    for (let a = 0; a < 256; a++) xs[a] = Math.floor(S * (a / 255 - 0.5) + 0.5) - ox;
    let most2 = 0;
    for (let p = 0; p < n; p++) {
      const A = across[g.across[p]], D = down[g.down[p]];
      const Dc = pass.down === 1 ? D : Math.min(Math.max(q * D + o, 0), 255);
      const u = A ? Math.round(Dc * A / 255) / A : 0.5;
      x[p] = xs[A];
      y[p] = Math.floor(S * (u - 0.5) + 0.5) - oy;
      most2 = Math.max(most2, Math.abs(x[p]), Math.abs(y[p]));
    }
    return { x, y, most: most2 };
  }
  var MOST = 126;
  var TILES = 16;
  function tiles(s, width, height2, cover) {
    if (s.most <= MOST) return [{ x: 0, y: 0, w: width, h: height2, dx: 0, dy: 0 }];
    const out = [];
    const cut = (x, y, w, h) => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let j = y; j < y + h; j++) for (let i = x, p = j * width + x; i < x + w; i++, p++) {
        if (cover && !cover[p]) continue;
        x0 = Math.min(x0, s.x[p]);
        x1 = Math.max(x1, s.x[p]);
        y0 = Math.min(y0, s.y[p]);
        y1 = Math.max(y1, s.y[p]);
      }
      const across = x1 - x0 > 2 * MOST, down = y1 - y0 > 2 * MOST;
      if (!across && !down) {
        out.push({ x, y, w, h, dx: x0 > x1 ? 0 : Math.round((x0 + x1) / 2), dy: x0 > x1 ? 0 : Math.round((y0 + y1) / 2) });
        return out.length <= TILES;
      }
      if (out.length >= TILES) return false;
      if (across && w > 1 || h === 1) return cut(x, y, w >> 1, h) && cut(x + (w >> 1), y, w - (w >> 1), h);
      return cut(x, y, w, h >> 1) && cut(x, y + (h >> 1), w, h - (h >> 1));
    };
    return cut(0, 0, width, height2) ? out : null;
  }
  function exactMap(s, width, height2, read, cover = null, cut = true) {
    const parts = cut && tiles(s, width, height2, cover) || [{ x: 0, y: 0, w: width, h: height2, dx: 0, dy: 0 }];
    const H = Math.min(parts.length > 1 ? MOST : s.most, 32767), scale = 2 * (H + 1);
    const lut = new Uint8Array(2 * H + 1), best = new Float64Array(2 * H + 1).fill(-1);
    const at = (c) => scale * (c / 255 - 0.5);
    for (let c = 0; c < 256; c++) {
      const r = read(at(c));
      if (r < -H || r > H) continue;
      let room = 0;
      while (room < 0.5 && read(at(c - room - 0.01)) === r && read(at(c + room + 0.01)) === r) room += 0.01;
      if (room > best[r + H]) {
        best[r + H] = room;
        lut[r + H] = c;
      }
    }
    for (let t = 0; t <= 2 * H; t++) {
      if (best[t] >= 0) continue;
      for (let d = 1; d <= 2 * H; d++) {
        if (t - d >= 0 && best[t - d] >= 0) {
          lut[t] = lut[t - d];
          break;
        }
        if (t + d <= 2 * H && best[t + d] >= 0) {
          lut[t] = lut[t + d];
          break;
        }
      }
    }
    const byte = (v) => lut[Math.min(Math.max(v, -H), H) + H];
    const data = new Uint8ClampedArray(width * height2 * 4);
    for (const t of parts) {
      for (let j = t.y; j < t.y + t.h; j++) for (let i = t.x, p = j * width + i; i < t.x + t.w; i++, p++) {
        const k = 4 * p;
        data[k] = byte(s.y[p] - t.dy);
        data[k + 1] = byte(s.x[p] - t.dx);
        if (cover) data[k + 2] = cover[p];
        data[k + 3] = 255;
      }
    }
    return { pixels: { width, height: height2, data }, scale, tiles: parts };
  }

  // src/watch.ts
  var looks = /* @__PURE__ */ new Set();
  var QUIET = 30;
  var REST = 1e3;
  var EVENTS = ["scroll", "wheel", "pointermove", "pointerdown", "pointerup", "touchmove", "keydown", "transitionrun", "animationstart", "load", "play", "seeked"];
  var frame = 0;
  var timer = 0;
  var quiet = 0;
  function watch(look3) {
    looks.add(look3);
    if (looks.size === 1) listen(true);
    wake();
    return () => {
      if (looks.delete(look3) && !looks.size) listen(false);
    };
  }
  function wake() {
    quiet = 0;
    if (frame || !looks.size) return;
    clearTimeout(timer);
    timer = 0;
    frame = requestAnimationFrame(tick);
  }
  function tick() {
    frame = 0;
    if (!looks.size) return;
    let saw = false;
    for (const look3 of [...looks]) saw = look3() || saw;
    quiet = saw ? 0 : quiet + 1;
    if (quiet < QUIET) frame = requestAnimationFrame(tick);
    else timer = window.setTimeout(() => {
      timer = 0;
      frame = requestAnimationFrame(tick);
    }, REST);
  }
  function listen(on) {
    for (const type of EVENTS) {
      if (on) document.addEventListener(type, wake, { capture: true, passive: true });
      else document.removeEventListener(type, wake, { capture: true });
    }
    if (on) {
      window.addEventListener("resize", wake);
      document.addEventListener("visibilitychange", wake);
    } else {
      window.removeEventListener("resize", wake);
      document.removeEventListener("visibilitychange", wake);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame = timer = 0;
    }
  }

  // src/webgl.ts
  function isBackdropSource(el) {
    return !!el && (el instanceof HTMLImageElement || el instanceof HTMLVideoElement || el instanceof HTMLCanvasElement);
  }
  function sourceIdentity(el) {
    if (el instanceof HTMLCanvasElement) return `${el.width}x${el.height}`;
    return `${el.currentSrc}|${el.crossOrigin}`;
  }
  var supported = null;
  function glSupported() {
    if (supported !== null) return supported;
    if (typeof document === "undefined") return supported = false;
    try {
      supported = !!renderer().gl;
    } catch {
      supported = false;
    }
    return supported;
  }
  function fitRect(box, iw, ih, fit, position) {
    if (!iw || !ih) return box;
    let w = box.w, h = box.h;
    const contain = Math.min(box.w / iw, box.h / ih), cover = Math.max(box.w / iw, box.h / ih);
    const scale = fit === "contain" ? contain : fit === "cover" ? cover : fit === "none" ? 1 : fit === "scale-down" ? Math.min(1, contain) : 0;
    if (scale) {
      w = iw * scale;
      h = ih * scale;
    }
    const [px = "50%", py = "50%"] = position.trim().split(/\s+/);
    const at = (v, free) => v.endsWith("%") ? parseFloat(v) / 100 * free : parseFloat(v) || 0;
    return { x: box.x + at(px, box.w - w), y: box.y + at(py, box.h - h), w, h };
  }
  var VERTEX = `#version 300 es
out vec2 v;
void main() {
  // one triangle over the viewport
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
  var INSIDE = `uniform vec4 uShown;   // what of the picture its element shows, in uv: from xy to zw
float inside(vec2 uv, vec2 px) {
  vec2 d = clamp(min(uv - uShown.xy, uShown.zw - uv) / max(px, vec2(1e-7)) + 0.5, 0.0, 1.0);
  return d.x * d.y;
}`;
  var COPY = `#version 300 es
precision highp float;
uniform sampler2D uSrc;
uniform vec4 uRegion;   // the texture's place, in the element's px
uniform vec4 uToUv;     // the element's px to the source's uv: p * xy + zw
uniform vec2 uGx, uGy;  // the source's uv per texel of the output
in vec2 v;
out vec4 o;
${INSIDE}
void main() {
  vec2 p = uRegion.xy + v * uRegion.zw;
  vec2 uv = p * uToUv.xy + uToUv.zw;
  // past the picture: nothing (premultiplied, so the blur fades the picture out, not into its last row)
  o = textureGrad(uSrc, clamp(uv, 0.0, 1.0), uGx, uGy) * inside(uv, vec2(uGx.x, uGy.y));
}`;
  var BLUR = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
in vec2 v;
out vec4 o;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -12; i <= 12; i++) {
    float w = exp(-0.5 * float(i * i) / (uSigma * uSigma));
    sum += w * textureLod(uTex, v + float(i) * uStep, 0.0);
    total += w;
  }
  o = sum / total;
}`;
  var GLASS = `#version 300 es
precision highp float;
uniform sampler2D uBack, uWide, uMap, uTab, uGain, uOffset, uKey;
uniform float uKeyTab[33];  // the key light's strength by the glass's level (keyLightTable); uKeyOn, whether there's any
uniform vec4 uTabInfo;      // entries, bias, rimPx
uniform vec3 uKx, uKy;      // red, green, blue: times the map's shift across, and down
uniform vec2 uSize;         // the element, px
uniform vec4 uMapRect;
uniform vec4 uToUv;         // the element's px to the backdrop texture's uv
uniform vec2 uGx, uGy;      // the backdrop's uv per device pixel
uniform vec2 uEdge;         // a device pixel in the backdrop's uv, where its edge is the picture's (0: it has the picture's edge in it, the frost's)
uniform mat3 uColour;
uniform vec3 uColourOffset;
uniform float uFill, uCap, uOpacity, uSurface;
uniform bool uFlip, uDarken, uFringe, uCover, uKeyOn;
in vec2 v;
out vec4 o;

${INSIDE}

// the backdrop at a place, premultiplied: nothing past the picture
vec4 tap(vec2 p) {
  vec2 uv = p * uToUv.xy + uToUv.zw;
  vec4 c = textureGrad(uBack, clamp(uv, 0.0, 1.0), uGx, uGy);
  return uEdge.x > 0.0 ? c * inside(uv, uEdge) : c;
}

// the backdrop the glass bends, not premultiplied (the frost, and macOS's blur fill laid over it)
vec4 raw(vec2 p) {
  vec4 c = tap(p);
  if (c.a <= 0.0) return vec4(0.0);
  vec3 s = c.rgb / c.a;
  if (uFill > 0.0) {
    vec4 w = textureLod(uWide, clamp(p * uToUv.xy + uToUv.zw, 0.0, 1.0), 0.0);
    if (w.a > 0.0) s = mix(s, uDarken ? min(s, w.rgb / w.a) : max(s, w.rgb / w.a), uFill);
  }
  return vec4(s, c.a);
}

// the glass's colour, premultiplied: the matrix, clipped as a filter clips; and macOS's cap on the luma, which keeps
// the hue
vec4 colour(vec4 c) {
  if (c.a <= 0.0) return vec4(0.0);
  vec3 r = uColour * c.rgb + uColourOffset;
  vec3 col = clamp(r, 0.0, 1.0);
  if (uCap > 0.0) {
    float l = clamp(dot(vec3(0.2126, 0.7152, 0.0722), r), -1.0, 1.0);
    if (l > uCap) col *= uCap / l;
  }
  return vec4(col * c.a, c.a);
}

vec4 back(vec2 p) { return colour(raw(p)); }

vec2 shift(vec2 p, out float edge) {
  vec3 m = textureLod(uMap, (p - uMapRect.xy) / uMapRect.zw, 0.0).rgb;
  edge = m.b;
  vec2 t = m.rg * (uTabInfo.x - 1.0), i = min(floor(t), uTabInfo.x - 2.0), f = t - i;
  float x = mix(texelFetch(uTab, ivec2(int(i.x), 0), 0).r, texelFetch(uTab, ivec2(int(i.x) + 1, 0), 0).r, f.x);
  float y = mix(texelFetch(uTab, ivec2(int(i.y), 0), 0).g, texelFetch(uTab, ivec2(int(i.y) + 1, 0), 0).g, f.y);
  return (vec2(x, y) - uTabInfo.y - 0.5) * 2.0 * uTabInfo.z;
}

void main() {
  vec2 p = vec2(v.x, uFlip ? 1.0 - v.y : v.y) * uSize;
  float edge;
  vec2 s0 = shift(p, edge);
  vec4 col;
  if (uFringe) {
    // each channel from its own place along the shift, there as much as the three are, between them; coloured after,
    // as macOS colours its fringe
    vec4 r = raw(p + s0 * vec2(uKx.x, uKy.x)), g = raw(p + s0 * vec2(uKx.y, uKy.y)), b = raw(p + s0 * vec2(uKx.z, uKy.z));
    col = colour(vec4(r.r, g.g, b.b, (r.a + g.a + b.a) / 3.0));
  } else {
    col = back(p + s0 * vec2(uKx.y, uKy.y));
  }
  if (uOpacity < 1.0) col = mix(back(p), col, uOpacity);
  if (uSurface > 0.0 && col.a > 0.0) {
    float gain = textureLod(uGain, p / uSize, 0.0).r, offset = textureLod(uOffset, p / uSize, 0.0).r;
    col.rgb = clamp(col.rgb / col.a * (1.0 - uSurface + uSurface * gain) + uSurface * (offset - 0.5), 0.0, 1.0) * col.a;
  }
  if (uKeyOn && col.a > 0.0) {
    // macOS's key light, as the filter adds it: the image times the table at each channel's level
    float k = textureLod(uKey, p / uSize, 0.0).r;
    vec3 m = clamp(col.rgb / col.a, 0.0, 1.0) * 32.0, add;
    for (int c = 0; c < 3; c++) {
      int i = int(min(floor(m[c]), 31.0));
      add[c] = mix(uKeyTab[i], uKeyTab[i + 1], m[c] - float(i));
    }
    col.rgb = min(col.rgb + add * k * col.a, vec3(col.a));
  }
  // (where the glass sees none of the picture, none of it is drawn: what's under its canvas shows)
  o = col * (uCover ? clamp((edge * 255.0 - 128.0) / 8.0 + 0.5, 0.0, 1.0) : 1.0);
}`;
  var SCRATCH = 15;
  var Renderer = class {
    canvas;
    gl;
    copy;
    blur;
    glass;
    targets = /* @__PURE__ */ new Map();
    sources = /* @__PURE__ */ new WeakMap();
    mapTextures = /* @__PURE__ */ new WeakMap();
    tableTextures = /* @__PURE__ */ new WeakMap();
    images = /* @__PURE__ */ new Map();
    // textures of maps that are gone, deleted with them
    gone = new FinalizationRegistry((t) => this.gl.deleteTexture(t));
    frame = 0;
    maxTexture = 4096;
    p3 = false;
    lost = false;
    constructor() {
      const options = { alpha: true, premultipliedAlpha: true, depth: false, stencil: false, preserveDrawingBuffer: false };
      const off = typeof OffscreenCanvas === "function";
      const ways = [...off ? [[true, false], [true, true]] : [], [false, false], [false, true]];
      const check = readsBack();
      for (const [offscreen, antialias] of ways) {
        const canvas2 = offscreen ? new OffscreenCanvas(16, 16) : Object.assign(document.createElement("canvas"), { width: 16, height: 16 });
        const gl = canvas2.getContext("webgl2", { ...options, antialias });
        if (!gl) continue;
        if (!check || arrives(canvas2, gl)) {
          this.canvas = canvas2;
          this.gl = gl;
          break;
        }
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
      if (!this.gl) throw new Error("no WebGL2 whose frame can be copied");
      this.canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.lost = true;
      });
      this.canvas.addEventListener("webglcontextrestored", () => {
        this.setup();
        this.lost = false;
        for (const g of glasses) g.invalidate();
      });
      this.setup();
    }
    /** Everything the context holds, made (again). */
    setup() {
      const gl = this.gl;
      this.targets = /* @__PURE__ */ new Map();
      this.sources = /* @__PURE__ */ new WeakMap();
      this.mapTextures = /* @__PURE__ */ new WeakMap();
      this.tableTextures = /* @__PURE__ */ new WeakMap();
      this.keyTextures = /* @__PURE__ */ new WeakMap();
      this.images = /* @__PURE__ */ new Map();
      this.maxTexture = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192);
      this.copy = this.link(COPY);
      this.blur = this.link(BLUR);
      this.glass = this.link(GLASS);
      gl.bindVertexArray(gl.createVertexArray());
      gl.disable(gl.BLEND);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      this.p3 = false;
    }
    link(fragment) {
      const gl = this.gl, program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`liquid-glass-electron: shader: ${gl.getShaderInfoLog(shader)}`);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`liquid-glass-electron: program: ${gl.getProgramInfoLog(program)}`);
      const at = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const name = gl.getActiveUniform(program, i).name.replace(/\[0\]$/, "");
        at[name] = gl.getUniformLocation(program, name);
      }
      return { program, at };
    }
    /** Whether the shader's numbers can be Display P3's (a wide-gamut display's, as Chromium's filters' are there). */
    get canWide() {
      return "drawingBufferColorSpace" in this.gl && "unpackColorSpace" in this.gl;
    }
    /**
     * The colour space the shader's numbers are in. Set before a source is read for a draw: a change uploads the sources
     * again, and a draw from one unpacked for the other space would have its colours wrong until the glass changed.
     */
    colourSpace(wide) {
      const gl = this.gl;
      const p3 = wide && this.canWide;
      if (p3 === this.p3) return;
      this.p3 = p3;
      gl.drawingBufferColorSpace = gl.unpackColorSpace = p3 ? "display-p3" : "srgb";
      this.sources = /* @__PURE__ */ new WeakMap();
    }
    /** A new texture, bound to the unit textures are made and filled on (never one a shader reads). */
    texture(filter, wrap = this.gl.CLAMP_TO_EDGE) {
      const gl = this.gl, t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + SCRATCH);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return t;
    }
    /** A texture to draw into, of this size: kept for the next glass of the same size (and dropped after a while unused). */
    target(w, h, n) {
      const gl = this.gl, key = `${w}x${h}`;
      let list = this.targets.get(key);
      if (!list) this.targets.set(key, list = []);
      while (list.length <= n) {
        const texture = this.texture(gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        list.push({ texture, fbo, w, h, used: this.frame });
      }
      list[n].used = this.frame;
      return list[n];
    }
    /** Once a draw: targets no glass has used for a while go. */
    sweep() {
      if (++this.frame % 240) return;
      for (const [key, list] of this.targets) {
        if (list.every((t) => this.frame - t.used > 240)) {
          for (const t of list) {
            this.gl.deleteTexture(t.texture);
            this.gl.deleteFramebuffer(t.fbo);
          }
          this.targets.delete(key);
        }
      }
    }
    /** The source as a texture, uploaded when what it shows changed; null while it has nothing to show (or can't be read). */
    source(el) {
      const gl = this.gl;
      let e = this.sources.get(el);
      if (!e) {
        e = { texture: this.texture(el instanceof HTMLImageElement ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR), key: "", version: 0, w: 0, h: 0, failed: false, failedAs: "", frames: 0, watching: false };
        this.sources.set(el, e);
      }
      if (e.failed) {
        if (e.failedAs === sourceIdentity(el)) return e;
        e.failed = false;
        e.key = "";
      }
      let w, h, key;
      if (el instanceof HTMLImageElement) {
        if (!el.complete || !el.naturalWidth) return null;
        w = el.naturalWidth;
        h = el.naturalHeight;
        key = `${el.currentSrc}|${w}x${h}`;
      } else if (el instanceof HTMLVideoElement) {
        if (el.readyState < 2 || !el.videoWidth) return null;
        w = el.videoWidth;
        h = el.videoHeight;
        const video = el;
        const told = typeof video.requestVideoFrameCallback === "function";
        if (told && !e.watching) {
          const entry = e;
          const next = () => {
            entry.frames++;
            entry.watching = false;
            wake();
          };
          e.watching = true;
          video.requestVideoFrameCallback(next);
        }
        key = `${w}x${h}|${told ? e.frames : el.currentTime}`;
      } else {
        if (!el.width || !el.height) return null;
        w = el.width;
        h = el.height;
        key = `${w}x${h}|${this.frame}`;
      }
      if (key === e.key) return e;
      e.key = key;
      try {
        gl.activeTexture(gl.TEXTURE0 + SCRATCH);
        gl.bindTexture(gl.TEXTURE_2D, e.texture);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        const scale = Math.min(1, this.maxTexture / Math.max(w, h));
        if (scale < 1) {
          const small = document.createElement("canvas");
          small.width = Math.round(w * scale);
          small.height = Math.round(h * scale);
          small.getContext("2d").drawImage(el, 0, 0, small.width, small.height);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, small);
        } else {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);
        }
        if (el instanceof HTMLImageElement) gl.generateMipmap(gl.TEXTURE_2D);
        e.w = w;
        e.h = h;
        e.version++;
      } catch {
        e.failed = true;
        e.failedAs = sourceIdentity(el);
      }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      return e;
    }
    mapTexture(m) {
      const gl = this.gl;
      let t = this.mapTextures.get(m.pixels);
      if (!t) {
        t = this.texture(gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, m.pixels.width, m.pixels.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.pixels.data);
        this.mapTextures.set(m.pixels, t);
        this.gone.register(m.pixels, t);
      }
      return t;
    }
    keyTextures = /* @__PURE__ */ new WeakMap();
    keyTexture(p) {
      const gl = this.gl;
      let t = this.keyTextures.get(p);
      if (!t) {
        t = this.texture(gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, p.width, p.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.data);
        this.keyTextures.set(p, t);
        this.gone.register(p, t);
      }
      return t;
    }
    tableTexture(m) {
      const gl = this.gl;
      let t = this.tableTextures.get(m);
      if (!t) {
        t = this.texture(gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        const n = m.tableX.length, data = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) {
          data[i * 2] = m.tableX[i];
          data[i * 2 + 1] = m.tableY[i];
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, n, 1, 0, gl.RG, gl.FLOAT, data);
        this.tableTextures.set(m, t);
        this.gone.register(m, t);
      }
      return t;
    }
    /** An image by its URL (a surface's gain or offset), once it's loaded; null until then. */
    image(url, loaded) {
      let e = this.images.get(url);
      if (!e) {
        const entry = e = { texture: null, ready: false };
        this.images.set(url, entry);
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          const gl = this.gl;
          entry.texture = this.texture(gl.LINEAR);
          try {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            entry.ready = true;
          } catch {
            entry.texture = null;
          }
          loaded();
        };
        img.src = url;
        if (this.images.size > 64) this.images.delete(this.images.keys().next().value);
      }
      return e.ready ? e.texture : null;
    }
    run(target, x, y, w, h) {
      const gl = this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
      gl.viewport(x, y, w, h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    bind(unit2, texture) {
      this.gl.activeTexture(this.gl.TEXTURE0 + unit2);
      this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    }
    /**
     * The backdrop around the glass (`pad` px past it on each side), blurred by σ px: at a resolution the blur can't
     * tell from full, so its kernel stays 25 taps whatever σ is. σ 0: not blurred, at one texel per px (macOS's glass
     * bends a copy of its backdrop at one sample per point, each the mean of the device pixels in it).
     */
    frosted(src, f2, toUv, shown, scale, sigma, pad, slot, grid = { x: 0, y: 0 }) {
      const gl = this.gl;
      const texels = sigma * scale, q = sigma > 0 ? Math.min(1, 2 ** -Math.ceil(Math.log2(Math.max(texels, 1e-3) / 4))) : 1 / scale;
      const region = { x: -pad - grid.x, y: -pad - grid.y, w: f2.w + 2 * pad + grid.x, h: f2.h + 2 * pad + grid.y };
      if (sigma <= 0) {
        region.w = Math.ceil(region.w - 1e-4);
        region.h = Math.ceil(region.h - 1e-4);
      }
      const w = Math.max(2, Math.round(region.w * scale * q)), h = Math.max(2, Math.round(region.h * scale * q));
      const a = this.target(w, h, slot), b = this.target(w, h, slot + 1);
      gl.useProgram(this.copy.program);
      this.bind(0, src.texture);
      gl.uniform1i(this.copy.at.uSrc, 0);
      gl.uniform4f(this.copy.at.uRegion, region.x, region.y, region.w, region.h);
      gl.uniform4f(this.copy.at.uToUv, toUv[0], toUv[1], toUv[2], toUv[3]);
      gl.uniform2f(this.copy.at.uGx, toUv[0] * region.w / w, 0);
      gl.uniform2f(this.copy.at.uGy, 0, toUv[1] * region.h / h);
      gl.uniform4f(this.copy.at.uShown, shown[0], shown[1], shown[2], shown[3]);
      this.run(a, 0, 0, w, h);
      if (sigma <= 0) return { texture: a.texture, region };
      gl.useProgram(this.blur.program);
      gl.uniform1i(this.blur.at.uTex, 0);
      gl.uniform1f(this.blur.at.uSigma, Math.max(texels * q, 0.05));
      this.bind(0, a.texture);
      gl.uniform2f(this.blur.at.uStep, 1 / w, 0);
      this.run(b, 0, 0, w, h);
      this.bind(0, b.texture);
      gl.uniform2f(this.blur.at.uStep, 0, 1 / h);
      this.run(a, 0, 0, w, h);
      return { texture: a.texture, region };
    }
    /**
     * Draw the glasses due this frame, each into its own canvas. All of them are drawn side by side on the one WebGL
     * canvas first and copied out after: a copy taken between two draws would have the browser finish the first draw
     * before it starts the second, once per glass. False if nothing could be drawn (the context is lost).
     */
    flush(jobs) {
      const gl = this.gl;
      if (this.lost || gl.isContextLost()) return false;
      this.sweep();
      const LIMIT = Math.min(this.maxTexture, 4096);
      for (let from = 0; from < jobs.length; ) {
        let x = 0, y = 0, row = 0, width = 0, to = from;
        for (; to < jobs.length; to++) {
          const j = jobs[to];
          if (x && x + j.cw > LIMIT) {
            x = 0;
            y += row;
            row = 0;
          }
          if (to > from && y + j.ch > LIMIT) break;
          j.x = x;
          j.y = y;
          x += j.cw;
          row = Math.max(row, j.ch);
          width = Math.max(width, x);
        }
        const height2 = y + row;
        if (this.canvas.width < width || this.canvas.height < height2) {
          this.canvas.width = Math.max(this.canvas.width, width);
          this.canvas.height = Math.max(this.canvas.height, height2);
        }
        const batch = jobs.slice(from, to);
        for (const j of batch) this.draw(j);
        const image2 = this.canvas instanceof HTMLCanvasElement ? this.canvas : this.canvas.transferToImageBitmap();
        for (const j of batch) {
          j.out.globalCompositeOperation = "copy";
          j.out.drawImage(image2, j.x, j.y, j.cw, j.ch, 0, 0, j.cw, j.ch);
          j.done();
        }
        if (!(image2 instanceof HTMLCanvasElement)) image2.close();
        from = to;
      }
      return true;
    }
    /** One glass, at its place on the WebGL canvas. */
    draw({ f: f2, src, glassBox, sourceBox, shown: part, cw, ch, redraw, x = 0, y = 0 }) {
      const gl = this.gl;
      const sx = glassBox.w / f2.w, sy = glassBox.h / f2.h;
      const toUv = [sx / sourceBox.w, sy / sourceBox.h, (glassBox.x - sourceBox.x) / sourceBox.w, (glassBox.y - sourceBox.y) / sourceBox.h];
      const shown = [(part.x - sourceBox.x) / sourceBox.w, (part.y - sourceBox.y) / sourceBox.h, (part.x + part.w - sourceBox.x) / sourceBox.w, (part.y + part.h - sourceBox.y) / sourceBox.h];
      const scale = cw / f2.w;
      let back = src.texture, backToUv = toUv, wide = null;
      let gx = [toUv[0] / scale, 0], gy = [0, toUv[1] / (ch / f2.h)];
      if (f2.sigma > 0.01) {
        const tail = Math.ceil(3 * Math.max(f2.sigma, f2.fill?.sigma ?? 0));
        const pad = Math.ceil(f2.reach) + tail + 2;
        const frost = this.frosted(src, f2, toUv, shown, scale, f2.sigma, pad, 0);
        back = frost.texture;
        backToUv = [1 / frost.region.w, 1 / frost.region.h, -frost.region.x / frost.region.w, -frost.region.y / frost.region.h];
        gx = [0, 0];
        gy = [0, 0];
        if (f2.fill && f2.fill.alpha > 0) wide = this.frosted(src, f2, toUv, shown, scale, f2.fill.sigma, pad, 2).texture;
      } else if (f2.smooth) {
        const frac = (v) => v - Math.floor(v + 1e-4);
        const point = this.frosted(src, f2, toUv, shown, scale, 0, Math.ceil(f2.reach) + 2, 0, { x: frac(glassBox.x) / sx, y: frac(glassBox.y) / sy });
        back = point.texture;
        backToUv = [1 / point.region.w, 1 / point.region.h, -point.region.x / point.region.w, -point.region.y / point.region.h];
        gx = [0, 0];
        gy = [0, 0];
      }
      const p = this.glass, at = p.at;
      gl.useProgram(p.program);
      this.bind(0, back);
      this.bind(1, wide ?? back);
      this.bind(2, this.mapTexture(f2.map));
      this.bind(3, this.tableTexture(f2.map));
      let surface = 0;
      if (f2.surface && f2.surface.strength > 0) {
        const gain = this.image(f2.surface.urls[0], redraw), offset = this.image(f2.surface.urls[1], redraw);
        if (gain && offset) {
          this.bind(4, gain);
          this.bind(5, offset);
          surface = f2.surface.strength;
        }
      }
      if (!surface) {
        this.bind(4, back);
        this.bind(5, back);
      }
      this.bind(6, f2.key ? this.keyTexture(f2.key.pixels) : back);
      ["uBack", "uWide", "uMap", "uTab", "uGain", "uOffset", "uKey"].forEach((name, unit2) => gl.uniform1i(at[name], unit2));
      gl.uniform1i(at.uKeyOn, f2.key ? 1 : 0);
      if (f2.key) gl.uniform1fv(at.uKeyTab, f2.key.table);
      gl.uniform4f(at.uTabInfo, f2.map.tableX.length, f2.map.bias, f2.map.rimPx, 0);
      gl.uniform3f(at.uKx, f2.kx[0], f2.kx[1], f2.kx[2]);
      gl.uniform3f(at.uKy, f2.ky[0], f2.ky[1], f2.ky[2]);
      gl.uniform2f(at.uSize, f2.w, f2.h);
      gl.uniform4f(at.uMapRect, f2.mapRect.x, f2.mapRect.y, f2.mapRect.w, f2.mapRect.h);
      gl.uniform4f(at.uToUv, backToUv[0], backToUv[1], backToUv[2], backToUv[3]);
      gl.uniform2f(at.uGx, gx[0], gx[1]);
      gl.uniform2f(at.uGy, gy[0], gy[1]);
      gl.uniform2f(at.uEdge, gx[0], gy[1]);
      gl.uniform4f(at.uShown, shown[0], shown[1], shown[2], shown[3]);
      const m = f2.matrix;
      gl.uniformMatrix3fv(at.uColour, false, [m[0], m[5], m[10], m[1], m[6], m[11], m[2], m[7], m[12]]);
      gl.uniform3f(at.uColourOffset, m[3] + m[4], m[8] + m[9], m[13] + m[14]);
      gl.uniform1f(at.uFill, wide ? f2.fill.alpha : 0);
      gl.uniform1f(at.uCap, f2.cap ?? 0);
      gl.uniform1f(at.uOpacity, f2.opacity);
      gl.uniform1f(at.uSurface, surface);
      gl.uniform1i(at.uFlip, 1);
      gl.uniform1i(at.uDarken, f2.fill?.darken ? 1 : 0);
      gl.uniform1i(at.uFringe, [0, 2].some((c) => f2.kx[c] !== f2.kx[1] || f2.ky[c] !== f2.ky[1]) ? 1 : 0);
      gl.uniform1i(at.uCover, f2.cover ? 1 : 0);
      this.run(null, x, this.canvas.height - y - ch, cw, ch);
    }
  };
  function readsBack() {
    const ctx = Object.assign(document.createElement("canvas"), { width: 2, height: 2 }).getContext("2d", { willReadFrequently: true });
    if (!ctx) return false;
    ctx.fillStyle = "#f00";
    ctx.fillRect(0, 0, 2, 2);
    const p = ctx.getImageData(0, 0, 1, 1).data;
    return p[0] > 247 && p[1] < 8 && p[2] < 8 && p[3] > 247;
  }
  function arrives(canvas2, gl) {
    try {
      const ctx = Object.assign(document.createElement("canvas"), { width: 2, height: 2 }).getContext("2d", { willReadFrequently: true });
      ctx.globalCompositeOperation = "copy";
      for (const [r, b] of [[1, 0], [0, 1]]) {
        gl.viewport(0, 0, canvas2.width, canvas2.height);
        gl.clearColor(r, 0, b, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        const image2 = canvas2 instanceof HTMLCanvasElement ? canvas2 : canvas2.transferToImageBitmap();
        ctx.drawImage(image2, 0, 0, 2, 2);
        if (!(image2 instanceof HTMLCanvasElement)) image2.close();
        const p = ctx.getImageData(0, 0, 1, 1).data;
        if (Math.abs(p[0] - r * 255) > 8 || p[1] > 8 || Math.abs(p[2] - b * 255) > 8 || p[3] < 247) return false;
      }
      return true;
    } catch {
      return false;
    }
  }
  var shared = null;
  function renderer() {
    return shared ??= new Renderer();
  }
  var glasses = /* @__PURE__ */ new Set();
  var watchers = /* @__PURE__ */ new Set();
  var stale = false;
  var looked = 0;
  var SOURCE_ATTRIBUTES = ["src", "srcset", "crossorigin", "id", "class"];
  var mutations = null;
  var unwatch = null;
  function watchSources(look3) {
    watchers.add(look3);
    listen2(true);
    return () => {
      watchers.delete(look3);
      if (!glasses.size && !watchers.size) listen2(false);
    };
  }
  var changed = () => {
    stale = true;
    wake();
  };
  function drawDue() {
    const jobs = [];
    for (const g of glasses) {
      const job = g.prepare();
      if (job) jobs.push(job);
    }
    return jobs.length > 0 && renderer().flush(jobs);
  }
  function look() {
    const now = performance.now();
    if (stale || now - looked > REST / 2) {
      stale = false;
      for (const w of [...watchers]) w();
    }
    looked = now;
    return !document.hidden && drawDue();
  }
  function listen2(on) {
    if (on === !!unwatch) return;
    if (on) {
      unwatch = watch(look);
      for (const type of ["load", "error"]) document.addEventListener(type, changed, { capture: true, passive: true });
      mutations = new MutationObserver((records) => {
        if (records.some((r) => r.type === "childList" || SOURCE_ATTRIBUTES.includes(r.attributeName))) stale = true;
        wake();
      });
      mutations.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "hidden", ...SOURCE_ATTRIBUTES] });
    } else {
      unwatch?.();
      unwatch = null;
      mutations?.disconnect();
      mutations = null;
      for (const type of ["load", "error"]) document.removeEventListener(type, changed, { capture: true });
    }
  }
  var boxOf = (r) => ({ x: r.left, y: r.top, w: r.width, h: r.height });
  function pictureBox(el, src) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const kx = el.offsetWidth ? r.width / el.offsetWidth : 1, ky = el.offsetHeight ? r.height / el.offsetHeight : 1;
    const px = (name) => parseFloat(cs.getPropertyValue(name)) || 0;
    const left = (px("border-left-width") + px("padding-left")) * kx, top = (px("border-top-width") + px("padding-top")) * ky;
    const right = (px("border-right-width") + px("padding-right")) * kx, bottom = (px("border-bottom-width") + px("padding-bottom")) * ky;
    const content = { x: r.left + left, y: r.top + top, w: Math.max(r.width - left - right, 0), h: Math.max(r.height - top - bottom, 0) };
    const picture = fitRect(content, src.w * kx, src.h * ky, cs.objectFit, cs.objectPosition);
    const x = Math.max(picture.x, content.x), y = Math.max(picture.y, content.y);
    return { picture, shown: { x, y, w: Math.max(Math.min(picture.x + picture.w, content.x + content.w) - x, 0), h: Math.max(Math.min(picture.y + picture.h, content.y + content.h) - y, 0) } };
  }
  var GlGlass = class {
    host;
    source;
    canvas;
    // made with the first frame, in the colour space the glass is drawn in
    ctx = null;
    dirty = true;
    key = "";
    shown = false;
    // the plain look under the canvas, while the glass looks past its picture
    under = "none";
    constructor(host2, source) {
      this.host = host2;
      this.source = source;
      this.canvas = document.createElement("canvas");
      this.canvas.setAttribute("aria-hidden", "true");
      this.canvas.dataset.lgLayer = "backdrop";
      this.canvas.style.cssText = "position:absolute;z-index:-2;pointer-events:none;margin:0;padding:0;border:0;border-radius:inherit;display:block;";
      glasses.add(this);
      listen2(true);
      wake();
    }
    setSource(source) {
      if (source === this.source) return;
      this.source = source;
      this.invalidate();
    }
    /** What the glass looks like changed: draw it again on the next frame. */
    invalidate() {
      this.dirty = true;
      wake();
    }
    /** What to draw, if the glass, the source or either's place changed since it was last drawn; null if nothing did. */
    prepare() {
      const f2 = this.host.frame();
      const r = renderer();
      if (f2) r.colourSpace(f2.wideGamut);
      const src = f2 ? r.source(this.source) : null;
      if (src?.failed) {
        this.host.failed();
        return null;
      }
      const el = this.host.el;
      const glassBox = f2 && src ? boxOf(el.getBoundingClientRect()) : null;
      const at = glassBox?.w && glassBox.h ? pictureBox(this.source, src) : null;
      if (!f2 || !at?.shown.w || !at.shown.h) {
        this.setUnder(f2 ? this.host.fallback() : "none");
        if (this.shown) {
          this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
          this.shown = false;
          this.key = "";
        }
        return null;
      }
      const box = glassBox, sourceBox = at.picture, shown = at.shown;
      const within2 = box.x >= shown.x - 0.5 && box.y >= shown.y - 0.5 && box.x + box.w <= shown.x + shown.w + 0.5 && box.y + box.h <= shown.y + shown.h + 0.5;
      this.setUnder(within2 || f2.cover ? "none" : this.host.fallback());
      if (box.x > innerWidth || box.y > innerHeight || box.x + box.w < 0 || box.y + box.h < 0) return null;
      const dpr = Math.min(devicePixelRatio || 1, 3);
      const key = [box.x - sourceBox.x, box.y - sourceBox.y, box.w, box.h, sourceBox.w, sourceBox.h, shown.x - sourceBox.x, shown.y - sourceBox.y, shown.w, shown.h, f2.w, f2.h, dpr].map((v) => Math.round(v * 64)).join() + `|${src.version}`;
      if (!this.dirty && key === this.key) return null;
      const cs = getComputedStyle(el), style = this.canvas.style;
      const set = (k, v) => {
        if (style[k] !== v) style[k] = v;
      };
      set("left", `${-(parseFloat(cs.borderLeftWidth) || 0)}px`);
      set("top", `${-(parseFloat(cs.borderTopWidth) || 0)}px`);
      set("width", `${f2.w}px`);
      set("height", `${f2.h}px`);
      const cw = Math.max(1, Math.round(f2.w * dpr)), ch = Math.max(1, Math.round(f2.h * dpr));
      if (this.canvas.width !== cw || this.canvas.height !== ch) {
        this.canvas.width = cw;
        this.canvas.height = ch;
      }
      this.ctx ??= this.canvas.getContext("2d", f2.wideGamut && r.canWide ? { colorSpace: "display-p3" } : void 0);
      const snap = (v) => Math.round(v * dpr) / dpr;
      return {
        f: f2,
        src,
        glassBox: { ...box, x: snap(box.x), y: snap(box.y) },
        sourceBox,
        shown,
        cw,
        ch,
        out: this.ctx,
        redraw: () => this.invalidate(),
        done: () => {
          this.dirty = false;
          this.key = key;
          this.shown = true;
        }
      };
    }
    setUnder(css) {
      if (css === this.under) return;
      this.under = css;
      this.canvas.style.setProperty("backdrop-filter", css);
    }
    destroy() {
      glasses.delete(this);
      this.canvas.remove();
      if (!glasses.size && !watchers.size) listen2(false);
    }
  };

  // src/mirror.ts
  var mirrors = /* @__PURE__ */ new Set();
  var observer = null;
  var unwatch2 = null;
  var scrolled = /* @__PURE__ */ new Set();
  var isGlass = (el) => el.hasAttribute("data-liquid-glass") || el.hasAttribute("data-glass-container") || el.hasAttribute("data-liquid-glass-defs");
  var FRAMES = /* @__PURE__ */ new Set(["iframe", "frame", "object", "embed", "portal", "fencedframe"]);
  var BLOCKED = {
    iframe: ["src", "srcdoc", "name"],
    frame: ["src", "name"],
    object: ["data", "name"],
    embed: ["src"],
    portal: ["src"],
    fencedframe: ["src", "config"],
    audio: ["src", "autoplay"],
    video: ["src", "autoplay", "poster"],
    source: ["src", "srcset"],
    img: ["loading"]
  };
  var BACKGROUND = ["background-color", "background-image", "background-position", "background-size", "background-repeat", "background-origin", "background-clip", "background-attachment"];
  function kept(el, name) {
    if (name.startsWith("on") || name === "autofocus" || name === "data-liquid-glass" || name.startsWith("data-lg-")) return false;
    return !BLOCKED[el.localName]?.includes(name);
  }
  function unscroll(el, copy) {
    const cs = getComputedStyle(el), scrolls = (v) => v === "auto" || v === "scroll";
    if (!scrolls(cs.overflowX) && !scrolls(cs.overflowY)) return;
    if (scrolls(cs.overflowX)) copy.style.setProperty("overflow-x", "hidden", "important");
    if (scrolls(cs.overflowY)) copy.style.setProperty("overflow-y", "hidden", "important");
    const bars = el.offsetWidth - el.clientWidth - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0);
    if (bars > 0) copy.style.setProperty("scrollbar-gutter", "stable", "important");
  }
  var declared = /* @__PURE__ */ new WeakMap();
  function customNames() {
    const all = /* @__PURE__ */ new Set();
    const walk = (rules, into) => {
      for (const r of rules) {
        const style = r.style;
        if (style) {
          for (let i = 0; i < style.length; i++) if (style[i].startsWith("--")) into.add(style[i]);
        }
        if (r.cssRules) walk(r.cssRules, into);
      }
    };
    for (const sheet2 of [...document.styleSheets, ...document.adoptedStyleSheets]) {
      try {
        const hit = declared.get(sheet2);
        let names = hit?.names;
        if (!hit || hit.rules !== sheet2.cssRules.length) {
          names = /* @__PURE__ */ new Set();
          walk(sheet2.cssRules, names);
          declared.set(sheet2, { rules: sheet2.cssRules.length, names });
        }
        for (const n of names) all.add(n);
      } catch {
      }
    }
    return all;
  }
  function sheetText(sheet2) {
    let rules;
    try {
      rules = sheet2.cssRules;
    } catch {
      return null;
    }
    const base = sheet2.href;
    return Array.from(rules, (r) => {
      const imported = r;
      if (!imported.styleSheet) return rooted(base ? absolute(r.cssText, base) : r.cssText);
      const inner = sheetText(imported.styleSheet) ?? "";
      const media2 = imported.media?.mediaText;
      return media2 ? `@media ${media2} {
${inner}
}` : inner;
    }).join("\n");
  }
  var rooted = (css) => css.replace(/:root\b/g, ":is(html,:root)");
  var absolute = (css, base) => css.replace(/url\((["']?)([^"')]+)\1\)/g, (all, q, url) => {
    try {
      return /^(data|blob|https?):|^#/.test(url) ? all : `url(${q}${new URL(url, base).href}${q})`;
    } catch {
      return all;
    }
  });
  function touchesSheets(r) {
    const sheet2 = (n) => n.nodeName === "STYLE" || n.nodeName === "LINK" && /stylesheet/i.test(n.getAttribute("rel") ?? "");
    if (r.type === "childList") return [...r.addedNodes, ...r.removedNodes].some(sheet2);
    return sheet2(r.type === "characterData" ? r.target.parentNode ?? r.target : r.target);
  }
  var Mirror = class {
    /** In the glass, under its layer (Lens.setLayered): the glass's rounded box, which clips what the filter draws. */
    clip;
    glass;
    // the filtered element: the copy's shadow host, over the glass's border box
    host;
    root;
    // the page's stylesheets (those outside its body), and each's copy
    sheets;
    sheetCopies = [];
    // what the copy holds of the page: the filter's region (see setSize); in it the viewport, placed (and scaled, as the
    // glass is) so that it lines up with the page; and in that, where the document's top left is (the initial
    // containing block), scrolled as the page is
    held;
    from = 0;
    viewport;
    icb;
    // the copies of the root and the body, and of every node in the body that's copied
    html = null;
    body = null;
    copies = /* @__PURE__ */ new WeakMap();
    // copies that follow the page's element without telling: hollow glass (its size), form controls (what's typed),
    // canvases and videos (their pixels)
    hollows = /* @__PURE__ */ new Map();
    controls = /* @__PURE__ */ new Map();
    media = /* @__PURE__ */ new Map();
    // the page's animations counted when last looked at, and each one's twin on the copy
    animations = -1;
    twins = /* @__PURE__ */ new WeakMap();
    placed = "";
    rootKey = "";
    filter = "none";
    stale = true;
    constructor(glass2) {
      this.glass = glass2;
      this.clip = document.createElement("div");
      this.clip.setAttribute("aria-hidden", "true");
      this.clip.inert = true;
      this.clip.dataset.lgLayer = "mirror";
      this.clip.style.cssText = "position:absolute;z-index:-2;pointer-events:none;margin:0;padding:0;border:0;box-sizing:border-box;border-radius:inherit;overflow:clip;contain:size layout;display:none;";
      this.host = document.createElement("div");
      this.host.style.cssText = "position:absolute;left:0;top:0;margin:0;padding:0;border:0;transform:translate(0);";
      this.clip.append(this.host);
      this.root = this.host.attachShadow({ mode: "open" });
      this.sheets = document.createElement("div");
      this.sheets.hidden = true;
      this.viewport = document.createElement("div");
      this.viewport.style.cssText = "all:initial;display:block;position:absolute;transform-origin:0 0;";
      this.icb = document.createElement("div");
      this.icb.style.cssText = "all:initial;display:block;position:absolute;";
      this.viewport.append(this.icb);
      this.held = document.createElement("div");
      this.held.style.cssText = "all:initial;display:block;position:absolute;overflow:clip;";
      this.held.append(this.viewport);
      this.root.append(this.sheets, this.held);
      mirrors.add(this);
      start();
    }
    /** The glass's filter (CSS), or 'none': then nothing is drawn, and nothing done every frame. */
    setFilter(css) {
      if (css === this.filter) return;
      this.filter = css;
      this.host.style.setProperty("filter", css);
      this.clip.style.display = css === "none" ? "none" : "";
      if (css !== "none") wake();
    }
    /**
     * The glass's border box: its size, and its borders (the clip is placed in its padding box); and how far past it the
     * filter's region reaches up and to the left (`from`) and right and down (`reach`), which is as far as the copy goes.
     * WebKit draws the filter's input from as far up and to the left as its outsets for the filter reach (outsets.ts),
     * and fits that in the region as if it started where the region does: past a region that reaches less far, the copy
     * would be drawn moved right and down by the difference (Safari 26 draws it so whatever the copy: there the region
     * reaches as far as the outsets, Lens.place). Nor does it go past the glass's right and bottom edges where Chromium's
     * backdrop filter has nothing of the page there: at any device pixel ratio but 1 (measured at 1.5, 2 and 3 with the
     * frost of macOS's glass, which reads furthest: it blurs there as a copy cut at those edges does, to a hundredth of a
     * level).
     */
    setSize(w, h, from, reach) {
      const cs = getComputedStyle(this.glass), past = devicePixelRatio === 1 ? reach : 0;
      Object.assign(this.clip.style, { left: `${-(parseFloat(cs.borderLeftWidth) || 0)}px`, top: `${-(parseFloat(cs.borderTopWidth) || 0)}px`, width: `${w}px`, height: `${h}px` });
      Object.assign(this.host.style, { width: `${w}px`, height: `${h}px` });
      Object.assign(this.held.style, { left: `${-from}px`, top: `${-from}px`, width: `${w + from + past}px`, height: `${h + from + past}px` });
      if (from !== this.from) {
        this.from = from;
        this.placed = "";
        this.place();
      }
    }
    destroy() {
      mirrors.delete(this);
      this.clip.remove();
      if (!mirrors.size) stop();
    }
    // ---------------------------------------------------------------- the copy
    /** The copy made anew: the body cloned, the page's stylesheets, the root's style, scroll positions, animations. */
    build() {
      this.stale = false;
      this.copies = /* @__PURE__ */ new WeakMap();
      this.hollows.clear();
      this.controls.clear();
      this.media.clear();
      const html = document.documentElement.cloneNode(false);
      for (const a of [...html.attributes]) if (!kept(html, a.name)) html.removeAttribute(a.name);
      const body = this.clone(document.body);
      html.append(body);
      this.html = html;
      this.body = body;
      this.copies.set(document.documentElement, html);
      this.restyleSheets();
      this.icb.replaceChildren(html);
      this.rootKey = "";
      this.restyleRoot();
      for (const el of document.body.querySelectorAll("*")) if (el.scrollTop || el.scrollLeft) scrolled.add(el);
      this.animations = -1;
    }
    /** A deep copy of `node`, every node in it remembered as the copy of the page's. */
    clone(node) {
      this.adopt(node, node.cloneNode(true));
      return this.copies.get(node);
    }
    /** Walk a node and its fresh copy together: each remembered, and made as the copy should have it. */
    adopt(from, copy) {
      this.copies.set(from, copy);
      if (from.nodeType !== 1) return;
      const el = from, to = copy;
      for (const a of [...to.attributes]) if (!kept(el, a.name)) to.removeAttribute(a.name);
      if (isGlass(el)) {
        this.hollow(el, to);
        return;
      }
      const tag = el.localName;
      if (FRAMES.has(tag) || tag === "video" || tag === "audio") {
        to.replaceChildren();
        if (tag === "video") this.replaceVideo(el, to);
        return;
      }
      if (tag === "style") to.textContent = rooted(el.textContent ?? "");
      if (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth) unscroll(el, to);
      if (tag === "canvas") this.media.set(el, { copy: to, frame: -1 });
      if (tag === "input" || tag === "textarea" || tag === "select") this.controls.set(el, to);
      let f2 = from.firstChild, c = copy.firstChild;
      while (f2 && c) {
        const nf = f2.nextSibling, nc = c.nextSibling;
        this.adopt(f2, c);
        f2 = nf;
        c = nc;
      }
      const shadow = el.shadowRoot;
      if (shadow && !to.shadowRoot) {
        try {
          const into = to.attachShadow({ mode: "open" });
          into.adoptedStyleSheets = shadow.adoptedStyleSheets;
          for (const n of shadow.childNodes) into.append(this.clone(n));
        } catch {
        }
      }
    }
    /** Glass in the copy: its box as the page lays it out, nothing in it drawn. */
    hollow(el, copy) {
      copy.replaceChildren();
      const size = `${el.offsetWidth}x${el.offsetHeight}`;
      this.hollows.set(el, { copy, size });
      copy.style.cssText = `${el.style.cssText};visibility:hidden!important;box-sizing:border-box!important;width:${el.offsetWidth}px!important;height:${el.offsetHeight}px!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;flex:none!important;backdrop-filter:none!important;`;
    }
    /** A video's copy: a canvas of its size, which its frames are drawn into (a copy of a video would play on its own). */
    replaceVideo(el, copy) {
      const canvas2 = document.createElement("canvas");
      for (const a of copy.attributes) canvas2.setAttribute(a.name, a.value);
      const cs = getComputedStyle(el);
      canvas2.style.width = cs.width;
      canvas2.style.height = cs.height;
      canvas2.style.objectFit = cs.objectFit;
      canvas2.style.objectPosition = cs.objectPosition;
      copy.replaceWith(canvas2);
      this.copies.set(el, canvas2);
      this.media.set(el, { copy: canvas2, frame: -1 });
    }
    /** The page's stylesheets outside its body (those in it are in the copy), each as a copy: its rules, or its link. */
    restyleSheets() {
      const owners = [...document.querySelectorAll('style, link[rel~="stylesheet"]')].filter((n) => !document.body.contains(n));
      this.sheetCopies = owners.map((owner) => {
        const from = owner.sheet ?? null;
        const text = from ? sheetText(from) : null;
        let copy;
        if (text !== null) {
          copy = document.createElement("style");
          copy.textContent = text;
          const media2 = owner.getAttribute("media");
          if (media2) copy.setAttribute("media", media2);
        } else {
          copy = owner.cloneNode(true);
          for (const a of [...copy.attributes]) if (a.name.startsWith("on")) copy.removeAttribute(a.name);
        }
        return { from, owner, copy, rules: from && text !== null ? from.cssRules.length : -1 };
      });
      this.sheets.replaceChildren(...this.sheetCopies.map((s) => s.copy));
      this.root.adoptedStyleSheets = [...document.adoptedStyleSheets];
    }
    /**
     * What the root and the body are in the page that their copies aren't by the page's rules alone: the custom
     * properties set on the root (a rule of another origin's sheet can't be copied, and the copy would inherit the
     * glass's), the canvas (the viewport's background: the root's, or the body's when the root has none, which the
     * body then doesn't paint), and what overflows them (the viewport's).
     */
    restyleRoot() {
      const html = this.html, body = this.body;
      const rcs = getComputedStyle(document.documentElement), bcs = getComputedStyle(document.body);
      const fromBody = rcs.backgroundColor === "rgba(0, 0, 0, 0)" && rcs.backgroundImage === "none";
      const canvas2 = fromBody ? bcs : rcs;
      let root = "overflow:visible;";
      for (const n of customNames()) {
        const v = rcs.getPropertyValue(n);
        if (v) root += `${n}:${v};`;
      }
      for (const p of BACKGROUND) root += `${p}:${canvas2.getPropertyValue(p)};`;
      root = `${document.documentElement.style.cssText};${root}`;
      const own2 = `${document.body.style.cssText};${fromBody ? "background:none;" : ""}${rcs.overflow === "visible" ? "overflow:visible;" : ""}`;
      const key = `${root}|${own2}|${rcs.colorScheme}`;
      if (key === this.rootKey) return;
      this.rootKey = key;
      html.style.cssText = root;
      body.style.cssText = own2;
      this.viewport.style.backgroundColor = canvas2.backgroundColor === "rgba(0, 0, 0, 0)" ? "Canvas" : canvas2.backgroundColor;
      this.viewport.style.colorScheme = rcs.colorScheme;
    }
    /** Changes to the document, made to the copy. */
    patch(records) {
      if (this.stale || !this.html) return;
      const parents = /* @__PURE__ */ new Set(), added = /* @__PURE__ */ new Set();
      let restyle = false, sheets = false;
      for (const r of records) {
        const t = r.target;
        const copy = t === document.documentElement && r.type === "childList" ? null : this.copies.get(t);
        if (!copy) {
          if (!document.body.contains(t)) sheets ||= touchesSheets(r);
          if (r.type === "childList" && t === document.documentElement && [...r.addedNodes].includes(document.body)) this.stale = true;
          continue;
        }
        if (r.type === "childList") {
          r.addedNodes.forEach((n) => added.add(n));
          if (!this.hollows.has(t)) parents.add(t);
          continue;
        }
        if (r.type === "characterData") {
          copy.data = t.data;
          continue;
        }
        const el = t, name = r.attributeName;
        if (name === "data-liquid-glass") {
          if (el.parentNode) {
            parents.add(el.parentNode);
            added.add(el);
          }
          continue;
        }
        if (this.hollows.has(el)) {
          if (name !== "style") this.copyAttribute(el, copy, name);
          continue;
        }
        this.copyAttribute(el, copy, name);
        if (t === document.documentElement || t === document.body) restyle = true;
      }
      if (this.stale) return;
      for (const p of parents) this.children(p, added);
      if (sheets) this.restyleSheets();
      if (restyle || sheets) this.restyleRoot();
    }
    copyAttribute(el, copy, name) {
      if (!kept(el, name)) return;
      const v = el.getAttribute(name);
      if (v === null) copy.removeAttribute(name);
      else if (copy.getAttribute(name) !== v) copy.setAttribute(name, v);
      if (name === "style" && (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth)) unscroll(el, copy);
    }
    /**
     * A node's children in the copy as the page has them now: the copies of those added made afresh (what happened to
     * them while they were out of the document wasn't seen), the rest kept where they are.
     */
    children(parent, added) {
      const into = this.copies.get(parent);
      if (!into || !into.isConnected) return;
      const want = [...parent.childNodes].map((n) => {
        const had = this.copies.get(n);
        return !had || added.has(n) || had.parentNode !== into ? this.clone(n) : had;
      });
      const keep = new Set(want);
      for (const c of [...into.childNodes]) if (!keep.has(c)) c.remove();
      let at = into.firstChild;
      for (const n of want) {
        if (n === at) at = at.nextSibling;
        else into.insertBefore(n, at);
      }
    }
    // ---------------------------------------------------------------- every frame
    /** Where the copy goes, as the page has the glass now. True if it moved. */
    place() {
      if (this.filter === "none") return false;
      if (this.stale) this.build();
      const r = this.glass.getBoundingClientRect(), doc = document.documentElement;
      const kx = this.glass.offsetWidth ? r.width / this.glass.offsetWidth : 1, ky = this.glass.offsetHeight ? r.height / this.glass.offsetHeight : 1;
      const key = [r.left, r.top, kx, ky, scrollX, scrollY, doc.clientWidth, doc.clientHeight].join();
      if (key === this.placed) return false;
      const resized = this.placed.split(",").slice(6).join() !== key.split(",").slice(6).join();
      this.placed = key;
      const sx = (Math.round(r.left) - r.left) / kx, sy = (Math.round(r.top) - r.top) / ky;
      Object.assign(this.host.style, { left: `${sx}px`, top: `${sy}px` });
      Object.assign(this.viewport.style, {
        left: `${-r.left / kx - sx + this.from}px`,
        top: `${-r.top / ky - sy + this.from}px`,
        width: `${doc.clientWidth}px`,
        height: `${doc.clientHeight}px`,
        transform: kx === 1 && ky === 1 ? "" : `scale(${1 / kx}, ${1 / ky})`
      });
      Object.assign(this.icb.style, { left: `${-scrollX}px`, top: `${-scrollY}px`, width: `${doc.clientWidth}px`, height: `${doc.clientHeight}px` });
      if (resized) this.restyleRoot();
      return true;
    }
    /**
     * What changes in the page without telling the document, copied if it has: hollow glass's size, what's typed, scroll
     * positions, canvases' and videos' pixels, script animations, rules a script inserted. True if a video is playing.
     */
    follow() {
      if (this.filter === "none" || !this.html) return false;
      let playing = false;
      for (const [el, h] of this.hollows) {
        const size = `${el.offsetWidth}x${el.offsetHeight}`;
        if (size !== h.size) this.hollow(el, h.copy);
      }
      for (const [el, copy] of this.controls) {
        if (el instanceof HTMLSelectElement) {
          if (copy.selectedIndex !== el.selectedIndex) copy.selectedIndex = el.selectedIndex;
        } else {
          if (copy.value !== el.value) copy.value = el.value;
          if (el instanceof HTMLInputElement && copy.checked !== el.checked) copy.checked = el.checked;
        }
      }
      for (const el of scrolled) {
        const copy = this.copies.get(el);
        if (!copy) continue;
        if (copy.scrollTop !== el.scrollTop) copy.scrollTop = el.scrollTop;
        if (copy.scrollLeft !== el.scrollLeft) copy.scrollLeft = el.scrollLeft;
      }
      for (const [el, m] of this.media) {
        if (el instanceof HTMLVideoElement) {
          if (el.readyState < 2) continue;
          playing ||= !el.paused;
          const frame2 = el.currentTime;
          if (frame2 === m.frame) continue;
          m.frame = frame2;
          if (m.copy.width !== el.videoWidth) m.copy.width = el.videoWidth;
          if (m.copy.height !== el.videoHeight) m.copy.height = el.videoHeight;
        } else if (m.copy.width !== el.width || m.copy.height !== el.height) {
          m.copy.width = el.width;
          m.copy.height = el.height;
        }
        const ctx = m.copy.getContext("2d");
        if (!ctx || !m.copy.width || !m.copy.height) continue;
        ctx.clearRect(0, 0, m.copy.width, m.copy.height);
        try {
          ctx.drawImage(el, 0, 0, m.copy.width, m.copy.height);
        } catch {
        }
      }
      for (const s of this.sheetCopies) {
        if (s.from && s.rules >= 0 && s.from.cssRules.length !== s.rules) {
          s.rules = s.from.cssRules.length;
          s.copy.textContent = sheetText(s.from);
        }
      }
      if (this.root.adoptedStyleSheets.length !== document.adoptedStyleSheets.length) this.root.adoptedStyleSheets = [...document.adoptedStyleSheets];
      this.syncAnimations();
      return playing;
    }
    /**
     * The copy's animations at the page's: its CSS animations at the same time, and the page's script animations (which
     * aren't in the document to copy) made again on it. Only when the page's animations change.
     */
    syncAnimations() {
      const all = document.getAnimations();
      if (all.length === this.animations) return;
      this.animations = all.length;
      for (const a of all) {
        const effect = a.effect, target = effect?.target;
        const copy = target && this.copies.get(target);
        if (!copy || !effect || a.playState === "finished" || this.twins.get(a)?.effect?.target === copy) continue;
        let twin;
        if ("animationName" in a) twin = copy.getAnimations().find((b) => "animationName" in b && b.animationName === a.animationName);
        else if (!("transitionProperty" in a)) {
          twin = copy.animate(effect.getKeyframes(), { ...effect.getTiming(), pseudoElement: effect.pseudoElement ?? void 0 });
          twin.playbackRate = a.playbackRate;
        }
        if (!twin) continue;
        twin.currentTime = a.currentTime;
        if (a.playState === "paused") twin.pause();
        this.twins.set(a, twin);
      }
    }
  };
  function start() {
    if (observer) return;
    observer = new MutationObserver((records) => {
      for (const m of mirrors) m.patch(records);
      wake();
    });
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    unwatch2 = watch(look2);
  }
  function stop() {
    observer?.disconnect();
    observer = null;
    document.removeEventListener("scroll", onScroll, { capture: true });
    unwatch2?.();
    unwatch2 = null;
    scrolled = /* @__PURE__ */ new Set();
  }
  function onScroll(e) {
    if (e.target instanceof Element) scrolled.add(e.target);
  }
  function look2() {
    if (document.hidden) return false;
    let saw = false;
    for (const m of mirrors) saw = m.place() || saw;
    for (const m of mirrors) saw = m.follow() || saw;
    return saw;
  }

  // src/outsets.ts
  var f = Math.fround;
  var KERNEL = f(0.75 * f(Math.sqrt(f(2 * f(Math.PI)))));
  var kernel = (s) => s > 0 ? Math.min(Math.max(2, Math.floor(f(f(f(s) * KERNEL) + 0.5))), 500) : 0;
  var numbers = (v) => (v ?? "0").trim().split(/[\s,]+/).map(Number);
  function own(p) {
    switch (p.localName) {
      case "feGaussianBlur": {
        const [sx, sy = sx] = numbers(p.getAttribute("stdDeviation"));
        const x = Math.floor(3 * kernel(sx) / 2), y = Math.floor(3 * kernel(sy) / 2);
        return [y, x, y, x];
      }
      case "feDisplacementMap": {
        const d = Math.ceil(Math.abs(f(+(p.getAttribute("scale") ?? 0)) / 2));
        return [d, d, d, d];
      }
      case "feOffset": {
        const x = Math.ceil(f(+(p.getAttribute("dx") ?? 0))), y = Math.ceil(f(+(p.getAttribute("dy") ?? 0)));
        return [Math.max(-y, 0), Math.max(x, 0), Math.max(y, 0), Math.max(-x, 0)];
      }
      case "feMorphology": {
        const [rx, ry = rx] = numbers(p.getAttribute("radius")).map((v) => Math.trunc(v));
        return [ry, rx, ry, rx];
      }
      default:
        return [0, 0, 0, 0];
    }
  }
  function inputs(p) {
    if (p.localName === "feImage" || p.localName === "feFlood" || p.localName === "feTurbulence") return [];
    if (p.localName === "feMerge") return Array.from(p.children, (n) => n.getAttribute("in") ?? "");
    const two = p.localName === "feBlend" || p.localName === "feComposite" || p.localName === "feDisplacementMap";
    return two ? [p.getAttribute("in") ?? "", p.getAttribute("in2") ?? ""] : [p.getAttribute("in") ?? ""];
  }
  function webkitOutsets(primitives) {
    const named = /* @__PURE__ */ new Map(), read = /* @__PURE__ */ new Map();
    let last = null;
    for (const p of Array.from(primitives)) {
      let from = [];
      for (const name of inputs(p)) {
        const node = name ? named.get(name) : last;
        if (node) from?.push(node);
        else if (name !== "SourceGraphic" && name !== "SourceAlpha") from = null;
      }
      read.set(p, from ?? []);
      last = p;
      const result = p.getAttribute("result");
      if (result) named.set(result, p);
    }
    if (!last) return 0;
    const stack = [];
    const add = (a, b) => a.map((v, i) => v + b[i]);
    const lastLevel = () => {
      let most2 = [0, 0, 0, 0];
      for (const level = stack[stack.length - 1][1]; stack.length && stack[stack.length - 1][1] === level; stack.pop()) {
        most2 = most2.map((v, i) => Math.max(v, stack[stack.length - 1][0][i]));
      }
      return most2;
    };
    const visit = (p, path, level) => {
      if (path.includes(p)) return false;
      if (stack.length && level < stack[stack.length - 1][1]) {
        const below = lastLevel();
        stack[stack.length - 1][0] = add(stack[stack.length - 1][0], below);
      }
      stack.push([own(p), level]);
      for (const q of read.get(p)) if (!visit(q, [...path, p], level + 1)) return false;
      return true;
    };
    if (!visit(last, [], 0)) return 0;
    while (stack.length > 1) {
      const below = lastLevel();
      stack[stack.length - 1][0] = add(stack[stack.length - 1][0], below);
    }
    const [top, , , left] = stack[0][0];
    return Math.max(top, left);
  }

  // src/lens.ts
  var MAP_PIXELS = 4096;
  var FINE_MAP_PIXELS = 65536;
  var mapScale = (w, h, moving, fine = false) => Math.min(Math.max(Math.sqrt((fine ? FINE_MAP_PIXELS : MAP_PIXELS) / (w * h)), 0.08), fine ? Math.max(devicePixelRatio, 2) : 0.5) / (moving ? 2 : 1);
  var MAC_FILL_SIGMA = 15.6;
  var MAC_FILL_OPACITY = 0.675;
  var fillAlpha = (s) => `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${+(MAC_FILL_OPACITY * s).toFixed(4)} 0`;
  var SETTLE = 120;
  var BACKGROUND2 = ["background-color", "background-image", "background-position", "background-size", "background-repeat", "background-origin", "background-clip"];
  var KEEP = ["1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"];
  var downScale = (k) => {
    const q = +k.toFixed(5), o = +(0.5 * (1 - q)).toFixed(5);
    return `${q} 0 0 0 ${o}  0 ${q} 0 0 ${o}  0 0 ${q} 0 ${o}  0 0 0 1 0`;
  };
  var pointSmoothing = () => (typeof devicePixelRatio === "number" ? devicePixelRatio : 1) >= 1.75;
  function smoothKernel(point) {
    if (!point) return { order: 3, kernelMatrix: "1 2 1 2 4 2 1 2 1", divisor: 16 };
    const k = [1, 3, 3, 1];
    return { order: 4, targetX: 2, targetY: 2, kernelMatrix: k.flatMap((a) => k.map((b) => a * b)).join(" "), divisor: 64 };
  }
  var nextId = 0;
  var shaderHere = () => !!globalThis.LIQUID_GLASS_WEBGL;
  var warned = /* @__PURE__ */ new WeakSet();
  var warnedNames = /* @__PURE__ */ new Set();
  function warnOnce(about, ...message) {
    if (typeof about === "string" ? warnedNames.has(about) : warned.has(about)) return;
    if (typeof about === "string") warnedNames.add(about);
    else warned.add(about);
    console.warn("liquid-glass-electron:", ...message);
  }
  var mapCache = /* @__PURE__ */ new Map();
  var exactCache = /* @__PURE__ */ new Map();
  var keyCache = /* @__PURE__ */ new Map();
  var lightCache = /* @__PURE__ */ new Map();
  var remember = (m, k, v) => {
    if (m.size > 200) m.delete(m.keys().next().value);
    m.set(k, v);
    return v;
  };
  var Lens = class {
    el;
    id = `lg${++nextId}`;
    options;
    js;
    host;
    // the filters and the nodes that change
    pre = null;
    main = null;
    // the map (drawn for refraction 1: the shift is linear in it, so a scale stands for it); bending a copy of the page,
    // its pixels and its tables' bytes, which the passes' own maps are worked out from (see bendExactly)
    maps = [];
    colour = null;
    // macOS's cap on dark glass's brightness: a table from the luma (in the colour's alpha) to how much it's dimmed;
    // bending a copy of the page, the luma as a grey of its own (see build)
    capNode = null;
    luma = null;
    // macOS's blur fill: the wider blur, and its opacity
    fillBlur = null;
    fillAlpha = null;
    // the frost: a blur, or in WebKit two, or two convolutions (see frostTo)
    blurNodes = [];
    mixNode = null;
    // the surface (GlassOptions.surface): its image, and the composites that apply its gain and offset
    surface = null;
    // macOS's key light (GlassOptions.keyLight): its image, the table of how strong it is by the glass's level, and the
    // image's pixels for the shader
    key = null;
    keyPixels = null;
    keyKey = "";
    // what backdrop-filter is while there's glass, and the filter's structure (rebuilt only when it changes)
    filterCss = "none";
    structure = "";
    following = 0;
    lightUrl = null;
    // the bending passes: one, or with fringing red's, green's and blue's (`channel` 0, 1, 2); each with its source's move,
    // or, bending a copy of the page, its own map, read in tiles where it has them (see tile)
    passes = [];
    // with fringing, red's and blue's maps (see applyStrength)
    fringeMaps = [];
    bends = false;
    // Where backdrop-filter can't bend (Safari, Firefox) and the page names what's behind the glass
    // (GlassOptions.backdropSource): a shader draws the glass on a canvas behind the glass's layer (webgl.ts). The
    // filter's nodes are still made, as what holds the glass's state, but never put in the document.
    gl = null;
    glMap = null;
    // the source now (looked up with every refresh: a selector's match may be another element, or one at last)
    glNow = null;
    // Where backdrop-filter can't bend and no shader is asked for: the filter, as a CSS filter, over a copy of the page
    // behind the glass, on a layer under the glass's own (mirror.ts)
    mirror = null;
    // a source that couldn't be read, and what it showed then: not tried again until it shows something else
    glFailed = null;
    unwatch = null;
    // geometry and the current map
    w = 0;
    h = 0;
    radii = [0, 0, 0, 0];
    margin = 0;
    // where the map is, in the element's px (relative to the shape's part of the box), and the grid a group drew it on
    mapRect = null;
    mapGrid = null;
    grid = null;
    // how far past the edge the rim samples the backdrop, px: the filters reach that far
    reach = 0;
    // bending a copy of the page, how far past the element the filter reaches: what each pass's own map reads past it,
    // added up (see place()); and in WebKit, its own outsets for the filter, the most yet (see grewOutsets)
    outsets = 0;
    wkOutsets = 0;
    // bending a copy of the page: the map's greys at each device pixel; the passes' own maps' key, and what those shown
    // were drawn for (see bendExactly)
    greys = null;
    exactKey = "";
    exactShown = null;
    exactTimer = 0;
    region = { x: 0, y: 0, w: 0, h: 0 };
    mapKey = "";
    lightKey = "";
    settleTimer = 0;
    // the pointer
    bulge = 1;
    tween = 0;
    hover = false;
    pressed = false;
    flat = false;
    saved = {};
    off = [];
    shape;
    constructor(el, js, host2, shape = null) {
      this.el = el;
      this.js = js;
      this.host = host2;
      this.shape = shape;
      el.dataset.liquidGlass = this.id;
      for (const p of ["backdrop-filter", "border-image", "border-style", "border-width", "border-radius", "scale", "translate", "transition"]) this.saved[p] = el.style.getPropertyValue(p);
      const start2 = (e) => {
        if (e.target !== el) return;
        if (e instanceof TransitionEvent && !e.propertyName.startsWith("--glass")) return;
        this.follow();
      };
      el.addEventListener("transitionrun", start2);
      el.addEventListener("animationstart", start2);
      this.unlisten = () => {
        el.removeEventListener("transitionrun", start2);
        el.removeEventListener("animationstart", start2);
      };
      this.refresh();
    }
    unlisten;
    /**
     * Read the options again (CSS custom properties, data attributes, `js` on top). Only a change to the filter's
     * structure rebuilds it; strength, refraction, fringe, frost, colour, light and shadow are attributes and styles, cheap
     * enough to change every frame.
     */
    refresh(js) {
      if (js) this.js = { ...this.js, ...js };
      const prev = this.options;
      this.options = resolve([fromCss(getComputedStyle(this.el)), fromData(this.el), this.js], this.host.env());
      this.glNow = this.glSource();
      const watch2 = !!this.options.backdropSource && !this.shape && shaderHere();
      if (watch2 && !this.unwatch) {
        this.unwatch = watchSources(() => {
          if (this.glSource() !== this.glNow) this.refresh();
        });
      } else if (!watch2) {
        this.unwatch?.();
        this.unwatch = null;
      }
      const structure = this.structureKey();
      if (!prev || structure !== this.structure) {
        this.structure = structure;
        this.build();
        this.setLayered(this.nested || !!this.gl || !!this.mirror);
        if (this.gl && this.gl.canvas.parentElement !== this.el) this.el.prepend(this.gl.canvas);
        if (this.mirror && this.mirror.clip.parentElement !== this.el) this.el.prepend(this.mirror.clip);
        this.measure();
        this.bindPointer();
        this.changed();
        return;
      }
      this.live();
      const pointer = (o) => [o.floating, o.button, o.interactive, o.press].join();
      if (pointer(prev) !== pointer(this.options)) this.bindPointer();
      this.changed();
    }
    // ---------------------------------------------------------------- groups (glassGroup)
    /** Set by a group: called whenever what the filter draws may have changed. */
    onChange = null;
    /** Counts the changes, so a group can tell whether anything changed since it last looked. */
    version = 0;
    // while a group draws this element's glass, the element's own backdrop-filter is off
    batched = false;
    wanted = "none";
    changed() {
      this.version++;
      this.gl?.invalidate();
      this.onChange?.();
    }
    setBackdrop(v) {
      this.wanted = v;
      let css = this.batched ? "none" : v;
      if (this.mirror) {
        this.mirror.setFilter(css);
        css = "none";
      }
      if (this.paint.style.getPropertyValue("backdrop-filter") !== css) this.paint.style.setProperty("backdrop-filter", css);
    }
    // ---------------------------------------------------------------- glass inside glass
    // With glass inside it, this glass paints on a layer behind its content (see setNested); otherwise on the element.
    layer = null;
    layerSaved = {};
    get paint() {
      return this.layer ?? this.el;
    }
    /**
     * Glass with glass inside it, or none any more. An element with a backdrop filter is its descendants' backdrop root:
     * glass inside it would see only what the element paints, not what's behind it. So with glass inside, this glass's
     * own painting (the bending, its light and shadow, and the element's background over them) goes on a layer behind
     * its content: a child at z-index -1, in the element made a stacking context (positioned, z-index 0, which paints
     * where its backdrop filter had it paint). The element is then no backdrop root, and the glass inside sees through
     * this one as it would through Apple's: what's behind, bent and frosted, this glass's light, and what's on it.
     */
    setNested(on) {
      this.nested = on;
      this.setLayered(on || !!this.gl || !!this.mirror);
    }
    nested = false;
    /**
     * The glass's own painting on a layer behind its content (see setNested), or on the element again. A container's
     * glass (an element of its own already) only moves its light onto a layer, over the copy of the page (mirror.ts).
     */
    setLayered(on) {
      if (on === !!this.layer) return;
      const el = this.el;
      if (this.shape) {
        if (on) {
          this.layer = document.createElement("div");
          this.layer.style.cssText = "position:absolute;inset:0;pointer-events:none;margin:0;padding:0;";
          el.append(this.layer);
          el.style.removeProperty("background-image");
        } else {
          this.layer.remove();
          this.layer = null;
        }
        this.applyLight();
        return;
      }
      const own2 = ["position", "z-index", "border-image", ...BACKGROUND2];
      if (on) {
        const cs = getComputedStyle(el);
        for (const p of own2) this.layerSaved[p] = el.style.getPropertyValue(p);
        const layer = document.createElement("div");
        layer.setAttribute("aria-hidden", "true");
        layer.dataset.lgLayer = "glass";
        layer.style.cssText = "position:absolute;z-index:-1;pointer-events:none;margin:0;padding:0;box-sizing:border-box;border-radius:inherit;box-shadow:var(--lg-shadow, none);";
        layer.style.inset = ["Top", "Right", "Bottom", "Left"].map((s) => `${-(parseFloat(cs.getPropertyValue(`border-${s.toLowerCase()}-width`)) || 0)}px`).join(" ");
        if (cs.backgroundColor !== "rgba(0, 0, 0, 0)" || cs.backgroundImage !== "none" && !el.hasAttribute("data-lg-interactive")) {
          for (const p of BACKGROUND2) layer.style.setProperty(p, cs.getPropertyValue(p));
          el.style.setProperty("background-color", "transparent");
          el.style.setProperty("background-image", "none");
        }
        if (cs.position === "static") el.style.position = "relative";
        if (cs.zIndex === "auto") el.style.zIndex = "0";
        el.prepend(layer);
        this.layer = layer;
        el.toggleAttribute("data-lg-layered", true);
        el.style.setProperty("backdrop-filter", this.saved["backdrop-filter"] || "");
        for (const p of ["border-style", "border-width"]) el.style.setProperty(p, this.saved[p] || "");
        if (cs.borderTopStyle !== "none") el.style.setProperty("border-image", "linear-gradient(transparent, transparent) 1");
        else el.style.setProperty("border-image", this.saved["border-image"] || "");
      } else {
        this.layer.remove();
        this.layer = null;
        el.removeAttribute("data-lg-layered");
        for (const p of own2) {
          if (this.layerSaved[p]) el.style.setProperty(p, this.layerSaved[p]);
          else el.style.removeProperty(p);
        }
      }
      this.setBackdrop(this.wanted);
      this.applyLight();
      this.changed();
    }
    /** A group draws (true) or stops drawing (false) this element's glass: its own filter goes off or back on, at once. */
    setBatched(on) {
      if (on === this.batched) return;
      this.batched = on;
      this.setBackdrop(this.wanted);
    }
    /**
     * What a group needs to draw this element's glass in a filter of its own, or null if it can't: glass that doesn't
     * bend, a free shape, a dome's per-channel maps, noise (it's in the filter's coordinates), CSS filters in front, a
     * surface (images in the element's box), glass with glass inside (it paints on a layer of its own), or no map yet.
     * `key`: the key light's image and its pixels, which the group draws over its own layer for each member.
     * `filters` are the element's own filter elements (the group copies them), `images` its map's (a grey per channel),
     * `margin` how far the filters reach past it (and `right`, past its right side, which can be further).
     */
    batchSource() {
      const o = this.options;
      if (!this.bends || this.gl || this.mirror || this.isFree() || this.shape || this.layer || o.surface || o.backdrop || o.distortion > 0 || this.amount() <= 0 || !this.main) return null;
      if (this.keyed() && (!this.key || !this.keyPixels)) return null;
      const map = this.maps[0];
      if (!map.tables || !map.images[0].getAttribute("href") || !map.rimPx || !this.mapGrid) return null;
      const first = this.pre ?? this.main;
      return {
        filters: this.pre ? [this.pre, this.main] : [this.main],
        images: map.images,
        tables: map.tables,
        key: this.key && this.keyPixels ? { image: this.key.image, pixels: this.keyPixels } : null,
        margin: -Number(first.getAttribute("x")),
        right: Number(first.getAttribute("width")) - this.w + Number(first.getAttribute("x")),
        grid: this.mapGrid,
        mapMargin: this.margin
      };
    }
    /** Whether the glass bends. */
    bendsNow() {
      const o = this.options;
      return !blurOnly() && o.refraction > 0 && o.variant !== "identity";
    }
    /** What, in the options, decides which filter nodes there are. */
    structureKey() {
      const o = this.options;
      const gl = !!this.glNow;
      return [this.bendsNow(), gl, o.backdrop, !!o.surface, o.chromAberration > 0, o.chromAberration > 0 && this.mixesColour(), o.bevelMode, o.blurAmount > 0, o.smooth && (pointSmoothing() ? "point" : "pixel"), o.distortion > 0, o.opacity < 1, o.variant === "identity", o.magnify, this.isFree(), this.capped(), this.filled() ? this.host.env().dark ? "darken" : "lighten" : "", this.keyed()].join();
    }
    /**
     * The element a shader bends as this glass's backdrop, or null: the compositor bends what's behind (Chromium), no
     * source is named, nothing matches its selector (yet), it isn't an image, a video or a canvas, or it can't be read.
     * globalThis.LIQUID_GLASS_WEBGL = true draws with the shader in Chromium too (to see or test it there).
     */
    glSource() {
      const named = this.options.backdropSource;
      if (!named || this.shape || !shaderHere()) return null;
      let el = null;
      if (typeof named === "string") {
        try {
          el = document.querySelector(named);
        } catch {
          warnOnce(named, `backdropSource: "${named}" is not a selector; the glass is a plain blur`);
        }
      } else el = named;
      if (!isBackdropSource(el)) {
        if (el) warnOnce(el, "backdropSource must be an <img>, <video> or <canvas>; the glass is a plain blur over", el);
        return null;
      }
      if (this.glFailed?.el === el && this.glFailed.as === sourceIdentity(el)) return null;
      return glSupported() ? el : null;
    }
    /** What the shader draws now (see GlFrame), or null: no glass, or its map isn't drawn yet. */
    glFrame() {
      const o = this.options, s = this.amount(), { w, h } = this;
      if (!this.bends || s <= 0 || !w || !h || !this.passes.length || !this.glMap) return null;
      const full = Math.max(this.bulge, 1) * o.refraction, k = full * s * Math.min(this.bulge, 1), shares = this.shares(full);
      const r = this.region.w ? this.region : { x: 0, y: 0, w, h }, m = this.margin;
      const rect = this.mapRect ?? { x: -m, y: -m, w: r.w + 2 * m, h: r.h + 2 * m };
      const frosted = o.blurAmount > 0;
      return {
        w,
        h,
        map: this.glMap,
        mapRect: { x: r.x + rect.x, y: r.y + rect.y, w: rect.w, h: rect.h },
        kx: [0, 1, 2].map((c) => k * shares[c].x),
        ky: [0, 1, 2].map((c) => k * shares[c].y),
        reach: this.reach,
        sigma: frosted ? this.frost() * s : 0,
        fill: this.filled() ? { sigma: MAC_FILL_SIGMA * s, alpha: MAC_FILL_OPACITY * s, darken: this.host.env().dark } : null,
        smooth: !frosted && o.smooth,
        matrix: this.matrix(),
        cap: this.capped() ? 1 + (this.maxLuma() - 1) * s : null,
        opacity: o.opacity,
        surface: o.surface ? { urls: o.surface, strength: s } : null,
        key: this.keyed() && this.keyPixels ? { pixels: this.keyPixels, table: this.keyTable() } : null,
        cover: this.isFree(),
        wideGamut: this.host.env().wideGamut !== false
      };
    }
    /** A shape the element's own (rounded) box can't clip: the filter masks itself, and light and shadow are an image. */
    isFree() {
      const o = this.options;
      return !this.shape && (o.shape === "squircle" || o.shape === "path" && !!o.path);
    }
    /** A free shape's field, for the element's size. */
    freeField(w, h) {
      const o = this.options;
      if (o.shape === "squircle") return squircle(w, h, o.cornerRadius ?? (parseFloat(getComputedStyle(this.el).borderTopLeftRadius) || Math.min(w, h) / 4));
      return pathField(o.path, o.pathBox, w, h);
    }
    /** Apply what changed without rebuilding: matrix, blur, fringe, strength, backdrop, light, shadow, size. */
    live() {
      const o = this.options, s = this.amount();
      if (!this.bends) {
        this.setBackdrop(o.variant === "identity" || s <= 0 ? "none" : this.cssBackdrop());
      } else {
        this.recolour();
        this.frostTo(this.frost() * s);
        this.fillBlur?.setAttribute("stdDeviation", (MAC_FILL_SIGMA * s).toFixed(2));
        this.fillAlpha?.setAttribute("values", fillAlpha(s));
        this.mixNode?.setAttribute("k2", String(o.opacity));
        this.mixNode?.setAttribute("k3", String(1 - o.opacity));
        this.applySurface();
        this.key?.table.childNodes.forEach((f2) => f2.setAttribute("tableValues", this.keyTable().join(" ")));
        this.applyStrength();
        this.setBackdrop(s > 0 ? this.filterCss : "none");
        if (this.gl && this.glNow) this.gl.setSource(this.glNow);
      }
      this.layout(true);
    }
    /** The surface's images and, at strength s, its gain and offset: a gain of 1 − s·(1 − g), an offset of s·(o − ½). */
    applySurface() {
      const n = this.surface;
      if (!n) return;
      const s = this.amount();
      n.images.forEach((image2, i) => {
        const url = this.options.surface?.[i] ?? "";
        if (image2.getAttribute("href") !== url) image2.setAttribute("href", url);
      });
      const nudge = engine().nudge;
      setAttrs(n.gain, { k1: +s.toFixed(4), k2: +(1 - s).toFixed(4), ...nudge ? { k4: +nudge.toFixed(6) } : {} });
      setAttrs(n.offset, { k2: 1, k3: +s.toFixed(4), k4: nudge ? +(-s / 2 + nudge).toFixed(6) : +(-s / 2).toFixed(4) });
    }
    /** Whether there's macOS's key light. */
    keyed() {
      return (this.options.keyLight ?? 0) > 0;
    }
    /** The key light's table at the current strength: clear glass's by its level, any other's the same throughout. */
    keyTable() {
      return keyLightTable(this.options.variant === "clear", (this.options.keyLight ?? 0) * this.amount());
    }
    /** The strength, 0..1. */
    amount() {
      return Math.min(Math.max(this.options.strength, 0), 1);
    }
    /** Follow running transitions and animations of --glass-* properties on the element, a frame at a time. */
    follow() {
      if (this.following) return;
      const tick2 = () => {
        this.refresh();
        const running = this.el.getAnimations().some((a) => a.playState === "running");
        this.following = running ? requestAnimationFrame(tick2) : 0;
      };
      this.following = requestAnimationFrame(tick2);
    }
    /** The frost and colour as CSS functions, scaled by the strength (glass that doesn't bend, and other browsers). */
    cssBackdrop() {
      const o = this.options, s = this.amount(), sigma = this.frost() * s;
      const fns = [o.backdrop ?? "", sigma > 0.01 ? `blur(${sigma.toFixed(2)}px)` : "", `saturate(${1 + o.saturation * s})`, `brightness(${(1 + ((1 + o.baseBrightness) * (1 + o.brightness) - 1) * s).toFixed(3)})`];
      const m = Array.isArray(o.colorMatrix) ? o.colorMatrix : null;
      if (m) {
        const g = (m[0] + m[1] + m[2] + m[4] + m[5] + m[6] + m[8] + m[9] + m[10]) / 3, off = (m[3] + m[7] + m[11]) / 3;
        const b = g + 2 * off, c = g / b, sat = ((m[0] + m[5] + m[10]) / g - 1) / 2;
        const mix = (v) => +(1 + (v - 1) * s).toFixed(3);
        fns.push(`saturate(${mix(sat)})`, `contrast(${mix(c)})`, `brightness(${mix(b)})`);
      }
      return fns.filter(Boolean).join(" ");
    }
    /** The border-box size, as the ResizeObserver reported it. */
    resize(w, h) {
      if (!w || !h || Math.abs(w - this.w) < 0.01 && Math.abs(h - this.h) < 0.01) return;
      this.w = w;
      this.h = h;
      this.grid = null;
      this.layout(false);
    }
    /**
     * Draw the map on a group's grid (or its own again, with null): glass of the same size on one grid, whole map pixels
     * apart, shares one image in the group. The element draws that same map itself, so it looks the same in the group or
     * out of it. Resolves once it's on screen.
     */
    setGrid(grid) {
      const same = (a, b) => a === b || !!a && !!b && Object.keys(a).every((k) => Math.abs(a[k] - b[k]) < 1e-6);
      if (!same(grid, this.grid) && !same(grid, this.mapGrid) && !this.shape && !this.isFree()) {
        this.grid = grid;
        this.draw();
      }
      return this.whenDrawn();
    }
    measure() {
      const r = this.el.getBoundingClientRect();
      this.w = this.el.offsetWidth || r.width;
      this.h = this.el.offsetHeight || r.height;
      this.layout(true);
    }
    // ---------------------------------------------------------------- the filters
    build() {
      const o = this.options;
      this.pre?.remove();
      this.main?.remove();
      this.blurNodes = [];
      this.pre = this.main = this.colour = this.luma = this.mixNode = this.capNode = this.fillBlur = this.fillAlpha = this.surface = this.key = null;
      this.keyKey = "";
      this.maps = [];
      this.passes = [];
      this.fringeMaps = [];
      this.reach = this.outsets = this.wkOutsets = 0;
      this.exactKey = "";
      this.exactShown = null;
      clearTimeout(this.exactTimer);
      this.mapKey = "";
      const source = this.glNow;
      this.bends = this.bendsNow();
      if (!source || !this.bends) {
        this.gl?.destroy();
        this.gl = null;
        this.glMap = null;
      }
      const mirrored = this.bends && !source && !engine().backdrop;
      if (!mirrored && this.mirror) {
        this.mirror.destroy();
        this.mirror = null;
      }
      if (mirrored) this.mirror ??= new Mirror(this.el);
      const sigma = this.frost();
      const rounded = (k) => engine().nudge ? { [k]: +engine().nudge.toFixed(6) } : {};
      if (!this.bends) {
        this.filterCss = o.variant === "identity" ? "none" : this.cssBackdrop();
        this.setBackdrop(this.amount() > 0 ? this.filterCss : "none");
        return;
      }
      const region = { filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB", x: 0, y: 0, width: 1, height: 1 };
      const fringe = o.chromAberration > 0;
      const chain = fringe && engine().backdrop;
      const first = svgEl("filter", { ...region, id: chain ? `${this.id}a` : this.id });
      const second = chain ? svgEl("filter", { ...region, id: this.id }) : first;
      let src = "SourceGraphic";
      if (o.blurAmount > 0) {
        const edgeMode = mirrored ? "none" : "duplicate";
        this.blurNodes = (engine().oddBlur ? ["smooth1", "smooth"] : ["smooth"]).map((result, i) => svgEl("feGaussianBlur", { in: i ? "smooth1" : src, edgeMode, result }));
        first.append(...this.blurNodes);
        this.frostTo(sigma * this.amount());
        if (this.filled()) {
          this.fillBlur = svgEl("feGaussianBlur", { in: "SourceGraphic", stdDeviation: (MAC_FILL_SIGMA * this.amount()).toFixed(2), edgeMode, result: "wide0" });
          this.fillAlpha = svgEl("feColorMatrix", { in: "wide0", type: "matrix", values: fillAlpha(this.amount()), result: "wide" });
          first.append(this.fillBlur, this.fillAlpha, svgEl("feBlend", { in: "wide", in2: "smooth", mode: this.host.env().dark ? "darken" : "lighten", result: "filled" }));
          src = "filled";
        } else {
          src = "smooth";
        }
      } else if (o.smooth) {
        const unit2 = mirrored ? { kernelUnitLength: +(1 / (devicePixelRatio || 1)).toFixed(4) } : {};
        first.append(svgEl("feConvolveMatrix", { in: src, ...smoothKernel(pointSmoothing()), ...unit2, ...rounded("bias"), edgeMode: "none", preserveAlpha: "true", result: "smooth" }));
        src = "smooth";
      }
      if (o.distortion > 0) {
        first.append(
          svgEl("feTurbulence", { type: "fractalNoise", baseFrequency: 1.6, numOctaves: 1, seed: 7, result: "noise0" }),
          svgEl("feColorMatrix", { in: "noise0", type: "matrix", values: "1 0 0 0 0  0 1 0 0 0  0 0 0 0 0.5  0 0 0 0 1", result: "noise" }),
          svgEl("feDisplacementMap", { in: src, in2: "noise", scale: (o.distortion * 14).toFixed(2), xChannelSelector: "R", yChannelSelector: "G", result: "grain" })
        );
        src = "grain";
      }
      const colourInto = (filter, input) => {
        this.colour = svgEl("feColorMatrix", { in: input, type: "matrix", result: "coloured" });
        filter.append(this.colour);
        if (this.capped()) {
          if (mirrored) {
            this.luma = svgEl("feColorMatrix", { in: input, type: "matrix", result: "luma" });
            this.capNode = svgEl("feComponentTransfer", { in: "luma", result: "dimmed" }, ...["feFuncR", "feFuncG", "feFuncB"].map((f2) => svgEl(f2, { type: "table" })));
            filter.append(this.luma, this.capNode, svgEl("feBlend", { in: "coloured", in2: "dimmed", mode: "multiply", result: "capped0" }));
          } else {
            this.capNode = svgEl("feComponentTransfer", { in: "coloured", result: "dimmed" }, svgEl("feFuncA", { type: "table" }));
            filter.append(
              this.capNode,
              svgEl("feFlood", { "flood-color": "#000", "flood-opacity": 1, result: "black" }),
              svgEl("feComposite", { in: "dimmed", in2: "black", operator: "over", result: "capped0" })
            );
          }
          filter.append(svgEl("feComposite", { in: "capped0", in2: "SourceGraphic", operator: "in", result: "capped" }));
        }
        this.applyColour();
        return this.capped() ? "capped" : "coloured";
      };
      const late = fringe && this.mixesColour();
      if (!late) src = colourInto(first, src);
      if (chain) src = "SourceGraphic";
      if (mirrored) {
        this.maps.push({ images: [], tables: null, cover: null, rimPx: 0, zero: { x: 0, y: 0 }, source: null });
      } else {
        const { images: images2, nodes, tables, cover } = mapNodes("map0raw", "map0", this.isFree() ? 3 : 2);
        second.append(...nodes);
        this.maps.push({ images: images2, tables, cover, rimPx: 0, zero: { x: 0, y: 0 }, source: null });
      }
      const pass = (result, channel, map) => {
        if (mirrored) {
          const image2 = svgEl("feImage", { preserveAspectRatio: "none", x: 0, y: 0, width: 1, height: 1, result: `${result}map` });
          const node2 = svgEl("feDisplacementMap", { in: src, in2: `${result}map`, xChannelSelector: "G", yChannelSelector: "R", result });
          this.passes.push({ node: node2, source: null, image: image2, channel, map: 0, tiles: [], merge: null });
          return [image2, node2];
        }
        const source2 = svgEl("feOffset", { in: src, dx: 0, dy: 0, result: `${result}in` });
        const node = svgEl("feDisplacementMap", { in: `${result}in`, in2: map, xChannelSelector: "A", yChannelSelector: "R", result });
        this.passes.push({ node, source: source2, image: null, channel, map: 0, tiles: [], merge: null });
        return [source2, node];
      };
      if (fringe) {
        if (!mirrored) this.fringeMaps = ["mapr", "mapb"].map((m) => svgEl("feColorMatrix", { in: "map0raw_y", type: "matrix", values: downScale(1), result: `${m}_d` }));
        this.fringeMaps.forEach((n, i) => second.append(n, svgEl("feComposite", { in: n.getAttribute("result"), in2: "map0_a", operator: "in", result: ["mapr", "mapb"][i] })));
        ["r", "g", "b"].forEach((ch, k) => second.append(
          ...pass(`${ch}0`, k, ["mapr", "map0", "mapb"][k]),
          svgEl("feColorMatrix", { in: `${ch}0`, type: "matrix", values: KEEP[k], result: ch })
        ));
        const add = engine().backdrop ? { operator: "lighter" } : { operator: "arithmetic", k2: 1, k3: 1 };
        second.append(
          svgEl("feComposite", { in: "r", in2: "g", ...add, result: "rg" }),
          svgEl("feComposite", { in: "rg", in2: "b", ...add, result: "bent" })
        );
      } else {
        second.append(...pass("bent", 1, "map0"));
      }
      if (mirrored && this.isFree()) second.append(svgEl("feColorMatrix", { in: this.passes[0].image.getAttribute("result"), type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0", result: "map0_cover" }));
      if (o.opacity < 1) {
        this.mixNode = svgEl("feComposite", { in: "bent", in2: src, operator: "arithmetic", k2: o.opacity, k3: 1 - o.opacity, ...rounded("k4"), result: "mixed" });
        second.append(this.mixNode);
      }
      let out = this.mixNode ? "mixed" : "bent";
      if (late) out = colourInto(second, out);
      if (o.surface) {
        const images2 = ["gain", "offset"].map((result, i) => svgEl("feImage", { href: o.surface[i], preserveAspectRatio: "none", result }));
        const gain = svgEl("feComposite", { in: out, in2: "gain", operator: "arithmetic", result: "gained" });
        const offset = svgEl("feComposite", { in: "gained", in2: "offset", operator: "arithmetic", result: "surfaced0" });
        second.append(images2[0], gain, images2[1], offset, svgEl("feComposite", { in: "surfaced0", in2: out, operator: "in", result: "surfaced" }));
        this.surface = { images: images2, gain, offset };
        this.applySurface();
        out = "surfaced";
      }
      if (this.keyed()) {
        const image2 = svgEl("feImage", { preserveAspectRatio: "none", x: 0, y: 0, width: 1, height: 1, result: "keylight" });
        const table = svgEl(
          "feComponentTransfer",
          { in: out, result: "keyd" },
          ...["feFuncR", "feFuncG", "feFuncB"].map((f2) => svgEl(f2, { type: "table", tableValues: this.keyTable().join(" ") }))
        );
        second.append(
          image2,
          table,
          svgEl("feComposite", { in: "keyd", in2: "keylight", operator: "arithmetic", k1: 1, ...rounded("k4"), result: "keym" }),
          svgEl("feComposite", { in: out, in2: "keym", operator: "arithmetic", k2: 1, k3: 1, result: "keyed" })
        );
        this.key = { image: image2, table };
        out = "keyed";
      }
      if (this.isFree()) {
        second.append(svgEl("feComposite", { in: out, in2: "map0_cover", operator: "in" }));
      }
      if (source) {
        this.pre = chain ? first : null;
        this.main = second;
        this.filterCss = "none";
        this.gl ??= new GlGlass({
          el: this.el,
          frame: () => this.glFrame(),
          // the source can't be read: the plain blur instead, until the source shows something else
          failed: () => {
            const el = this.glNow;
            if (el) {
              this.glFailed = { el, as: sourceIdentity(el) };
              warnOnce(el, `backdropSource can't be read (another origin: it needs CORS headers and crossorigin="anonymous"); the glass is a plain blur over`, el);
            }
            this.refresh();
          },
          fallback: () => this.options.variant === "identity" || this.amount() <= 0 ? "none" : this.cssBackdrop()
        }, source);
        this.gl.setSource(source);
        this.setBackdrop("none");
        return;
      }
      const defs2 = filterDefs();
      if (chain) {
        defs2.append(first, second);
        this.pre = first;
        this.main = second;
        this.filterCss = `url(#${first.id}) url(#${second.id})`;
      } else {
        defs2.append(first);
        this.main = first;
        this.filterCss = `url(#${first.id})`;
      }
      if (o.backdrop) this.filterCss = `${o.backdrop} ${this.filterCss}`;
      this.setBackdrop(this.amount() > 0 ? this.filterCss : "none");
    }
    /**
     * The colour matrix: saturation, brightness (baseBrightness, 6% as liquidglass's glass is, plus a button's hover) and
     * tint, after `colorMatrix` if there is one; with macOS's cap on brightness, the luma in alpha too (see build).
     */
    matrix() {
      const o = this.options;
      const gains = tintGains(o.tintStrength, o.tint ? tintRgb(o.tint) : void 0);
      const hover = this.hover && o.button && !this.pressed ? 0.2 : 0;
      let m = colorMatrix(o.saturation, (1 + o.brightness + hover) * (1 + o.baseBrightness) - 1, gains);
      let base = Array.isArray(o.colorMatrix) ? o.colorMatrix : null;
      const env = this.host.env(), gamut = env.wideGamut === false ? "srgb" : "p3";
      const active = MACOS_COLOUR_ACTIVE.regular[gamut], sizeOf = (lo, hi) => Math.min(Math.max((Math.min(this.w, this.h) - lo) / (hi - lo), 0), 1);
      if (base && o.bevelMode === 4 && this.w) {
        const small = base === MACOS_COLOUR.regular[gamut][1] ? MACOS_SMALL_DARK[gamut] : base === active[0] ? MACOS_SMALL_ACTIVE[gamut][0] : base === active[1] ? MACOS_SMALL_ACTIVE[gamut][1] : null;
        const t = base === active[0] ? sizeOf(64, 160) : sizeOf(64, 104), large = base;
        if (small) base = small.map((v, i) => v + (large[i] - v) * t);
      }
      if (base) {
        const row = (r) => [0, 1, 2, 3].map((j) => m[r * 5] * base[j] + m[r * 5 + 1] * base[4 + j] + m[r * 5 + 2] * base[8 + j] + (j === 3 ? m[r * 5 + 4] : 0));
        m = [0, 1, 2].flatMap((r) => {
          const [a, b2, c, d] = row(r);
          return [a, b2, c, 0, d];
        }).concat([0, 0, 0, 1, 0]);
      }
      const s = this.amount();
      const id = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
      const out = m.map((v, i) => id[i] + (v - id[i]) * s);
      if (this.capped()) {
        const L = [0.2126, 0.7152, 0.0722];
        for (const j of [0, 1, 2, 4]) out[15 + j] = 0.5 * (L[0] * out[j] + L[1] * out[5 + j] + L[2] * out[10 + j]) + (j === 4 ? 0.5 : 0);
        out[18] = 0;
      }
      return out.map((v) => +v.toFixed(4));
    }
    /** Whether the colour mixes the channels (so that it widens a fringe it comes after), rather than scaling each. */
    mixesColour() {
      const o = this.options;
      return o.saturation !== 0 || o.colorMatrix !== null || this.capped();
    }
    /** Whether macOS's blur fill applies (regular glass, bevelMode 4). */
    filled() {
      const o = this.options;
      return o.bevelMode === 4 && o.variant === "regular" && o.blurAmount > 0;
    }
    /**
     * macOS's shadow under regular glass in a focused window (its glass filter's inputShadow*): the glass's shape blurred
     * by σ, 8 px down, at an opacity, both growing with the shorter side from 64 to 160 px (σ 3.3 to 20, 0.011 to 0.114,
     * half as much again in the dark), as measured over white. None while the glass has a shadow of its own.
     */
    macShadow() {
      const o = this.options;
      if (o.bevelMode !== 4 || o.variant !== "regular" || this.host.env().active === false || o.shadowOpacity > 0 || !this.w) return "none";
      const t = Math.min(Math.max((Math.min(this.w, this.h) - 64) / 96, 0), 1);
      const sigma = 3.3 + 16.7 * t, alpha = (0.0114 + 0.1026 * t) * (this.host.env().dark ? 1.5 : 1) * o.opacity * this.amount();
      return alpha > 1e-3 ? `0 8px ${+(2 * sigma).toFixed(2)}px 0 rgb(0 0 0 / ${+alpha.toFixed(4)})` : "none";
    }
    /** macOS's cap on dark regular glass's luma: a little higher in a focused window. */
    maxLuma() {
      const t = Math.min(Math.max((Math.min(this.w, this.h) - 64) / 40, 0), 1);
      return macMaxLuma(Math.min(this.w, this.h)) + (this.host.env().active !== false ? 0.04 - 0.01 * t : 0);
    }
    /** Whether macOS's cap on dark regular glass's brightness applies. */
    capped() {
      const o = this.options;
      return o.bevelMode === 4 && o.variant === "regular" && this.host.env().dark;
    }
    /**
     * The cap's table: from 0.5 + luma / 2 (in alpha), or from the luma (`luma`), to the share of the colour kept, at the
     * current strength.
     */
    capTable(luma = false) {
      const cap = 1 + (this.maxLuma() - 1) * this.amount();
      return Array.from({ length: 33 }, (_, k) => {
        const l = luma ? k / 32 : 2 * (k / 32) - 1;
        return +(l <= cap ? 1 : cap / l).toFixed(4);
      }).join(" ");
    }
    /** The frost, σ px: blurAmount's, and for macOS's glass (bevelMode 4) sized by the element as macOS sizes it. */
    frost() {
      const o = this.options, sigma = blurSigma(o.blurAmount);
      if (o.bevelMode !== 4 || !this.w) return sigma;
      const s = Math.min(this.w, this.h), env = this.host.env();
      const focused = o.variant === "regular" && env.active !== false ? 0.25 + 0.5 * Math.min(Math.max((s - 64) / 96, 0), 1) : 1;
      return sigma * macFrost(s, o.variant === "clear", env.dark) * focused;
    }
    /**
     * The frost's blur set to σ px, as Chromium blurs. In WebKit two nodes: two blurs (optics.ts, oddBlurs), or where its
     * blur can't be as narrow as Chromium's, Chromium's Gaussian as a convolution across and one down (gaussianTaps); a
     * node is swapped for the other kind where σ crosses over. True if it changed.
     */
    frostTo(sigma) {
      const dpr = devicePixelRatio || 1, webkit = this.blurNodes.length > 1;
      const taps = webkit ? gaussianTaps(sigma * dpr) : null, sigmas = webkit ? oddBlurs(sigma, dpr) : [sigma];
      let changed2 = false;
      this.blurNodes = this.blurNodes.map((node, i) => {
        const tag = taps ? "feConvolveMatrix" : "feGaussianBlur";
        if (node.localName !== tag) {
          const next = svgEl(tag, { in: node.getAttribute("in"), edgeMode: node.getAttribute("edgeMode"), ...taps ? { bias: +engine().nudge.toFixed(6) } : {}, result: node.getAttribute("result") });
          node.replaceWith(next);
          node = next;
          changed2 = true;
        }
        const attrs2 = taps ? { order: i ? `1 ${taps.length}` : `${taps.length} 1`, kernelMatrix: taps.join(" ") } : { stdDeviation: sigmas[i].toFixed(2) };
        for (const [k, v] of Object.entries(attrs2)) {
          if (node.getAttribute(k) !== v) {
            node.setAttribute(k, v);
            changed2 = true;
          }
        }
        return node;
      });
      return changed2;
    }
    // ---------------------------------------------------------------- size, map and light
    /** The shape changed (a container's members moved): draw it again now. */
    reshape() {
      this.measure();
    }
    layout(now) {
      const { w, h } = this;
      if (!w || !h) return;
      const o = this.options;
      if (this.isFree()) {
        this.el.style.borderRadius = "0";
        this.el.style.setProperty("--lg-shadow", "none");
      } else if (!this.shape) {
        const [radii, own2] = this.cornerRadii();
        this.radii = radii;
        const radiusCss = own2 ? this.saved["border-radius"] : radii.map((r) => `${+r.toFixed(2)}px`).join(" ");
        if (this.el.style.borderRadius !== radiusCss) this.el.style.borderRadius = radiusCss;
        const deeper = this.pressed && o.press === "flatten" ? 1.2 : 1;
        const shadow = boxShadow(o.shadowOpacity * o.opacity * this.amount(), o.shadowSpread * deeper, o.shadowOffsetY), line = outlineShadow(o, this.amount());
        this.el.style.setProperty("--lg-shadow", [shadow, this.macShadow(), line].filter((v) => v !== "none").join(", ") || "none");
      }
      this.place();
      if (o.bevelMode === 4) {
        if (!this.bends) this.setBackdrop(o.variant === "identity" || this.amount() <= 0 ? "none" : this.cssBackdrop());
        const set = (node, k, v) => node && node.getAttribute(k) !== v ? (node.setAttribute(k, v), 1) : 0;
        if (+this.frostTo(this.frost() * this.amount()) + +this.applyColour()) this.changed();
        if (this.grewOutsets()) this.place();
      }
      clearTimeout(this.settleTimer);
      if (now || !this.mapKey) this.draw();
      else this.settleTimer = window.setTimeout(() => this.draw(), SETTLE);
    }
    /** Size the filters, and put the maps where they go: past the element by their margin. */
    place() {
      const { w, h } = this, m = this.margin, filters = [this.pre, this.main].filter((f2) => !!f2);
      for (const f2 of filters) setAttrs(f2, { x: 0, y: 0, width: w, height: h });
      if (this.surface) for (const image2 of this.surface.images) setAttrs(image2, { x: 0, y: 0, width: w, height: h });
      if (this.key) setAttrs(this.key.image, { x: 0, y: 0, width: w, height: h });
      if (!this.maps.length) return;
      const r = this.region.w ? this.region : { x: 0, y: 0, w, h };
      const rect = this.mapRect ?? { x: -m, y: -m, w: r.w + 2 * m, h: r.h + 2 * m };
      const left = Math.ceil(Math.max(m, -(r.x + rect.x)) - 1e-6), right = Math.ceil(Math.max(m, r.x + rect.x + rect.w - w) - 1e-6);
      for (const map of this.maps) for (const image2 of map.images) setAttrs(image2, { x: r.x + rect.x, y: r.y + rect.y, width: rect.w, height: rect.h });
      if (!engine().backdrop) {
        const dpr = devicePixelRatio || 1;
        for (const p of this.passes) if (p.image) setAttrs(p.image, { x: 0, y: 0, width: Math.ceil(w * dpr - 1e-6) / dpr, height: Math.ceil(h * dpr - 1e-6) / dpr });
        this.grewOutsets();
        const sigma = Math.max(this.blurNodes.length ? this.frost() : 1, this.filled() ? MAC_FILL_SIGMA : 0);
        const g = Math.ceil(Math.max(left, right, -(r.y + rect.y), r.y + rect.y + rect.h - h, this.outsets + 3 * sigma) - 1e-6), from = Math.max(g, this.wkOutsets);
        setAttrs(this.main, { x: -from, y: -from, width: w + from + g, height: h + from + g });
        this.mirror?.setSize(w, h, from, g);
        return;
      }
      if (this.options.bevelMode === 4) {
        const tail = Math.ceil(2 * Math.max(this.frost(), this.filled() ? MAC_FILL_SIGMA : 0));
        const s = Math.ceil(Math.max(left, -(r.y + rect.y), r.y + rect.y + rect.h - h, tail) - 1e-6);
        for (const f2 of filters) setAttrs(f2, { x: -s, y: -s, width: w + s + Math.ceil(Math.max(right, this.reach, tail) - 1e-6), height: h + 2 * s });
        return;
      }
      const e = Math.ceil(Math.max(left, right, -(r.y + rect.y), r.y + rect.y + rect.h - h, this.reach) - 1e-6);
      setAttrs(filters[0], { x: -e, y: -e, width: w + Math.max(right, this.reach) + e, height: h + 2 * e });
      if (!this.pre) return;
      const top = Math.ceil(Math.max(m, -(r.y + rect.y)) - 1e-6), bottom = Math.ceil(Math.max(m, r.y + rect.y + rect.h - h) - 1e-6);
      setAttrs(this.main, { x: -left, y: -top, width: w + left + Math.max(right, this.reach), height: h + top + bottom });
    }
    /**
     * In WebKit, its own outsets for the filter as it is now (outsets.ts), kept if they're the most yet: the region then
     * isn't moved again as the strength is tweened back. True if they grew (the region has to reach further).
     */
    grewOutsets() {
      if (!engine().outsets || !this.mirror || !this.main) return false;
      const o = webkitOutsets(this.main.children);
      if (o <= this.wkOutsets) return false;
      this.wkOutsets = o;
      return true;
    }
    /** The corner radii, and whether they're the element's own CSS ones (circular, in px). */
    cornerRadii() {
      const o = this.options;
      const { w, h } = this;
      if (o.shape === "capsule" || o.shape === "circle") return [clampRadii([1e9, 1e9, 1e9, 1e9], w, h), false];
      if (o.shape === "concentric") return [clampRadii(concentric(this.el), w, h), false];
      if (o.cornerRadius !== null) return [clampRadii([o.cornerRadius, o.cornerRadius, o.cornerRadius, o.cornerRadius], w, h), false];
      if (this.el.style.borderRadius !== this.saved["border-radius"]) this.el.style.borderRadius = this.saved["border-radius"];
      const cs = getComputedStyle(this.el);
      let own2 = true;
      const corner = (v) => {
        const parts = v.split(" ");
        if (parts.length > 1 || v.endsWith("%")) own2 = false;
        return Math.min(...parts.map((p) => p.endsWith("%") ? parseFloat(p) / 100 * Math.min(w, h) : parseFloat(p) || 0));
      };
      return [clampRadii([cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(corner), w, h), own2];
    }
    /** Resolves once the map and light asked for so far are on screen. */
    whenDrawn() {
      return Promise.all(this.drawing).then(() => void 0);
    }
    drawing = [];
    draw() {
      const applies = [];
      const o = this.options;
      const { w, h, radii } = this;
      const free = this.isFree();
      const field = this.shape ? this.shape.field(w, h) : free ? this.freeField(w, h) : roundedRect(w, h, radii);
      const moving = !!this.shape?.moving();
      const mac = o.bevelMode === 4 ? macLensSize(2 * field.shortHalf, o.variant === "clear", o.zRadius * (this.flat ? 0.8 : 1)) : void 0;
      const zR = Math.min(mac ? mac.height * MAC_LENS_REACH : o.zRadius * (this.flat ? 0.8 : 1), field.shortHalf);
      const region = this.shape?.bounds() ?? { x: 0, y: 0, w, h };
      const sub = region.x || region.y || region.w !== w || region.h !== h ? within(field, region) : field;
      if (this.bends && this.maps.length) {
        const scale = mapScale(region.w / Math.sqrt(this.shape?.detail() ?? 1), region.h, moving, o.bevelMode === 3);
        const grid = this.shape || free ? null : this.grid;
        const key = [w, h, ...radii, zR, o.bevelMode, +o.magnify, scale, mac?.amount ?? 0, mac?.height ?? 0].map((v) => Math.round(v * 400) / 400).join(":") + (this.shape ? `|${this.shape.key()}` : "") + (free ? `|${o.shape}|${o.path}|${o.pathBox}|${o.cornerRadius}` : "") + (grid ? `|${Object.values(grid).join(",")}` : "");
        if (key !== this.mapKey) {
          this.mapKey = key;
          const exact = !!this.mirror;
          const entries = this.maps.map(() => {
            const k = `${key}${this.gl ? "|gl" : exact ? "|exact" : ""}`;
            return mapCache.get(k) ?? remember(mapCache, k, (() => {
              const profile = free && o.shape === "path" ? roundedRect(w, h, [0, 0, 0, 0]) : sub;
              const m = tableMap(sub, { refraction: 1, bevel: zR, dome: o.bevelMode === 1, rim: o.bevelMode === 2, minify: o.bevelMode === 3, mac, magnify: o.magnify }, scale, moving ? 64 : 256, profile, grid);
              const gl = this.gl ? { pixels: { width: m.width, height: m.height, data: m.data }, tableX: m.tableX, tableY: m.tableY, bias: m.bias, rimPx: m.rimPx } : void 0;
              const urls = gl || exact ? [] : [0, 1, 2].slice(0, free ? 3 : 2).map((c) => greyDataURL(m, c));
              return { gl, urls, pixels: exact ? m : void 0, rimPx: m.rimPx, margin: m.margin, rect: m.rect, grid: m.grid, tables: { ...encodeTables(m.tableX, m.tableY, m.bias), cover: m.tableB.join(" ") } };
            })());
          });
          const maps = this.maps;
          applies.push(Promise.all(entries.flatMap((e) => e.urls.map(predecode))).then(() => () => {
            if (this.mapKey !== key || this.maps !== maps) return;
            this.glMap = entries[0].gl ?? null;
            entries.forEach((e, i) => {
              if (e.urls.length) maps[i].images.forEach((image2, c) => image2.setAttribute("href", e.urls[c]));
              const tables = maps[i].tables;
              if (tables) {
                tables[0].children[0].setAttribute("tableValues", e.tables.across);
                for (const f2 of tables[1].children) f2.setAttribute("tableValues", e.tables.down);
              }
              maps[i].cover?.children[0].setAttribute("tableValues", e.tables.cover);
              maps[i].rimPx = e.rimPx;
              maps[i].zero = zeroResidual(e.tables.across);
              maps[i].source = e.pixels ? { pixels: e.pixels, across: tableBytes(e.tables.across), down: tableBytes(e.tables.down), cover: free ? tableBytes(e.tables.cover, false) : null } : null;
            });
            this.margin = entries[0].margin;
            this.mapRect = entries[0].rect;
            this.mapGrid = entries[0].grid;
            this.region = region;
            this.place();
            this.applyStrength();
          }));
        }
      }
      applies.push(this.shape ? this.drawFieldLight(field, zR, moving, region) : free ? this.drawFreeLight(field, zR) : this.drawLight(zR));
      if (this.keyed() && (this.key || this.gl)) applies.push(this.drawKeyLight(field));
      this.drawing = [Promise.all(applies).then((fns) => fns.forEach((f2) => f2?.()))];
    }
    /**
     * A free shape's light and shadow, as one image stretched over the element and past it (border-image-outset), so
     * the shadow can fall outside the box. Painted once, like a rounded rectangle's.
     */
    drawFreeLight(field, zR) {
      const o = this.options;
      const scale = Math.min(2, Math.ceil(devicePixelRatio || 1));
      const fill = o.fill ? parseColour(o.fill, o.opacity) : null;
      const pad = o.shadowOpacity > 0 ? Math.ceil(Math.max(o.shadowSpread, 1) * 3 + Math.abs(o.shadowOffsetY)) + 2 : 2;
      const key = `free|${this.mapKey}|${field.w}x${field.h}|${zR}|${o.fresnel}|${o.edgeHighlight}|${o.specular}|${o.shadowOpacity}|${o.shadowSpread}|${o.shadowOffsetY}|${o.opacity}|${scale}|${fill}|${o.shape}|${o.path}|${o.cornerRadius}`;
      if (key === this.lightKey) return Promise.resolve(() => this.applyLight());
      this.lightKey = key;
      const img = fieldLight(
        field,
        zR,
        { fresnel: o.fresnel, edge: o.edgeHighlight, specular: o.specular },
        { opacity: o.shadowOpacity * o.opacity, spread: o.shadowSpread, offsetY: o.shadowOffsetY },
        scale,
        pad,
        fill
      );
      const out = img.shadow.data;
      for (let i = 0; i < out.length; i += 4) {
        const la = img.light.data[i + 3] / 255 * (o.opacity < 1 ? o.opacity : 1), sa = out[i + 3] / 255;
        const a = la + sa * (1 - la);
        if (a <= 0) continue;
        for (let c = 0; c < 3; c++) out[i + c] = Math.round(img.light.data[i + c] * la / a);
        out[i + 3] = Math.round(a * 255);
      }
      const url = toDataURL(img.shadow);
      const empty = emptyImage(img.shadow.width, img.shadow.height);
      return predecode(url).then(() => () => {
        if (this.lightKey !== key) return;
        this.lightUrl = { url, empty, free: pad };
        this.applyLight();
      });
    }
    /**
     * A shape's light, shadow and coverage, as images on the element (and its shadow layer), over the part of the box
     * the shape is in and its shadow's reach (positioned there; the rest has no glass). While the shape moves, at half
     * the resolution.
     */
    drawFieldLight(field, zR, moving, region) {
      const o = this.options, shape = this.shape;
      const scale = moving ? 0.35 : Math.min(2, Math.ceil(devicePixelRatio || 1));
      const fill = o.fill ? parseColour(o.fill, o.opacity) : null;
      const key = `${shape.key()}|${zR}|${o.fresnel}|${o.edgeHighlight}|${o.specular}|${o.shadowOpacity}|${o.shadowSpread}|${o.shadowOffsetY}|${o.opacity}|${scale}|${fill}`;
      if (key === this.lightKey) return Promise.resolve(() => this.applyLight());
      this.lightKey = key;
      const reach = o.shadowOpacity > 0 ? Math.ceil(Math.max(o.shadowSpread, 1) * 3 + Math.abs(o.shadowOffsetY)) + 2 : 2;
      const x0 = Math.max(Math.floor(region.x - reach), 0), y0 = Math.max(Math.floor(region.y - reach), 0);
      const x1 = Math.min(Math.ceil(region.x + region.w + reach), field.w), y1 = Math.min(Math.ceil(region.y + region.h + reach), field.h);
      const box = { x: x0, y: y0, w: Math.max(x1 - x0, 1), h: Math.max(y1 - y0, 1) };
      const img = fieldLight(
        within(field, box),
        zR,
        { fresnel: o.fresnel, edge: o.edgeHighlight, specular: o.specular },
        { opacity: o.shadowOpacity * o.opacity, spread: o.shadowSpread, offsetY: o.shadowOffsetY },
        scale,
        0,
        fill
      );
      if (o.opacity < 1) for (let i = 3; i < img.light.data.length; i += 4) img.light.data[i] *= o.opacity;
      const urls = [img.light, img.shadow, img.mask].map(toDataURL);
      const empty = emptyImage(img.light.width, img.light.height);
      return Promise.all(urls.map(predecode)).then(() => () => {
        if (this.lightKey !== key) return;
        this.lightUrl = { url: urls[0], shadow: urls[1], mask: urls[2], empty, field: true, box };
        this.applyLight();
      });
    }
    drawLight(zR) {
      const o = this.options;
      const { w, h, radii } = this;
      const shortHalf = Math.min(w, h) / 2;
      const scale = Math.min(2, Math.ceil(devicePixelRatio || 1));
      const lighting = { fresnel: o.fresnel, edge: o.edgeHighlight, specular: o.specular };
      const fill = o.fill ? parseColour(o.fill, o.opacity) : null;
      const key = [...radii, zR, shortHalf, lighting.fresnel, lighting.edge, lighting.specular, scale, o.opacity, o.variant === "identity" ? 1 : 0].map((v) => Math.round(v * 4) / 4).join(":") + `|${fill}`;
      if (key === this.lightKey) return Promise.resolve(() => this.applyLight());
      this.lightKey = key;
      let hit = lightCache.get(key);
      if (hit === void 0) {
        const img = o.variant === "identity" ? null : lightImage(radii, zR, shortHalf, lighting, scale, fill);
        if (img && o.opacity < 1) for (let i = 3; i < img.data.length; i += 4) img.data[i] *= o.opacity;
        hit = remember(lightCache, key, img ? { url: toDataURL(img), empty: emptyImage(img.width, img.height), slice: img.slice, edge: img.edge } : null);
      }
      const light = hit;
      const apply = () => {
        if (this.lightKey !== key) return;
        this.lightUrl = light;
        this.applyLight();
      };
      return light ? predecode(light.url).then(() => apply) : Promise.resolve(apply);
    }
    /**
     * The light at the current strength: the image cross-faded with a transparent one of the same size (so a 9-slice
     * still lines up), which is only a change of style, every frame if need be.
     */
    applyLight() {
      const light = this.lightUrl, s = this.amount();
      const image2 = (url, empty) => s >= 1 ? `url(${url})` : `-webkit-cross-fade(url(${empty}), url(${url}), ${+(s * 100).toFixed(2)}%)`;
      if (light?.field) {
        const b = light.box, at = `${b.x}px ${b.y}px`, size = `${b.w}px ${b.h}px`;
        for (const [el, url] of [[this.paint, light.url], [this.shape.shadowEl, light.shadow]]) {
          Object.assign(el.style, { backgroundImage: image2(url, light.empty), backgroundPosition: at, backgroundSize: size, backgroundRepeat: "no-repeat" });
        }
        Object.assign(this.el.style, { maskImage: `url(${light.mask})`, maskPosition: at, maskSize: size, maskRepeat: "no-repeat" });
        return;
      }
      if (!light) {
        this.paint.style.setProperty("border-image", this.layer ? "" : this.saved["border-image"] || "");
        return;
      }
      if (this.layer || getComputedStyle(this.el).borderTopStyle === "none") {
        this.paint.style.setProperty("border-style", "solid");
        this.paint.style.setProperty("border-width", "0");
      }
      this.paint.style.setProperty("border-image", light.free !== void 0 ? `${image2(light.url, light.empty)} 0 fill / 0 / ${light.free}px stretch` : `${image2(light.url, light.empty)} ${light.slice} fill / ${light.edge}px`);
    }
    // ---------------------------------------------------------------- strength, hover, press, drag
    applyStrength() {
      this.changed();
      const full = Math.max(this.bulge, 1) * this.options.refraction, k = full * this.amount() * Math.min(this.bulge, 1);
      const shares = this.shares(full), fringe = this.passes.length > 1;
      let most2 = 0, outsets = 0;
      const chromium2 = [];
      for (const { node, source, channel, map } of this.passes) {
        const { x, y } = shares[channel], share = channel === 0 ? Math.max(x, y / 2) : x;
        const down = channel !== 1 && fringe ? share ? y / share : 1 : 1;
        if (channel !== 1 && this.fringeMaps.length) this.fringeMaps[channel / 2].setAttribute("values", downScale(down));
        const rim = 4 * (this.maps[map]?.rimPx ?? 0) * share, scale = +(rim * k).toFixed(3);
        const zero = this.maps[map]?.zero ?? { x: 0, y: 0 };
        const dx = +(scale * (0.25 + zero.x)).toFixed(3), dy = +(scale * zero.y).toFixed(3);
        chromium2.push({ scale, dx, dy, down });
        if (source) {
          node.setAttribute("scale", String(scale));
          const at = engine().backdrop ? (v) => v : (v) => Math.round(v * devicePixelRatio) / devicePixelRatio;
          source.setAttribute("dx", String(at(dx)));
          source.setAttribute("dy", String(at(dy)));
        }
        most2 = Math.max(most2, Math.abs(rim * full) / 2);
        outsets += Math.abs(rim * full) / 4 * Math.max(1, down) + 2;
      }
      if (this.mirror) this.bendExactly(chromium2);
      const reach = Math.ceil((most2 + 1) / 4) * 4;
      outsets = Math.ceil(outsets / 4) * 4;
      if (reach > this.reach || outsets > this.outsets || this.grewOutsets()) {
        this.reach = Math.max(reach, this.reach);
        this.outsets = Math.max(outsets, this.outsets);
        this.place();
      }
    }
    /**
     * Bending a copy of the page, each pass reads a map of its own, which says where each of the element's device pixels
     * reads: where Chromium's pass reads (reads.ts). A map is worked out for the scales it's drawn for, so while they
     * change (a tween of the strength) the last maps are read at scales changed as theirs have (now and then a pixel off),
     * and new ones are drawn once the scales have held for SETTLE ms.
     */
    bendExactly(chromium2) {
      if (!this.maps[0]?.source || !this.passes.length) return;
      const sized = `${this.mapKey}|${this.w}|${this.h}|${devicePixelRatio || 1}`;
      const key = `${sized}|${chromium2.map((p) => [p.scale, p.dx, p.dy, p.down].join(",")).join(";")}`;
      if (key === this.exactKey) return;
      this.exactKey = key;
      clearTimeout(this.exactTimer);
      const shown = this.exactShown, dpr = devicePixelRatio || 1;
      if (!shown || shown.sized !== sized || shown.passes.some((p) => !p.scale)) return this.drawExactly(key, chromium2);
      this.passes.forEach((p, i) => {
        const k = chromium2[i].scale / (shown.passes[i].scale || 1), scale = String(+(shown.scales[i] * k / dpr).toFixed(4));
        p.node.setAttribute("scale", scale);
        for (const t of p.tiles) {
          setAttrs(t.offset, { dx: -Math.round(t.dx * k) / dpr, dy: -Math.round(t.dy * k) / dpr });
          t.node.setAttribute("scale", scale);
        }
      });
      this.exactTimer = window.setTimeout(() => this.drawExactly(key, chromium2), SETTLE);
    }
    /**
     * A pass's map read in its tiles (reads.ts, exactMap): each tile a displacement of its own, cut to its part of the
     * element, of the source moved by the tile's middle shift (cut to as far as the tile reads), and the tiles merged in
     * the pass's place. One tile about no shift is the pass's own displacement.
     */
    tile(p, tiles2, scale, dpr) {
      const s = String(+(scale / dpr).toFixed(4)), result = p.node.getAttribute("result");
      const old = p.tiles;
      if (tiles2.length === 1 && !tiles2[0].dx && !tiles2[0].dy) {
        if (p.merge) p.merge.replaceWith(p.node);
        p.merge = null;
      } else {
        const reach = scale / 2 / dpr;
        p.tiles = tiles2.map((t, k) => {
          const rect = { x: t.x / dpr, y: t.y / dpr, width: t.w / dpr, height: t.h / dpr };
          const offset = svgEl("feOffset", { in: p.node.getAttribute("in"), dx: -t.dx / dpr, dy: -t.dy / dpr, x: rect.x - reach, y: rect.y - reach, width: rect.width + 2 * reach, height: rect.height + 2 * reach, result: `${result}t${k}in` });
          const node = svgEl("feDisplacementMap", { in: `${result}t${k}in`, in2: p.node.getAttribute("in2"), xChannelSelector: "G", yChannelSelector: "R", scale: s, ...rect, result: `${result}t${k}` });
          return { offset, node, dx: t.dx, dy: t.dy };
        });
        const merge = svgEl("feMerge", { result }, ...p.tiles.map((_, k) => svgEl("feMergeNode", { in: `${result}t${k}` })));
        (p.merge ?? p.node).replaceWith(...p.tiles.flatMap((t) => [t.offset, t.node]), merge);
        p.merge = merge;
      }
      if (!p.merge) p.tiles = [];
      for (const t of old) {
        t.offset.remove();
        t.node.remove();
      }
      p.node.setAttribute("scale", s);
    }
    drawExactly(key, chromium2) {
      const source = this.maps[0]?.source;
      if (!source) return;
      const { w, h } = this, dpr = devicePixelRatio || 1, sized = `${this.mapKey}|${w}|${h}|${dpr}`;
      if (this.greys?.key !== sized) {
        const r = this.region.w ? this.region : { x: 0, y: 0, w, h }, m = this.margin;
        const rect = this.mapRect ?? { x: -m, y: -m, w: r.w + 2 * m, h: r.h + 2 * m };
        const greys = stretchMap(source.pixels, { x: r.x + rect.x, y: r.y + rect.y, w: rect.w, h: rect.h }, w, h, dpr, !!source.cover);
        if (greys.cover && source.cover) for (let p = 0; p < greys.cover.length; p++) greys.cover[p] = source.cover[greys.cover[p]];
        this.greys = { key: sized, greys };
      }
      const g = this.greys.greys, read = engine().read;
      let drawn = exactCache.get(key);
      if (!drawn) {
        drawn = chromium2.map((p) => {
          const made = exactMap(chromiumShifts(g, source.across, source.down, p, dpr), g.width, g.height, read, g.cover, engine().cuts);
          return { url: toDataURL(made.pixels), scale: made.scale, tiles: made.tiles };
        });
        if (exactCache.size >= 16) exactCache.delete(exactCache.keys().next().value);
        exactCache.set(key, drawn);
      }
      const passes = this.passes, maps = drawn;
      void Promise.all(maps.map((d) => predecode(d.url))).then(() => {
        if (this.exactKey !== key || this.passes !== passes) return;
        passes.forEach((p, i) => {
          p.image?.setAttribute("href", maps[i].url);
          this.tile(p, maps[i].tiles, maps[i].scale, dpr);
        });
        this.exactShown = { sized, passes: chromium2, scales: maps.map((d) => d.scale) };
        if (this.grewOutsets()) this.place();
      });
    }
    /** The key light's image for the shape, at a pixel per device pixel (it's measured in them), and where it goes. */
    drawKeyLight(field) {
      const scale = Math.max(1, devicePixelRatio || 1), o = this.options;
      const key = [field.w, field.h, scale, this.shape?.key() ?? "", o.shape, o.path, o.cornerRadius, ...this.radii ?? []].join("|");
      if (key === this.keyKey) return Promise.resolve(() => {
      });
      const entry = keyCache.get(key) ?? remember(keyCache, key, (() => {
        const pixels = keyLightImage(field, scale);
        return { pixels, url: this.gl ? "" : toDataURL(pixels) };
      })());
      const ready = entry.url ? predecode(entry.url) : Promise.resolve();
      return ready.then(() => () => {
        this.keyKey = key;
        this.keyPixels = entry.pixels;
        this.key?.image.setAttribute("href", entry.url || toDataURL(entry.pixels));
        this.changed();
      });
    }
    /**
     * Red's, green's and blue's shares of the lens's shift, across and down: 1, and with fringing macOS's (fringeShares):
     * Δ px further or short at the rim, falling off inward as the shift does.
     */
    shares(full) {
      return fringeShares(this.passes.length === 3 ? this.options.chromAberration : 0, this.maps[0]?.rimPx ?? 0, full);
    }
    tweenBulge(to) {
      cancelAnimationFrame(this.tween);
      if (this.host.env().reduceMotion) {
        this.bulge = to;
        this.applyStrength();
        return;
      }
      const from = this.bulge, t0 = performance.now(), ms = 180;
      const step = (now) => {
        const p = Math.min((now - t0) / ms, 1);
        this.bulge = from + (to - from) * (1 - (1 - p) ** 3);
        this.applyStrength();
        if (p < 1) this.tween = requestAnimationFrame(step);
      };
      this.tween = requestAnimationFrame(step);
    }
    setPressed(down) {
      if (this.pressed === down) return;
      this.pressed = down;
      const o = this.options;
      if (o.press === "bulge") this.tweenBulge(down ? 1 + o.pressBulge : 1);
      if (o.press === "flatten") {
        this.flat = down;
        this.layout(true);
      }
      if (o.interactive) {
        this.el.style.setProperty("scale", down && !this.host.env().reduceMotion ? "1.04" : this.saved.scale || "");
        this.el.style.setProperty("--lg-glow", down ? "0.35" : this.hover ? "0.12" : "0");
      }
      this.recolour();
    }
    recolour() {
      this.applyColour();
      this.changed();
    }
    /**
     * The colour matrix, and the cap's table: from the luma in alpha, or bending a copy of the page from the luma's grey
     * (its own matrix: the alpha row's, twice over, less 1). True if any changed.
     */
    applyColour() {
      let changed2 = false;
      const set = (node, k, v) => {
        if (node && node.getAttribute(k) !== v) {
          node.setAttribute(k, v);
          changed2 = true;
        }
      };
      const m = this.matrix();
      if (this.luma) {
        const row = [2 * m[15], 2 * m[16], 2 * m[17], 0, 2 * m[19] - 1].map((v) => +v.toFixed(4));
        set(this.colour, "values", [...m.slice(0, 15), 0, 0, 0, 1, 0].join(" "));
        set(this.luma, "values", [...row, ...row, ...row, 0, 0, 0, 1, 0].join(" "));
        const table = this.capTable(true);
        this.capNode?.childNodes.forEach((f2) => set(f2, "tableValues", table));
      } else {
        set(this.colour, "values", m.join(" "));
        set(this.capNode?.firstElementChild, "tableValues", this.capTable());
      }
      return changed2;
    }
    bindPointer() {
      for (const f2 of this.off) f2();
      this.off = [];
      const el = this.el, o = this.options;
      const on = (t, type, fn) => {
        t.addEventListener(type, fn);
        this.off.push(() => t.removeEventListener(type, fn));
      };
      el.toggleAttribute("data-lg-pressable", o.button || o.interactive);
      el.toggleAttribute("data-lg-interactive", o.interactive);
      el.toggleAttribute("data-lg-floating", o.floating);
      if (o.button || o.interactive || o.press !== null && o.press !== "none") {
        const target = o.button || o.interactive ? el : el.closest('button, label, [role="button"], [role="slider"], [role="switch"]') ?? el;
        on(target, "pointerenter", () => {
          this.hover = true;
          if (o.interactive) el.style.setProperty("--lg-glow", "0.12");
          this.recolour();
        });
        on(target, "pointerleave", () => {
          this.hover = false;
          el.style.removeProperty("--lg-glow");
          this.setPressed(false);
          this.recolour();
        });
        on(target, "pointerdown", (e) => {
          if (e.button === 0) this.setPressed(true);
        });
        on(window, "pointerup", () => this.setPressed(false));
        on(window, "pointercancel", () => this.setPressed(false));
        on(target, "keydown", (e) => {
          if (e.key === " " || e.key === "Enter") this.setPressed(true);
        });
        on(target, "keyup", () => this.setPressed(false));
      }
      if (o.interactive) {
        on(el, "pointermove", (e) => {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--lg-x", `${((e.clientX - r.left) / r.width * 100).toFixed(1)}%`);
          el.style.setProperty("--lg-y", `${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`);
        });
      }
      if (o.floating) {
        let start2 = null;
        let last = { x: 0, y: 0, t: 0 }, vx = 0, vy = 0;
        const stretch = (sx, sy) => {
          if (o.elasticity <= 0 || this.host.env().reduceMotion) return;
          el.style.setProperty("scale", `${sx.toFixed(3)} ${sy.toFixed(3)}`);
        };
        on(el, "pointerdown", (e) => {
          if (e.button !== 0) return;
          const [tx = 0, ty = 0] = (el.style.translate || "0px 0px").split(" ").map((v) => parseFloat(v) || 0);
          start2 = { x: e.clientX, y: e.clientY, tx, ty, id: e.pointerId };
          last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
          vx = vy = 0;
          el.setPointerCapture(e.pointerId);
          el.toggleAttribute("data-lg-dragging", true);
          el.style.setProperty("transition", "none");
        });
        on(el, "pointermove", (e) => {
          if (!start2 || e.pointerId !== start2.id) return;
          el.style.translate = `${start2.tx + e.clientX - start2.x}px ${start2.ty + e.clientY - start2.y}px`;
          const dt = Math.max(e.timeStamp - last.t, 1);
          vx = vx * 0.7 + (e.clientX - last.x) / dt * 0.3;
          vy = vy * 0.7 + (e.clientY - last.y) / dt * 0.3;
          last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
          const k = o.elasticity * 0.25, ax = Math.min(Math.abs(vx) * k, 0.35), ay = Math.min(Math.abs(vy) * k, 0.35);
          stretch((1 + ax) / (1 + ay * 0.5), (1 + ay) / (1 + ax * 0.5));
        });
        const end = (e) => {
          if (!start2 || e.pointerId !== start2.id) return;
          start2 = null;
          el.toggleAttribute("data-lg-dragging", false);
          if (o.elasticity > 0) {
            el.style.setProperty("transition", "scale 0.45s cubic-bezier(0.3, 1.8, 0.5, 1)");
            el.style.setProperty("scale", this.saved.scale || "1");
            setTimeout(() => {
              if (!start2) el.style.setProperty("transition", this.saved.transition || "");
            }, 480);
          } else el.style.setProperty("transition", this.saved.transition || "");
          el.dispatchEvent(new CustomEvent("glassmove", { bubbles: true }));
        };
        on(el, "pointerup", end);
        on(el, "pointercancel", end);
      }
    }
    destroy() {
      this.unwatch?.();
      this.unwatch = null;
      this.gl?.destroy();
      this.gl = null;
      this.mirror?.destroy();
      this.mirror = null;
      this.setNested(false);
      clearTimeout(this.settleTimer);
      cancelAnimationFrame(this.tween);
      cancelAnimationFrame(this.following);
      this.unlisten();
      for (const f2 of this.off) f2();
      this.pre?.remove();
      this.main?.remove();
      for (const [p, v] of Object.entries(this.saved)) {
        if (v) this.el.style.setProperty(p, v);
        else this.el.style.removeProperty(p);
      }
      for (const p of ["--lg-shadow", "--lg-x", "--lg-y", "--lg-glow"]) this.el.style.removeProperty(p);
      delete this.el.dataset.liquidGlass;
      for (const a of ["data-lg-pressable", "data-lg-interactive", "data-lg-floating", "data-lg-dragging"]) this.el.removeAttribute(a);
    }
  };
  var paths = /* @__PURE__ */ new Map();
  function pathField(d, box, w, h) {
    const k = `${d}|${box}|${Math.round(w)}x${Math.round(h)}`;
    const hit = paths.get(k);
    if (hit) return hit;
    const scale = Math.min(2, Math.sqrt(16e4 / (w * h)));
    const gw = Math.max(2, Math.ceil(w * scale)), gh = Math.max(2, Math.ceil(h * scale));
    const cv = document.createElement("canvas");
    cv.width = gw;
    cv.height = gh;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    const [bx, by, bw, bh] = box ? box.trim().split(/[\s,]+/).map(Number) : [0, 0, w, h];
    ctx.scale(scale * w / bw, scale * h / bh);
    ctx.translate(-bx, -by);
    ctx.fill(new Path2D(d));
    const alpha = ctx.getImageData(0, 0, gw, gh).data;
    const mask = new Uint8Array(gw * gh);
    for (let i = 0; i < mask.length; i++) mask[i] = alpha[i * 4 + 3] > 127 ? 1 : 0;
    return remember(paths, k, gridField(w, h, signedDistance(mask, gw, gh), gw, gh, scale));
  }
  var empties = /* @__PURE__ */ new Map();
  function emptyImage(w, h) {
    const k = `${w}x${h}`;
    return empties.get(k) ?? remember(empties, k, toDataURL({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }));
  }
  function within(f2, r) {
    return {
      w: r.w,
      h: r.h,
      shortHalf: f2.shortHalf,
      sdf: (x, y) => f2.sdf(x + r.x, y + r.y),
      pull: (x, y) => f2.pull(x + r.x, y + r.y),
      toward: (x, y) => f2.toward(x + r.x, y + r.y),
      probe: (axis, d) => {
        const [x, y] = f2.probe(axis, d);
        return [x - r.x, y - r.y];
      }
    };
  }
  function parseColour(colour, opacity = 1) {
    const key = `${colour}|${opacity}`;
    const hit = colours.get(key);
    if (hit) return hit;
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return remember(colours, key, [r, g, b, a / 255 * opacity]);
  }
  var colours = /* @__PURE__ */ new Map();
  function tintRgb(colour) {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillStyle = colour;
    const parsed = String(ctx.fillStyle);
    let rgb;
    const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(parsed);
    if (hex) rgb = [hex[1], hex[2], hex[3]].map((x) => parseInt(x, 16) / 255);
    else {
      const fn = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(parsed);
      rgb = fn ? [+fn[1] / 255, +fn[2] / 255, +fn[3] / 255] : [1, 1, 1];
    }
    const luma = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2] || 1;
    return rgb.map((c) => c / luma);
  }
  function concentric(el) {
    let p = el.parentElement;
    while (p && p !== document.body) {
      if (p.dataset.liquidGlass || parseFloat(getComputedStyle(p).borderTopLeftRadius) > 0) break;
      p = p.parentElement;
    }
    if (!p || p === document.body) return [8, 8, 8, 8];
    const a = el.getBoundingClientRect(), b = p.getBoundingClientRect();
    const cs = getComputedStyle(p);
    const R = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => parseFloat(v) || 0);
    const l = a.left - b.left, t = a.top - b.top, r = b.right - a.right, btm = b.bottom - a.bottom;
    return [R[0] - Math.max(l, t), R[1] - Math.max(r, t), R[2] - Math.max(r, btm), R[3] - Math.max(l, btm)].map((v) => Math.max(v, 4));
  }

  // src/container.ts
  var layerCss = "position:absolute;pointer-events:none;z-index:-1;margin:0;padding:0;border:0;";
  var GlassContainer = class {
    el;
    options;
    lens;
    glassLayer;
    shadowLayer;
    members = [];
    key = "";
    pad;
    movingUntil = 0;
    running = 0;
    sizes;
    tree;
    saved = {};
    stopEvents;
    constructor(el, options, host2) {
      this.el = el;
      this.options = options;
      el.dataset.glassContainer ??= String(options.spacing ?? 16);
      for (const p of ["position", "isolation"]) this.saved[p] = el.style.getPropertyValue(p);
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      el.style.isolation = "isolate";
      const o = { ...options };
      this.pad = Math.ceil(Math.max(o.shadowSpread ?? 10, 1) * 3 + Math.abs(o.shadowOffsetY ?? 1)) + 2;
      this.shadowLayer = document.createElement("div");
      this.glassLayer = document.createElement("div");
      for (const layer of [this.shadowLayer, this.glassLayer]) {
        layer.setAttribute("aria-hidden", "true");
        layer.dataset.lgLayer = layer === this.glassLayer ? "glass" : "shadow";
        layer.style.cssText = `${layerCss}background-size:100% 100%;mask-size:100% 100%;`;
      }
      el.prepend(this.shadowLayer, this.glassLayer);
      this.measure();
      const self = this;
      this.lens = new Lens(this.glassLayer, { ...options, shadowOpacity: options.shadowOpacity ?? 0.3 }, host2, {
        field: (w, h) => union(w, h, self.members.map((m) => ({ ...m, x: m.x + self.pad, y: m.y + self.pad })), self.spacing()),
        key: () => self.key,
        shadowEl: this.shadowLayer,
        get pad() {
          return self.pad;
        },
        moving: () => performance.now() < self.movingUntil,
        // the members and room for the bevel's edge around them
        bounds: () => {
          if (!self.members.length) return { x: 0, y: 0, w: 1, h: 1 };
          const m = self.spacing() + 4;
          const x0 = Math.min(...self.members.map((b) => b.x)) - m, y0 = Math.min(...self.members.map((b) => b.y)) - m;
          const x1 = Math.max(...self.members.map((b) => b.x + b.w)) + m, y1 = Math.max(...self.members.map((b) => b.y + b.h)) + m;
          return { x: Math.max(x0 + self.pad, 0), y: Math.max(y0 + self.pad, 0), w: x1 - x0, h: y1 - y0 };
        },
        detail: () => Math.max(self.members.length, 1)
      });
      this.sizes = new ResizeObserver(() => this.update());
      this.sizes.observe(el);
      this.tree = new MutationObserver((records) => {
        if (records.some((r) => r.target !== this.glassLayer && r.target !== this.shadowLayer)) this.update();
      });
      this.tree.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "data-glass", "data-glass-member"] });
      const start2 = (e) => {
        if (e.target instanceof HTMLElement && this.isMember(e.target)) this.animate(1e4);
      };
      const end = () => {
        if (!this.el.getAnimations({ subtree: true }).some((a) => a.playState === "running")) this.animate(150);
      };
      for (const t of ["transitionrun", "animationstart"]) el.addEventListener(t, start2);
      for (const t of ["transitionend", "transitioncancel", "animationend", "animationcancel"]) el.addEventListener(t, end);
      this.stopEvents = () => {
        for (const t of ["transitionrun", "animationstart"]) el.removeEventListener(t, start2);
        for (const t of ["transitionend", "transitioncancel", "animationend", "animationcancel"]) el.removeEventListener(t, end);
      };
      this.update();
    }
    spacing() {
      return Number(this.el.dataset.glassContainer) || this.options.spacing || 16;
    }
    isMember(n) {
      return n !== this.glassLayer && n !== this.shadowLayer && n.matches(this.options.members ?? "[data-glass], [data-glass-member]") && n.closest("[data-glass-container]") === this.el;
    }
    /** Measure the members (their transformed boxes, so moving ones count) and lay the layers over the container. */
    measure() {
      const box = this.el.getBoundingClientRect();
      const sel = this.options.members ?? "[data-glass], [data-glass-member]";
      const found = [...this.el.querySelectorAll(sel)].filter((n) => this.isMember(n));
      this.members = found.map((n) => {
        const r = n.getBoundingClientRect();
        const cs = getComputedStyle(n);
        const shape = n.dataset.glassShape;
        const radius = (v) => v.endsWith("%") ? parseFloat(v) / 100 * Math.min(r.width, r.height) : parseFloat(v) || 0;
        const radii = shape === "capsule" || shape === "circle" ? [1e9, 1e9, 1e9, 1e9] : [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => radius(v.split(" ")[0]));
        return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height, radii: clampRadii(radii, r.width, r.height) };
      });
      const w = this.el.clientWidth || box.width, h = this.el.clientHeight || box.height;
      const bl = this.el.clientLeft, bt = this.el.clientTop;
      for (const m of this.members) {
        m.x -= bl;
        m.y -= bt;
      }
      for (const layer of [this.shadowLayer, this.glassLayer]) {
        Object.assign(layer.style, { left: `${-this.pad}px`, top: `${-this.pad}px`, width: `${w + 2 * this.pad}px`, height: `${h + 2 * this.pad}px` });
      }
      this.key = this.members.map((m) => [m.x, m.y, m.w, m.h, ...m.radii].map((v) => Math.round(v * 2) / 2).join(",")).join(";") + `|${this.spacing()}`;
    }
    drawn = "";
    pending = false;
    settle = 0;
    /**
     * Measure the members again and redraw the glass if they moved. One redraw at a time: while one is being decoded,
     * the next waits, and then draws the latest shape (so a fast drag skips shapes rather than queueing them).
     */
    update() {
      this.measure();
      if (!this.lens || this.key === this.drawn) return;
      if (this.drawn) {
        this.movingUntil = Math.max(this.movingUntil, performance.now() + 200);
        clearTimeout(this.settle);
        this.settle = window.setTimeout(() => {
          this.drawn = "";
          this.update();
        }, 220);
      }
      if (this.pending) return;
      this.drawn = this.key;
      this.pending = true;
      this.lens.reshape();
      this.lens.whenDrawn().finally(() => {
        this.pending = false;
        if (this.key !== this.drawn) this.update();
      });
    }
    /** Follow the members every frame for `ms` (while they move in ways the container can't see coming). */
    animate(ms = 400) {
      this.movingUntil = Math.max(this.movingUntil, performance.now() + ms);
      if (this.running) return;
      const tick2 = () => {
        this.update();
        if (performance.now() < this.movingUntil) this.running = requestAnimationFrame(tick2);
        else {
          this.running = 0;
          this.drawn = "";
          this.update();
        }
      };
      this.running = requestAnimationFrame(tick2);
    }
    /** Change the glass's options (spacing too). */
    set(options) {
      Object.assign(this.options, options);
      if (options.spacing !== void 0) this.el.dataset.glassContainer = String(options.spacing);
      this.lens.refresh(options);
      this.drawn = "";
      this.update();
    }
    destroy() {
      cancelAnimationFrame(this.running);
      clearTimeout(this.settle);
      this.sizes.disconnect();
      this.tree.disconnect();
      this.stopEvents();
      this.lens.destroy();
      this.glassLayer.remove();
      this.shadowLayer.remove();
      for (const [p, v] of Object.entries(this.saved)) {
        if (v) this.el.style.setProperty(p, v);
        else this.el.style.removeProperty(p);
      }
      delete this.el.dataset.glassContainer;
    }
  };

  // src/group.ts
  var SETTLE2 = 120;
  var MAX_SPREAD = 3;
  var nextGroup = 0;
  var EVENTS2 = ["transitionrun", "transitionend", "transitioncancel", "animationstart", "animationend", "animationcancel"];
  var GlassGroup = class {
    id = `lgg${++nextGroup}`;
    layer;
    host;
    members = [];
    pre = null;
    main = null;
    atlas = null;
    key = "";
    rendered = "";
    batch = /* @__PURE__ */ new Set();
    queued = false;
    settleTimer = 0;
    building = null;
    // where each member that waits to join was last seen, and since when: the image is drawn again once one of them has
    // held still for SETTLE ms, with those that have
    moved = /* @__PURE__ */ new Map();
    // the members the layer could draw, when last looked at
    sharing = /* @__PURE__ */ new Set();
    sizes;
    parent = null;
    savedParentPosition = null;
    destroyed = false;
    // made by glass() for siblings, not asked for: see unobstructed() and canPosition()
    implicit;
    children = null;
    clip = "";
    filter = "";
    // anything may have changed (the window, the parent's size): every member is measured again
    onEvent = () => {
      for (const m of this.members) m.look = null;
      this.schedule();
    };
    constructor(host2, implicit2 = false) {
      this.host = host2;
      this.implicit = implicit2;
      this.layer = document.createElement("div");
      this.layer.setAttribute("aria-hidden", "true");
      this.layer.dataset.lgLayer = "group";
      this.layer.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;margin:0;padding:0;border:0;";
      this.sizes = new ResizeObserver(this.onEvent);
      addEventListener("resize", this.onEvent);
      if (implicit2) this.children = new MutationObserver(this.onEvent);
    }
    /** The members, in no particular order. */
    get elements() {
      return this.members.map((m) => m.el);
    }
    has(el) {
      return this.members.some((m) => m.el === el);
    }
    add(el) {
      const lens = this.host.lensOf(el);
      if (!lens || this.has(el)) return;
      const m = { el, lens, version: -1, source: null, look: null, saved: el.style.getPropertyValue("isolation"), observer: null, watching: null, touch: () => {
        m.look = null;
        if (this.batch.has(el)) this.schedule();
        else this.later();
      } };
      lens.onChange = m.touch;
      m.observer = new MutationObserver(m.touch);
      m.observer.observe(el, { attributes: true, attributeFilter: ["style", "class"] });
      for (const t of EVENTS2) el.addEventListener(t, m.touch);
      this.sizes.observe(el);
      this.members.push(m);
      this.schedule();
    }
    remove(el) {
      const i = this.members.findIndex((m2) => m2.el === el);
      if (i < 0) return;
      const [m] = this.members.splice(i, 1);
      this.release(m);
      this.batch.delete(el);
      this.schedule();
    }
    release(m) {
      this.watch(m, false);
      m.lens.onChange = null;
      m.lens.setBatched(false);
      m.observer.disconnect();
      for (const t of EVENTS2) m.el.removeEventListener(t, m.touch);
      this.sizes.unobserve(m.el);
      if (m.saved) m.el.style.setProperty("isolation", m.saved);
      else m.el.style.removeProperty("isolation");
    }
    lazy = 0;
    waiting = 0;
    /** Look at the members again once nothing has changed for a moment. */
    later() {
      clearTimeout(this.lazy);
      this.lazy = window.setTimeout(() => {
        this.lazy = 0;
        this.schedule();
      }, SETTLE2);
    }
    /** Look at the members again after the next change, before the frame is drawn. */
    schedule() {
      if (this.queued || this.destroyed) return;
      this.queued = true;
      queueMicrotask(() => {
        this.queued = false;
        if (!this.destroyed) this.reconcile();
      });
    }
    /** Resolves once every member's map and light are on screen and the group's image has caught up. */
    async whenDrawn() {
      for (let i = 0; i < 100; i++) {
        await Promise.all(this.members.map((m) => m.lens.whenDrawn()));
        await new Promise((r) => requestAnimationFrame(r));
        if (this.building) await this.building;
        else if (!this.settleTimer && !this.lazy && !this.queued && !this.waiting) return;
        else await new Promise((r) => setTimeout(r, SETTLE2 / 2));
      }
    }
    destroy() {
      this.destroyed = true;
      clearTimeout(this.settleTimer);
      clearTimeout(this.lazy);
      for (const m of this.members) this.release(m);
      this.members = [];
      this.sizes.disconnect();
      this.children?.disconnect();
      removeEventListener("resize", this.onEvent);
      this.layer.remove();
      this.pre?.remove();
      this.main?.remove();
      if (this.parent && this.savedParentPosition !== null) this.parent.style.position = this.savedParentPosition;
    }
    // ---------------------------------------------------------------- which members the layer draws
    /** The key of what a member's filter does, everything but where its map is. */
    sourceOf(m) {
      if (m.version === m.lens.version && m.source) return m.source;
      m.version = m.lens.version;
      const src = m.lens.batchSource();
      if (!src) return m.source = null;
      const parts = [];
      for (const f2 of src.filters) {
        for (const n of f2.querySelectorAll("*")) {
          parts.push(n.tagName);
          for (const a of n.attributes) {
            const placedImage = src.images.includes(n) || n === src.key?.image;
            if (placedImage && (a.name === "x" || a.name === "y" || a.name === "width" || a.name === "height" || a.name === "href")) continue;
            if (src.tables.includes(n.parentNode) && a.name === "tableValues") continue;
            if (n.tagName === "feDisplacementMap" && a.name === "scale") {
              parts.push(`scale=${Number(a.value).toFixed(2)}`);
              continue;
            }
            parts.push(`${a.name}=${a.value}`);
          }
        }
        parts.push("|");
      }
      const num = (a) => Number(src.images[0].getAttribute(a));
      const tables = src.tables.flatMap((t) => [...t.children].map((f2) => f2.getAttribute("tableValues"))).join("|");
      return m.source = { key: parts.join(" "), tables, src, map: { x: num("x"), y: num("y"), w: num("width"), h: num("height") }, hrefs: src.images.map((im) => im.getAttribute("href")) };
    }
    /**
     * Whether the layer can draw this member's glass for it: nothing on the element that the glass would be painted
     * through (opacity, filter, mask, clip-path, blending: those apply to an element's backdrop filter too), no running
     * animation or transition, no transform but a translation, a box of its own size, the same parent as the others.
     */
    eligible(el, cs, rect) {
      if (el.parentElement !== this.parent || !rect.width || !rect.height) return false;
      if (Math.abs(rect.width - el.offsetWidth) > 0.5 || Math.abs(rect.height - el.offsetHeight) > 0.5) return false;
      if (cs.position === "sticky" || cs.opacity !== "1" || cs.filter !== "none" || cs.mixBlendMode !== "normal" || cs.maskImage !== "none" || cs.clipPath !== "none") return false;
      if (cs.rotate !== "none" || cs.scale !== "none" && cs.scale !== "1") return false;
      if (cs.transform !== "none" && !/^matrix\(1, 0, 0, 1, [-\d.e]+, [-\d.e]+\)$/.test(cs.transform)) return false;
      if (cs.visibility !== "visible" || cs.display === "none" || cs.display === "contents") return false;
      return !el.getAnimations().some((a) => a.playState === "running");
    }
    reconcile() {
      const parent = this.members[0]?.el.parentElement ?? null;
      if (parent !== this.parent) {
        this.children?.disconnect();
        if (parent) this.children?.observe(parent, { childList: true });
      }
      this.parent = parent;
      if (!this.parent) return;
      const lr = this.layer.getBoundingClientRect();
      const look3 = this.members.map((m) => {
        const source = this.sourceOf(m);
        if (!source) return { m, source, ok: false, fixed: false, z: "", box: null, radii: null };
        if (!m.look || m.look.version !== m.version) {
          const cs = getComputedStyle(m.el), rect = m.el.getBoundingClientRect();
          const box = { x: rect.left - lr.left, y: rect.top - lr.top, w: rect.width, h: rect.height };
          const { borderTopLeftRadius, borderTopRightRadius, borderBottomRightRadius, borderBottomLeftRadius } = cs;
          m.look = {
            version: m.version,
            ok: m.lens.options.group && this.eligible(m.el, cs, rect),
            fixed: cs.position === "fixed",
            z: cs.zIndex,
            box,
            // its rounded box, as Chromium clips its backdrop filter
            radii: { borderTopLeftRadius, borderTopRightRadius, borderBottomRightRadius, borderBottomLeftRadius }
          };
        }
        return { m, source, ...m.look };
      });
      const counts = /* @__PURE__ */ new Map();
      for (const l of look3) if (l.ok) counts.set(l.source.key, (counts.get(l.source.key) ?? 0) + 1);
      const key = most(counts, this.key);
      const first = look3.find((l) => l.ok && l.source.key === key);
      const candidates = look3.filter((l) => l.ok && l.source.key === key && l.fixed === first.fixed && l.z === first.z);
      const boxes = [];
      const apart = candidates.filter((l) => {
        const r = l.box;
        if (boxes.some((b) => r.x < b.x + b.w && b.x < r.x + r.w && r.y < b.y + b.h && b.y < r.y + r.h)) return false;
        boxes.push(r);
        return true;
      });
      const sharing = this.implicit ? this.unobstructed(apart, lr) : apart;
      this.sharing = new Set(sharing.map((l) => l.m.el));
      const atlas = this.atlas;
      const sig = (l) => placeSig(l.source, l.box);
      const inLayer = atlas && first && atlas.fixed === first.fixed ? sharing.filter((l) => atlas.placed.get(l.m.el) === sig(l)) : [];
      const waiting = sharing.filter((l) => !inLayer.includes(l));
      this.waiting = sharing.length > 1 ? waiting.length : 0;
      const now = performance.now();
      for (const l of waiting) {
        const at = boxKey(l.box);
        if (this.moved.get(l.m.el)?.at !== at) this.moved.set(l.m.el, { at, since: now });
      }
      for (const el of this.moved.keys()) if (!waiting.some((l) => l.m.el === el)) this.moved.delete(el);
      if (waiting.length && !this.building && sharing.length > 1) {
        const ready = Math.min(...waiting.map((l) => this.moved.get(l.m.el).since)) + SETTLE2;
        clearTimeout(this.settleTimer);
        this.settleTimer = window.setTimeout(() => {
          this.settleTimer = 0;
          this.building = this.build(key).finally(() => {
            this.building = null;
            for (const m of this.members) m.look = null;
            this.schedule();
          });
        }, Math.max(ready - now, 0));
      }
      const batch = inLayer.length > 1 ? inLayer : [];
      this.key = key;
      if (batch.length) {
        const src = batch[0].source.src, id = `${key}|${devicePixelRatio}|${this.atlasId(atlas)}`;
        if (id !== this.rendered) {
          this.rendered = id;
          this.render(src, atlas);
        }
      }
      this.apply(new Set(batch.map((l) => l.m.el)), batch.map((l) => roundedBox(l.box.x, l.box.y, l.box.w, l.box.h, l.radii)).join(" "));
    }
    /**
     * The members nothing is painted between: the layer goes just before the first of them, and paints the backdrop as it
     * is there, so something painted after it but before a member (a positioned sibling between them, or a stacking
     * context) would be bent by that member on its own but not by the layer. Content in flow is painted before both.
     */
    unobstructed(list, lr) {
      if (list.length < 2) return list;
      const members = new Set(this.members.map((m) => m.el));
      const inDomOrder = (a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      const ordered = [...list].sort((a, b) => inDomOrder(a.m.el, b.m.el));
      const kept2 = [];
      const between = [];
      let node = [...members].filter((el) => el.parentElement === this.parent).sort(inDomOrder)[0] ?? null;
      for (const l of ordered) {
        for (; node && node !== l.m.el; node = node.nextElementSibling) {
          if (members.has(node) || node === this.layer) continue;
          for (const r of paintedWithGlass(node)) between.push({ x: r.left - lr.left, y: r.top - lr.top, w: r.width, h: r.height });
        }
        node = l.m.el.nextElementSibling;
        const e = l.source.src.margin, b = l.box;
        const x = b.x - e, y = b.y - e, w = b.w + 2 * e, h = b.h + 2 * e;
        if (!between.some((r) => r.x < x + w && x < r.x + r.w && r.y < y + h && y < r.y + r.h)) kept2.push(l);
      }
      return kept2.length > 1 ? kept2 : [];
    }
    atlasIds = /* @__PURE__ */ new WeakMap();
    atlasId(a) {
      let n = this.atlasIds.get(a);
      if (n === void 0) this.atlasIds.set(a, n = ++atlasCount);
      return n;
    }
    /** Who the layer draws now: its clip, and the members' own filters off (or back on), in one go. */
    apply(now, path) {
      const layer = this.layer;
      for (const m of this.members) {
        const on = now.has(m.el);
        m.lens.setBatched(on);
        this.watch(m, on);
        const iso = on ? "isolate" : m.saved;
        if (m.el.style.getPropertyValue("isolation") !== iso) {
          if (iso) m.el.style.setProperty("isolation", iso);
          else m.el.style.removeProperty("isolation");
        }
      }
      this.batch = now;
      const filter = !now.size ? "none" : this.pre ? `url(#${this.pre.id}) url(#${this.main.id})` : `url(#${this.main.id})`;
      if (now.size && path !== this.clip) {
        this.clip = path;
        layer.style.clipPath = `path('${path}')`;
      }
      if (filter !== this.filter) {
        this.filter = filter;
        layer.style.backdropFilter = filter;
      }
    }
    /**
     * Watch where a member the layer draws is. Most moves come through its style, class, size or events, which the group
     * listens to; the rest (a stylesheet rule, a layout shift among its siblings, an animation from script) would leave
     * the layer's glass behind. An IntersectionObserver whose root box is the member's own box (as Floating UI watches
     * for layout shifts) fires as soon as it moves by a px, for nothing per frame meanwhile.
     */
    watch(m, on) {
      if (!on) {
        m.watching?.io.disconnect();
        m.watching = null;
        return;
      }
      if (m.watching && m.watching.look === m.look) return;
      const cs = getComputedStyle(m.el), r = m.el.getBoundingClientRect();
      const cb = cs.position === "absolute" ? m.el.offsetParent : cs.position === "fixed" ? null : m.el.parentElement;
      const root = cb && cb !== document.body && cb !== document.documentElement ? cb : null;
      const box = root ? root.getBoundingClientRect() : { left: 0, top: 0 };
      const rx = box.left + (root?.clientLeft ?? 0), ry = box.top + (root?.clientTop ?? 0);
      const rw = root ? root.clientWidth : document.documentElement.clientWidth, rh = root ? root.clientHeight : document.documentElement.clientHeight;
      const at = [r.left - rx, r.top - ry, r.right - rx, r.bottom - ry, rw, rh].map((v) => Math.round(v)).join(",");
      if (m.watching?.at === at && m.watching.io.root === root) {
        m.watching.look = m.look;
        return;
      }
      m.watching?.io.disconnect();
      const px = (v) => `${Math.floor(v) + 1}px`;
      let first = true;
      const io = new IntersectionObserver((entries) => {
        if (first) {
          first = false;
          return;
        }
        if (entries.some((e) => e.intersectionRatio < 1)) m.touch();
      }, { root, threshold: 1, rootMargin: [-(r.top - ry), -(rx + rw - r.right), -(ry + rh - r.bottom), -(r.left - rx)].map(px).join(" ") });
      io.observe(m.el);
      m.watching = { io, at, look: m.look };
    }
    // ---------------------------------------------------------------- the layer's image and filter
    /**
     * The members the layer could draw that have held still for SETTLE ms (or are in its image already), as they are
     * now. A member that changes on its own is looked at only once it stops, so one that has moved since it was last
     * looked at starts waiting again here.
     */
    sharers(key) {
      const lr = this.layer.getBoundingClientRect(), now = performance.now();
      const out = [];
      for (const m of this.members) {
        const source = this.sourceOf(m);
        if (!source || source.key !== key || !this.sharing.has(m.el) || !m.lens.options.group) continue;
        const cs = getComputedStyle(m.el), rect = m.el.getBoundingClientRect();
        if (!this.eligible(m.el, cs, rect)) continue;
        const box = { x: rect.left - lr.left, y: rect.top - lr.top, w: rect.width, h: rect.height }, at = boxKey(box);
        const seen = this.moved.get(m.el);
        if (seen && seen.at !== at) this.moved.set(m.el, { at, since: now });
        if (seen && (seen.at !== at || now - seen.since < SETTLE2 - 1)) continue;
        out.push({ m, source, cs, rect, box });
      }
      return out;
    }
    /**
     * Members of the same size draw their maps on one grid, whole map pixels apart (each on its own too: see
     * Lens.setGrid), so one image holds all of them. The grid's pixels are a whole number of px, as close to the maps'
     * own as can be, and it starts `mapMargin` px before the first member: on elements at whole px, every map's
     * rectangle is then at whole px too (Skia takes another pass for an image whose place and size both aren't).
     */
    async align(looks2) {
      const grids = [];
      await Promise.all(looks2.map((l) => {
        const s = l.source, g = s.src.grid, mm = s.src.mapMargin;
        const px = Math.max(1, Math.floor(g.px + 1e-6)), py = Math.max(1, Math.floor(g.py + 1e-6));
        let ref = grids.find((r) => r.tables === s.tables && r.px === px && r.py === py);
        if (!ref) grids.push(ref = { tables: s.tables, px, py, x: l.rect.left - mm, y: l.rect.top - mm });
        const ix = Math.floor((l.rect.left - mm - ref.x) / px + 1e-6), iy = Math.floor((l.rect.top - mm - ref.y) / py + 1e-6);
        const x = ref.x + ix * px, y = ref.y + iy * py;
        const grid = {
          x: x - l.rect.left,
          y: y - l.rect.top,
          px,
          py,
          width: Math.ceil((l.rect.right + mm - x) / px - 1e-6),
          height: Math.ceil((l.rect.bottom + mm - y) / py - 1e-6)
        };
        return l.m.lens.setGrid(grid);
      }));
    }
    /** Draw the members that share a filter into the group's image, and put the layer over them. */
    async build(key) {
      const parent = this.parent;
      if (!parent) return;
      if (this.sharers(key).length < 2) return;
      await this.align(this.sharers(key));
      if (this.destroyed) return;
      let looks2 = this.sharers(key);
      if (this.implicit) looks2 = near(looks2);
      if (looks2.length < 2) return;
      const atlas = this.atlas;
      if (atlas && looks2.every((l) => atlas.placed.get(l.m.el) === placeSig(l.source, l.box))) return;
      const fixed = looks2[0].cs.position === "fixed";
      const x0 = Math.min(...looks2.map((l) => l.rect.left)), y0 = Math.min(...looks2.map((l) => l.rect.top));
      const w = Math.max(...looks2.map((l) => l.rect.right)) - x0, h = Math.max(...looks2.map((l) => l.rect.bottom)) - y0;
      const imgs = await Promise.all(looks2.map((l) => Promise.all(l.source.hrefs.map(image))));
      if (this.destroyed) return;
      const items = looks2.map((l, i) => {
        const map = l.source.map, img = imgs[i];
        return { img, x: l.rect.left - x0 + map.x, y: l.rect.top - y0 + map.y, w: map.w, h: map.h, kx: img[0].naturalWidth / map.w, ky: img[0].naturalHeight / map.h, tables: l.source.tables, maps: l.source.src.tables };
      });
      const classes = classify(items).map((idx) => ({ kx: items[idx[0]].kx, ky: items[idx[0]].ky, tables: items[idx[0]].maps.map((t) => t.cloneNode(true)), items: idx.map((i) => items[i]) }));
      const drawn = await Promise.all(classes.map(async (c) => {
        const left = Math.min(...c.items.map((i) => i.x)), top = Math.min(...c.items.map((i) => i.y));
        const cw = Math.round(Math.max(...c.items.map((i) => (i.x - left + i.w) * c.kx))), ch = Math.round(Math.max(...c.items.map((i) => (i.y - top + i.h) * c.ky)));
        const cv = document.createElement("canvas");
        cv.width = Math.max(cw, 1);
        cv.height = Math.max(ch, 1);
        const ctx = cv.getContext("2d");
        ctx.imageSmoothingEnabled = false;
        const urls = c.items[0].img.map((_, k) => {
          ctx.clearRect(0, 0, cv.width, cv.height);
          for (const i of c.items) ctx.drawImage(i.img[k], Math.round((i.x - left) * c.kx), Math.round((i.y - top) * c.ky));
          return cv.toDataURL();
        });
        await Promise.all(urls.map(predecode));
        return { urls, x: left, y: top, w: cv.width / c.kx, h: cv.height / c.ky, tables: c.tables };
      }));
      if (this.destroyed) return;
      let keyUrl = null;
      if (looks2[0].source.src.key) {
        const d = devicePixelRatio || 1, cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(w * d));
        cv.height = Math.max(1, Math.round(h * d));
        const ctx = cv.getContext("2d");
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, cv.width, cv.height);
        for (const l of looks2) {
          const px = l.source.src.key.pixels;
          ctx.putImageData(new ImageData(px.data, px.width, px.height), Math.round((l.rect.left - x0) * d), Math.round((l.rect.top - y0) * d));
        }
        keyUrl = cv.toDataURL();
        await predecode(keyUrl);
        if (this.destroyed) return;
      }
      if (!fixed && getComputedStyle(parent).position === "static" && looks2.every((l) => l.cs.position === "static" || l.cs.position === "relative")) {
        if (this.implicit && this.savedParentPosition === null && !canPosition(parent, new Set(looks2.map((l) => l.m.el)))) return;
        this.savedParentPosition ??= parent.style.position;
        parent.style.position = "relative";
      }
      const placed = /* @__PURE__ */ new Map();
      this.atlas = { w, h, fixed, placed, classes: drawn, key: keyUrl };
      this.placeLayer(looks2[0].cs, fixed, x0, y0, w, h);
      const lr = this.layer.getBoundingClientRect();
      for (const l of looks2) {
        const r = l.m.el.getBoundingClientRect();
        if (Math.abs(r.left - lr.left - (l.rect.left - x0)) > 0.01 || Math.abs(r.top - lr.top - (l.rect.top - y0)) > 0.01) continue;
        placed.set(l.m.el, placeSig(l.source, { x: r.left - lr.left, y: r.top - lr.top, w: r.width, h: r.height }));
      }
    }
    /** The layer: the previous sibling of the first member, as big as the members' bounds, positioned as they are. */
    placeLayer(cs, fixed, x, y, w, h) {
      const layer = this.layer, first = this.members.map((m) => m.el).filter((el) => el.parentElement === this.parent).sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)[0];
      if (first && layer.nextElementSibling !== first) first.before(layer);
      layer.style.position = fixed ? "fixed" : "absolute";
      layer.style.zIndex = cs.position === "static" ? "auto" : cs.zIndex;
      Object.assign(layer.style, { width: `${w}px`, height: `${h}px` });
      const r = layer.getBoundingClientRect();
      const cx = r.left - (parseFloat(layer.style.left) || 0), cy = r.top - (parseFloat(layer.style.top) || 0);
      Object.assign(layer.style, { left: `${x - cx}px`, top: `${y - cy}px` });
    }
    /** The layer's filter: the members' own, with the group's image in place of a member's map. */
    render(src, atlas) {
      const defs2 = filterDefs();
      const wantPre = src.filters.length === 2;
      const make = (id) => {
        const f2 = svgEl("filter", { id });
        defs2.append(f2);
        return f2;
      };
      this.main ??= make(this.id);
      if (wantPre && !this.pre) this.pre = make(`${this.id}a`);
      if (!wantPre && this.pre) {
        this.pre.remove();
        this.pre = null;
      }
      const filters = wantPre ? [this.pre, this.main] : [this.main];
      src.filters.forEach((own3, i) => {
        const f2 = filters[i];
        for (const a of own3.attributes) if (a.name !== "id") f2.setAttribute(a.name, a.value);
        f2.replaceChildren(...[...own3.children].map((n) => n.cloneNode(true)));
      });
      const last = filters[filters.length - 1], own2 = [...src.filters[src.filters.length - 1].children];
      if (src.key && atlas.key) {
        setAttrs(last.children[own2.indexOf(src.key.image)], { x: 0, y: 0, width: atlas.w, height: atlas.h, href: atlas.key });
      }
      const ext = (f2) => Math.max(0, ...atlas.classes.map(f2));
      const e = Math.ceil(Math.max(src.margin, ext((c) => -c.x), ext((c) => -c.y), ext((c) => c.y + c.h - atlas.h)) - 1e-6);
      const at = own2.indexOf(src.images[0]);
      const endAt = own2.length - 1 - [...own2].reverse().findIndex((n) => /^map\d+$/.test(n.getAttribute("result") ?? ""));
      const raw = src.images[0].getAttribute("result").replace(/_0$/, ""), out = own2[endAt].getAttribute("result");
      const channels = src.images.length, many = atlas.classes.length > 1;
      const nodes = [];
      const merges = [out, `${out}_a`, `${raw}_y`].map((r) => svgEl("feMerge", { result: r }));
      atlas.classes.forEach((c, i) => {
        const name = many ? `${out}_c${i}` : out, rawName = many ? `${raw}_${i}` : raw;
        const graph = mapNodes(rawName, name, channels);
        graph.images.forEach((im, k) => setAttrs(im, { x: c.x, y: c.y, width: c.w, height: c.h, href: c.urls[k] }));
        graph.tables.forEach((t, k) => t.replaceChildren(...[...c.tables[k].children].map((f2) => f2.cloneNode(true))));
        nodes.push(...graph.nodes);
        [name, `${name}_a`, `${rawName}_y`].forEach((r, k) => merges[k].append(svgEl("feMergeNode", { in: r })));
      });
      if (many) nodes.push(...merges);
      const anchor = last.children[at];
      for (const n of [...last.children].slice(at + 1, endAt + 1)) n.remove();
      anchor.replaceWith(...nodes);
      for (const f2 of filters) setAttrs(f2, { x: -e, y: -e, width: atlas.w + e + Math.max(e, Math.ceil(src.right - 1e-6)), height: atlas.h + 2 * e });
    }
  };
  var atlasCount = 0;
  function paintedWithGlass(el) {
    const own2 = (e) => {
      const cs = getComputedStyle(e);
      return cs.position !== "static" || cs.zIndex !== "auto" || cs.opacity !== "1" || cs.transform !== "none" || cs.filter !== "none" || cs.backdropFilter !== "none" || cs.isolation === "isolate" || cs.mixBlendMode !== "normal" || cs.willChange !== "auto" || cs.clipPath !== "none" || cs.maskImage !== "none" || /paint|strict|content/.test(cs.contain);
    };
    const inside = el.getElementsByTagName("*");
    if (inside.length > 64) return [el.getBoundingClientRect()];
    return [el, ...inside].filter(own2).map((e) => e.getBoundingClientRect());
  }
  function canPosition(parent, members) {
    const walk = document.createTreeWalker(parent, NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => members.has(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    for (let e = walk.nextNode(); e; e = walk.nextNode()) {
      if (getComputedStyle(e).position !== "absolute") continue;
      let inside = false;
      for (let a = e.parentElement; a && a !== parent; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.position !== "static" || cs.transform !== "none" || cs.filter !== "none" || cs.backdropFilter !== "none" || cs.perspective !== "none" || /layout|paint|strict|content/.test(cs.contain)) {
          inside = true;
          break;
        }
      }
      if (!inside) return false;
    }
    return true;
  }
  function classify(items) {
    const near2 = (v) => Math.abs(v - Math.round(v)) < 1e-4;
    const classes = [];
    const apart = (a, b) => {
      const px = 1 / a.kx, py = 1 / a.ky;
      return a.x + a.w + px <= b.x - px || b.x + b.w + px <= a.x - px || a.y + a.h + py <= b.y - py || b.y + b.h + py <= a.y - py;
    };
    items.forEach((it, i) => {
      const c = classes.find((c2) => {
        const o = items[c2[0]];
        return o.tables === it.tables && Math.abs(o.kx - it.kx) < 1e-9 && Math.abs(o.ky - it.ky) < 1e-9 && near2((it.x - o.x) * it.kx) && near2((it.y - o.y) * it.ky) && c2.every((j) => apart(items[j], it));
      });
      if (c) c.push(i);
      else classes.push([i]);
    });
    return classes;
  }
  function near(list) {
    const kept2 = [...list];
    for (; ; ) {
      const x0 = Math.min(...kept2.map((l) => l.rect.left)), y0 = Math.min(...kept2.map((l) => l.rect.top));
      const x1 = Math.max(...kept2.map((l) => l.rect.right)), y1 = Math.max(...kept2.map((l) => l.rect.bottom));
      if (kept2.length < 2 || (x1 - x0) * (y1 - y0) <= MAX_SPREAD * kept2.reduce((a, l) => a + l.rect.width * l.rect.height, 0)) return kept2;
      const area = (l) => l.rect.width * l.rect.height, total = kept2.reduce((a, l) => a + area(l), 0);
      const cx = kept2.reduce((a, l) => a + (l.rect.left + l.rect.width / 2) * area(l), 0) / total;
      const cy = kept2.reduce((a, l) => a + (l.rect.top + l.rect.height / 2) * area(l), 0) / total;
      const d = (l) => Math.hypot(l.rect.left + l.rect.width / 2 - cx, l.rect.top + l.rect.height / 2 - cy);
      kept2.splice(kept2.indexOf(kept2.reduce((a, b) => d(b) > d(a) ? b : a)), 1);
    }
  }
  var boxKey = (b) => `${b.x.toFixed(2)},${b.y.toFixed(2)},${b.w.toFixed(2)},${b.h.toFixed(2)}`;
  function placeSig(s, b) {
    return `${s.hrefs.join(" ")}|${b.x.toFixed(2)},${b.y.toFixed(2)},${b.w.toFixed(2)},${b.h.toFixed(2)},${s.map.x},${s.map.y},${s.map.w},${s.map.h}`;
  }
  function most(counts, current) {
    let key = current, best = counts.get(current) ?? 0;
    for (const [k, n] of counts) if (n > best) [key, best] = [k, n];
    return key;
  }
  var images = /* @__PURE__ */ new Map();
  async function image(url) {
    let img = images.get(url);
    if (!img) {
      img = new Image();
      img.src = url;
      if (images.size > 64) images.delete(images.keys().next().value);
      images.set(url, img);
    }
    await img.decode().catch(() => void 0);
    return img;
  }
  function roundedBox(x, y, w, h, cs) {
    const corner = (v) => {
      const [a, b = a] = v.split(" ");
      const px = (s, of) => s.endsWith("%") ? parseFloat(s) / 100 * of : parseFloat(s) || 0;
      return [px(a, w), px(b, h)];
    };
    const [tl, tr, br, bl] = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(corner);
    const f2 = Math.min(1, w / (tl[0] + tr[0] || 1), w / (bl[0] + br[0] || 1), h / (tl[1] + bl[1] || 1), h / (tr[1] + br[1] || 1));
    for (const c of [tl, tr, br, bl]) {
      c[0] *= f2;
      c[1] *= f2;
    }
    const n = (v) => +v.toFixed(3);
    return `M${n(x + tl[0])} ${n(y)}H${n(x + w - tr[0])}A${n(tr[0])} ${n(tr[1])} 0 0 1 ${n(x + w)} ${n(y + tr[1])}V${n(y + h - br[1])}A${n(br[0])} ${n(br[1])} 0 0 1 ${n(x + w - br[0])} ${n(y + h)}H${n(x + bl[0])}A${n(bl[0])} ${n(bl[1])} 0 0 1 ${n(x)} ${n(y + h - bl[1])}V${n(y + tl[1])}A${n(tl[0])} ${n(tl[1])} 0 0 1 ${n(x + tl[0])} ${n(y)}Z`;
  }

  // src/morph.ts
  var SPRING = "linear(0, 0.14 6%, 0.52 18%, 0.82 30%, 0.98 42%, 1.04 52%, 1.04 62%, 1.01 76%, 1)";
  var hooks = {
    glass: null,
    optionsOf: (_el) => void 0,
    reduceMotion: () => false
  };
  var radiiOf = (el) => {
    const cs = getComputedStyle(el);
    return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => v.split(" ")[0]).join(" ");
  };
  async function morph(from, to, options = {}) {
    const duration = hooks.reduceMotion() ? 0 : options.duration ?? 420;
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const glassOptions = { ...options.glass ?? hooks.optionsOf(to) ?? hooks.optionsOf(from) ?? {}, floating: false, interactive: false, button: false, strength: 1 };
    const proxy = document.createElement("div");
    proxy.setAttribute("aria-hidden", "true");
    proxy.style.cssText = `position:fixed;left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;margin:0;pointer-events:none;z-index:2147483000;transform-origin:0 0;`;
    proxy.style.borderRadius = radiiOf(to);
    document.body.append(proxy);
    const g = hooks.glass(proxy, glassOptions);
    const start2 = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
    proxy.style.transform = start2;
    await g.drawn();
    const fromVisibility = from.style.visibility;
    from.style.visibility = "hidden";
    to.style.visibility = "hidden";
    if (duration > 0) {
      await proxy.animate([{ transform: start2 }, { transform: "none" }], { duration, easing: options.easing ?? SPRING, fill: "forwards" }).finished;
    }
    const content = [...to.children].filter((c) => c instanceof HTMLElement && !c.dataset.lgLayer);
    for (const c of content) c.style.opacity = "0";
    to.style.visibility = "visible";
    from.style.visibility = fromVisibility === "visible" || !fromVisibility ? "hidden" : fromVisibility;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    g.destroy();
    proxy.remove();
    await Promise.all(content.map((c) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duration ? 160 : 0, easing: "ease" }).finished.then(() => c.style.removeProperty("opacity"))));
  }
  async function materialize(el, direction, options = {}) {
    const duration = hooks.reduceMotion() || options.transition === "identity" ? 0 : options.duration ?? 320;
    const shown = { opacity: 1, scale: "1" }, hidden = { opacity: 0, scale: "0.9" };
    if (direction === "in") el.style.removeProperty("visibility");
    await el.animate(direction === "in" ? [hidden, shown] : [shown, hidden], { duration, easing: direction === "in" ? SPRING : "ease-in" }).finished;
    if (direction === "out") el.style.visibility = "hidden";
  }

  // src/edges.ts
  function scrollEdge(scroller, options = {}) {
    const edges = options.edges ?? ["top"];
    const size = options.size ?? 56, blur = options.blur ?? 10, style = options.style ?? "soft";
    const dark = options.dark ?? matchMedia("(prefers-color-scheme: dark)").matches;
    const strips = edges.map((edge) => {
      const strip = document.createElement("div");
      strip.setAttribute("aria-hidden", "true");
      strip.dataset.lgScrollEdge = `${edge} ${style}`;
      const toward = edge === "top" ? "to bottom" : "to top";
      const tint = dark ? "0 0 0" : "255 255 255";
      strip.style.cssText = [
        `position:sticky;${edge}:0;height:${size}px;pointer-events:none;z-index:1;`,
        edge === "top" ? `margin-bottom:-${size}px;` : `margin-top:-${size}px;`,
        style === "soft" ? `backdrop-filter:blur(${blur}px) saturate(1.4);mask-image:linear-gradient(${toward}, #000 0%, rgb(0 0 0 / 0.75) 35%, transparent 100%);background:linear-gradient(${toward}, rgb(${tint} / ${dark ? 0.35 : 0.25}), transparent);` : `backdrop-filter:blur(${blur}px) saturate(1.2);background:rgb(${tint} / 0.82);box-shadow:0 ${edge === "top" ? 1 : -1}px 0 rgb(${dark ? "255 255 255 / 0.12" : "0 0 0 / 0.12"});`
      ].join("");
      if (edge === "top") scroller.prepend(strip);
      else scroller.append(strip);
      return strip;
    });
    return () => strips.forEach((s) => s.remove());
  }

  // src/index.ts
  var lenses = /* @__PURE__ */ new Map();
  var containers = /* @__PURE__ */ new Map();
  var sizes = null;
  var attrs = null;
  var pending = /* @__PURE__ */ new Set();
  var media = (q) => typeof matchMedia === "function" ? matchMedia(q) : null;
  var queries = {
    dark: media("(prefers-color-scheme: dark)"),
    reduceTransparency: media("(prefers-reduced-transparency: reduce)"),
    increaseContrast: media("(prefers-contrast: more)"),
    reduceMotion: media("(prefers-reduced-motion: reduce)"),
    wideGamut: media("(color-gamut: p3)")
  };
  var overrides = {};
  function getEnvironment() {
    const root = typeof document !== "undefined" ? document.documentElement.dataset : {};
    const theme = root.glassTheme;
    return {
      dark: overrides.dark ?? (theme ? theme === "dark" : !!queries.dark?.matches),
      appearance: overrides.appearance ?? (root.glassAppearance === "tinted" ? "tinted" : "clear"),
      reduceTransparency: overrides.reduceTransparency ?? !!queries.reduceTransparency?.matches,
      increaseContrast: overrides.increaseContrast ?? !!queries.increaseContrast?.matches,
      reduceMotion: overrides.reduceMotion ?? !!queries.reduceMotion?.matches,
      wideGamut: overrides.wideGamut ?? (queries.wideGamut ? queries.wideGamut.matches : true),
      active: overrides.active ?? (typeof document !== "undefined" && typeof document.hasFocus === "function" ? document.hasFocus() : true)
    };
  }
  function setEnvironment(env) {
    overrides = { ...overrides, ...env };
    for (const [k, v] of Object.entries(env)) if (v === void 0) delete overrides[k];
    refreshAll();
  }
  var host = { env: getEnvironment };
  function refreshAll() {
    for (const lens of lenses.values()) lens.refresh();
    for (const c of containers.values()) c.set({});
  }
  var watching = false;
  function watchEnvironment() {
    if (watching || typeof document === "undefined") return;
    watching = true;
    for (const q of Object.values(queries)) q?.addEventListener("change", refreshAll);
    let focused = getEnvironment().active;
    const focus = () => {
      if (overrides.active !== void 0 || document.hasFocus() === focused) return;
      focused = document.hasFocus();
      refreshAll();
    };
    window.addEventListener("focus", focus);
    window.addEventListener("blur", focus);
    document.addEventListener("visibilitychange", focus);
    new MutationObserver(refreshAll).observe(document.documentElement, { attributes: true, attributeFilter: ["data-glass-theme", "data-glass-appearance"] });
  }
  function observe(lens) {
    sizes ??= new ResizeObserver((entries) => {
      for (const e of entries) {
        const box = e.borderBoxSize?.[0];
        lenses.get(e.target)?.resize(box ? box.inlineSize : e.contentRect.width, box ? box.blockSize : e.contentRect.height);
      }
    });
    attrs ??= new MutationObserver((records) => {
      for (const r of records) {
        const l = lenses.get(r.target);
        if (l) pending.add(l);
      }
      requestAnimationFrame(() => {
        const now = pending;
        pending = /* @__PURE__ */ new Set();
        for (const l of now) if (lenses.get(l.el) === l) l.refresh();
      });
    });
    sizes.observe(lens.el, { box: "border-box" });
    const filter = ["class", "data-glass", ...[...lens.el.attributes].map((a) => a.name).filter((n) => n.startsWith("data-glass-"))];
    attrs.observe(lens.el, { attributes: true, attributeFilter: filter });
  }
  function glass(el, options = {}) {
    installStyles();
    watchEnvironment();
    let lens = lenses.get(el);
    if (lens) lens.refresh(options);
    else {
      lens = new Lens(el, options, host);
      lenses.set(el, lens);
      observe(lens);
      autoGroup(el);
      renest(el);
    }
    const l = lens;
    return {
      el,
      get options() {
        return l.options;
      },
      update: (o) => l.refresh(o),
      set: (o) => l.refresh(o),
      animate: (to, opts = {}) => tween([l], to, opts),
      refresh: () => l.refresh(),
      drawn: () => l.whenDrawn(),
      destroy: () => unglass(el)
    };
  }
  function renest(el) {
    for (let p = el; p; p = p.parentElement) lenses.get(p)?.setNested(!!p.querySelector("[data-liquid-glass]"));
  }
  function container(el, options = {}) {
    installStyles();
    watchEnvironment();
    for (const member of el.querySelectorAll("[data-glass], [data-glass-member]")) unglass(member);
    const existing = containers.get(el);
    if (existing) {
      existing.set(options);
      return existing;
    }
    const c = new GlassContainer(el, { ...fromContainerData(el), ...options }, host);
    containers.set(el, c);
    renest(el);
    return c;
  }
  function uncontainer(el) {
    containers.get(el)?.destroy();
    containers.delete(el);
    renest(el);
  }
  function fromContainerData(el) {
    const spacing = parseFloat(el.dataset.glassContainer ?? "");
    return Number.isFinite(spacing) ? { spacing } : {};
  }
  function tween(ls, to, { duration = 300, easing = "ease" }) {
    const keys = Object.keys(to).filter((k) => typeof to[k] === "number");
    const froms = ls.map((l) => Object.fromEntries(keys.map((k) => [k, l.options[k]])));
    if (getEnvironment().reduceMotion) duration = 0;
    const probe = document.createElement("div").animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.max(duration, 1), easing, fill: "forwards" });
    probe.pause();
    const t0 = performance.now();
    return new Promise((done) => {
      const step = (now) => {
        const p = duration ? Math.min((now - t0) / duration, 1) : 1;
        probe.currentTime = p * Math.max(duration, 1);
        const e = Number(probe.effect.getComputedTiming().progress ?? p);
        const eased = Number.isFinite(e) ? e : p;
        ls.forEach((l, i) => l.refresh(Object.fromEntries(keys.map((k) => [k, froms[i][k] + (to[k] - froms[i][k]) * eased]))));
        if (p < 1) requestAnimationFrame(step);
        else {
          for (const l of ls) l.refresh(Object.fromEntries(keys.map((k) => [k, to[k]])));
          done();
        }
      };
      requestAnimationFrame(step);
    });
  }
  function unglass(el) {
    const lens = lenses.get(el);
    if (!lens) return;
    leaveGroup(el);
    sizes?.unobserve(el);
    lens.destroy();
    lenses.delete(el);
    renest(el.parentElement);
  }
  function glassOf(el) {
    return lenses.has(el) ? glass(el) : void 0;
  }
  function autoGlass(selector = "[data-glass]", options = {}, root = document.body) {
    const made = /* @__PURE__ */ new Set();
    const add = (node) => {
      if (node.nodeType !== 1) return;
      const el = node;
      const all = (sel) => el.matches(sel) ? [el, ...el.querySelectorAll(sel)] : [...el.querySelectorAll(sel)];
      for (const c of all("[data-glass-container]")) if (!containers.has(c)) container(c, options);
      for (const f2 of all(selector)) {
        if (lenses.has(f2) || f2.closest("[data-glass-container]")) continue;
        glass(f2, options);
        made.add(f2);
      }
    };
    const drop = (el) => {
      unglass(el);
      made.delete(el);
    };
    const mo = new MutationObserver((records) => {
      let removed = false;
      for (const r of records) {
        r.addedNodes.forEach(add);
        removed ||= r.removedNodes.length > 0;
        if (r.type === "attributes") {
          const el = r.target;
          if (el.matches(selector)) add(el);
          else if (made.has(el)) drop(el);
        }
      }
      if (removed) {
        for (const el of [...made]) if (!el.isConnected) drop(el);
        for (const el of [...containers.keys()]) if (!el.isConnected) uncontainer(el);
      }
    });
    mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "data-glass", "data-glass-container"] });
    add(root);
    return {
      stop() {
        mo.disconnect();
      }
    };
  }
  var groups = /* @__PURE__ */ new Map();
  var implicit = /* @__PURE__ */ new Map();
  function autoGroup(el) {
    const parent = el.parentElement;
    if (!parent || groups.has(el)) return;
    let group = implicit.get(parent);
    if (!group) {
      const siblings = [...parent.children].filter((c) => c !== el && c instanceof HTMLElement && lenses.has(c) && !groups.has(c));
      if (!siblings.length) return;
      group = new GlassGroup({ lensOf: (e) => lenses.get(e) }, true);
      implicit.set(parent, group);
      for (const s of siblings) {
        groups.set(s, group);
        group.add(s);
      }
    }
    groups.set(el, group);
    group.add(el);
  }
  function leaveGroup(el) {
    const group = groups.get(el);
    if (!group) return;
    group.remove(el);
    groups.delete(el);
    if (!group.implicit || group.elements.length > 1) return;
    for (const [parent, g] of implicit) if (g === group) implicit.delete(parent);
    for (const m of group.elements) groups.delete(m);
    group.destroy();
  }
  function glassGroup(target, options = {}) {
    const els = target instanceof HTMLElement ? [...target.children].filter((c) => c instanceof HTMLElement && c.matches("[data-glass], [data-glass-member]")) : [...target];
    const group = new GlassGroup({ lensOf: (el) => lenses.get(el) });
    const add = (el, o = {}) => {
      leaveGroup(el);
      groups.set(el, group);
      const handle = glass(el, { ...options, ...o });
      group.add(el);
      return handle;
    };
    for (const el of els) add(el);
    const lensList = () => group.elements.map((el) => lenses.get(el)).filter((l) => !!l);
    return {
      get elements() {
        return group.elements;
      },
      set: (o) => lensList().forEach((l) => l.refresh(o)),
      update: (o) => lensList().forEach((l) => l.refresh(o)),
      animate: (to, opts = {}) => tween(lensList(), to, opts),
      refresh: () => {
        lensList().forEach((l) => l.refresh());
        group.schedule();
      },
      drawn: () => group.whenDrawn(),
      add,
      remove: (el) => {
        group.remove(el);
        groups.delete(el);
      },
      destroy: () => {
        const members = group.elements;
        group.destroy();
        for (const el of members) {
          groups.delete(el);
          unglass(el);
        }
      }
    };
  }
  hooks.glass = (el, options) => glass(el, options);
  hooks.optionsOf = (el) => lenses.get(el)?.options;
  hooks.reduceMotion = () => getEnvironment().reduceMotion;
  function union2(elements, options = {}) {
    const parent = elements[0]?.parentElement;
    if (!parent) throw new Error("union: the elements need a parent");
    const rects = elements.map((e) => e.getBoundingClientRect());
    let gap = 0;
    rects.forEach((r, i) => {
      const near2 = Math.min(...rects.filter((_, j) => j !== i).map((q) => Math.max(q.left - r.right, r.left - q.right, q.top - r.bottom, r.top - q.bottom, 0)));
      if (Number.isFinite(near2)) gap = Math.max(gap, near2);
    });
    for (const e of elements) e.dataset.glassMember = "";
    return container(parent, { members: "[data-glass-member]", spacing: Math.max(gap * 2.5, 16), ...options });
  }
  function glassButton(el, style = "glass", options = {}) {
    const accent = getComputedStyle(el).getPropertyValue("--glass-accent").trim() || "rgb(0 122 255)";
    const base = { variant: "regular", shape: "capsule", interactive: true, zRadius: 24 };
    if (style === "prominent") {
      Object.assign(base, { fill: `color-mix(in srgb, ${accent} 82%, transparent)`, saturation: 0.6, chromAberration: 0 });
      el.style.color ||= "#fff";
    }
    return glass(el, { ...base, ...options });
  }
  return __toCommonJS(index_exports);
})();
