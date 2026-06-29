import './render';
import { SCREEN_WIDTH, SCREEN_HEIGHT } from './render';
import { WORLD_WIDTH, WORLD_HEIGHT, WORLD_COLS, WORLD_ROWS, BASE_ZOOM } from './camera';
import Camera from './camera';
import Snake from './snake/index';
import Food from './snake/food';
import AIController from './snake/ai-controller';
import GameInfo from './runtime/gameinfo';
import DataBus from './databus';

const ctx = canvas.getContext('2d');

const GRID_SIZE = 40;
const DIVIDER_X = Math.floor(WORLD_COLS / 2);
const DEVELOP_TIME = 60;
const AI_COUNT_RIGHT = 10; // 右侧 AI 数量
const FOOD_COUNT = 72;
const APPLE_SCORE = 10;
const AI_BASE_LENGTH = 3;
const AI_MAX_EXTRA_LENGTH = 15;

GameGlobal.databus = new DataBus();

/**
 * 游戏主函数
 * 单玩家模式：P1 在左侧，右侧为 AI 蛇
 */
export default class Main {
  aniId = 0;
  player1 = null;
  aiSnakes = [];
  foods = [];
  camera = new Camera();
  gameInfo = new GameInfo();
  aiController = new AIController();
  startTime = 0;

  // 虚拟摇杆状态
  joystick = {
    active: false,
    identifier: null,
    centerX: 0,
    centerY: 0,
    currentX: 0,
    currentY: 0,
    maxRadius: 50,
    deadZone: 12
  };

  constructor() {
    GameGlobal.databus.mainRef = this;
    this.gameInfo.on('restart', this.start.bind(this));
    this.bindTouchEvent();
    this.start();
  }

  start() {
    GameGlobal.databus.reset();
    this.startTime = Date.now();
    this.joystick.active = false;
    this.joystick.identifier = null;

    this.createSnakes();
    this.createFoods();

    cancelAnimationFrame(this.aniId);
    this.aniId = requestAnimationFrame(this.loop.bind(this));
  }

  /**
   * 根据当前游戏进度计算 AI 蛇的初始长度（对数增长）
   */
  getAIInitialLength() {
    const scores = this.allSnakes.map((s) => s.score);
    const maxScore = scores.length > 0 ? Math.max(...scores) : 0;
    const extra = Math.min(Math.floor(Math.log2(maxScore / 10 + 1) * 3), AI_MAX_EXTRA_LENGTH);
    return AI_BASE_LENGTH + extra;
  }

  /**
   * 生成一个视野外的随机位置
   */
  getSpawnPositionOutsideView(side = 'right') {
    let bounds;
    if (side === 'left') {
      bounds = { minX: 0, maxX: DIVIDER_X - 1, minY: 0, maxY: WORLD_ROWS - 1 };
    } else if (side === 'right') {
      bounds = { minX: DIVIDER_X + 1, maxX: WORLD_COLS - 1, minY: 0, maxY: WORLD_ROWS - 1 };
    } else {
      bounds = { minX: 0, maxX: WORLD_COLS - 1, minY: 0, maxY: WORLD_ROWS - 1 };
    }

    const occupied = new Set();
    this.allSnakes.forEach((snake) => {
      if (!snake.alive) return;
      snake.body.forEach((segment) => {
        occupied.add(`${segment.x},${segment.y}`);
      });
    });

    const halfVisibleW = SCREEN_WIDTH / (2 * this.camera.zoom);
    const halfVisibleH = SCREEN_HEIGHT / (2 * this.camera.zoom);
    const visibleMinX = this.camera.centerX - halfVisibleW;
    const visibleMaxX = this.camera.centerX + halfVisibleW;
    const visibleMinY = this.camera.centerY - halfVisibleH;
    const visibleMaxY = this.camera.centerY + halfVisibleH;

    for (let attempt = 0; attempt < 100; attempt++) {
      const x = bounds.minX + Math.floor(Math.random() * (bounds.maxX - bounds.minX + 1));
      const y = bounds.minY + Math.floor(Math.random() * (bounds.maxY - bounds.minY + 1));

      if (occupied.has(`${x},${y}`)) continue;

      const wx = x * GRID_SIZE;
      const wy = y * GRID_SIZE;

      // 确保生成在视野外
      if (wx >= visibleMinX && wx <= visibleMaxX && wy >= visibleMinY && wy <= visibleMaxY) {
        continue;
      }

      return { x, y };
    }

    // fallback：返回边界附近
    return {
      x: bounds.minX + Math.floor(Math.random() * (bounds.maxX - bounds.minX + 1)),
      y: bounds.minY + Math.floor(Math.random() * (bounds.maxY - bounds.minY + 1))
    };
  }

