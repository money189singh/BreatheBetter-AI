'use client';

import React, { useEffect, useRef } from 'react';
import type { AtmosphereScene } from '@/lib/weather-atmosphere';

interface WeatherBackdropCanvasProps {
  scene: AtmosphereScene;
}

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  tint: string;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
}

interface CloudLobe {
  ox: number;
  oy: number;
  rx: number;
  ry: number;
  rimBoost: number;
}

interface VolumetricCloud {
  x: number;
  y: number;
  scale: number;
  layer: number; // 0 far, 1 mid, 2 near
  speedFactor: number;
  alpha: number;
  lobes: CloudLobe[];
}

interface SunBeam {
  xFrac: number;
  width: number;
  angle: number;
  phase: number;
  speed: number;
  alpha: number;
}

interface AirMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
  width: number;
  plane: number; // 0 far, 1 mid, 2 foreground
}

interface RainSplash {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  vx: number;
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  swayPhase: number;
  swayAmp: number;
  alpha: number;
  bokeh: boolean;
}

interface WindRibbon {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
  amp: number;
  freq: number;
  phase: number;
  thickness: number;
}

interface LightningBolt {
  segments: Array<{ x1: number; y1: number; x2: number; y2: number; width: number }>;
  originX: number;
  originY: number;
  alpha: number;
  flashAlpha: number;
  flickerPhase: number;
}

function createCloudCluster(width: number, height: number, layer: number): VolumetricCloud {
  const lobeCount = 4 + Math.floor(Math.random() * 3);
  const lobes: CloudLobe[] = [];
  for (let j = 0; j < lobeCount; j++) {
    const spread = (j - (lobeCount - 1) / 2) * (58 + Math.random() * 32);
    const lift = -Math.abs(spread) * 0.14 + (Math.random() - 0.5) * 26;
    lobes.push({
      ox: spread,
      oy: lift,
      rx: 82 + Math.random() * 72 + layer * 22,
      ry: 34 + Math.random() * 28 + layer * 9,
      rimBoost: 0.7 + Math.random() * 0.45,
    });
  }
  return {
    x: Math.random() * (width + 700) - 350,
    y:
      layer === 0
        ? height * (0.06 + Math.random() * 0.16)
        : layer === 1
          ? height * (0.14 + Math.random() * 0.22)
          : height * (0.22 + Math.random() * 0.24),
    scale: 0.75 + layer * 0.28 + Math.random() * 0.25,
    layer,
    speedFactor: 0.42 + layer * 0.48 + Math.random() * 0.2,
    alpha: 0.22 + layer * 0.08 + Math.random() * 0.08,
    lobes,
  };
}

function createLightningBolt(w: number, h: number): LightningBolt {
  const startX = w * (0.3 + Math.random() * 0.48);
  const startY = h * (0.04 + Math.random() * 0.08);
  let x = startX;
  let y = startY;
  const endY = h * (0.5 + Math.random() * 0.24);
  const steps = 14;
  const segments: LightningBolt['segments'] = [];

  for (let i = 0; i < steps; i++) {
    const ny = y + (endY - startY) / steps;
    const nx = x + (Math.random() - 0.46) * 56;
    segments.push({ x1: x, y1: y, x2: nx, y2: ny, width: Math.max(0.7, 2.7 - i * 0.14) });

    if (i > 1 && i < 10 && Math.random() < 0.42) {
      let bx = nx;
      let by = ny;
      const dir = Math.random() < 0.5 ? -1 : 1;
      const subSteps = 3 + Math.floor(Math.random() * 2);
      for (let b = 0; b < subSteps; b++) {
        const bnx = bx + dir * (16 + Math.random() * 28);
        const bny = by + 16 + Math.random() * 24;
        segments.push({ x1: bx, y1: by, x2: bnx, y2: bny, width: Math.max(0.45, 1.3 - b * 0.28) });
        bx = bnx;
        by = bny;
      }
    }
    x = nx;
    y = ny;
  }

  return {
    segments,
    originX: startX,
    originY: startY,
    alpha: 1,
    flashAlpha: 0.3,
    flickerPhase: 0,
  };
}

