export function createAsteroidDodgeMechanic() {
  return {
    id: "asteroid-dodge",
    name: "Meteor Dodge",
    description: "Dodge drifting asteroids to keep the shield online.",
    init: () => ({
      hazards: [],
      spawnTimer: 0,
      nextSpawn: 650,
      shield: 100,
      elapsed: 0,
      flashTimer: 0,
      hitsTaken: 0,
    }),
    update(delta, api, state) {
      const dt = delta / 1000;
      state.elapsed += delta;
      state.spawnTimer += delta;

      if (state.spawnTimer >= state.nextSpawn) {
        spawnHazard(state, api);
        state.spawnTimer = 0;
        state.nextSpawn = 450 + api.random() * 900;
      }

      for (let i = state.hazards.length - 1; i >= 0; i--) {
        const hazard = state.hazards[i];
        hazard.x += hazard.vx * dt;
        hazard.y += hazard.vy * dt;
        hazard.rotation += hazard.spin * dt;

        if (Math.abs(hazard.x) > api.width + 120 || Math.abs(hazard.y) > api.height + 120) {
          state.hazards.splice(i, 1);
          continue;
        }

        const playerRadius = api.player.size * 0.55;
        const distance = Math.hypot(api.player.x - hazard.x, api.player.y - hazard.y);
        if (distance < playerRadius + hazard.radius) {
          state.hazards.splice(i, 1);
          state.shield = Math.max(0, state.shield - 18);
          state.flashTimer = 220;
          state.hitsTaken += 1;
        }
      }

      if (state.flashTimer > 0) {
        state.flashTimer = Math.max(0, state.flashTimer - delta);
      }

      state.shield = Math.min(100, state.shield + 5 * dt);
    },
    render(ctx, _now, api, state) {
      state.hazards.forEach((hazard) => {
        ctx.save();
        ctx.translate(hazard.x, hazard.y);
        ctx.rotate(hazard.rotation);
        ctx.fillStyle = hazard.color;
        ctx.shadowColor = hazard.glow;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(-hazard.radius, hazard.radius);
        ctx.lineTo(hazard.radius, 0);
        ctx.lineTo(-hazard.radius, -hazard.radius);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      if (state.flashTimer > 0) {
        const intensity = state.flashTimer / 220;
        ctx.save();
        ctx.fillStyle = `rgba(255, 80, 80, ${0.25 * intensity})`;
        ctx.fillRect(0, 0, api.width, api.height);
        ctx.restore();
      }

      const barX = api.width - 260;
      const barY = 24;
      const barWidth = 220;
      const barHeight = 8;
      const ratio = state.shield / 100;
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(barX, barY, barWidth, barHeight);
      ctx.shadowColor = "rgba(255, 120, 120, 0.7)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = `rgba(${200 + 55 * (1 - ratio)}, ${120 + 80 * ratio}, 120, 0.9)`;
      ctx.fillRect(barX, barY, barWidth * ratio, barHeight);
      ctx.restore();

      ctx.save();
      ctx.font = "600 14px 'Segoe UI', system-ui";
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillText(`Shield: ${Math.round(state.shield)}%`, barX, barY - 6);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillText("Dodge the meteors · dash to reposition", barX - 40, barY + 28);
      ctx.restore();
    },
    overlay(state) {
      const timeSeconds = (state.elapsed / 1000).toFixed(1);
      const shieldStatus = state.shield <= 0 ? "⚠️ Shield critical" : `${Math.round(state.shield)}%`;
      return {
        hud: `<strong>Shield:</strong> ${shieldStatus} · Time ${timeSeconds}s · Hits ${state.hitsTaken}`,
        hint: "Thread through the meteors. Collisions drain shield; it slowly recharges if you stay safe.",
      };
    },
  };
}

function spawnHazard(state, api) {
  const margin = 60;
  const side = Math.floor(api.random() * 4);
  const position = { x: 0, y: 0 };

  switch (side) {
    case 0:
      position.x = -margin;
      position.y = api.random() * api.height;
      break;
    case 1:
      position.x = api.width + margin;
      position.y = api.random() * api.height;
      break;
    case 2:
      position.x = api.random() * api.width;
      position.y = -margin;
      break;
    default:
      position.x = api.random() * api.width;
      position.y = api.height + margin;
      break;
  }

  const targetX = api.player.x + (api.random() - 0.5) * 120;
  const targetY = api.player.y + (api.random() - 0.5) * 120;
  const angle = Math.atan2(targetY - position.y, targetX - position.x);
  const speed = 120 + api.random() * 140;
  const vx = Math.cos(angle) * speed;
  const vy = Math.sin(angle) * speed;

  state.hazards.push({
    x: position.x,
    y: position.y,
    vx,
    vy,
    radius: 18 + api.random() * 16,
    rotation: api.random() * Math.PI * 2,
    spin: (api.random() - 0.5) * 4,
    color: "rgba(255, 180, 120, 0.9)",
    glow: "rgba(255, 160, 120, 0.7)",
  });
}