  /**
   * 创建玩家和 AI 蛇
   */
  createSnakes() {
    // 玩家 1：左侧
    this.player1 = new Snake({
      id: 'p1',
      type: 'player',
      playerIndex: 1,
      side: 'left',
      color: null,
      fruitColor: '#6bcfff',
      label: 'P1',
      baseMoveInterval: 22,
      fastMoveInterval: 15
    });
    this.player1.init(Math.floor(DIVIDER_X / 2), Math.floor(WORLD_ROWS / 2), 8, 'right');

    // 先把相机对准 P1，确保 AI 生成在 P1 视野外
    const head = this.player1.body[0];
    this.camera.centerX = head.x * GRID_SIZE;
    this.camera.centerY = head.y * GRID_SIZE;
    this.camera.zoom = BASE_ZOOM;

    // AI 蛇：右侧
    this.aiSnakes = [];
    const aiSnakeStyles = [
      { color: 'rgba(107, 207, 255, 0.7)', fruitColor: '#5599ff' },
      { color: 'rgba(255, 217, 107, 0.7)', fruitColor: '#ffdd44' },
      { color: 'rgba(196, 107, 255, 0.7)', fruitColor: '#cc77ff' },
      { color: 'rgba(255, 150, 107, 0.7)', fruitColor: '#ff8844' },
      { color: 'rgba(130, 255, 170, 0.7)', fruitColor: '#55dd77' },
      { color: 'rgba(255, 120, 180, 0.7)', fruitColor: '#ff77aa' }
    ];

    const directions = ['left', 'up', 'down'];

    for (let i = 0; i < AI_COUNT_RIGHT; i++) {
      const pos = this.getSpawnPositionOutsideView('right');
      const initialDir = directions[Math.floor(Math.random() * directions.length)];

      const style = aiSnakeStyles[i % aiSnakeStyles.length];
      const ai = new Snake({
        id: `ai-${i}`,
        type: 'ai',
        side: 'right',
        color: style.color,
        fruitColor: style.fruitColor,
        baseMoveInterval: 16 + Math.floor(Math.random() * 4)
      });
      ai.init(pos.x, pos.y, this.getAIInitialLength(), initialDir);
      this.aiSnakes.push(ai);
    }
  }

  createFoods() {
    this.foods = [];
    for (let i = 0; i < FOOD_COUNT; i++) {
      const food = new Food();
      food.spawn(this.allSnakes);
      this.foods.push(food);
    }
  }

  get allSnakes() {
    return [this.player1, ...this.aiSnakes];
  }

  /**
   * 绑定触摸事件：虚拟摇杆控制 P1
   */
  bindTouchEvent() {
    wx.onTouchStart((event) => {
      for (const touch of event.touches) {
        const { identifier, clientX, clientY } = touch;

        // 如果触摸到右上角的重开按钮区域，不启动摇杆
        if (
          clientX >= this.gameInfo.restartBtnArea.startX &&
          clientX <= this.gameInfo.restartBtnArea.endX &&
          clientY >= this.gameInfo.restartBtnArea.startY &&
          clientY <= this.gameInfo.restartBtnArea.endY
        ) {
          continue;
        }

        // 只接受第一个有效触摸作为摇杆
        if (!this.joystick.active) {
          this.joystick.active = true;
          this.joystick.identifier = identifier;
          this.joystick.centerX = clientX;
          this.joystick.centerY = clientY;
          this.joystick.currentX = clientX;
          this.joystick.currentY = clientY;
          this.updateDirectionFromJoystick();
        }
      }
    });

    wx.onTouchMove((event) => {
      for (const touch of event.touches) {
        if (this.joystick.active && touch.identifier === this.joystick.identifier) {
          this.joystick.currentX = touch.clientX;
          this.joystick.currentY = touch.clientY;
          this.updateDirectionFromJoystick();
        }
      }
    });

    wx.onTouchEnd((event) => {
      for (const touch of event.changedTouches) {
        if (this.joystick.active && touch.identifier === this.joystick.identifier) {
          this.joystick.active = false;
          this.joystick.identifier = null;
        }
      }
    });

    wx.onTouchCancel((event) => {
      for (const touch of event.changedTouches) {
        if (this.joystick.active && touch.identifier === this.joystick.identifier) {
          this.joystick.active = false;
          this.joystick.identifier = null;
        }
      }
    });
  }

