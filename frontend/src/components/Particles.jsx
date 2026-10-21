import { useEffect, useRef } from "react";

// Lightweight canvas particle field used behind the hero and CTA.
export default function Particles({ particleColors = ["#fff"], particleCount = 120, speed = 0.1, moveParticlesOnHover = true, hoverRadius = 140, connections = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    let particles = [];
    const pointer = { x: -1000, y: -1000 };
    const colors = particleColors.length ? particleColors : ["#fff"];
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = Array.from({ length: Math.min(particleCount, 260) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.8 + 0.5,
        vx: (Math.random() - 0.5) * speed,
        vy: (Math.random() - 0.5) * speed,
        alpha: Math.random() * 0.55 + 0.2,
        color: colors[Math.floor(Math.random() * colors.length)],
      }));
    };
    const onPointerMove = (event) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
    };
    const onPointerLeave = () => { pointer.x = -1000; pointer.y = -1000; };
    const draw = () => {
      context.clearRect(0, 0, width, height);
      if (connections) {
        for (let i = 0; i < particles.length; i += 1) {
          for (let j = i + 1; j < particles.length; j += 1) {
            const a = particles[i]; const b = particles[j];
            const distance = Math.hypot(a.x - b.x, a.y - b.y);
            if (distance < 112) {
              context.globalAlpha = (1 - distance / 112) * 0.16 * Math.min(a.alpha, b.alpha);
              context.strokeStyle = a.color;
              context.lineWidth = 0.6;
              context.beginPath(); context.moveTo(a.x, a.y); context.lineTo(b.x, b.y); context.stroke();
            }
          }
        }
      }
      for (const particle of particles) {
        particle.x += particle.vx;
        particle.y += particle.vy;
        if (particle.x < 0) particle.x = width;
        if (particle.x > width) particle.x = 0;
        if (particle.y < 0) particle.y = height;
        if (particle.y > height) particle.y = 0;
        if (moveParticlesOnHover) {
          const dx = particle.x - pointer.x;
          const dy = particle.y - pointer.y;
          const distance = Math.hypot(dx, dy);
          if (distance < hoverRadius && distance > 0) {
            particle.x += (dx / distance) * 0.6;
            particle.y += (dy / distance) * 0.6;
          }
        }
        context.globalAlpha = particle.alpha;
        context.fillStyle = particle.color;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      if (speed > 0 || moveParticlesOnHover) frame = requestAnimationFrame(draw);
    };
    const onVisibilityChange = () => {
      if (document.hidden) cancelAnimationFrame(frame);
      else frame = requestAnimationFrame(draw);
    };

    resize();
    draw();
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("resize", resize);
    if (moveParticlesOnHover) {
      canvas.addEventListener("pointermove", onPointerMove);
      canvas.addEventListener("pointerleave", onPointerLeave);
    }
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [particleColors, particleCount, speed, moveParticlesOnHover, hoverRadius, connections]);

  return <canvas ref={canvasRef} className="particle-canvas" style={{ width: "100%", height: "100%", display: "block" }} />;
}
