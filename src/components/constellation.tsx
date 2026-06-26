"use client";
import { useEffect } from "react";

export function ConstellationCanvas() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canvas = document.getElementById("constellation") as HTMLCanvasElement | null;

    /* scroll reveal always runs, even without the canvas */
    const revEls = document.querySelectorAll<HTMLElement>(".reveal");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      revEls.forEach((el) => el.classList.add("in"));
    } else {
      const revObs = new IntersectionObserver(
        (entries) =>
          entries.forEach((e) => {
            if (e.isIntersecting) { e.target.classList.add("in"); revObs.unobserve(e.target); }
          }),
        { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
      );
      revEls.forEach((el) => revObs.observe(el));
    }

    if (!canvas || reduceMotion) return;

    const ctx = canvas.getContext("2d")!;
    let w = 0, h = 0, dpr = 1;
    let particles: { x: number; y: number; vx: number; vy: number; r: number }[] = [];
    const mouse = { x: -999, y: -999 };
    let raf = 0;

    function rand(min: number, max: number) { return Math.random() * (max - min) + min; }

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas!.width = Math.floor(window.innerWidth * dpr);
      h = canvas!.height = Math.floor(window.innerHeight * dpr);
      canvas!.style.width = window.innerWidth + "px";
      canvas!.style.height = window.innerHeight + "px";
      const count = Math.max(36, Math.min(90, Math.round((window.innerWidth * window.innerHeight) / 18000)));
      particles = Array.from({ length: count }, () => ({
        x: rand(0, w), y: rand(0, h),
        vx: rand(-0.18, 0.18) * dpr, vy: rand(-0.18, 0.18) * dpr,
        r: rand(0.6, 1.7) * dpr,
      }));
    }

    function step() {
      ctx.clearRect(0, 0, w, h);
      const linkDist = 130 * dpr;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(32,178,166,0.55)";
        ctx.fill();
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x, dy = p.y - q.y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < linkDist) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(32,178,166,${0.12 * (1 - d / linkDist)})`;
            ctx.lineWidth = dpr * 0.6;
            ctx.stroke();
          }
        }
        const mdx = p.x - mouse.x, mdy = p.y - mouse.y;
        const md = Math.sqrt(mdx * mdx + mdy * mdy);
        if (md < 170 * dpr) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = `rgba(61,213,200,${0.18 * (1 - md / (170 * dpr))})`;
          ctx.lineWidth = dpr * 0.7;
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(step);
    }

    function onMove(e: MouseEvent) { mouse.x = e.clientX * dpr; mouse.y = e.clientY * dpr; }
    function onLeave() { mouse.x = -999; mouse.y = -999; }
    let resizeTimer = 0;
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { cancelAnimationFrame(raf); size(); raf = requestAnimationFrame(step); }, 180);
    }

    size();
    raf = requestAnimationFrame(step);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseleave", onLeave);
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return null;
}
