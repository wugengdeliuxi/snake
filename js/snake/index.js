import { WORLD_WIDTH, WORLD_HEIGHT, WORLD_COLS, WORLD_ROWS } from '../camera';

const GRID_SIZE = 40;

const IMAGE_PATHS = {
  head: {
    up: 'images/snake/head_up.png',
    down: 'images/snake/head_down.png',
    left: 'images/snake/head_left.png',
    right: 'images/snake/head_right.png'
  },
  body: {
    horizontal: 'images/snake/body_horizontal.png',
    vertical: 'images/snake/body_vertical.png',
    bottomleft: 'images/snake/body_bottomleft.png',
    bottomright: 'images/snake/body_bottomright.png',
    topleft: 'images/snake/body_topleft.png',
    topright: 'images/snake/body_topright.png'
  },
  tail: {
    up: 'images/snake/tail_up.png',
    down: 'images/snake/tail_down.png',
    left: 'images/snake/tail_left.png',
    right: 'images/snake/tail_right.png'
  }
};

let sharedImages = null;
let imagesLoaded = false;
let pendingImages = 0;

function loadImages() {
  if (sharedImages) return sharedImages;

  const load = (src) => {
    const img = wx.createImage();
    pendingImages++;
    img.onload = () => {
      pendingImages--;
      if (pendingImages <= 0) imagesLoaded = true;
    };
    img.onerror = () => {
      pendingImages--;
      console.error('Failed to load image:', src);
    };
    img.src = src;
    return img;
  };

  sharedImages = {
    head: {
      up: load(IMAGE_PATHS.head.up),
      down: load(IMAGE_PATHS.head.down),
      left: load(IMAGE_PATHS.head.left),
      right: load(IMAGE_PATHS.head.right)
    },
    body: {
      horizontal: load(IMAGE_PATHS.body.horizontal),
      vertical: load(IMAGE_PATHS.body.vertical),
      bottomleft: load(IMAGE_PATHS.body.bottomleft),
      bottomright: load(IMAGE_PATHS.body.bottomright),
      topleft: load(IMAGE_PATHS.body.topleft),
      topright: load(IMAGE_PATHS.body.topright)
    },
    tail: {
      up: load(IMAGE_PATHS.tail.up),
      down: load(IMAGE_PATHS.tail.down),
      left: load(IMAGE_PATHS.tail.left),
      right: load(IMAGE_PATHS.tail.right)
    }
  };

  return sharedImages;
}

function getOppositeDirection(dir) {
  const opposites = { up: 'down', down: 'up', left: 'right', right: 'left' };
  return opposites[dir];
}

/**
 * 贪吃蛇类，支持玩家和 AI 控制、图片渲染、头顶分数、撞墙反弹、死亡重生
 */
export default class Snake {
  gridSize = GRID_SIZE;
  cols = WORLD_COLS;
  rows = WORLD_ROWS;

  id = 0;
  type = 'ai'; // 'player' | 'ai'
  playerIndex = 0;
  side = null; // 'left' | 'right' | null
  color = null;
  fruitColor = null; // 死亡或切尾后掉落水果的颜色
  isLongest = false; // 是否是当前最长的蛇（戴皇冠）
  body = [];
  direction = 'right';
  nextDirection = 'right';
  moveInterval = 20;
  baseMoveInterval = 20; // 最慢速度（数字越大越慢）
  fastMoveInterval = 14; // 最快速度
  moveTimer = 0;
  alive = true;
  score = 0; // 头顶显示的分数，死亡重生不减少
  label = '';

  shakeFrames = 0; // 撞墙震动剩余帧数
  respawnTimer = 0; // 重生倒计时帧数
  bounceCooldown = 0; // 反弹冷却帧数
  trimCooldown = 0; // 被切尾巴冷却帧数

  constructor(options = {}) {
    this.id = options.id || Math.random().toString(36).slice(2);
    this.type = options.type || 'ai';
    this.playerIndex = options.playerIndex || 0;
    this.side = options.side || null;
    this.color = options.color || null;
    this.fruitColor = options.fruitColor || options.color || null;
    this.label = options.label || '';
    this.baseMoveInterval = options.baseMoveInterval || 20;
    this.fastMoveInterval = options.fastMoveInterval || 14;
    this.moveInterval = this.baseMoveInterval;
    loadImages();
  }

