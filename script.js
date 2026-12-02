(function () {
  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Headline: split into animated words ---------- */
  var title = $("title");
  var words = title.textContent.split(" ");
  title.innerHTML = words.map(function (w, i) {
    return '<span class="w" aria-hidden="true"><i style="animation-delay:' + (0.25 + i * 0.12) + 's">' + w + "</i></span>";
  }).join("");

  /* ---------- Scroll progress + cursor glow ---------- */
  window.addEventListener("scroll", function () {
    var h = document.documentElement;
    $("progress").style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100 + "%";
  }, { passive: true });
  window.addEventListener("pointermove", function (e) {
    $("glow").style.left = e.clientX + "px";
    $("glow").style.top = e.clientY + "px";
  });

  /* ---------- Scroll reveal + triggers ---------- */
  function countUp(el) {
    var target = parseFloat(el.dataset.count), dec = +el.dataset.dec || 0, suf = el.dataset.suffix || "";
    var start = performance.now(), dur = 1800;
    (function tick(now) {
      var t = Math.min((now - start) / dur, 1), e = 1 - Math.pow(1 - t, 3);
      el.textContent = (target * e).toFixed(dec) + suf;
      if (t < 1) requestAnimationFrame(tick);
    })(start);
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target;
      el.classList.add("in");
      if (el.classList.contains("stat")) countUp(el.querySelector("strong"));
      io.unobserve(el);
    });
  }, { threshold: 0.2 });
  document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });

  var go = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add("go"); go.unobserve(en.target); }
    });
  }, { threshold: 0.4 });
  [document.querySelector(".steps"), $("bars"), $("lineChart")].forEach(function (el) { go.observe(el); });

  /* ---------- Hero canvas: dots that drift into a trend line ---------- */
  var hc = $("heroCanvas"), hx = hc.getContext("2d"), dots = [], mouse = { x: -999, y: -999 }, phase = 0, W, H;
  function sizeHero() {
    var d = window.devicePixelRatio || 1;
    W = hc.clientWidth; H = hc.clientHeight;
    hc.width = W * d; hc.height = H * d; hx.setTransform(d, 0, 0, d, 0, 0);
    dots = [];
    for (var i = 0; i < 110; i++) {
      var t = i / 110;
      dots.push({
        x: Math.random() * W, y: Math.random() * H,
        tx: W * (0.12 + 0.8 * t), ty: H * (0.85 - 0.6 * t) + (Math.random() - 0.5) * 70,
        r: 3 + Math.random() * 4, c: i % 5 === 0 ? "#ff6b2c" : "#2b3cff"
      });
    }
  }
  sizeHero(); window.addEventListener("resize", sizeHero);
  hc.parentElement.addEventListener("pointermove", function (e) {
    var r = hc.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  });
  var clock = 0;
  function heroLoop() {
    clock += 0.006;
    phase = (Math.sin(clock) + 1) / 2; /* 0 = scattered noise, 1 = pattern */
    var ease = phase * phase * (3 - 2 * phase);
    hx.clearRect(0, 0, W, H);
    if (ease > 0.5) {
      hx.strokeStyle = "rgba(255,107,44," + (ease - 0.5) * 1.6 + ")"; hx.lineWidth = 4; hx.lineCap = "round";
      hx.beginPath(); hx.moveTo(W * 0.1, H * 0.86); hx.lineTo(W * 0.94, H * 0.22); hx.stroke();
    }
    dots.forEach(function (d, i) {
      var nx = d.x + Math.sin(clock * 3 + i) * 30, ny = d.y + Math.cos(clock * 2 + i) * 30;
      var px = nx + (d.tx - nx) * ease, py = ny + (d.ty - ny) * ease;
      var dx = px - mouse.x, dy = py - mouse.y, dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 110) { px += (dx / dist) * (110 - dist) * 0.6; py += (dy / dist) * (110 - dist) * 0.6; }
      hx.globalAlpha = 0.75; hx.fillStyle = d.c;
      hx.beginPath(); hx.arc(px, py, d.r, 0, 6.283); hx.fill();
    });
    hx.globalAlpha = 1;
    if (!reduce) requestAnimationFrame(heroLoop);
  }
  heroLoop();
  if (reduce) { clock = 1.57; heroLoop(); }

  /* ---------- Playground: click to add points, animated best-fit line ---------- */
  var pc = $("playCanvas"), px = pc.getContext("2d"), pts = [], cur = { m: 0, b: 210 }, goal = { m: 0, b: 210, show: false };
  function fit() {
    var n = pts.length;
    if (n < 3) { goal.show = false; $("slope").textContent = "-"; $("rval").textContent = "-"; $("verdict").textContent = "Add at least 3 points."; return; }
    var sx = 0, sy = 0, sxy = 0, sxx = 0, syy = 0;
    pts.forEach(function (p) { sx += p.x; sy += p.y; sxy += p.x * p.y; sxx += p.x * p.x; syy += p.y * p.y; });
    var den = n * sxx - sx * sx; if (!den) return;
    var m = (n * sxy - sx * sy) / den, b = (sy - m * sx) / n;
    var r = (n * sxy - sx * sy) / Math.sqrt(den * (n * syy - sy * sy) || 1);
    goal.m = m; goal.b = b; goal.show = true;
    var vis = -m; /* canvas y grows downward, so flip for readers */
    $("slope").textContent = vis.toFixed(2);
    var rr = -r * (m < 0 ? -1 : 1) * -1; rr = vis >= 0 ? Math.abs(r) : -Math.abs(r);
    $("rval").textContent = rr.toFixed(2);
    var a = Math.abs(r);
    $("verdict").textContent = (a > 0.8 ? "Strong " : a > 0.5 ? "Moderate " : "Weak ") + (vis >= 0 ? "positive" : "negative") + " relationship." + (a < 0.3 ? " Mostly noise." : "");
  }
  function add(x, y) { pts.push({ x: x, y: y, born: performance.now() }); $("nPts").textContent = pts.length; fit(); }
  pc.addEventListener("pointerdown", function (e) {
    var r = pc.getBoundingClientRect();
    add((e.clientX - r.left) * pc.width / r.width, (e.clientY - r.top) * pc.height / r.height);
  });
  $("clear").addEventListener("click", function () { pts = []; $("nPts").textContent = 0; fit(); });
  $("rand").addEventListener("click", function () {
    pts = []; var s = Math.random() * 1.4 - 0.7;
    for (var i = 0; i < 28; i++) { var x = 60 + Math.random() * 680; add(x, 210 + s * (x - 400) + (Math.random() - 0.5) * 140); }
  });
  function playLoop(now) {
    px.clearRect(0, 0, pc.width, pc.height);
    px.strokeStyle = "#e6ebf3"; px.lineWidth = 1;
    for (var g = 0; g < pc.width; g += 50) { px.beginPath(); px.moveTo(g, 0); px.lineTo(g, pc.height); px.stroke(); }
    for (var h = 0; h < pc.height; h += 50) { px.beginPath(); px.moveTo(0, h); px.lineTo(pc.width, h); px.stroke(); }
    cur.m += (goal.m - cur.m) * 0.12; cur.b += (goal.b - cur.b) * 0.12;
    if (goal.show) {
      px.strokeStyle = "#ff6b2c"; px.lineWidth = 5; px.lineCap = "round";
      px.beginPath(); px.moveTo(0, cur.b); px.lineTo(pc.width, cur.m * pc.width + cur.b); px.stroke();
      pts.forEach(function (p) {
        var ly = cur.m * p.x + cur.b; px.strokeStyle = "rgba(43,60,255,.25)"; px.lineWidth = 2;
        px.beginPath(); px.moveTo(p.x, p.y); px.lineTo(p.x, ly); px.stroke();
      });
    }
    pts.forEach(function (p) {
      var age = Math.min((now - p.born) / 400, 1), rad = 9 * (1 + (1 - age) * Math.sin(age * 9) * 0.8) * age;
      px.fillStyle = "#2b3cff"; px.beginPath(); px.arc(p.x, p.y, Math.max(rad, 0), 0, 6.283); px.fill();
      if (age < 1) { px.strokeStyle = "rgba(43,60,255," + (1 - age) + ")"; px.lineWidth = 3; px.beginPath(); px.arc(p.x, p.y, 9 + age * 30, 0, 6.283); px.stroke(); }
    });
    if (!pts.length) { px.fillStyle = "#9aa6b6"; px.font = "22px sans-serif"; px.textAlign = "center"; px.fillText("Click anywhere to add a data point", pc.width / 2, pc.height / 2); }
    requestAnimationFrame(playLoop);
  }
  requestAnimationFrame(playLoop);
})();
