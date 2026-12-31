import { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftPhase: number;
  driftSpeed: number;
  driftAmp: number;
  alpha: number;
  bokeh: boolean;
}

/**
 * Multi-depth atmospheric snowfall rendered on a lightweight canvas.
 * Automatically disabled when the user prefers reduced motion.
 */
export function SnowBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const createFlake = (randomY: boolean): Flake => {
      const layer = Math.random();
      if (layer > 0.9) {
        // Soft foreground bokeh flakes
        return {
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -12,
          radius: 2.8 + Math.random() * 2.2,
          speedY: 0.75 + Math.random() * 0.55,
          driftPhase: Math.random() * Math.PI * 2,
          driftSpeed: 0.008 + Math.random() * 0.008,
          driftAmp: 1.1 + Math.random() * 0.8,
          alpha: 0.28 + Math.random() * 0.22,
          bokeh: true,
        };
      }
      if (layer > 0.4) {
        // Mid-ground crisp drifting snow
        return {
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -8,
          radius: 1.4 + Math.random() * 1.4,
          speedY: 0.42 + Math.random() * 0.38,
          driftPhase: Math.random() * Math.PI * 2,
          driftSpeed: 0.006 + Math.random() * 0.009,
          driftAmp: 0.55 + Math.random() * 0.55,
          alpha: 0.45 + Math.random() * 0.38,
          bokeh: false,
        };
      }
      // Distant delicate snow dust
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -4,
        radius: 0.7 + Math.random() * 0.8,
        speedY: 0.18 + Math.random() * 0.2,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.004 + Math.random() * 0.006,
        driftAmp: 0.25 + Math.random() * 0.3,
        alpha: 0.22 + Math.random() * 0.25,
        bokeh: false,
      };
    };

    const count = Math.min(135, Math.max(70, Math.floor(width / 11)));
    const flakes: Flake[] = Array.from({ length: count }, () => createFlake(true));

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.driftPhase += f.driftSpeed;
        f.y += f.speedY;
        f.x += Math.sin(f.driftPhase) * f.driftAmp;

        if (f.y > height + 14) {
          Object.assign(f, createFlake(false));
        } else if (f.x < -14) {
          f.x = width + 10;
        } else if (f.x > width + 14) {
          f.x = -10;
        }

        if (f.bokeh) {
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * 1.9);
          grad.addColorStop(0, `rgba(255, 250, 244, ${f.alpha})`);
          grad.addColorStop(1, 'rgba(255, 250, 244, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius * 1.9, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(255, 251, 245, ${f.alpha})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[15] h-full w-full"
    />
  );
}