  /**
   * 初始化蛇身
   */
  init(startX, startY, length = 3, initialDir = 'right') {
    this.direction = initialDir;
    this.nextDirection = initialDir;
    this.body = [];
    this.prevBody = [];
    this.alive = true;
    this.moveTimer = 0;
    this.moveInterval = this.baseMoveInterval;
    this.shakeFrames = 0;
    this.respawnTimer = 0;
    this.bounceCooldown = 0;
    this.trimCooldown = 0;

    const delta = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
    const d = delta[initialDir];

    for (let i = 0; i < length; i++) {
      this.body.push({ x: startX - d.x * i, y: startY - d.y * i });
    }

    // 初始化 prevBody 用于插值
    this.prevBody = this.body.map((s) => ({ x: s.x, y: s.y }));
  }

  /**
   * 获取当前身体长度（用于判断谁能吃谁）
   */
  get length() {
    return this.body.length;
  }

  /**
   * 获取当前最大长度（基于分数的对数增长）
   */
  get maxLength() {
    // 基础 5 节，分数越高上限越高，但增长越来越慢，最终封顶 35 节
    const logLength = Math.floor(Math.log2(this.score / 10 + 1) * 5);
    return Math.min(35, 5 + logLength);
  }

  /**
   * 设置下一个方向
   */
  setDirection(dir) {
    if (getOppositeDirection(dir) !== this.direction) {
      this.nextDirection = dir;
    }
  }

  /**
   * 根据比例设置移动速度（0 最慢，1 最快）
   */
  setSpeedRatio(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    this.moveInterval = this.baseMoveInterval - (this.baseMoveInterval - this.fastMoveInterval) * clamped;
  }

  /**
   * 移动蛇，遇到边界会反弹并产生震动
   * @param {Object} bounds 边界限制 { minX, maxX, minY, maxY }
   * @returns {boolean} 是否成功移动
   */
  move(bounds = null) {
    if (!this.alive) return false;

    this.moveTimer++;
    if (this.moveTimer < this.moveInterval) return false;
    this.moveTimer = 0;

    // 保存上一帧身体位置，用于插值
    this.prevBody = this.body.map((s) => ({ x: s.x, y: s.y }));

    this.direction = this.nextDirection;

    const delta = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
    const d = delta[this.direction];
    const head = { ...this.body[0] };
    head.x += d.x;
    head.y += d.y;

    const minX = bounds && bounds.minX !== undefined ? bounds.minX : 0;
    const maxX = bounds && bounds.maxX !== undefined ? bounds.maxX : this.cols - 1;
    const minY = bounds && bounds.minY !== undefined ? bounds.minY : 0;
    const maxY = bounds && bounds.maxY !== undefined ? bounds.maxY : this.rows - 1;

    let hitWall = false;

    if (head.x < minX || head.x > maxX || head.y < minY || head.y > maxY) {
      hitWall = true;
    }

    if (hitWall) {
      // 反弹：方向取反
      this.nextDirection = getOppositeDirection(this.direction);
      this.direction = this.nextDirection;
      this.shakeFrames = 10;

      // 把头部拉回合法位置
      head.x = Math.max(minX, Math.min(maxX, this.body[0].x));
      head.y = Math.max(minY, Math.min(maxY, this.body[0].y));

      // 仍然尝试沿反弹后的方向移动一格
      const bounceD = delta[this.direction];
      const bounceHead = { x: head.x + bounceD.x, y: head.y + bounceD.y };

      if (
        bounceHead.x >= minX && bounceHead.x <= maxX &&
        bounceHead.y >= minY && bounceHead.y <= maxY
      ) {
        this.body.unshift(bounceHead);
        this.body.pop();
      }

      return true;
    }

    this.body.unshift(head);
    this.body.pop();
    return true;
  }

  /**
   * 增长身体，受最大长度限制
   */
  grow(amount = 1) {
    for (let i = 0; i < amount; i++) {
      if (this.body.length >= this.maxLength) break;
      const tail = { ...this.body[this.body.length - 1] };
      this.body.push(tail);
      // 新增的尾巴没有上一帧位置，直接用当前位置
      this.prevBody.push({ x: tail.x, y: tail.y });
    }
  }

  /**
   * 增加分数
   */
  addScore(points) {
    this.score += points;
  }

