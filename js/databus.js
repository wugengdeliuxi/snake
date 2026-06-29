import Pool from './base/pool';

let instance;

/**
 * 全局状态管理器
 */
export default class DataBus {
  frame = 0;
  isGameOver = false;
  gamePhase = 'DEVELOP'; // 'DEVELOP' | 'BATTLE' | 'OVER'
  timeLeft = 60; // 发育阶段倒计时
  winner = null; // 'P1' | 'P2' | null
  pool = new Pool();

  constructor() {
    if (instance) return instance;
    instance = this;
  }

  /**
   * 重置游戏状态
   */
  reset() {
    this.frame = 0;
    this.isGameOver = false;
    this.gamePhase = 'DEVELOP';
    this.timeLeft = 60;
    this.winner = null;
  }

  /**
   * 进入对战阶段
   */
  enterBattle() {
    this.gamePhase = 'BATTLE';
  }

  /**
   * 游戏结束
   * @param {string} winner 'P1' | 'P2'
   */
  setWinner(winner) {
    this.winner = winner;
    this.isGameOver = true;
    this.gamePhase = 'OVER';
  }
}
