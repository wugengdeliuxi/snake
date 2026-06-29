import { WORLD_COLS, WORLD_ROWS } from '../camera';

const GRID_SIZE = 40;

const DIRECTIONS = ['up', 'down', 'left', 'right'];
const DELTA = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

/**
 * AI 蛇控制器
 * 基于评分系统：为每个候选方向打分，选择最高分方向
 */
export default class AIController {
  thinkInterval = 12;
  timers = new Map();

  getTimer(snake) {
    if (!this.timers.has(snake.id)) {
      this.timers.set(snake.id, 0);
    }
    return this.timers.get(snake.id);
  }

  setTimer(snake, value) {
    this.timers.set(snake.id, value);
  }

  update(snake, allSnakes, foods, bounds, gamePhase) {
    if (!snake.alive) return;

    let timer = this.getTimer(snake) + 1;
    if (timer < this.thinkInterval) {
      this.setTimer(snake, timer);
      return;
    }
    this.setTimer(snake, 0);

    const head = snake.body[0];
    const safeDirections = this.getSafeDirections(snake, allSnakes, bounds);

    if (safeDirections.length === 0) return;

    const scores = {};
    safeDirections.forEach((dir) => {
      scores[dir] = this.scoreDirection(snake, dir, allSnakes, foods, bounds);
    });

    // 选择得分最高的方向
    let bestDir = safeDirections[0];
    let bestScore = scores[bestDir];
    for (const dir of safeDirections) {
      if (scores[dir] > bestScore) {
        bestScore = scores[dir];
        bestDir = dir;
      }
    }

    snake.setDirection(bestDir);
  }

  /**
   * 评估某个方向的得分
   */
  scoreDirection(snake, dir, allSnakes, foods, bounds) {
    const head = snake.body[0];
    const d = DELTA[dir];
    let nx = head.x + d.x;
    let ny = head.y + d.y;

    // 处理边界
    if (ny < 0) ny = WORLD_ROWS - 1;
    if (ny >= WORLD_ROWS) ny = 0;
    if (bounds) {
      if (nx < bounds.minX) nx = bounds.minX;
      if (nx > bounds.maxX) nx = bounds.maxX;
    } else {
      if (nx < 0) nx = WORLD_COLS - 1;
      if (nx >= WORLD_COLS) nx = 0;
    }

    let score = 0;

    // 1. 保持当前方向有轻微偏好，避免频繁乱转
    if (dir === snake.direction) score += 5;
    // 避免 180 度掉头（已经在 safeDirections 中过滤，但进一步惩罚相邻的反向）
    if (dir === this.getOpposite(snake.direction)) score -= 100;

    // 2. 食物吸引：寻找附近最有价值的食物
    const foodScore = this.scoreFood(snake, nx, ny, foods, allSnakes);
    score += foodScore;

    // 3. 威胁回避：检查该方向前方是否有危险
    const threatScore = this.scoreThreat(snake, nx, ny, allSnakes, bounds);
    score += threatScore;

    // 4. 追击 smaller 蛇：如果前方有小蛇身体，加分
    const huntScore = this.scoreHunt(snake, nx, ny, allSnakes);
    score += huntScore;

    // 5. 边界惩罚：靠近边界扣分
    const centerX = bounds ? (bounds.minX + bounds.maxX) / 2 : WORLD_COLS / 2;
    const centerY = WORLD_ROWS / 2;
    const distToCenter = Math.abs(nx - centerX) + Math.abs(ny - centerY);
    const maxDist = WORLD_COLS + WORLD_ROWS;
    score += (1 - distToCenter / maxDist) * 10;

    return score;
  }

