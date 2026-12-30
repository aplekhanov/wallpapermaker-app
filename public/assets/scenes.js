// The wallpapers of the app, drawn with WebGL: Dunes and Milk Waves.
// The shapes are the ones of Tools/make_gallery.py in the app repository, so each edge is sharp at any size.
window.Scenes = (() => {
  "use strict";
  const WHITE = "#ffffff", INK = "#23252f";
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const hex = v => "#" + v.map(c => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join("");

  // MARK: Colors, as in Tint in WallpaperScene.swift. The picked color is the middle, all shades keep their distance to it.
  const lab = color => {
    const [r, g, b] = rgb(color).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
    const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
    const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  };
  const fromLab = ([L, a, b]) => {
    let linear;
    for (let step = 0; step <= 20; step++) {
      const k = 1 - step / 20;
      const l = (L + .3963377774 * a * k + .2158037573 * b * k) ** 3, m = (L - .1055613458 * a * k - .0638541728 * b * k) ** 3, s = (L - .0894841775 * a * k - 1.291485548 * b * k) ** 3;
      linear = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
      if (linear.every(v => v > -.001 && v < 1.001)) break;
    }
    return hex(linear.map(v => { v = Math.max(0, v); return v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055; }));
  };
  const recolor = (colors, pick) => {
    if (new Set(colors).size < 2) return colors.map(() => pick);
    const labs = colors.map(lab), target = lab(pick);
    const mean = [0, 1, 2].map(i => labs.reduce((sum, c) => sum + c[i], 0) / labs.length);
    const low = Math.min(...labs.map(c => c[0])) - mean[0], high = Math.max(...labs.map(c => c[0])) - mean[0];
    const space = Math.max(.25, Math.min(1, (target[0] - .1) / Math.max(.01, -low), (.98 - target[0]) / Math.max(.01, high)));
    return labs.map(shade => {
      const distance = (shade[0] - mean[0]) * space, chroma = Math.max(.35, 1 - Math.abs(distance) * 1.1);
      return fromLab([target[0] + distance, target[1] * chroma + (shade[1] - mean[1]) * .3, target[2] * chroma + (shade[2] - mean[2]) * .3]);
    });
  };
  const luminance = color => rgb(color).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => p - q); return (y + .05) / (x + .05); };
  /// White or ink: the one that is easier to read on the worst of these colors.
  const readable = colors => {
    const worst = text => Math.min(...colors.map(c => ratio(text, c)));
    return worst(WHITE) * 1.25 >= worst(INK) ? WHITE : INK;
  };

  // MARK: Shapes. The same formulas are in the shaders below.
  const crest = (i, x) => 1.02 + i * .25 + .10 * Math.sin(x * (3.1 + i * .5) + i * 2.3) + .03 * Math.sin(x * 7 + i);

  const common = `precision highp float;
uniform vec2 size; uniform vec4 view; uniform vec3 dim; uniform vec2 part; uniform vec2 gradient;
float edge(float d){ return clamp(.5 - d / (view.z * 1.4), 0., 1.); }
float grain(vec2 p){ return (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .012; }
vec2 place(){ return vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) * view.z + view.xy; }
`;
  // view: left, top and units in one pixel. part: 1 draws the back or the front. ground: a flat last dune at this height.
  const dunes = common + `uniform vec3 sky[4]; uniform vec3 sun; uniform vec3 sand[8]; uniform vec4 disc; uniform vec4 ground;
vec3 ramp(float t){ t = clamp(t, 0., 1.) * 3.; return t < 1. ? mix(sky[0], sky[1], t) : t < 2. ? mix(sky[1], sky[2], t - 1.) : mix(sky[2], sky[3], t - 2.); }
void main(){
  vec2 p = place(); vec4 c = vec4(0.);
  if (part.x > .5) {
    vec3 s = ramp((p.y - gradient.x) / gradient.y) * dim.x;
    float d = distance(p, disc.xy);
    s = 1. - (1. - s) * (1. - sun * dim.y * .55 * exp(-d / (disc.z * 1.9)));
    c = vec4(mix(s, sun * dim.y, edge(d - disc.z)), 1.);
  }
  if (part.y > .5) for (int n = 0; n < 4; n++) {
    float i = float(n), base = 1.02 + i * .25;
    float crest = base + .10 * sin(p.x * (3.1 + i * .5) + i * 2.3) + .03 * sin(p.x * 7. + i);
    float ridge = .5 + .30 * sin(i * 2.1 + .8) + .22 * sin((p.y - base) * 3.2 + i);
    float side = smoothstep(-.012, .012, p.x - ridge);
    float ripple = .018 * sin(p.y * 95. + 5. * sin(p.x * 5. + i) + p.x * 22.) * (1. - side) * smoothstep(0., .12, p.y - crest);
    vec3 body = n == 0 ? mix(sand[0], sand[1], side) : n == 1 ? mix(sand[2], sand[3], side) : n == 2 ? mix(sand[4], sand[5], side) : mix(sand[6], sand[7], side);
    body = clamp(body * (1. - .30 * clamp((p.y - crest) / .5, 0., 1.)) + ripple, 0., 1.) * dim.z;
    float a = edge(crest - p.y);
    c = vec4(mix(c.rgb, body, a), max(c.a, a));
  }
  if (ground.w > 0.) {
    float a = edge(ground.w + .035 * sin(p.x * 3.4 + 4.2) + .012 * sin(p.x * 7.6) - p.y);
    c = vec4(mix(c.rgb, ground.rgb, a), max(c.a, a));
  }
  gl_FragColor = vec4(c.rgb + grain(gl_FragCoord.xy) * c.a, c.a);
}`;
  const waves = common + `uniform vec3 sky[4]; uniform vec3 sand[8];
void main(){
  vec2 p = place();
  vec3 c = mix(sky[0], sky[1], clamp((p.y - gradient.x) / gradient.y, 0., 1.));
  for (int n = 0; n < 4; n++) {
    float i = float(n), line = .62 + i * .30 + .13 * sin(p.x * 4.2 + i * 1.9 + .4) + .05 * sin(p.x * 8.5 + i * 2.7), depth = p.y - line;
    c *= 1. - .20 * exp(-max(-depth, 0.) / .035) * step(depth, 0.);
    float t = clamp(depth / .55, 0., 1.);
    vec3 body = n == 0 ? mix(sand[0], sand[1], t) : n == 1 ? mix(sand[2], sand[3], t) : n == 2 ? mix(sand[4], sand[5], t) : mix(sand[6], sand[7], t);
    c = mix(c, clamp(body + .16 * exp(-max(depth, 0.) / .012), 0., 1.), edge(-depth));
  }
  gl_FragColor = vec4(c + grain(gl_FragCoord.xy), 1.);
}`;

  // MARK: One WebGL canvas draws everything. The pictures are copied to the canvases on the page.
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  const programs = {};
  const program = source => {
    if (programs[source]) return programs[source];
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }"], [gl.FRAGMENT_SHADER, source]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
    }
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    const at = {};
    return programs[source] = { p, at: name => name in at ? at[name] : at[name] = gl.getUniformLocation(p, name) };
  };
  if (gl) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  /// scene: { sky, sun, sand } as arrays of numbers. view: { left, top, unit } where unit is the width of the wallpaper in CSS pixels.
  const draw = (kind, target, scene, view, { back = true, front = true, dim = [1, 1, 1], gradient = [0, 1.25], disc = [0, 0, 1], ground } = {}) => {
    const box = target.getBoundingClientRect(), scale = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(target.clientWidth * scale), h = Math.round(target.clientHeight * scale);
    if (!gl || !w || !h || !box) return;
    if (target.width !== w) target.width = w;
    if (target.height !== h) target.height = h;
    if (canvas.width < w) canvas.width = w;
    if (canvas.height < h) canvas.height = h;
    const { p, at } = program(kind === "dunes" ? dunes : waves);
    gl.useProgram(p); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(at("size"), w, h);
    gl.uniform4f(at("view"), view.left, view.top, 1 / (view.unit * scale), 0);
    gl.uniform3f(at("dim"), ...dim); gl.uniform2f(at("part"), +back, +front); gl.uniform2f(at("gradient"), ...gradient);
    gl.uniform3fv(at("sky"), scene.sky.length === 12 ? scene.sky : [...scene.sky, ...scene.sky]);
    gl.uniform3fv(at("sand"), scene.sand);
    if (kind === "dunes") {
      gl.uniform3f(at("sun"), ...scene.sun); gl.uniform4f(at("disc"), ...disc, 0);
      gl.uniform4f(at("ground"), ...(ground ? [...ground.color, ground.y] : [0, 0, 0, 0]));
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const context = target.getContext("2d");
    context.clearRect(0, 0, w, h);
    context.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
  };
  return { draw, recolor, readable, luminance, rgb, hex, crest, works: !!gl };
})();
