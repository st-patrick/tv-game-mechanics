const PI = Math.PI;
const TWO_PI = Math.PI * 2;

export function createShardCombatMechanic() {
  return {
    id: "shard-combat",
    name: "Shard Duel",
    description: "Action adventure combat: slash crystalline foes with timed attacks.",
    init: () => ({
      foes: [],
      slashArcs: [],
      hitBursts: [],
      spawnTimer: 0,
      spawnInterval: 900,
      score: 0,
      combo: 1,
      comboTimer: 0,
      comboWindow: 2200,
      health: 100,
      invulnTimer: 0,
      lastPlayerPos: null,
      attackCooldown: 0,
      attackTimer: 0,
      time: 0,
    }),
    update(delta, api, state) {
      const { clamp } = api;
      const player = api.player;
      state.time += delta;
      state.spawnTimer += delta;

      if (state.spawnTimer >= state.spawnInterval) {
        spawnFoe(state, api);
        state.spawnTimer = 0;
        state.spawnInterval = 700 + api.random() * 650;
      }

      if (!state.lastPlayerPos) {
        state.lastPlayerPos = { x: player.x, y: player.y };
      }
      const moveVec = {
        x: player.x - state.lastPlayerPos.x,
        y: player.y - state.lastPlayerPos.y,
      };
      state.lastPlayerPos = { x: player.x, y: player.y };

      if (state.attackCooldown > 0) {
        state.attackCooldown = Math.max(0, state.attackCooldown - delta);
      }
      if (state.attackTimer > 0) {
        state.attackTimer = Math.max(0, state.attackTimer - delta);
      } else {
        state.isAttacking = false;
      }

      const input = api.getInputState ? api.getInputState() : { dashActive: false, dashJustActivated: false };
      if (input.dashJustActivated && state.attackCooldown === 0) {
        const angle = pickAttackAngle(moveVec);
        state.slashArcs.push({
          created: state.time,
          duration: 240,
          angle,
          radius: 130,
        });
        state.attackCooldown = 320;
        state.attackTimer = 200;
        state.isAttacking = true;
      }

      if (state.comboTimer > 0) {
        state.comboTimer = Math.max(0, state.comboTimer - delta);
        if (state.comboTimer === 0) {
          state.combo = 1;
        }
      }

      if (state.invulnTimer > 0) {
        state.invulnTimer = Math.max(0, state.invulnTimer - delta);
      }

      for (let i = state.slashArcs.length - 1; i >= 0; i--) {
        const arc = state.slashArcs[i];
        const age = state.time - arc.created;
        if (age > arc.duration) {
          state.slashArcs.splice(i, 1);
        }
      }

      for (let i = state.hitBursts.length - 1; i >= 0; i--) {
        const burst = state.hitBursts[i];
        burst.age += delta;
        if (burst.age >= burst.duration) {
          state.hitBursts.splice(i, 1);
        }
      }

      const playerRadius = player.size * 0.55;
      for (let i = state.foes.length - 1; i >= 0; i--) {
        const foe = state.foes[i];
        const dx = player.x - foe.x;
        const dy = player.y - foe.y;
        const dist = Math.hypot(dx, dy);
        const targetAngle = Math.atan2(dy, dx);

        foe.heading = approachAngle(foe.heading, targetAngle, 0.01 * delta);
        foe.vx = Math.cos(foe.heading) * foe.speed;
        foe.vy = Math.sin(foe.heading) * foe.speed;
        foe.x += foe.vx * (delta / 1000);
        foe.y += foe.vy * (delta / 1000);

        // Slash collision
        if (checkSlashHit(state, foe, player)) {
          state.foes.splice(i, 1);
          state.hitBursts.push({ x: foe.x, y: foe.y, age: 0, duration: 420 });
          state.score += Math.round(35 + 25 * state.combo);
          state.combo = clamp(state.combo + 0.35, 1, 8);
          state.comboTimer = state.comboWindow;
          continue;
        }

        if (dist < playerRadius + foe.radius) {
          if (state.invulnTimer === 0) {
            state.health = Math.max(0, state.health - 14);
            state.invulnTimer = 520;
            state.combo = 1;
            state.comboTimer = 0;
          }
          state.foes.splice(i, 1);
        }
      }
    },
    render(ctx, _now, api, state) {
      const player = api.player;

      state.slashArcs.forEach((arc) => {
        const progress = (state.time - arc.created) / arc.duration;
        const alpha = Math.max(0, 0.65 - progress * 0.65);
        const radius = arc.radius * (0.7 + 0.3 * (1 - progress));
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(arc.angle);
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.arc(0, 0, radius, -PI / 4, PI / 4);
        ctx.closePath();
        ctx.fillStyle = `rgba(255, 120, 230, ${alpha})`;
        ctx.shadowColor = "rgba(255, 180, 255, 0.7)";
        ctx.shadowBlur = 18;
        ctx.fill();
        ctx.restore();
      });

      state.foes.forEach((foe) => {
        ctx.save();
        ctx.translate(foe.x, foe.y);
        ctx.rotate(foe.heading);
        ctx.fillStyle = foe.color;
        ctx.shadowColor = foe.glow;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, -foe.radius);
        ctx.lineTo(foe.radius, 0);
        ctx.lineTo(0, foe.radius);
        ctx.lineTo(-foe.radius, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      state.hitBursts.forEach((burst) => {
        const t = burst.age / burst.duration;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.6 - t * 0.6);
        ctx.strokeStyle = "rgba(255,255,255,0.6)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(burst.x, burst.y, 20 + t * 35, 0, TWO_PI);
        ctx.stroke();
        ctx.restore();
      });

      const healthRatio = state.health / 100;
      const hudX = 24;
      const hudY = api.height - 64;
      const hudWidth = 240;
      const hudHeight = 10;
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(hudX, hudY, hudWidth, hudHeight);
      ctx.shadowColor = "rgba(255, 90, 120, 0.7)";
      ctx.shadowBlur = 14;
      ctx.fillStyle = `rgba(${255 - 80 * healthRatio}, ${80 + 120 * healthRatio}, 140, 0.95)`;
      ctx.fillRect(hudX, hudY, hudWidth * healthRatio, hudHeight);
      ctx.restore();

      ctx.save();
      ctx.font = "600 16px 'Segoe UI', system-ui";
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillText(`Health ${Math.round(state.health)}%`, hudX, hudY - 8);
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.fillText(`Combo x${state.combo.toFixed(1)} · Score ${api.padScore(state.score)}`, hudX, hudY + 30);
      ctx.restore();
    },
    overlay(state, api) {
      const danger = state.health <= 30 ? "⚠️" : "";
      const comboText = state.combo > 1.05 ? ` · Combo x${state.combo.toFixed(1)}` : "";
      return {
        hud: `<strong>${danger}Health:</strong> ${Math.round(state.health)}%${comboText} · Score ${api.padScore(state.score)}`,
        hint: "Dash (A/Space) to unleash a slash. Chain hits to raise the combo and keep foes away.",
      };
    },
  };
}

function spawnFoe(state, api) {
  const margin = 60;
  const side = Math.floor(api.random() * 4);
  const foe = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 18 + api.random() * 10,
    speed: 110 + api.random() * 70,
    heading: api.random() * TWO_PI,
    color: "rgba(120, 200, 255, 0.9)",
    glow: "rgba(120, 200, 255, 0.7)",
  };

  switch (side) {
    case 0:
      foe.x = -margin;
      foe.y = api.random() * api.height;
      break;
    case 1:
      foe.x = api.width + margin;
      foe.y = api.random() * api.height;
      break;
    case 2:
      foe.x = api.random() * api.width;
      foe.y = -margin;
      break;
    default:
      foe.x = api.random() * api.width;
      foe.y = api.height + margin;
      break;
  }

  state.foes.push(foe);
}

function checkSlashHit(state, foe, player) {
  for (let i = state.slashArcs.length - 1; i >= 0; i--) {
    const arc = state.slashArcs[i];
    const age = state.time - arc.created;
    if (age > arc.duration) continue;
    const distance = Math.hypot(foe.x - player.x, foe.y - player.y);
    if (distance > arc.radius) continue;
    const enemyAngle = Math.atan2(foe.y - player.y, foe.x - player.x);
    const diff = angularDifference(enemyAngle, arc.angle);
    if (diff <= PI / 4) {
      return true;
    }
  }
  return false;
}

function pickAttackAngle(vec) {
  if (Math.abs(vec.x) < 0.01 && Math.abs(vec.y) < 0.01) {
    return 0;
  }
  return Math.atan2(vec.y, vec.x);
}

function angularDifference(a, b) {
  let diff = a - b;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  return Math.abs(diff);
}

function approachAngle(current, target, amount) {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  const factor = Math.min(1, amount);
  return current + diff * factor;
}