export default function WeatherBackdropCanvas({ scene }: WeatherBackdropCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<AtmosphereScene>(scene);

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    // 1. Multi-tinted twinkling stars
    const starTints = ['#ffffff', '#dceeff', '#fff4dc', '#cfe6ff'];
    const stars: Star[] = Array.from({ length: 145 }, (_, i) => ({
      x: Math.random(),
      y: Math.random() * 0.64,
      r: 0.55 + Math.random() * 1.6,
      baseAlpha: 0.28 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
      speed: 0.65 + Math.random() * 2.1,
      tint: starTints[i % starTints.length],
    }));

    let meteor: Meteor | null = null;
    let nextMeteorIn = 3.2 + Math.random() * 4.5;

    // 2. Sculpted volumetric clouds across 3 parallax layers
    const clouds: VolumetricCloud[] = Array.from({ length: 11 }, (_, i) =>
      createCloudCluster(width, height, i % 3)
    );

    // 3. Crepuscular volumetric sunbeams (Morning / Day / Dusk)
    const sunBeams: SunBeam[] = Array.from({ length: 6 }, (_, i) => ({
      xFrac: 0.42 + i * 0.09,
      width: 65 + Math.random() * 90,
      angle: -0.32 - i * 0.055,
      phase: Math.random() * Math.PI * 2,
      speed: 0.35 + Math.random() * 0.35,
      alpha: 0.055 + Math.random() * 0.055,
    }));

    // 4. Sunlit floating air motes (Morning / Clear Day)
    const motes: AirMote[] = Array.from({ length: 42 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 2.1,
      vx: 10 + Math.random() * 26,
      vy: -6 + Math.random() * 12,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.28,
    }));

    // 5. 3-plane parallax rain drops
    const rainPool: RainDrop[] = Array.from({ length: 440 }, (_, i) => {
      const plane = i % 10 === 0 ? 2 : i % 3 === 0 ? 1 : 0;
      const depth = plane === 2 ? 1.35 : plane === 1 ? 0.9 : 0.52;
      return {
        x: Math.random() * (width + 520) - 260,
        y: Math.random() * height,
        len: (plane === 2 ? 36 : plane === 1 ? 24 : 15) + Math.random() * 14,
        speed: 580 + depth * 640 + Math.random() * 160,
        alpha: plane === 2 ? 0.48 : plane === 1 ? 0.3 : 0.15,
        width: plane === 2 ? 1.75 : plane === 1 ? 1.15 : 0.72,
        plane,
      };
    });

    // 6. Horizon rain splash ripples
    const splashes: RainSplash[] = Array.from({ length: 34 }, () => ({
      x: Math.random() * width,
      y: height * (0.76 + Math.random() * 0.22),
      r: Math.random() * 12,
      maxR: 10 + Math.random() * 18,
      alpha: 0.3 + Math.random() * 0.35,
      vx: 0,
    }));

    // 7. Bokeh + crisp snowfall
    const snowPool: SnowFlake[] = Array.from({ length: 175 }, (_, i) => {
      const bokeh = i % 8 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: bokeh ? 4.5 + Math.random() * 4.5 : 1.1 + Math.random() * 2.4,
        speedY: bokeh ? 48 + Math.random() * 42 : 24 + Math.random() * 54,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: bokeh ? 32 + Math.random() * 34 : 16 + Math.random() * 28,
        alpha: bokeh ? 0.18 + Math.random() * 0.16 : 0.42 + Math.random() * 0.48,
        bokeh,
      };
    });

    // 8. Sweeping aerodynamic wind gust ribbons
    const windPool: WindRibbon[] = Array.from({ length: 34 }, () => ({
      x: Math.random() * width,
      y: height * (0.06 + Math.random() * 0.84),
      len: 140 + Math.random() * 290,
      speed: 440 + Math.random() * 520,
      alpha: 0.08 + Math.random() * 0.15,
      amp: 6 + Math.random() * 14,
      freq: 1.5 + Math.random() * 2,
      phase: Math.random() * Math.PI * 2,
      thickness: 0.9 + Math.random() * 1.4,
    }));

    let activeBolt: LightningBolt | null = null;
    let nextLightningIn = 2.1 + Math.random() * 3.4;

    let rafId = 0;
    let lastTs = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const t = now / 1000;
      const s = sceneRef.current;

      ctx.clearRect(0, 0, width, height);

      // 1. Atmospheric Sky Gradient Wash (preserves vibrant morning/day photo while tinting upper dome)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, s.skyGradient[0]);
      skyGrad.addColorStop(0.52, s.skyGradient[1]);
      skyGrad.addColorStop(1, s.skyGradient[2]);
      ctx.save();
      ctx.globalAlpha =
        s.timeOfDay === 'night'
          ? 0.72
          : s.timeOfDay === 'morning' || s.timeOfDay === 'day'
            ? s.weatherKind === 'rain' || s.weatherKind === 'heavy_rain' || s.weatherKind === 'storm'
              ? 0.62
              : 0.34
            : 0.46;
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      // 2. Night Stars + Occasional Shooting Star Meteor
      if (s.starsOpacity > 0.04) {
        ctx.save();
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          const twinkle = 0.55 + 0.45 * Math.sin(t * st.speed + st.phase);
          ctx.globalAlpha = st.baseAlpha * twinkle * s.starsOpacity;
          ctx.fillStyle = st.tint;
          ctx.beginPath();
          ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Shooting star across clear night sky
        if (!reducedMotion && s.starsOpacity > 0.45) {
          nextMeteorIn -= dt;
          if (nextMeteorIn <= 0 && !meteor) {
            meteor = {
              x: width * (0.2 + Math.random() * 0.55),
              y: height * (0.04 + Math.random() * 0.18),
              vx: 520 + Math.random() * 240,
              vy: 180 + Math.random() * 120,
              len: 90 + Math.random() * 75,
              life: 0,
              maxLife: 0.75 + Math.random() * 0.35,
            };
            nextMeteorIn = 5.5 + Math.random() * 7;
          }
          if (meteor) {
            meteor.life += dt;
            meteor.x += meteor.vx * dt;
            meteor.y += meteor.vy * dt;
            const prog = meteor.life / meteor.maxLife;
            const mAlpha = Math.sin(prog * Math.PI) * s.starsOpacity * 0.85;
            const mag = Math.hypot(meteor.vx, meteor.vy);
            const tx = meteor.x - (meteor.vx / mag) * meteor.len;
            const ty = meteor.y - (meteor.vy / mag) * meteor.len;
            const mGrad = ctx.createLinearGradient(meteor.x, meteor.y, tx, ty);
            mGrad.addColorStop(0, `rgba(255, 255, 255, ${mAlpha})`);
            mGrad.addColorStop(0.35, `rgba(185, 228, 255, ${mAlpha * 0.5})`);
            mGrad.addColorStop(1, 'rgba(185, 228, 255, 0)');
            ctx.strokeStyle = mGrad;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(meteor.x, meteor.y);
            ctx.lineTo(tx, ty);
            ctx.stroke();
            if (meteor.life >= meteor.maxLife) meteor = null;
          }
        }
        ctx.restore();
      }

      // 3. Celestial Bodies & Volumetric Crepuscular Sunbeams
      if (s.celestialMode === 'moon') {
        const mx = width * 0.64;
        const my = height * 0.16;
        // Multi-ring lunar atmospheric corona
        const outerHalo = ctx.createRadialGradient(mx, my, 10, mx, my, 210);
        outerHalo.addColorStop(0, 'rgba(225, 242, 255, 0.36)');
        outerHalo.addColorStop(0.28, 'rgba(165, 210, 250, 0.14)');
        outerHalo.addColorStop(0.62, 'rgba(120, 175, 225, 0.05)');
        outerHalo.addColorStop(1, 'rgba(120, 175, 225, 0)');
        ctx.fillStyle = outerHalo;
        ctx.beginPath();
        ctx.arc(mx, my, 210, 0, Math.PI * 2);
        ctx.fill();

        // Crisp glowing crescent silhouette
        ctx.save();
        ctx.fillStyle = 'rgba(244, 250, 255, 0.94)';
        ctx.shadowColor = 'rgba(205, 234, 255, 0.65)';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(mx, my, 19, 0.35 * Math.PI, 1.65 * Math.PI, false);
        ctx.arc(mx + 8, my - 2, 16, 1.52 * Math.PI, 0.48 * Math.PI, true);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (s.celestialMode === 'sun') {
        const isMorning = s.timeOfDay === 'morning';
        const isDusk = s.timeOfDay === 'dusk';
        const sx = isMorning ? width * 0.72 : isDusk ? width * 0.66 : width * 0.68;
        const sy = isMorning ? height * 0.34 : isDusk ? height * 0.4 : height * 0.14;
        const radius = isMorning || isDusk ? 340 : 270;

        // Solar corona
        const sunGrad = ctx.createRadialGradient(sx, sy, 8, sx, sy, radius);
        if (isMorning) {
          sunGrad.addColorStop(0, 'rgba(255, 246, 212, 0.72)');
          sunGrad.addColorStop(0.24, 'rgba(255, 206, 134, 0.34)');
          sunGrad.addColorStop(0.58, 'rgba(255, 176, 102, 0.12)');
          sunGrad.addColorStop(1, 'rgba(255, 160, 90, 0)');
        } else if (isDusk) {
          sunGrad.addColorStop(0, 'rgba(255, 216, 165, 0.62)');
          sunGrad.addColorStop(0.32, 'rgba(255, 140, 104, 0.28)');
          sunGrad.addColorStop(1, 'rgba(210, 95, 115, 0)');
        } else {
          sunGrad.addColorStop(0, 'rgba(255, 252, 234, 0.56)');
          sunGrad.addColorStop(0.3, 'rgba(195, 236, 255, 0.2)');
          sunGrad.addColorStop(1, 'rgba(165, 224, 255, 0)');
        }
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();

        // Volumetric diagonal god-rays streaming from sun position
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < sunBeams.length; i++) {
          const b = sunBeams[i];
          const pulse = 0.65 + 0.35 * Math.sin(t * b.speed + b.phase);
          const beamAlpha =
            b.alpha * pulse * (isMorning ? 1.35 : isDusk ? 1.15 : 0.8) * (1 - s.cloudDensity * 0.45);
          if (beamAlpha <= 0.005) continue;

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(b.angle + Math.sin(t * 0.18 + b.phase) * 0.03);
          const beamLen = height * 1.12;
          const bGrad = ctx.createLinearGradient(0, 0, 0, beamLen);
          const rayRgb = isMorning
            ? '255, 225, 168'
            : isDusk
              ? '255, 182, 140'
              : '220, 244, 255';
          bGrad.addColorStop(0, `rgba(${rayRgb}, 0)`);
          bGrad.addColorStop(0.16, `rgba(${rayRgb}, ${beamAlpha})`);
          bGrad.addColorStop(0.58, `rgba(${rayRgb}, ${beamAlpha * 0.34})`);
          bGrad.addColorStop(1, `rgba(${rayRgb}, 0)`);
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.moveTo(-b.width * 0.06, 0);
          ctx.lineTo(b.width * 0.06, 0);
          ctx.lineTo(b.width * 1.55, beamLen);
          ctx.lineTo(-b.width * 1.55, beamLen);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 4. Sculpted Multi-Lobe Volumetric Drifting Cloud Formations
      const activeClouds = Math.max(3, Math.round(clouds.length * Math.min(1, s.cloudDensity + 0.14)));
      const baseCloudSpeed = 14 + s.windSpeedNorm * 165;
      const isDarkSky =
        s.timeOfDay === 'night' || s.weatherKind === 'storm' || s.weatherKind === 'heavy_rain';
      const isMorning = s.timeOfDay === 'morning';
      const isDusk = s.timeOfDay === 'dusk';

      for (let i = 0; i < activeClouds; i++) {
        const c = clouds[i];
        if (!reducedMotion) {
          c.x += baseCloudSpeed * c.speedFactor * dt;
          if (c.x - 360 * c.scale > width + 100) {
            c.x = -380 * c.scale;
          }
        }

        const densityScale = 0.42 + s.cloudDensity * 0.9;
        for (let j = 0; j < c.lobes.length; j++) {
          const lobe = c.lobes[j];
          const lx = c.x + lobe.ox * c.scale;
          const ly = c.y + lobe.oy * c.scale;
          const rx = lobe.rx * c.scale;
          const ry = lobe.ry * c.scale;
          const a = Math.min(0.42, c.alpha * densityScale * (0.7 + 0.3 * lobe.rimBoost));

          // Offset highlight center slightly upward for volumetric rim lighting
          const grad = ctx.createRadialGradient(
            lx + (isMorning ? rx * 0.15 : 0),
            ly - ry * 0.28,
            ry * 0.12,
            lx,
            ly,
            rx
          );
          if (isDarkSky) {
            grad.addColorStop(0, `rgba(148, 178, 198, ${a * 0.65})`);
            grad.addColorStop(0.45, `rgba(48, 72, 92, ${a * 0.56})`);
            grad.addColorStop(1, 'rgba(10, 22, 34, 0)');
          } else if (isMorning) {
            grad.addColorStop(0, `rgba(255, 240, 208, ${a * 0.78})`);
            grad.addColorStop(0.48, `rgba(230, 214, 210, ${a * 0.42})`);
            grad.addColorStop(1, 'rgba(130, 168, 202, 0)');
          } else if (isDusk) {
            grad.addColorStop(0, `rgba(255, 192, 156, ${a * 0.74})`);
            grad.addColorStop(0.5, `rgba(132, 114, 146, ${a * 0.45})`);
            grad.addColorStop(1, 'rgba(34, 42, 68, 0)');
          } else {
            grad.addColorStop(0, `rgba(250, 253, 255, ${a * 0.76})`);
            grad.addColorStop(0.5, `rgba(196, 222, 242, ${a * 0.4})`);
            grad.addColorStop(1, 'rgba(120, 172, 212, 0)');
          }

          ctx.save();
          ctx.translate(lx, ly);
          ctx.scale(1, ry / rx);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 5. Sunlit Floating Atmospheric Motes (Morning & Clear Day)
      if ((isMorning || s.timeOfDay === 'day') && s.rainIntensity < 0.15 && s.snowIntensity < 0.1) {
        ctx.save();
        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          if (!reducedMotion) {
            m.x += (m.vx + s.windSpeedNorm * 65) * dt;
            m.y += (m.vy + Math.sin(t * 1.2 + m.phase) * 9) * dt;
            if (m.x > width + 10) m.x = -10;
            if (m.y < -10) m.y = height + 10;
            if (m.y > height + 10) m.y = -10;
          }
          const glow = 0.55 + 0.45 * Math.sin(t * 1.8 + m.phase);
          ctx.fillStyle = isMorning
            ? `rgba(255, 240, 200, ${m.alpha * glow})`
            : `rgba(240, 250, 255, ${m.alpha * glow * 0.85})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 6. Layered Fog / Mist Drift
      if (s.fogIntensity > 0.18) {
        ctx.save();
        for (let f = 0; f < 3; f++) {
          const offset = Math.sin(t * (0.2 + f * 0.08) + f * 2.1) * 110;
          const fy = height * (0.56 + f * 0.15);
          const fogGrad = ctx.createLinearGradient(0, fy - 100, 0, fy + 120);
          fogGrad.addColorStop(0, 'rgba(210, 228, 238, 0)');
          fogGrad.addColorStop(0.5, `rgba(210, 228, 238, ${s.fogIntensity * 0.16})`);
          fogGrad.addColorStop(1, 'rgba(210, 228, 238, 0)');
          ctx.fillStyle = fogGrad;
          ctx.fillRect(offset - 140, fy - 100, width + 280, 220);
        }
        ctx.restore();
      }

      // 7. Aerodynamic Fast Wind Ribbons (gust streams)
      if (s.windSpeedNorm >= 0.24) {
        const activeWind = Math.round(windPool.length * Math.min(1, (s.windSpeedNorm - 0.16) * 1.35));
        const speedMult = 0.7 + s.windSpeedNorm * 1.95;
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < activeWind; i++) {
          const w = windPool[i];
          if (!reducedMotion) {
            w.x += w.speed * speedMult * dt;
            if (w.x - w.len > width + 80) {
              w.x = -w.len - Math.random() * 180;
              w.y = height * (0.06 + Math.random() * 0.82);
            }
          }
          const grad = ctx.createLinearGradient(w.x, w.y, w.x + w.len, w.y);
          const alpha = Math.min(0.36, w.alpha * (0.5 + s.windSpeedNorm * 1.35));
          grad.addColorStop(0, 'rgba(224, 244, 255, 0)');
          grad.addColorStop(0.45, `rgba(224, 244, 255, ${alpha})`);
          grad.addColorStop(1, 'rgba(224, 244, 255, 0)');

          ctx.strokeStyle = grad;
          ctx.lineWidth = w.thickness * (0.8 + s.windSpeedNorm * 0.85);
          ctx.beginPath();
          const p1x = w.x + w.len * 0.35;
          const p2x = w.x + w.len * 0.72;
          const dy1 = Math.sin(t * w.freq + w.phase) * w.amp;
          const dy2 = Math.cos(t * w.freq + w.phase) * w.amp * 0.7;
          ctx.moveTo(w.x, w.y);
          ctx.bezierCurveTo(p1x, w.y + dy1, p2x, w.y + dy2, w.x + w.len, w.y + dy1 * 0.25);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 8. Advanced 3-Plane Parallax Wind-Driven Rain + Horizon Splash Ripples
      if (s.rainIntensity > 0.05) {
        const dropCount = Math.round(rainPool.length * s.rainIntensity);
        const angleRad = (s.windAngleDeg * Math.PI) / 180;
        const sinA = Math.sin(angleRad);
        const cosA = Math.cos(angleRad);
        const windBoost = 0.82 + s.windSpeedNorm * 1.25;

        // Soft drifting diagonal rain-curtain mist sheets
        if (s.rainIntensity > 0.45) {
          ctx.save();
          for (let c = 0; c < 3; c++) {
            const cx = ((t * (120 + c * 65) * windBoost + c * 420) % (width + 500)) - 250;
            const sheetGrad = ctx.createLinearGradient(cx, 0, cx + 220, height);
            sheetGrad.addColorStop(0, 'rgba(185, 222, 244, 0)');
            sheetGrad.addColorStop(0.5, `rgba(185, 222, 244, ${0.065 * s.rainIntensity})`);
            sheetGrad.addColorStop(1, 'rgba(185, 222, 244, 0)');
            ctx.fillStyle = sheetGrad;
            ctx.beginPath();
            ctx.moveTo(cx, 0);
            ctx.lineTo(cx + 190, 0);
            ctx.lineTo(cx + 190 + height * sinA * 0.65, height);
            ctx.lineTo(cx + height * sinA * 0.65, height);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Batched 3-plane parallax rain streaks (far, mid, luminous foreground)
        ctx.save();
        ctx.lineCap = 'round';

        const rainMult = 0.85 + s.rainIntensity * 0.6 + s.windSpeedNorm * 0.55;
        for (let i = 0; i < dropCount; i++) {
          const d = rainPool[i];
          if (!reducedMotion) {
            const v = d.speed * windBoost;
            d.x += v * sinA * dt;
            d.y += v * cosA * dt;
            if (d.y > height + 36 || d.x > width + 260) {
              d.y = -24 - Math.random() * 140;
              d.x = Math.random() * (width + 520) - 300;
            }
          }
        }

        const planeConfigs: Array<{ plane: 0 | 1 | 2; width: number; color: string }> = [
          {
            plane: 0,
            width: 0.78,
            color: `rgba(196, 226, 248, ${Math.min(0.32, 0.16 + s.rainIntensity * 0.14)})`,
          },
          {
            plane: 1,
            width: 1.2,
            color: `rgba(214, 238, 255, ${Math.min(0.52, 0.26 + s.rainIntensity * 0.24)})`,
          },
          {
            plane: 2,
            width: 1.85,
            color: `rgba(236, 248, 255, ${Math.min(0.76, 0.44 + s.rainIntensity * 0.3)})`,
          },
        ];

        for (let p = 0; p < planeConfigs.length; p++) {
          const cfg = planeConfigs[p];
          ctx.strokeStyle = cfg.color;
          ctx.lineWidth = cfg.width;
          ctx.beginPath();
          for (let i = 0; i < dropCount; i++) {
            const d = rainPool[i];
            if (d.plane !== cfg.plane) continue;
            const streakLen = d.len * rainMult;
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x + streakLen * sinA, d.y + streakLen * cosA);
          }
          ctx.stroke();
        }
        ctx.restore();

        // Horizon rain-impact splash ripples & rebound spray
        if (!reducedMotion && s.rainIntensity > 0.35) {
          const activeSplashes = Math.round(splashes.length * s.rainIntensity);
          ctx.save();
          for (let i = 0; i < activeSplashes; i++) {
            const sp = splashes[i];
            sp.r += (26 + s.rainIntensity * 22) * dt;
            if (sp.r >= sp.maxR) {
              sp.r = 1;
              sp.x = Math.random() * width;
              sp.y = height * (0.76 + Math.random() * 0.22);
              sp.maxR = 9 + Math.random() * 16;
            }
            const progress = sp.r / sp.maxR;
            const ringAlpha = (1 - progress) * 0.28 * s.rainIntensity;
            ctx.strokeStyle = `rgba(220, 242, 255, ${ringAlpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.28, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 9. Bokeh + Crystalline Snowfall
      if (s.snowIntensity > 0.05) {
        const flakeCount = Math.round(snowPool.length * s.snowIntensity);
        const windDriftX = 24 + s.windSpeedNorm * 210;
        ctx.save();
        for (let i = 0; i < flakeCount; i++) {
          const fl = snowPool[i];
          if (!reducedMotion) {
            fl.y += fl.speedY * dt;
            fl.x += (windDriftX + Math.sin(t * 1.7 + fl.swayPhase) * fl.swayAmp) * dt;
            if (fl.y > height + 14) {
              fl.y = -14;
              fl.x = Math.random() * (width + 160) - 120;
            }
            if (fl.x > width + 24) fl.x = -24;
          }
          if (fl.bokeh) {
            const bg = ctx.createRadialGradient(fl.x, fl.y, 0.5, fl.x, fl.y, fl.r);
            bg.addColorStop(0, `rgba(245, 252, 255, ${fl.alpha})`);
            bg.addColorStop(1, 'rgba(245, 252, 255, 0)');
            ctx.fillStyle = bg;
          } else {
            ctx.fillStyle = `rgba(240, 249, 255, ${fl.alpha})`;
          }
          ctx.beginPath();
          ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 10. Volumetric Storm Sheet Lightning & Multi-Branch Electric Forks
      if (s.lightningActive && !reducedMotion) {
        nextLightningIn -= dt;
        if (nextLightningIn <= 0 && !activeBolt) {
          activeBolt = createLightningBolt(width, height);
          nextLightningIn = 3.2 + Math.random() * 4.8;
        }
        if (activeBolt) {
          activeBolt.flickerPhase += dt * 28;
          const flicker = 0.72 + 0.28 * Math.sin(activeBolt.flickerPhase);

          // Internal cloud illumination radial burst
          if (activeBolt.flashAlpha > 0.006) {
            ctx.save();
            const burst = ctx.createRadialGradient(
              activeBolt.originX,
              activeBolt.originY + 50,
              10,
              activeBolt.originX,
              activeBolt.originY + 50,
              width * 0.55
            );
            burst.addColorStop(0, `rgba(220, 242, 255, ${activeBolt.flashAlpha * flicker * 1.4})`);
            burst.addColorStop(0.5, `rgba(170, 214, 245, ${activeBolt.flashAlpha * 0.55})`);
            burst.addColorStop(1, 'rgba(170, 214, 245, 0)');
            ctx.fillStyle = burst;
            ctx.fillRect(0, 0, width, height);
            ctx.restore();
          }

          // Electric bolt core + luminous cyan outer glow
          ctx.save();
          ctx.lineCap = 'round';
          ctx.shadowColor = 'rgba(165, 224, 255, 0.95)';
          ctx.shadowBlur = 20;
          for (const seg of activeBolt.segments) {
            ctx.strokeStyle = `rgba(240, 250, 255, ${Math.min(1, activeBolt.alpha * flicker)})`;
            ctx.lineWidth = seg.width;
            ctx.beginPath();
            ctx.moveTo(seg.x1, seg.y1);
            ctx.lineTo(seg.x2, seg.y2);
            ctx.stroke();
          }
          ctx.restore();

          activeBolt.alpha -= dt * 2.8;
          activeBolt.flashAlpha -= dt * 1.25;
          if (activeBolt.alpha <= 0) {
            activeBolt = null;
          }
        }
      } else {
        activeBolt = null;
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none select-none z-[1]"
    />
  );
}
