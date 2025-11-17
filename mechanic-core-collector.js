export function createCoreCollectorMechanic() {
  return {
    id: "core-collector",
    name: "Core Collector",
    description: "Harvest unstable signal cores to keep the reactor alive.",
    init: () => ({
      stats: {
        score: 0,
        combo: 1,
        comboTimer: 0,
        comboWindow: 2800,
        energy: 70,
        energyDrainPerSecond: 3.4,
        energyGainPerOrb: 12,
      },
      signalOrbs: [],
      pulseRings: [],
      maxOrbs: 4,
    }),
    update(delta, api, state) {
      const { stats, signalOrbs, pulseRings } = state;
      const clamp = api.clamp;

      while (signalOrbs.length < state.maxOrbs) {
        spawnOrb(signalOrbs, api);
      }

      stats.energy = clamp(
        stats.energy - stats.energyDrainPerSecond * (delta / 1000),
        0,
        100
      );

      if (stats.comboTimer > 0) {
        stats.comboTimer = Math.max(0, stats.comboTimer - delta);
        if (stats.comboTimer === 0) {
          stats.combo = 1;
        }
      }

      for (let i = pulseRings.length - 1; i >= 0; i--) {
        pulseRings[i].age += delta;
        if (pulseRings[i].age >= pulseRings[i].duration) {
          pulseRings.splice(i, 1);
        }
      }

      const playerRadius = api.player.size * 0.55;
      for (let i = signalOrbs.length - 1; i >= 0; i--) {
        const orb = signalOrbs[i];
        orb.ttl -= delta;
        if (orb.ttl <= 0) {
          signalOrbs.splice(i, 1);
          stats.combo = 1;
          stats.comboTimer = 0;
          stats.energy = clamp(stats.energy - 6, 0, 100);
          continue;
        }

        const distance = Math.hypot(api.player.x - orb.x, api.player.y - orb.y);
        if (distance < playerRadius + orb.radius) {
          signalOrbs.splice(i, 1);
          stats.score += Math.round(40 * stats.combo);
          stats.energy = clamp(stats.energy + stats.energyGainPerOrb, 0, 100);
          stats.combo = clamp(stats.combo + 0.35, 1, 5);
          stats.comboTimer = stats.comboWindow;
          pulseRings.push({ x: orb.x, y: orb.y, age: 0, duration: 650 });
        }
      }
    },
    render(ctx, now, api, state) {
      const clamp = api.clamp;
      const { signalOrbs, pulseRings, stats } = state;

      pulseRings.forEach((ring) => {
        const t = clamp(ring.age / ring.duration, 0, 1);
        const radius = 15 + t * 140;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.8 - t);
        ctx.strokeStyle = "rgba(80, 150, 255, 0.7)";
        ctx.lineWidth = 1.5 + t * 3;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      signalOrbs.forEach((orb) => {
        const lifeRatio = clamp(orb.ttl / orb.maxTtl, 0, 1);
        const flicker = 0.85 + Math.sin((now - orb.spawnedAt) * 0.009 + orb.phase) * 0.15;
        const radius = orb.baseRadius * flicker;
        const gradient = ctx.createRadialGradient(
          orb.x,
          orb.y,
          radius * 0.2,
          orb.x,
          orb.y,
          radius * 1.6
        );
        gradient.addColorStop(0, "rgba(180, 240, 255, 0.95)");
        gradient.addColorStop(0.5, "rgba(90, 150, 255, 0.45)");
        gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.save();
        ctx.globalAlpha = 0.4 + lifeRatio * 0.6;
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, radius * 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = `rgba(150, 205, 255, ${0.5 + lifeRatio * 0.4})`;
        ctx.lineWidth = 1.5 + (1 - lifeRatio) * 2.5;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      const energyRatio = stats.energy / 100;
      const barX = 24;
      const barY = 24;
      const barWidth = 220;
      const barHeight = 8;
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(barX, barY, barWidth, barHeight);
      ctx.shadowColor = "rgba(90, 180, 255, 0.7)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "rgba(90, 200, 255, 0.9)";
      ctx.fillRect(barX, barY, barWidth * energyRatio, barHeight);
      ctx.restore();

      ctx.save();
      ctx.font = "600 14px 'Segoe UI', system-ui";
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillText(`Reactor: ${Math.round(stats.energy)}%`, barX, barY - 6);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillText("Collect signal cores to keep the reactor stable", barX, barY + 28);
      ctx.restore();
    },
    overlay(state, api) {
      const stats = state.stats;
      const comboText = stats.combo > 1.05 ? ` · Combo x${stats.combo.toFixed(1)}` : "";
      return {
        hud: `<strong>Energy:</strong> ${Math.round(stats.energy)}% · Score ${api.padScore(stats.score)}${comboText}`,
        hint: "Collect unstable signal cores before they burn out.",
      };
    },
  };
}

function spawnOrb(pool, api) {
  const margin = 80;
  const radius = 14 + api.random() * 12;
  const ttl = 6000 + api.random() * 4000;
  pool.push({
    x: margin + api.random() * (api.width - margin * 2),
    y: margin + api.random() * (api.height - margin * 2),
    radius,
    baseRadius: radius,
    ttl,
    maxTtl: ttl,
    spawnedAt: performance.now(),
    phase: api.random() * Math.PI * 2,
  });
}
