import Emitter from '../libs/tinyemitter';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from '../render';

export default class GameInfo extends Emitter {
  constructor() {
    super();

    this.restartBtnArea = {
      startX: SCREEN_WIDTH - 72,
      startY: 12,
      endX: SCREEN_WIDTH - 12,
      endY: 44
    };

    wx.onTouchStart(this.touchEventHandler.bind(this));
  }

  setFont(ctx, size = 20, weight = 'normal') {
    ctx.fillStyle = '#ffffff';
    ctx.font = `${weight} ${size}px Arial`;
  }

  render(ctx) {
    this.renderTopHud(ctx);
    this.renderLeaderboard(ctx);
    this.renderSkillButtons(ctx);
  }

  renderTopHud(ctx) {
    const { gamePhase, timeLeft } = GameGlobal.databus;
    const main = GameGlobal.databus.mainRef;
    const score = (main && main.player1 && main.player1.score) || 0;
    const progress = gamePhase === 'DEVELOP' ? Math.max(0, Math.min(1, (60 - timeLeft) / 60)) : 1;

    ctx.save();
    ctx.textBaseline = 'middle';

    this.drawCircleButton(ctx, 52, 64, 38, 'pause');

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.lineWidth = 4;
    ctx.font = 'bold 28px Arial';
    ctx.textAlign = 'left';
    ctx.strokeText('第22关', 110, 72);
    ctx.fillText('第22关', 110, 72);

    ctx.fillStyle = 'rgba(20, 22, 28, 0.54)';
    this.roundRect(ctx, 98, 110, Math.min(390, SCREEN_WIDTH - 130), 30, 15);
    ctx.fill();

    const barWidth = Math.min(390, SCREEN_WIDTH - 130);
    const fill = Math.max(18, barWidth * progress);
    const bar = ctx.createLinearGradient(98, 0, 98 + barWidth, 0);
    bar.addColorStop(0, '#2088ff');
    bar.addColorStop(0.75, '#5bbcff');
    bar.addColorStop(1, '#ff6a42');
    ctx.fillStyle = bar;
    this.roundRect(ctx, 98, 110, fill, 30, 15);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.68)';
    ctx.lineWidth = 3;
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    const label = gamePhase === 'DEVELOP' ? `关卡进度: ${Math.round(progress * 100)}%` : '关卡进度: 100%';
    ctx.strokeText(label, 98 + barWidth / 2, 153);
    ctx.fillText(label, 98 + barWidth / 2, 153);

    ctx.fillStyle = 'rgba(22, 24, 32, 0.76)';
    this.roundRect(ctx, this.restartBtnArea.startX, this.restartBtnArea.startY, 60, 32, 16);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px Arial';
    ctx.fillText('重开', this.restartBtnArea.startX + 30, this.restartBtnArea.startY + 16);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this.roundRect(ctx, 14, 102, 80, 36, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`${score}`, 38, 121);

    ctx.restore();
  }

  renderLeaderboard(ctx) {
    const main = GameGlobal.databus.mainRef;
    if (!main || !main.allSnakes) return;

    const rows = main.allSnakes
      .filter((snake) => snake.alive)
      .map((snake) => ({
        name: snake.type === 'player' ? '您' : snake.id.replace('ai-', '听风.'),
        score: Math.max(1, Math.floor(snake.score / 10) + snake.length * 8),
        player: snake.type === 'player'
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    const width = Math.min(270, SCREEN_WIDTH * 0.42);
    const x = SCREEN_WIDTH - width - 12;
    let y = Math.max(150, SCREEN_HEIGHT * 0.18);

    ctx.save();
    ctx.textBaseline = 'middle';
    rows.forEach((row, index) => {
      ctx.fillStyle = row.player ? 'rgba(74, 94, 180, 0.76)' : 'rgba(28, 32, 44, 0.58)';
      this.roundRect(ctx, x, y, width, 38, 4);
      ctx.fill();

      if (index === 0) {
        ctx.fillStyle = '#ffd45a';
        ctx.font = 'bold 24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('♛', x + 24, y + 19);
      }

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.lineWidth = 2;
      ctx.font = 'bold 20px Arial';
      ctx.textAlign = 'left';
      const leftText = `第${index + 1} ${row.name}`;
      ctx.strokeText(leftText, x + 48, y + 19);
      ctx.fillText(leftText, x + 48, y + 19);
      ctx.textAlign = 'right';
      ctx.strokeText(String(row.score), x + width - 14, y + 19);
      ctx.fillText(String(row.score), x + width - 14, y + 19);

      y += 42;
    });
    ctx.restore();
  }

  renderSkillButtons(ctx) {
    const bottom = SCREEN_HEIGHT - 96;
    ctx.save();
    this.drawSkillButton(ctx, 60, bottom, 'S', '速度');
    this.drawSkillButton(ctx, SCREEN_WIDTH - 60, bottom, 'U', '力量');
    ctx.restore();
  }

  drawCircleButton(ctx, x, y, radius, type) {
    const gradient = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.45, radius * 0.1, x, y, radius);
    gradient.addColorStop(0, '#b7dcff');
    gradient.addColorStop(1, '#4d90dd');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a5e9e';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (type === 'pause') {
      ctx.fillStyle = '#ffffff';
      this.roundRect(ctx, x - 12, y - 17, 9, 34, 4);
      ctx.fill();
      this.roundRect(ctx, x + 4, y - 17, 9, 34, 4);
      ctx.fill();
    }
  }

  drawSkillButton(ctx, x, y, icon, label) {
    ctx.fillStyle = 'rgba(28, 37, 54, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 48, 42, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    const gradient = ctx.createLinearGradient(x - 36, y - 36, x + 36, y + 36);
    gradient.addColorStop(0, '#b9e2ff');
    gradient.addColorStop(1, '#67a9ec');
    ctx.fillStyle = gradient;
    this.roundRect(ctx, x - 37, y - 37, 74, 74, 10);
    ctx.fill();
    ctx.strokeStyle = '#3f78ba';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#f9dd3a';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 3;
    ctx.font = 'bold 34px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(icon, x, y - 8);
    ctx.fillText(icon, x, y - 8);

    ctx.fillStyle = '#0b1728';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.font = 'bold 24px Arial';
    ctx.strokeText(label, x, y + 38);
    ctx.fillText(label, x, y + 38);
  }

  roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }

  touchEventHandler(event) {
    const { clientX, clientY } = event.touches[0];

    if (
      clientX >= this.restartBtnArea.startX &&
      clientX <= this.restartBtnArea.endX &&
      clientY >= this.restartBtnArea.startY &&
      clientY <= this.restartBtnArea.endY
    ) {
      this.emit('restart');
    }
  }
}