  /**
   * 判断是否吃到食物
   */
  eat(food) {
    const head = this.body[0];
    return head.x === food.x && head.y === food.y;
  }

  /**
   * 检查自己的头是否撞到另一条蛇的头
   */
  headHitsHead(other) {
    if (!this.alive || !other.alive) return false;
    if (this === other) return false;

    const headA = this.body[0];
    const headB = other.body[0];
    return headA.x === headB.x && headA.y === headB.y;
  }

  /**
   * 检查自己的头是否撞到另一条蛇的身体（不含头）
   */
  headHitsBody(other) {
    if (!this.alive || !other.alive) return false;
    if (this === other) return false;

    const headA = this.body[0];
    for (let i = 1; i < other.body.length; i++) {
      if (other.body[i].x === headA.x && other.body[i].y === headA.y) return true;
    }
    return false;
  }

  /**
   * 获取自己的头撞到另一条蛇身体的索引，没撞到返回 -1
   */
  getBodyCollisionIndex(other) {
    if (!this.alive || !other.alive) return -1;
    if (this === other) return -1;

    const headA = this.body[0];
    for (let i = 1; i < other.body.length; i++) {
      if (other.body[i].x === headA.x && other.body[i].y === headA.y) return i;
    }
    return -1;
  }

  /**
   * 检查自己的头是否撞到另一条蛇的身体或头（旧方法，保留兼容）
   */
  hits(other) {
    return this.headHitsHead(other) || this.headHitsBody(other);
  }

  /**
   * 蛇死亡，开始重生倒计时
   */
  die() {
    this.alive = false;
    this.respawnTimer = 60; // 1 秒后重生（约 60 帧）
  }

  /**
   * 从尾部切掉若干节身体，返回被切掉的坐标数组
   * @param {number} count 要切掉的节数
   */
  trimTail(count) {
    if (this.trimCooldown > 0) return [];
    this.trimCooldown = 5;

    const removed = [];
    const minLength = 3;
    const removeCount = Math.min(count, Math.max(0, this.body.length - minLength));

    for (let i = 0; i < removeCount; i++) {
      removed.push(this.body.pop());
      this.prevBody.pop();
    }

    return removed;
  }

  /**
   * 反弹：方向取反并震动
   */
  bounce() {
    if (this.bounceCooldown > 0) return;
    this.bounceCooldown = 15;
    this.nextDirection = getOppositeDirection(this.direction);
    this.direction = this.nextDirection;
    this.shakeFrames = 12;
  }

  /**
   * 是否可以重生
   */
  canRespawn() {
    return !this.alive && this.respawnTimer > 0;
  }

  /**
   * 更新重生倒计时
   */
  updateRespawn() {
    if (this.respawnTimer > 0) {
      this.respawnTimer--;
    }
  }

