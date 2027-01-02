// 테이프 해금과 기록. 브라우저(localStorage)에만 저장한다.
import { readJSON, writeJSON } from '../core/storage.js';

const KEY = 'noclip.progress';

export class Progress {
  constructor() {
    // seen: 그 테이프의 엔티티를 직접 겪었는지 (잡히거나 끝까지 녹화하면 기록된다)
    Object.assign(this, readJSON(KEY, { unlocked: 0, best: {}, clears: {}, seen: {} }));
    for (const key of ['best', 'seen', 'clears']) {
      if (!this[key] || typeof this[key] !== 'object') this[key] = {};
    }
    this.unlocked ??= 0;
  }

  // 레벨을 빠져나왔을 때: 클리어 횟수·최고 기록을 남기고 다음 테이프를 연다
  recordClear(index, seconds, total) {
    if (index === 5) return this.recordHouse(seconds);
    this.clears[index] = (this.clears[index] || 0) + 1;
    if (!this.best[index] || seconds < this.best[index]) this.best[index] = Math.round(seconds);
    // 선택 테이프 기록은 본편의 이어하기 위치를 올리지 않는다.
    if (index < total) this.unlocked = Math.max(this.unlocked, Math.min(index + 1, total - 1));
    this.seen[index] = true;
    writeJSON(KEY, this);
  }

  // 엔티티에게 잡혔을 때: 이제 그게 뭔지 안다
  markSeen(index) {
    if (index === 5) return this.recordHouse();
    if (this.seen[index]) return;
    this.seen[index] = true;
    writeJSON(KEY, this);
  }
  recordHouse(seconds = null) {
    const h = this.castleV1 = { clears: 0, ...this.castleV1, seen: true };
    if (seconds != null) {
      h.clears = (+h.clears || 0) + 1;
      h.best = Math.min(+h.best || Infinity, Math.round(seconds));
    }
    writeJSON(KEY, this);
  }
}
