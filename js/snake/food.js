import { WORLD_COLS, WORLD_ROWS } from '../camera';

const GRID_SIZE = 40;

const FRUIT_COLORS = [
  '#ff5555', // 红
  '#ff8844', // 橙
  '#ffdd44', // 黄
  '#55dd77', // 绿
  '#5599ff', // 蓝
  '#cc77ff', // 紫
  '#ff77aa', // 粉
  '#77eeee'  // 青
];

function getRandomFruitColor() {
  return FRUIT_COLORS[Math.floor(Math.random() * FRUIT_COLORS.length)];
}

/**
 * 食物类
 */
export default class Food {
  x = 0;
  y = 0;
  color = '#ff5555';
  pulseOffset = 0;
  wobbleOffset = 0;

  constructor(options = {}) {
    this.color = options.color || getRandomFruitColor();
    this.pulseOffset = Math.random() * Math.PI * 2;
    this.wobbleOffset = Math.random() * Math.PI * 2;
  }

  /**
   * 在地图上随机生成食物，避开所有蛇的身体
   * 允许与其他食物重叠
   * @param {Snake[]} snakes 所有蛇实例数组
   */
  spawn(snakes) {
    const occupied = new Set();
    snakes.forEach((snake) => {
      if (!snake.alive) return;
      snake.body.forEach((segment) => {
        occupied.add(`${segment.x},${segment.y}`);
      });
    });

    let valid = false;
    while (!valid) {
      this.x = Math.floor(Math.random() * WORLD_COLS);
      this.y = Math.floor(Math.random() * WORLD_ROWS);
      valid = !occupied.has(`${this.x},${this.y}`);
    }
  }

  /**
   * 绘制食物
   */
  render(ctx, frame = 0) {
    const baseX = this.x * GRID_SIZE;
    const baseY = this.y * GRID_SIZE;
    const centerX = baseX + GRID_SIZE / 2;
    const centerY = baseY + GRID_SIZE / 2;

    const pulse = 1 + Math.sin(frame * 0.08 + this.pulseOffset) * 0.06;
    const wobbleX = Math.sin(frame * 0.05 + this.wobbleOffset) * 1.2;
    const wobbleY = Math.cos(frame * 0.04 + this.wobbleOffset) * 1.2;
    const radius = (GRID_SIZE * 0.34) * pulse;

    ctx.save();
    ctx.translate(centerX + wobbleX, centerY + wobbleY);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(radius * 0.25, radius * 0.7, radius * 0.82, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    const bodyGradient = ctx.createRadialGradient(
      -radius * 0.35, -radius * 0.4, radius * 0.08,
      radius * 0.1, radius * 0.1, radius
    );
    bodyGradient.addColorStop(0, this.lighten(this.color, 58));
    bodyGradient.addColorStop(0.38, this.lighten(this.color, 16));
    bodyGradient.addColorStop(0.72, this.color);
    bodyGradient.addColorStop(1, this.darken(this.color, 34));

    ctx.fillStyle = bodyGradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = Math.max(2, radius * 0.22);
    ctx.beginPath();
    ctx.arc(-radius * 0.1, radius * 0.05, radius * 0.9, -0.95, 0.95);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.32, -radius * 0.35, radius * 0.22, radius * 0.12, -0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
  /**
   * 十六进制颜色转 rgba
   */
  hexToRgba(hex, alpha) {
    const num = parseInt(hex.replace('#', ''), 16);
    const R = (num >> 16) & 0xff;
    const G = (num >> 8) & 0xff;
    const B = num & 0xff;
    return `rgba(${R}, ${G}, ${B}, ${alpha})`;
  }

  /**
   * 颜色变亮
   */
  lighten(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.min(255, (num >> 16) + amt);
    const G = Math.min(255, ((num >> 8) & 0x00ff) + amt);
    const B = Math.min(255, (num & 0x0000ff) + amt);
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
  }

  /**
   * 颜色变暗
   */
  darken(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.max(0, (num >> 16) - amt);
    const G = Math.max(0, ((num >> 8) & 0x00ff) - amt);
    const B = Math.max(0, (num & 0x0000ff) - amt);
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
  }
}
