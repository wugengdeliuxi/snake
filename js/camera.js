import { SCREEN_WIDTH, SCREEN_HEIGHT } from './render';

const GRID_SIZE = 40;

// 世界大小为屏幕的 3 倍
export const WORLD_WIDTH = SCREEN_WIDTH * 3;
export const WORLD_HEIGHT = SCREEN_HEIGHT * 3;
export const WORLD_COLS = Math.floor(WORLD_WIDTH / GRID_SIZE);
export const WORLD_ROWS = Math.floor(WORLD_HEIGHT / GRID_SIZE);

const MIN_ZOOM = 0.28;
export const BASE_ZOOM = 0.55; // 初始缩放

/**
 * 相机类：跟随蛇群中心，根据最大长度缩放视野
 */
export default class Camera {
  centerX = WORLD_WIDTH / 2;
  centerY = WORLD_HEIGHT / 2;
  zoom = 1.0;

  /**
   * 根据所有蛇的状态更新相机中心和缩放
   * @param {Snake[]} snakes 所有蛇
   * @param {number} forceCenterX 可选，强制指定中心 X
   * @param {number} forceCenterY 可选，强制指定中心 Y
   */
  update(snakes, forceCenterX, forceCenterY) {
    const aliveSnakes = snakes.filter((s) => s.alive);

    if (aliveSnakes.length === 0) return;

    if (forceCenterX !== undefined && forceCenterY !== undefined) {
      this.centerX = forceCenterX;
      this.centerY = forceCenterY;
    } else {
      // 计算所有蛇头平均位置作为相机中心
      let totalX = 0;
      let totalY = 0;

      for (const snake of aliveSnakes) {
        const head = snake.body[0];
        totalX += head.x * GRID_SIZE;
        totalY += head.y * GRID_SIZE;
      }

      this.centerX = totalX / aliveSnakes.length;
      this.centerY = totalY / aliveSnakes.length;
    }

    // 限制中心点在世界范围内（根据当前缩放确保不露出世界外）
    const halfVisibleWidth = SCREEN_WIDTH / (2 * this.zoom);
    const halfVisibleHeight = SCREEN_HEIGHT / (2 * this.zoom);

    if (halfVisibleWidth <= WORLD_WIDTH / 2) {
      this.centerX = Math.max(halfVisibleWidth, Math.min(WORLD_WIDTH - halfVisibleWidth, this.centerX));
    } else {
      this.centerX = WORLD_WIDTH / 2;
    }

    if (halfVisibleHeight <= WORLD_HEIGHT / 2) {
      this.centerY = Math.max(halfVisibleHeight, Math.min(WORLD_HEIGHT - halfVisibleHeight, this.centerY));
    } else {
      this.centerY = WORLD_HEIGHT / 2;
    }

    // 根据最大长度缩放：蛇越长，视野拉得越远
    let maxLength = 0;
    for (const snake of aliveSnakes) {
      if (snake.length > maxLength) {
        maxLength = snake.length;
      }
    }

    const targetZoom = Math.max(MIN_ZOOM, BASE_ZOOM / (1 + (maxLength - 5) * 0.025));

    // 平滑过渡
    this.zoom += (targetZoom - this.zoom) * 0.05;
  }

  /**
   * 世界坐标转屏幕坐标
   */
  worldToScreen(wx, wy) {
    return {
      x: (wx - this.centerX) * this.zoom + SCREEN_WIDTH / 2,
      y: (wy - this.centerY) * this.zoom + SCREEN_HEIGHT / 2
    };
  }

  /**
   * 屏幕坐标转世界坐标
   */
  screenToWorld(sx, sy) {
    return {
      x: (sx - SCREEN_WIDTH / 2) / this.zoom + this.centerX,
      y: (sy - SCREEN_HEIGHT / 2) / this.zoom + this.centerY
    };
  }

  /**
   * 应用相机变换到 canvas 上下文
   */
  apply(ctx) {
    ctx.save();
    ctx.translate(SCREEN_WIDTH / 2, SCREEN_HEIGHT / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.centerX, -this.centerY);
  }

  /**
   * 恢复相机变换
   */
  reset(ctx) {
    ctx.restore();
  }
}
