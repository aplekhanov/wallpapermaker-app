// The first screen is the editor of the app: tap a part, pick a color, drag the sun. The page takes its colors from the wallpaper.
(() => {
  "use strict";
  const { draw, recolor, readable, rgb, hex, crest } = Scenes;
  const all = (selector, root = document) => [...root.querySelectorAll(selector)], one = (selector, root = document) => root.querySelector(selector);
  const press = (buttons, pressed) => buttons.forEach(button => button.setAttribute("aria-pressed", button === pressed));
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // MARK: The date and the month
  const today = new Date(), label = options => today.toLocaleDateString("en-US", options);
  all("[data-today]").forEach(node => { node.textContent = `${label({ weekday: "short" })} ${label({ month: "short" })} ${today.getDate()}`; });
  all("[data-month]").forEach(node => {
    const add = (tag, text) => { const item = document.createElement(tag); item.textContent = text; node.append(item); return item; };
    add("b", label({ month: "long" }));
    [..."SMTWTFS"].forEach(day => add("i", day));
    const first = new Date(today.getFullYear(), today.getMonth(), 1).getDay(), days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    for (let day = 1; day <= days; day++) { const cell = add("span", day); if (day === 1) cell.style.gridColumnStart = first + 1; }
  });

  // MARK: Dunes
  const start = {
    sky: ["#35276b", "#b0477e", "#ff9a6b", "#ffd3a0"], sun: ["#fff0cf"],
    sand: ["#e98a66", "#a84b62", "#db6f57", "#8a3a58", "#be5450", "#6a2c4e", "#93404b", "#471f40"]
  };
  const swatches = [["White", "#f6f3ec"], ["Ink", "#23252f"], ["Honey", "#f2b04a"], ["Coral", "#e96a50"], ["Rose", "#d9608f"], ["Blue", "#4c74e0"], ["Teal", "#2fa594"]];
  const hero = one(".hero"), back = one(".hero-back"), front = one(".hero-front"), handle = one(".sun-handle"), title = one(".hero h1");
  const phones = all("[data-phone]"), parts = all("[data-part]"), reset = one("[data-reset]"), row = one(".swatches");
  let look = structuredClone(start), picked = {}, selected = "sun";
  let moved = null;                       // The place of the sun after a drag, 0...1 of the hero.
  let shown, light = { sky: 1, sun: 1, sand: 1 }, frame = 0, motion = null;

  const numbers = from => Object.fromEntries(Object.entries(from).map(([key, colors]) => [key, colors.flatMap(rgb)]));
  const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(key => [key, a[key].map((v, i) => v + (b[key][i] - v) * t)]));
  shown = numbers(look);

  // Where things are. One unit is the width of a wallpaper.
  const layout = () => {
    const width = hero.clientWidth, height = hero.clientHeight, small = width <= 860;
    const unit = small ? Math.max(width * 1.1, height * .55) : Math.max(width * .62, height * .9), horizon = height * (small ? .43 : .545);
    const text = title.getBoundingClientRect(), box = hero.getBoundingClientRect();
    const radius = small ? width * .115 : Math.min(width * .058, height * .1);
    const home = small ? [width * .8, height * .2] : [Math.min(text.right - box.left + radius * .1, width * .62), text.top - box.top + radius * .95];
    const sun = moved ? [moved[0] * width, moved[1] * height] : home;
    return { width, height, unit, top: 1.02 - horizon / unit, radius, sun };
  };
  const paint = () => {
    frame = 0;
    const at = layout(), view = { left: 0, top: at.top, unit: at.unit }, dim = [light.sky, light.sun, light.sand];
    const color = shown.sand.slice(21).map(v => v * .8), sun = [at.sun[0] / at.unit, at.sun[1] / at.unit + at.top];
    const options = { dim, gradient: [at.top, at.height * .74 / at.unit], disc: [...sun, at.radius / at.unit] };
    draw("dunes", back, shown, view, { ...options, front: false });
    draw("dunes", front, shown, view, { ...options, back: false, ground: { color: color.map(v => Math.max(v, .001)), y: at.top + (at.height - 34) / at.unit } });
    // On the phone, the sun starts at its place in the wallpaper and follows the drag.
    const small = moved ? [.12 + .76 * moved[0], .35 + .85 * moved[1]] : [.66, .78];
    phones.forEach(canvas => {
      if (canvas.clientWidth) draw("dunes", canvas, shown, { left: 0, top: 0, unit: canvas.clientWidth }, { dim, disc: [...small, .115] });
    });
    const size = Math.max(at.radius * 2, 44);
    handle.style.cssText = `width:${size}px;height:${size}px;transform:translate(${at.sun[0] - size / 2}px,${at.sun[1] - size / 2}px)`;
  };
  const refresh = () => { frame ||= requestAnimationFrame(paint); };
  const tint = () => {
    const ground = hex(rgb(look.sand[7]).map(v => v * .8)), style = document.documentElement.style;
    for (const [name, value] of [["--ground", ground], ["--on-ground", readable([ground])], ["--on-sky", readable(look.sky.slice(0, 3))],
      ["--on-sand", readable(look.sand.slice(2, 8))], ["--sky-a", look.sky[0]], ["--sky-b", look.sky[1]]]) style.setProperty(name, value);
    // A soft shadow of the sand below white text. Ink needs none.
    style.setProperty("--shade", readable(look.sand.slice(2, 8)) === "#ffffff" ? `0 1px 14px ${look.sand[7]}aa` : "none");
    one('meta[name="theme-color"]').content = look.sky[0];
  };
  // Moves the colors to the new look. For a moment the other parts are darker, as in the app.
  const animate = focus => {
    const from = shown, to = numbers(look), begin = performance.now(), length = calm.matches ? 0 : 420;
    cancelAnimationFrame(motion);
    const step = now => {
      const t = length ? Math.min(1, (now - begin) / length) : 1, ease = 1 - (1 - t) ** 3;
      shown = mix(from, to, Math.max(0, ease));
      for (const key in light) light[key] = focus && key !== focus ? 1 - .45 * Math.sin(Math.PI * Math.max(0, t)) : 1;
      if (t === 1) for (const key in light) light[key] = 1;
      paint();
      if (t < 1) motion = requestAnimationFrame(step);
    };
    motion = requestAnimationFrame(step);
  };
  const showPanel = () => {
    hero.dataset.selected = selected;
    press(parts, parts.find(button => button.dataset.part === selected));
    const buttons = all("button", row), color = picked[selected];
    press(buttons, buttons.find(button => button.dataset.color === color));
    reset.disabled = !Object.keys(picked).length && !moved;
  };
  const select = part => { selected = part; showPanel(); animate(part); };
  const pick = color => {
    picked[selected] = color;
    look[selected] = recolor(start[selected], color);
    showPanel(); tint(); animate();
  };
  swatches.forEach(([name, color]) => {
    const button = document.createElement("button");
    Object.assign(button, { type: "button", ariaLabel: name });
    button.setAttribute("aria-label", name);
    button.dataset.color = color; button.style.setProperty("--dot", color);
    button.addEventListener("click", () => pick(color));
    row.append(button);
  });
  const any = document.createElement("label"), input = document.createElement("input");
  Object.assign(input, { type: "color", value: "#8a5fd6" }); input.setAttribute("aria-label", "Any color");
  input.addEventListener("input", () => pick(input.value));
  any.append(input); row.append(any);
  parts.forEach(button => button.addEventListener("click", () => select(button.dataset.part)));
  reset.addEventListener("click", () => { look = structuredClone(start); picked = {}; moved = null; showPanel(); tint(); animate(); });

  // A tap on the picture selects the part under the finger.
  hero.addEventListener("click", event => {
    if (event.target.closest("a, button, .panel, .phone, .hero-copy")) return;
    const box = hero.getBoundingClientRect(), at = layout(), x = (event.clientX - box.left) / at.unit, y = (event.clientY - box.top) / at.unit + at.top;
    select(Math.min(...[0, 1, 2, 3].map(i => crest(i, x))) < y ? "sand" : "sky");
  });
  let drag = null;
  const move = (x, y) => { moved = [Math.min(.97, Math.max(.03, x)), Math.min(.6, Math.max(.08, y))]; reset.disabled = false; refresh(); };
  handle.addEventListener("pointerdown", event => {
    const at = layout();
    drag = { x: event.clientX - at.sun[0], y: event.clientY - at.sun[1] };
    handle.setPointerCapture(event.pointerId);
    if (selected !== "sun") select("sun");
  });
  handle.addEventListener("pointermove", event => {
    if (drag) move((event.clientX - drag.x) / hero.clientWidth, (event.clientY - drag.y) / hero.clientHeight);
  });
  ["pointerup", "pointercancel"].forEach(name => handle.addEventListener(name, () => { drag = null; }));
  handle.addEventListener("click", () => { if (selected !== "sun") select("sun"); });
  handle.addEventListener("keydown", event => {
    const step = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = layout();
    move(at.sun[0] / at.width + step[0], at.sun[1] / at.height + step[1]);
  });

  // MARK: Gallery, words and blur
  all(".strip li").forEach(tile => {
    const buttons = all("button", tile), image = one("img", tile);
    buttons.forEach(button => button.addEventListener("click", () => { image.src = `/assets/wallpapers/${button.dataset.image}.webp`; press(buttons, button); }));
  });
  const words = one(".words"), sea = one("canvas", words), phrase = one(".phrase"), fonts = all("[data-font]", one(".fonts"));
  // Blueberry, with lighter waves at the back: there is text on them.
  const milk = { sky: ["#dde4ff", "#a9b8f5"].flatMap(rgb).concat([0, 0, 0, 0, 0, 0]), sand: ["#a6b3f6", "#8f9cf0", "#b7c3f9", "#99a7f1", "#c9d3fd", "#9faef2", "#fbfcff", "#fbfcff"].flatMap(rgb) };
  const paintWords = () => {
    const width = words.clientWidth, height = words.clientHeight, unit = Math.max(width * .72, height * .62);
    // The last wave ends above the lower edge, so the page continues in its color.
    draw("waves", sea, milk, { left: .1, top: 1.62 - height * .84 / unit, unit }, { gradient: [1.62 - height * .84 / unit, height * .5 / unit] });
  };
  fonts.forEach(button => button.addEventListener("click", () => { phrase.dataset.font = button.dataset.font; press(fonts, button); }));
  phrase.addEventListener("paste", event => { event.preventDefault(); document.execCommand("insertText", false, event.clipboardData.getData("text/plain").slice(0, 80)); });
  phrase.addEventListener("beforeinput", event => { if (event.inputType.startsWith("format") || (event.data && phrase.textContent.length > 80)) event.preventDefault(); });
  const blur = one("[data-blur]"), soft = one("[data-soft]");
  const showBlur = () => { soft.style.filter = `blur(${blur.value / 100 * soft.clientWidth * .075}px)`; };
  blur.addEventListener("input", showBlur);

  const layoutAll = () => { refresh(); paintWords(); showBlur(); };
  new ResizeObserver(layoutAll).observe(hero);
  new ResizeObserver(paintWords).observe(words);
  document.fonts?.ready.then(refresh);
  showPanel(); tint(); paint();
})();