  /**
   * 根据摇杆偏移计算 P1 方向
   */
  updateDirectionFromJoystick() {
    if (!this.player1 || !this.player1.alive) return;

    const dx = this.joystick.currentX - this.joystick.centerX;
    const dy = this.joystick.currentY - this.joystick.centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // 死区内不改变方向，速度设为最慢
    if (distance < this.joystick.deadZone) {
      this.player1.setSpeedRatio(0);
      return;
    }

    // 限制摇杆显示半径
    const clampedDistance = Math.min(distance, this.joystick.maxRadius);
    const angle = Math.atan2(dy, dx);
    this.joystick.currentX = this.joystick.centerX + Math.cos(angle) * clampedDistance;
    this.joystick.currentY = this.joystick.centerY + Math.sin(angle) * clampedDistance;

    // 根据摇杆拉满程度控制速度
    const speedRatio = clampedDistance / this.joystick.maxRadius;
    this.player1.setSpeedRatio(speedRatio);

    let dir;
    if (Math.abs(dx) > Math.abs(dy)) {
      dir = dx > 0 ? 'right' : 'left';
    } else {
      dir = dy > 0 ? 'down' : 'up';
    }

    this.player1.setDirection(dir);
  }

  /**
   * 获取当前阶段某条蛇的移动边界（世界坐标）
   */
  getBounds(snake) {
    if (GameGlobal.databus.gamePhase !== 'DEVELOP') {
      return { minX: 0, maxX: WORLD_COLS - 1, minY: 0, maxY: WORLD_ROWS - 1 };
    }

    if (snake.side === 'left') {
      return { minX: 0, maxX: DIVIDER_X - 1, minY: 0, maxY: WORLD_ROWS - 1 };
    }

    if (snake.side === 'right') {
      return { minX: DIVIDER_X + 1, maxX: WORLD_COLS - 1, minY: 0, maxY: WORLD_ROWS - 1 };
    }

    return { minX: 0, maxX: WORLD_COLS - 1, minY: 0, maxY: WORLD_ROWS - 1 };
  }

  updateTimer() {
    if (GameGlobal.databus.gamePhase !== 'DEVELOP') return;

    const elapsed = (Date.now() - this.startTime) / 1000;
    GameGlobal.databus.timeLeft = Math.max(0, DEVELOP_TIME - Math.floor(elapsed));

    if (GameGlobal.databus.timeLeft <= 0) {
      GameGlobal.databus.enterBattle();
    }
  }

  handleFoodEating() {
    const aliveSnakes = this.allSnakes.filter((s) => s.alive);

    for (const snake of aliveSnakes) {
      for (let i = this.foods.length - 1; i >= 0; i--) {
        const food = this.foods[i];
        if (snake.eat(food)) {
          snake.grow(1);
          snake.addScore(APPLE_SCORE);
          this.foods.splice(i, 1);
          break;
        }
      }
    }

    while (this.foods.length < FOOD_COUNT) {
      const food = new Food();
      food.spawn(this.allSnakes);
      this.foods.push(food);
    }
  }

