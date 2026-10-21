import { useEffect, useRef } from "react";
import useReducedMotion from "../hooks/useReducedMotion";
import "./HeroBackground.css";

const COLORS = ["#a855f7", "#ff7a1a", "#ec4899", "#f59e0b", "#22d3ee", "#14b8a6", "#ff4d6d"];
const rand = (a, b) => a + Math.random() * (b - a);

const K = 3;           // every node connects to its 3 nearest nodes
const MAXD = 190;      // longest allowed link in px

// Hover movement
const HOVER_R = 190;   // how far from the cursor nodes react (px)
const PUSH = 70;       // how far the closest nodes get pushed (px)
const EASE = 0.1;      // 0 to 1: lower = slower, softer movement

// density: how many nodes (2.5 = reference look)
// avoid:   CSS selector of the element to keep clear (the research map). Use avoid={null} to turn this off.
// clear:   size of the clear area around the whole map. 1 = covers the map completely, 0.8 = lets the network come closer.
export default function HeroBackground({ density = 2.5, avoid = ".research-map", clear = 1 }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const mapEl = avoid ? document.querySelector(avoid) : null;
    let w = 0, h = 0, nodes = [], edges = [], halves = [], zone = null, builtSig = "", raf = 0, resizeTimer;
    const mouse = { x: -999, y: -999 };

    // The clear area: an ellipse around the WHOLE map (a little bigger than the map itself), in canvas coordinates
    const measureZone = () => {
      if (!mapEl) return null;
      const c = canvas.getBoundingClientRect();
      const m = mapEl.getBoundingClientRect();
      if (!m.width) return null;
      return {
        cx: m.left - c.left + m.width / 2,
        cy: m.top - c.top + m.height / 2,
        rx: (m.width / 2) * 1.12 * clear,
        ry: (m.height / 2) * 1.12 * clear,
      };
    };
    const inZone = (x, y) => zone && ((x - zone.cx) / zone.rx) ** 2 + ((y - zone.cy) / zone.ry) ** 2 < 1;

    // A short "fingerprint" of the layout, so we only rebuild when something really moved
    const sig = () => {
      const z = measureZone();
      return `${canvas.clientWidth}x${canvas.clientHeight}|${z ? [z.cx, z.cy, z.rx].map(Math.round).join(",") : "-"}`;
    };

    // 1) Build the network
    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2); // keeps it sharp on retina screens
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      zone = measureZone();

      // Group centres on a jittered GRID that starts a little outside the screen,
      // so every corner and edge is covered (no random gaps)
      const groups = Math.max(8, Math.round(((w * h) / 80000) * density));
      const cell = Math.sqrt((w * h) / groups) * 1.15;
      nodes = [];
      for (let gy = -cell * 0.3; gy < h + cell * 0.3; gy += cell) {
        for (let gx = -cell * 0.3; gx < w + cell * 0.3; gx += cell) {
          const color = COLORS[Math.floor(Math.random() * COLORS.length)];
          const cx = gx + cell / 2 + rand(-0.35, 0.35) * cell;
          const cy = gy + cell / 2 + rand(-0.35, 0.35) * cell;
          const spread = rand(50, 130);
          const count = Math.round(rand(6, 11));
          for (let k = 0; k < count; k++) {
            const bx = cx + rand(-spread, spread);
            const by = cy + rand(-spread, spread) * 0.8;
            if (inZone(bx, by)) continue; // nothing around the map
            nodes.push({
              color, bx, by,
              amp: rand(3, 9),                // idle drift distance
              sp: rand(0.00012, 0.00032),     // idle drift speed
              ph: rand(0, 6.28),              // phase, so nodes don't move in sync
              r: rand(0.9, 1.7),
              big: Math.random() < 0.18,      // a few slightly bigger nodes
              ox: 0, oy: 0,                   // how far the cursor has pushed this node right now
              x: 0, y: 0,
            });
          }
        }
      }

      // Connect each node to its nearest nodes across the whole screen
      const seen = new Set();
      edges = [];
      nodes.forEach((a, i) => {
        const close = [];
        nodes.forEach((b, j) => {
          if (j === i) return;
          const d = Math.hypot(a.bx - b.bx, a.by - b.by);
          if (d < MAXD) close.push([j, d]);
        });
        close.sort((p, q) => p[1] - q[1]);
        close.slice(0, K).forEach(([j]) => {
          const b = nodes[j];
          // skip any line that would cut across the clear area
          if ([0.2, 0.4, 0.5, 0.6, 0.8].some((t) => inZone(a.bx + (b.bx - a.bx) * t, a.by + (b.by - a.by) * t))) return;
          const key = i < j ? `${i}-${j}` : `${j}-${i}`;
          if (!seen.has(key)) { seen.add(key); edges.push([i, j]); }
        });
      });

      // Each line is drawn as two halves, each half in its own node's colour (grouped by colour for speed)
      const byColor = {};
      for (const [i, j] of edges) {
        (byColor[nodes[i].color] ||= []).push([i, j]);
        (byColor[nodes[j].color] ||= []).push([j, i]);
      }
      halves = Object.entries(byColor);
      builtSig = sig();
    };

    // 2) Draw one frame
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);

      for (const p of nodes) {
        // Idle drift around the home position
        const hx = p.bx + Math.cos(t * p.sp + p.ph) * p.amp;
        const hy = p.by + Math.sin(t * p.sp * 1.3 + p.ph) * p.amp;

        // Hover: nodes close to the cursor get pushed away from it (stronger the closer they are)
        let tx = 0, ty = 0;
        const dx = hx - mouse.x, dy = hy - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < HOVER_R && d > 0.001) {
          const f = (1 - d / HOVER_R) ** 2 * PUSH;
          tx = (dx / d) * f;
          ty = (dy / d) * f;
        }
        // Ease toward the push (and back to 0 when the cursor leaves), so it moves smoothly
        p.ox += (tx - p.ox) * EASE;
        p.oy += (ty - p.oy) * EASE;

        p.x = hx + p.ox;
        p.y = hy + p.oy;
      }

      // Thin faint lines (they follow the nodes, so the web stretches around the cursor)
      ctx.shadowBlur = 0;
      ctx.lineWidth = 0.8;
      ctx.globalAlpha = 0.32;
      for (const [color, list] of halves) {
        ctx.strokeStyle = color;
        ctx.beginPath();
        for (const [f, to] of list) {
          const a = nodes[f], b = nodes[to];
          ctx.moveTo(a.x, a.y);
          ctx.lineTo((a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        ctx.stroke();
      }

      // Tiny dots with a soft constant glow (no hover glow)
      for (const p of nodes) {
        const twinkle = 0.7 + 0.3 * Math.sin(t * 0.002 + p.ph);
        ctx.globalAlpha = 0.55 * twinkle + 0.2;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.big ? 8 : 4;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.big ? p.r * 1.8 : p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    // 3) Animate only while the hero is on screen
    const loop = (t) => { draw(t); raf = requestAnimationFrame(loop); };
    const start = () => { if (!raf && !reduced) raf = requestAnimationFrame(loop); };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };

    build();
    draw(0); // people with reduced motion get this still frame
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()));
    io.observe(canvas);

    // Rebuild when the hero OR the map changes size or position
    const ro = new ResizeObserver(() => {
      if (sig() === builtSig) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { build(); draw(0); }, 120);
    });
    ro.observe(canvas);
    if (mapEl) ro.observe(mapEl);

    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    };
    const onLeave = () => { mouse.x = mouse.y = -999; };
    window.addEventListener("mousemove", onMove);
    document.addEventListener("mouseleave", onLeave);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      clearTimeout(resizeTimer);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [density, avoid, clear, reduced]);

  return (
    <div className="hero-bg neural" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}