  /**
   * 评估食物吸引力
   */
  scoreFood(snake, nx, ny, foods, allSnakes) {
    let bestScore = 0;

    for (const food of foods) {
      const dist = Math.abs(food.x - nx) + Math.abs(food.y - ny);
      if (dist > 15) continue;

      // 距离越近越好
      let value = (15 - dist) * 3;

      // 如果食物附近有其他大蛇，降低价值
      for (const other of allSnakes) {
        if (!other.alive) continue;
        const otherDist = Math.abs(food.x - other.body[0].x) + Math.abs(food.y - other.body[0].y);
        if (otherDist < dist && other.length > snake.length) {
          value -= 10;
        }
      }

      if (value > bestScore) bestScore = value;
    }

    return bestScore;
  }

  /**
   * 评估威胁程度
   */
  scoreThreat(snake, nx, ny, allSnakes, bounds) {
    let score = 0;

    for (const other of allSnakes) {
      if (other === snake || !other.alive) continue;

      const otherHead = other.body[0];
      const dist = Math.abs(otherHead.x - nx) + Math.abs(otherHead.y - ny);

      if (other.length >= snake.length) {
        // 大蛇威胁
        if (dist <= 5) {
          score -= (6 - dist) * 15;
        }
        // 预测对方前方格子
        const od = DELTA[other.direction];
        let onx = otherHead.x + od.x;
        let ony = otherHead.y + od.y;
        if (ony < 0) ony = WORLD_ROWS - 1;
        if (ony >= WORLD_ROWS) ony = 0;
        if (!bounds) {
          if (onx < 0) onx = WORLD_COLS - 1;
          if (onx >= WORLD_COLS) onx = 0;
        }
        if (onx === nx && ony === ny) {
          score -= 30; // 可能会和对方面对面撞
        }
      } else if (other.length < snake.length * 0.8) {
        // 明显 smaller 的蛇不是威胁，可以忽略或轻微追击在 scoreHunt 处理
      }
    }

    return score;
  }

  /**
   * 评估追击小蛇的收益
   */
  scoreHunt(snake, nx, ny, allSnakes) {
    let score = 0;

    for (const other of allSnakes) {
      if (other === snake || !other.alive) continue;
      if (other.length >= snake.length * 0.8) continue; // 只追击明显更小的

      const nearestDist = this.getNearestSegmentDistance(nx, ny, other.body);
      if (nearestDist <= 6) {
        score += (7 - nearestDist) * 4;
      }
    }

    return score;
  }

  getNearestSegmentDistance(x, y, body) {
    let minDist = Infinity;
    for (let i = 1; i < body.length; i++) {
      const dist = Math.abs(body[i].x - x) + Math.abs(body[i].y - y);
      if (dist < minDist) minDist = dist;
    }
    return minDist;
  }

  /**
   * 获取不会立即撞墙或撞自己的安全方向
   */
  getSafeDirections(snake, allSnakes, bounds) {
    const head = snake.body[0];
    const opposite = this.getOpposite(snake.direction);

    return DIRECTIONS.filter((dir) => {
      if (dir === opposite) return false;

      const d = DELTA[dir];
      let nx = head.x + d.x;
      let ny = head.y + d.y;

      if (ny < 0) ny = WORLD_ROWS - 1;
      if (ny >= WORLD_ROWS) ny = 0;
      if (bounds) {
        if (nx < bounds.minX || nx > bounds.maxX) return false;
      } else {
        if (nx < 0) nx = WORLD_COLS - 1;
        if (nx >= WORLD_COLS) nx = 0;
      }

      // 避免撞自己的身体
      for (let i = 1; i < snake.body.length - 1; i++) {
        if (snake.body[i].x === nx && snake.body[i].y === ny) return false;
      }

      // 避免撞明显更大的其他蛇
      for (const other of allSnakes) {
        if (other === snake || !other.alive) continue;
        if (other.length <= snake.length) continue;

        for (const segment of other.body) {
          if (segment.x === nx && segment.y === ny) return false;
        }
      }

      return true;
    });
  }

  getOpposite(dir) {
    const opposites = { up: 'down', down: 'up', left: 'right', right: 'left' };
    return opposites[dir];
  }
}