  /**
   * 处理蛇之间的碰撞与吞噬
   * 规则：
   * 1. 只有头碰头才会死（数字小的死，相同则都死）
   * 2. 数字大的蛇头碰到小蛇身体：在被咬的位置生成水果，同时小蛇尾巴变短
   * 3. 数字小的蛇头碰到大蛇身体：小蛇反弹
   */
  handleSnakeCollisions() {
    const snakes = this.allSnakes;
    const toDie = new Set();
    const toTrim = []; // { snake, count, pos }
    const toBounce = new Set();

    for (let i = 0; i < snakes.length; i++) {
      for (let j = 0; j < snakes.length; j++) {
        if (i === j) continue;

        const a = snakes[i];
        const b = snakes[j];

        if (!a.alive || !b.alive) continue;
        if (toDie.has(a) || toDie.has(b)) continue;

        // 头碰头：数字小的死
        if (a.headHitsHead(b)) {
          if (a.score > b.score) {
            toDie.add(b);
          } else if (a.score < b.score) {
            toDie.add(a);
          } else {
            toDie.add(a);
            toDie.add(b);
          }
          continue;
        }

        // A 的头碰到 B 的身体
        const collisionIndex = a.getBodyCollisionIndex(b);
        if (collisionIndex >= 0) {
          if (a.score > b.score) {
            // 大蛇咬小蛇，被咬的身体节变成水果
            const count = Math.min(4, Math.max(0, b.length - 3));
            const positions = [];
            for (let k = 0; k < count; k++) {
              const idx = collisionIndex + k;
              if (idx < b.body.length) {
                positions.push({ x: b.body[idx].x, y: b.body[idx].y });
              }
            }
            toTrim.push({ snake: b, count, positions });
          } else if (a.score < b.score) {
            toBounce.add(a);
          }
        }
      }
    }

    // 死亡处理：留下同色的水果
    toDie.forEach((snake) => {
      this.dropFruitsFromSnake(snake);
      snake.die();
    });

    // 切尾巴，被咬的身体节变成水果
    toTrim.forEach(({ snake, count, positions }) => {
      if (!snake.alive) return;
      const removed = snake.trimTail(count);
      removed.forEach((_, index) => {
        const pos = positions[index];
        if (!pos) return;
        const food = new Food({ color: snake.fruitColor });
        // 直接在被咬的格子生成，允许多个水果完全重叠，看起来更自然
        food.x = pos.x;
        food.y = pos.y;
        this.foods.push(food);
      });
    });

    // 反弹
    toBounce.forEach((snake) => {
      if (!snake.alive) return;
      snake.bounce();
    });
  }

  dropFruitsFromSnake(snake) {
    const step = 2;
    for (let i = 0; i < snake.body.length; i += step) {
      const segment = snake.body[i];
      const food = new Food({ color: snake.fruitColor });
      food.x = segment.x;
      food.y = segment.y;
      this.foods.push(food);
    }
  }

  handleRespawn() {
    for (const snake of this.allSnakes) {
      if (!snake.alive) {
        snake.updateRespawn();
        if (snake.respawnTimer <= 0) {
          if (snake.type === 'player') {
            snake.respawn(this.getBounds(snake), this.allSnakes, 3);
          } else {
            const side = GameGlobal.databus.gamePhase === 'DEVELOP' ? 'right' : null;
            const pos = this.getSpawnPositionOutsideView(side);
            const directions = ['left', 'up', 'down', 'right'];
            const initialDir = directions[Math.floor(Math.random() * directions.length)];
            snake.init(pos.x, pos.y, this.getAIInitialLength(), initialDir);
          }
        }
      }
    }
  }

  update() {
    GameGlobal.databus.frame++;

    this.updateTimer();
    this.handleRespawn();

    for (const ai of this.aiSnakes) {
      if (ai.alive) {
        this.aiController.update(ai, this.allSnakes, this.foods, this.getBounds(ai), GameGlobal.databus.gamePhase);
      }
    }

    for (const snake of this.allSnakes) {
      if (snake.alive) {
        snake.move(this.getBounds(snake));
      }
    }

    this.handleFoodEating();
    this.handleSnakeCollisions();

    // 相机只跟随 P1，使用插值后的头部位置避免边界卡顿
    const head = this.player1.body[0];
    const prevHead = this.player1.prevBody[0];
    const pt = Math.min(1, this.player1.moveTimer / this.player1.moveInterval);
    const centerX = (prevHead.x + (head.x - prevHead.x) * pt) * GRID_SIZE;
    const centerY = (prevHead.y + (head.y - prevHead.y) * pt) * GRID_SIZE;
    const dir = this.getDirectionVector(this.player1.direction);
    const lookAhead = GRID_SIZE * 3.2;
    const visibleHeight = SCREEN_HEIGHT / this.camera.zoom;
    this.camera.update(
      [this.player1],
      centerX + dir.x * lookAhead,
      centerY + dir.y * lookAhead - visibleHeight * 0.16
    );
  }

