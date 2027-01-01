// 레벨의 목표: 비상구 전원을 켜려면 모아야 하는 것. 목표가 없는 레벨(풀룸)에서는 탈출로만 찾으면 된다
export class Goal {
  constructor({ theme, goalTotal, exit }) {
    this.spec = theme.goal;
    this.total = goalTotal;
    this.exit = exit;
    this.have = 0;
  }

  get item() {
    return this.spec?.item;
  }

  get complete() {
    return this.exit.unlocked;
  }

  // 퓨즈 1/3
  get tally() {
    return `${this.spec.name} ${this.have}/${this.total}`;
  }

  // 화면 왼쪽 아래에 늘 떠 있는 말
  get objective() {
    if (!this.spec) return '바람 소리를 따라 출구로';
    return this.complete ? '비상구로 가라' : this.tally;
  }

  // 하나 모았을 때 띄우는 말
  get collected() {
    return `${this.spec.done ?? `${this.spec.name} 획득`} (${this.have}/${this.total})`;
  }

  collect() {
    this.have++;
    if (this.have >= this.total) this.exit.unlock();
  }
}