  /**
   * 在指定范围内找到安全的重生位置
   */
  findRespawnPosition(bounds, allSnakes) {
    const minX = bounds && bounds.minX !== undefined ? bounds.minX : 0;
    const maxX = bounds && bounds.maxX !== undefined ? bounds.maxX : this.cols - 1;
    const minY = bounds && bounds.minY !== undefined ? bounds.minY : 0;
    const maxY = bounds && bounds.maxY !== undefined ? bounds.maxY : this.rows - 1;

    const occupied = new Set();
    allSnakes.forEach((snake) => {
      if (!snake.alive) return;
      snake.body.forEach((segment) => {
        occupied.add(`${segment.x},${segment.y}`);
      });
    });

    for (let attempt = 0; attempt < 50; attempt++) {
      const x = minX + Math.floor(Math.random() * (maxX - minX + 1));
      const y = minY + Math.floor(Math.random() * (maxY - minY + 1));

      // 检查以 (x, y) 为中心的 3x3 区域是否安全
      let safe = true;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < minX || nx > maxX || ny < minY || ny > maxY) {
            safe = false;
            break;
          }
          if (occupied.has(`${nx},${ny}`)) {
            safe = false;
            break;
          }
        }
        if (!safe) break;
      }

      if (safe) return { x, y };
    }

    return { x: Math.floor((minX + maxX) / 2), y: Math.floor((minY + maxY) / 2) };
  }

  /**
   * 重生，身体变小，分数保留
   * @param {number} length 重生后的身体长度
   */
  respawn(bounds, allSnakes, length = 3) {
    const pos = this.findRespawnPosition(bounds, allSnakes);
    const directions = ['up', 'down', 'left', 'right'];
    const initialDir = directions[Math.floor(Math.random() * directions.length)];
    this.init(pos.x, pos.y, length, initialDir);
  }

  /**
   * 绘制蛇
   */
  render(ctx) {
    if (!this.alive) return;

    if (this.shakeFrames > 0) {
      this.shakeFrames--;
    }
    if (this.bounceCooldown > 0) {
      this.bounceCooldown--;
    }
    if (this.trimCooldown > 0) {
      this.trimCooldown--;
    }

    const images = sharedImages;
    const shakeX = this.shakeFrames > 0 ? (Math.random() - 0.5) * 6 : 0;
    const shakeY = this.shakeFrames > 0 ? (Math.random() - 0.5) * 6 : 0;

    // 插值比例：0 表示在 prevBody，1 表示在 body
    const t = Math.min(1, this.moveTimer / this.moveInterval);
    // 身体缩放：越长越粗
    const scale = 1 + Math.min(0.45, Math.max(0, (this.length - 5) * 0.015));
    const drawSize = GRID_SIZE * scale;
    const offset = (GRID_SIZE - drawSize) / 2;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 阴影层：沿身体路径绘制
    this.drawBodyShadow(ctx, t, scale);

    // 平滑身体：用圆形连接，转弯更自然
    this.drawSmoothBody(ctx, t, scale);

    // 尾巴图片
    this.renderSegment(ctx, this.body.length - 1, null, null, images.tail, 'tail', t, scale * 0.95);

    // 头图片
    this.renderSegment(ctx, 0, null, null, images.head, 'head', t, scale * 1.1);

    // 主控蛇添加龙角、龙鳞等特征
    if (this.type === 'player') {
      this.renderDragonFeatures(ctx, t, scale);
    }

    // 头顶分数
    this.renderNumber(ctx, t, scale);

    ctx.restore();
  }

  /**
   * 沿身体路径绘制阴影
   */
  drawBodyShadow(ctx, t, scale) {
    if (this.body.length < 2) return;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (let i = this.body.length - 1; i >= 0; i--) {
      const pos = this.getRenderPosition(i, t);
      const depthScale = this.getDepthScale(pos.y);
      const radius = (GRID_SIZE / 2) * scale * depthScale;
      const x = pos.x * GRID_SIZE + GRID_SIZE / 2 + radius * 0.18;
      const y = pos.y * GRID_SIZE + GRID_SIZE / 2 + radius * 0.55;
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 0.92, radius * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  /**
   * 绘制平滑身体：用重叠球体制造 2.5D 体积
   */
  drawSmoothBody(ctx, t, scale) {
    const baseColor = this.getBodyColor();

    for (let i = this.body.length - 1; i > 0; i--) {
      const pos = this.getRenderPosition(i, t);
      const cx = pos.x * GRID_SIZE + GRID_SIZE / 2;
      const cy = pos.y * GRID_SIZE + GRID_SIZE / 2;
      const depthScale = this.getDepthScale(pos.y);
      const radius = (GRID_SIZE / 2) * scale * depthScale * 1.03;

      const gradient = ctx.createRadialGradient(
        cx - radius * 0.32, cy - radius * 0.38, radius * 0.08,
        cx + radius * 0.08, cy + radius * 0.12, radius * 1.05
      );
      gradient.addColorStop(0, this.lightenRgba(baseColor, 0.48));
      gradient.addColorStop(0.28, this.lightenRgba(baseColor, 0.12));
      gradient.addColorStop(0.7, baseColor);
      gradient.addColorStop(1, this.darkenRgba(baseColor, 0.35));

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = Math.max(1, radius * 0.08);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.beginPath();
      ctx.ellipse(cx - radius * 0.28, cy - radius * 0.32, radius * 0.2, radius * 0.12, -0.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = this.lightenRgba(baseColor, 0.2);
      ctx.beginPath();
      ctx.arc(cx + radius * 0.1, cy - radius * 0.05, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  getDepthScale(gridY) {
    const normalized = Math.max(0, Math.min(1, gridY / this.rows));
    return 0.86 + normalized * 0.28;
  }
  /**
   * 获取身体基础颜色
   */
  getBodyColor() {
    if (this.color) return this.color;
    return 'rgba(107, 207, 255, 0.9)';
  }

  /**
   * 让 rgba 颜色变亮
   */
  lightenRgba(rgbaStr, amount) {
    const match = rgbaStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+),?\s*([\d.]+)?\)/);
    if (!match) return rgbaStr;
    const r = Math.min(255, parseInt(match[1]) + Math.round(255 * amount));
    const g = Math.min(255, parseInt(match[2]) + Math.round(255 * amount));
    const b = Math.min(255, parseInt(match[3]) + Math.round(255 * amount));
    const a = match[4] || 1;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  /**
   * 让 rgba 颜色变暗
   */
  darkenRgba(rgbaStr, amount) {
    const match = rgbaStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+),?\s*([\d.]+)?\)/);
    if (!match) return rgbaStr;
    const r = Math.max(0, parseInt(match[1]) - Math.round(255 * amount));
    const g = Math.max(0, parseInt(match[2]) - Math.round(255 * amount));
    const b = Math.max(0, parseInt(match[3]) - Math.round(255 * amount));
    const a = match[4] || 1;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  /**
   * 获取 segment 的插值渲染坐标
   */
  getRenderPosition(index, t) {
    const curr = this.body[index];
    const prev = this.prevBody[index];
    if (!prev) return { x: curr.x, y: curr.y };
    return {
      x: prev.x + (curr.x - prev.x) * t,
      y: prev.y + (curr.y - prev.y) * t
    };
  }

  renderSegment(ctx, index, prev, next, imageMap, segmentType, t, scale) {
    const pos = this.getRenderPosition(index, t);
    const drawSize = GRID_SIZE * scale;
    const offset = (GRID_SIZE - drawSize) / 2;
    const x = pos.x * GRID_SIZE + offset;
    const y = pos.y * GRID_SIZE + offset;
    let img = null;

    if (segmentType === 'head') {
      img = imageMap[this.direction];
    } else if (segmentType === 'tail') {
      const dir = this.getDirection(this.body[index], this.body[index - 1]);
      img = imageMap[dir];
    } else {
      const prevDir = this.getDirection(this.body[index], this.body[index - 1]);
      const nextDir = this.getDirection(this.body[index], this.body[index + 1]);
      img = this.getBodyImage(prevDir, nextDir, imageMap);
    }

    if (!img) return;

    this.drawTintedImage(ctx, img, x, y, drawSize, drawSize);
  }

  getDirection(from, to) {
    if (to.x > from.x) return 'right';
    if (to.x < from.x) return 'left';
    if (to.y > from.y) return 'down';
    if (to.y < from.y) return 'up';
    return 'right';
  }

  getBodyImage(dirA, dirB, imageMap) {
    const set = new Set([dirA, dirB]);

    if (set.has('up') && set.has('down')) return imageMap.vertical;
    if (set.has('left') && set.has('right')) return imageMap.horizontal;

    if (set.has('down') && set.has('right')) return imageMap.bottomleft;
    if (set.has('down') && set.has('left')) return imageMap.bottomright;
    if (set.has('up') && set.has('right')) return imageMap.topleft;
    if (set.has('up') && set.has('left')) return imageMap.topright;

    return imageMap.horizontal;
  }

  drawTintedImage(ctx, img, x, y, w, h) {
    if (!img || !img.width) {
      ctx.fillStyle = this.color || '#6bcfff';
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      return;
    }

    if (!this.color) {
      ctx.drawImage(img, x, y, w, h);
      return;
    }

    ctx.save();
    ctx.drawImage(img, x, y, w, h);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = this.color;
    ctx.globalAlpha = 0.6;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  renderNumber(ctx, t, scale) {
    const head = this.getRenderPosition(0, t);
    const x = head.x * GRID_SIZE + GRID_SIZE / 2;
    const y = head.y * GRID_SIZE - 10 - (scale - 1) * 14;
    const level = Math.max(1, Math.floor(this.score / 10) + this.length * 8);

    ctx.save();
    ctx.fillStyle = '#050505';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2 * scale;
    ctx.font = `900 ${Math.round(30 * scale)}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.strokeText(`Lv${level}`, x, y);
    ctx.fillText(`Lv${level}`, x, y);

    if (this.isLongest) {
      this.drawCrown(ctx, x, y - Math.round(30 * scale), scale * 1.25);
    }

    ctx.restore();
  }
  /**
   * 绘制皇冠
   */
  drawCrown(ctx, x, y, scale) {
    const s = scale;
    const crownSize = 16 * s;

    ctx.save();
    ctx.translate(x, y);

    // 皇冠主体
    ctx.fillStyle = '#ffd700';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-crownSize, 0);
    ctx.lineTo(-crownSize * 0.6, -crownSize * 0.8);
    ctx.lineTo(0, -crownSize * 0.3);
    ctx.lineTo(crownSize * 0.6, -crownSize * 0.8);
    ctx.lineTo(crownSize, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 皇冠上的三颗宝石
    ctx.fillStyle = '#ff4444';
    ctx.beginPath();
    ctx.arc(-crownSize * 0.6, -crownSize * 0.5, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -crownSize * 0.2, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(crownSize * 0.6, -crownSize * 0.5, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * 给主控蛇绘制龙角、龙鳞、龙尾等龙形特征
   */
  renderDragonFeatures(ctx, t, scale) {
    const head = this.getRenderPosition(0, t);
    const headX = head.x * GRID_SIZE + GRID_SIZE / 2;
    const headY = head.y * GRID_SIZE + GRID_SIZE / 2;
    const size = GRID_SIZE * scale;
    const half = size / 2;

    ctx.save();

    // 根据当前朝向旋转画布，方便绘制
    ctx.translate(headX, headY);
    let rotation = 0;
    if (this.direction === 'down') rotation = Math.PI / 2;
    if (this.direction === 'left') rotation = Math.PI;
    if (this.direction === 'up') rotation = -Math.PI / 2;
    ctx.rotate(rotation);

    // 龙角（左右两只）
    ctx.fillStyle = '#ffd700';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-half * 0.3, -half * 0.5);
    ctx.lineTo(-half * 0.5, -half * 1.3);
    ctx.lineTo(-half * 0.1, -half * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(half * 0.3, -half * 0.5);
    ctx.lineTo(half * 0.5, -half * 1.3);
    ctx.lineTo(half * 0.1, -half * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 龙眼
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-half * 0.25, -half * 0.1, half * 0.12, half * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(half * 0.25, -half * 0.1, half * 0.12, half * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(-half * 0.25, -half * 0.1, half * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(half * 0.25, -half * 0.1, half * 0.06, 0, Math.PI * 2);
    ctx.fill();

    // 龙须
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-half * 0.4, half * 0.2);
    ctx.quadraticCurveTo(-half * 0.8, half * 0.6, -half * 0.6, half * 1.0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(half * 0.4, half * 0.2);
    ctx.quadraticCurveTo(half * 0.8, half * 0.6, half * 0.6, half * 1.0);
    ctx.stroke();

    ctx.restore();

    // 身体龙鳞（每隔一节画一片鳞）
    ctx.fillStyle = 'rgba(255, 215, 0, 0.35)';
    for (let i = 1; i < this.body.length - 1; i += 2) {
      const pos = this.getRenderPosition(i, t);
      const bx = pos.x * GRID_SIZE + GRID_SIZE / 2;
      const by = pos.y * GRID_SIZE + GRID_SIZE / 2;
      ctx.beginPath();
      ctx.arc(bx, by, half * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // 尾巴龙鳍
    const tailIndex = this.body.length - 1;
    if (tailIndex > 0) {
      const tail = this.getRenderPosition(tailIndex, t);
      const prev = this.getRenderPosition(tailIndex - 1, t);
      const tx = tail.x * GRID_SIZE + GRID_SIZE / 2;
      const ty = tail.y * GRID_SIZE + GRID_SIZE / 2;
      const px = prev.x * GRID_SIZE + GRID_SIZE / 2;
      const py = prev.y * GRID_SIZE + GRID_SIZE / 2;
      const dx = tx - px;
      const dy = ty - py;
      const angle = Math.atan2(dy, dx);

      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(angle);
      ctx.fillStyle = '#ffd700';
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-half * 0.6, -half * 0.6);
      ctx.lineTo(-half * 1.0, 0);
      ctx.lineTo(-half * 0.6, half * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