  getDirectionVector(direction) {
    const vectors = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 }
    };
    return vectors[direction] || vectors.right;
  }

  /**
   * 绘制虚拟摇杆
   */
  drawJoystick(ctx) {
    if (!this.joystick.active) return;

    const { centerX, centerY, currentX, currentY, maxRadius } = this.joystick;

    ctx.save();

    // 摇杆底座
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, maxRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 摇杆方向指示线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(currentX, currentY);
    ctx.stroke();

    // 摇杆按钮
    ctx.fillStyle = 'rgba(78, 204, 163, 0.6)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(currentX, currentY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  drawWorldBorder(ctx) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  drawBackground(ctx) {
    const base = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    base.addColorStop(0, '#b87b50');
    base.addColorStop(0.45, '#9d6540');
    base.addColorStop(1, '#744425');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    ctx.save();
    ctx.strokeStyle = 'rgba(73, 42, 23, 0.32)';
    ctx.lineWidth = 2;
    for (let y = -GRID_SIZE; y < WORLD_HEIGHT + GRID_SIZE; y += GRID_SIZE * 1.3) {
      for (let x = -GRID_SIZE; x < WORLD_WIDTH + GRID_SIZE; x += GRID_SIZE * 1.7) {
        const wobble = Math.sin((x + y) * 0.013) * 10;
        ctx.beginPath();
        ctx.moveTo(x + wobble, y);
        ctx.lineTo(x + GRID_SIZE * 0.7, y + GRID_SIZE * 0.35);
        ctx.lineTo(x + GRID_SIZE * 1.4 + wobble, y + GRID_SIZE * 0.08);
        ctx.stroke();
      }
    }

    ctx.fillStyle = 'rgba(255, 225, 176, 0.08)';
    for (let i = 0; i < 120; i++) {
      const x = (i * 137) % WORLD_WIDTH;
      const y = (i * 251) % WORLD_HEIGHT;
      const r = 12 + ((i * 17) % 34);
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.42, (i % 7) * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    const vignette = ctx.createRadialGradient(
      WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 0,
      WORLD_WIDTH / 2, WORLD_HEIGHT / 2, Math.max(WORLD_WIDTH, WORLD_HEIGHT) * 0.7
    );
    vignette.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
    vignette.addColorStop(1, 'rgba(38, 20, 10, 0.48)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.restore();

    this.drawWorldBorder(ctx);
  }

  drawDivider(ctx) {
    if (GameGlobal.databus.gamePhase !== 'DEVELOP') return;

    const x = DIVIDER_X * GRID_SIZE;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = '14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('发育阶段', x, 30);
    ctx.restore();
  }

  render() {
    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    this.camera.apply(ctx);

    this.drawBackground(ctx);
    this.drawDivider(ctx);

    for (const food of this.foods) {
      food.render(ctx, GameGlobal.databus.frame);
    }

    const sortedSnakes = [...this.allSnakes].sort((a, b) => b.length - a.length);
    const maxLength = sortedSnakes.length > 0 ? sortedSnakes[0].length : 0;
    this.allSnakes.forEach((snake) => snake.isLongest = snake.alive && snake.length === maxLength);
    for (const snake of sortedSnakes) {
      snake.render(ctx);
    }

    this.camera.reset(ctx);

    // UI 层：摇杆和分数等
    this.drawJoystick(ctx);
    this.gameInfo.render(ctx);
  }

  loop() {
    this.update();
    this.render();
    this.aniId = requestAnimationFrame(this.loop.bind(this));
  }
}
