import { useEffect, useRef } from 'react';
import type { EnvironmentState } from '../services/environment';

interface WeatherOverlayProps {
  environment: EnvironmentState | null;
  enabled: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  size: number;
  alpha: number;
}

/**
 * Lightweight, pointer-events-none atmospheric overlay rendering:
 * - Subtle time-of-day ambient wash (golden hour, twilight, night moonlight)
 * - Soft mist/haze for fog, cloudy, rain, storm, and snow
 * - Crisp voxel-inspired pixel raindrops & snowflakes (pauses when tab hidden)
 */
export function WeatherOverlay({ environment, enabled }: WeatherOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled || !environment) return;
    const kind = environment.weather.kind;
    if (kind !== 'rain' && kind !== 'snow' && kind !== 'storm') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = kind === 'storm' ? 96 : kind === 'rain' ? 68 : 52;
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: kind === 'snow' ? (Math.random() - 0.5) * 26 : kind === 'storm' ? -150 : -70,
      vy:
        kind === 'snow'
          ? 28 + Math.random() * 34
          : kind === 'storm'
            ? 520 + Math.random() * 200
            : 380 + Math.random() * 140,
      len: kind === 'storm' ? 18 : 13,
      size: kind === 'snow' ? 3 + Math.floor(Math.random() * 3) : 2,
      alpha: kind === 'snow' ? 0.65 + Math.random() * 0.3 : 0.38 + Math.random() * 0.25,
    }));

    let rafId = 0;
    let lastTs = performance.now();
    let flashAlpha = 0;
    let nextFlashAt = performance.now() + 4500 + Math.random() * 6000;

    const tick = (ts: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastTs = ts;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      if (kind === 'storm') {
        if (ts >= nextFlashAt) {
          flashAlpha = 0.22;
          nextFlashAt = ts + 5000 + Math.random() * 9000;
        }
        if (flashAlpha > 0.005) {
          ctx.fillStyle = `rgba(220, 236, 255, ${flashAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
          flashAlpha *= Math.exp(-9 * dt);
        }
      }

      if (kind === 'snow') {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.8;
        for (const p of particles) {
          p.x += (p.vx + Math.sin(ts * 0.0012 + p.size * 3) * 14) * dt;
          p.y += p.vy * dt;
          if (p.y > h + 8) {
            p.y = -8;
            p.x = Math.random() * w;
          }
          if (p.x < -8) p.x = w + 8;
          if (p.x > w + 8) p.x = -8;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        }
        ctx.globalAlpha = 1;
      } else {
        // Single batched draw call instead of per-drop beginPath/stroke for 60fps
        ctx.lineWidth = kind === 'storm' ? 2 : 1.5;
        ctx.strokeStyle = environment.phase === 'night' ? '#b8d4ff' : '#dbeafe';
        ctx.globalAlpha = 0.48;
        ctx.beginPath();
        for (const p of particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y > h + 20 || p.x < -20) {
            p.y = -20 - Math.random() * 40;
            p.x = Math.random() * (w + 180);
          }
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 0.032, p.y + p.len);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [enabled, environment?.weather.kind, environment?.phase]);

  if (!enabled || !environment) return null;

  const hasParticles =
    environment.weather.kind === 'rain' ||
    environment.weather.kind === 'snow' ||
    environment.weather.kind === 'storm';

  return (
    <>
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 8,
          backgroundColor: environment.ambientTint,
          transition: 'background-color 1200ms ease',
        }}
      />
      {environment.hazeOpacity > 0.01 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 9,
            background: `linear-gradient(to bottom, ${environment.hazeColor} 0%, transparent 48%, transparent 100%)`,
            opacity: environment.hazeOpacity,
            transition: 'opacity 1200ms ease, background 1200ms ease',
          }}
        />
      )}
      {hasParticles && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 12,
          }}
        />
      )}
    </>
  );
}
