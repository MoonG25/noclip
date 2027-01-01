// 메뉴: 시작 화면 → 테이프 선택 → INSERT TAPE? → 재생. 설정은 탭 패널.
// The Classrooms의 메뉴 문법을 따른다: 캠코더 OSD, 흰 붓질 선택 표시, 찢어진 검은 띠 확인창.
import { $, $$, bindText, replay, setHidden, showScreen } from '../core/dom.js';
import { clockText, counterText } from '../core/tapeClock.js';
import { TapeShelf } from './tapeShelf.js';

// 화면마다: 캠코더 상태 표시, 키보드로 고르는 목록
const SCREENS = {
  title: { mode: 'PLAY ▶', list: 'title' },
  tapes: { mode: 'STOP ■', list: 'tapes' },
  settings: { mode: 'SETUP', list: 'tabs' },
};

// 고를 수 있는 목록. 순번은 그때그때 다시 센다: '이어서 녹화'처럼 나중에 나타나는 항목이 있다
const LISTS = {
  title: () => $$('[data-list="title"] > .mi:not(.hidden)'),
  tapes: () => $$('#tapes-row > .tape'),
  tabs: () => $$('[data-list="tabs"] > .tab'),
  yn: () => $$('[data-list="yn"] > .mi-yn'),
};

// 목록에서 앞뒤로 움직이는 키
const HORIZONTAL = { prev: ['ArrowLeft', 'KeyA'], next: ['ArrowRight', 'KeyD'] };
const STEP_KEYS = {
  title: { prev: ['ArrowUp', 'KeyW'], next: ['ArrowDown', 'KeyS'] },
  tapes: HORIZONTAL,
  yn: HORIZONTAL,
  tabs: { prev: ['KeyQ'], next: ['KeyE'] },
};
const CONFIRM = ['Enter', 'Space', 'KeyE'];
const CANCEL = ['Escape', 'Backspace'];

const INSERT_MS = 1150; // 테이프가 들어가는 연출의 길이

export class Menu {
  // levels, progress, linkedTape(주소로 지정한 레벨), quick(자동 테스트용),
  // onInsert(순번), onStart(순번), onInput(메뉴를 건드릴 때마다), sound(이름), glitch(순간, 지속)
  constructor(options) {
    Object.assign(this, options);
    this.shelf = new TapeShelf(this.levels);
    this.dialog = $('dlg-insert');
    this.mode = bindText($('osd-mode'));
    this.clock = bindText($('osd-time'));
    this.counter = bindText($('osd-counter'));
    this.current = null; // 열려 있는 화면
    this.asking = false; // INSERT TAPE? 확인창
    this.busy = false; // 테이프가 들어가는 중
    this.focus = { title: 0, tapes: 0, tabs: 0, yn: 0 };
    this.pending = 0;
    this.bootedAt = this.openedAt = performance.now();

    this.direct = this.linkedTape != null && !this.quick;
    if (this.direct) {
      const level = this.levels[this.linkedTape];
      const button = $('btn-start');
      button.querySelector('.ko').textContent = level.name;
      button.querySelector('em').textContent = level.code;
    }

    this._bindPointer('title', $$('[data-list="title"] > .mi'));
    this._bindPointer('tabs', LISTS.tabs());
    this._bindPointer('yn', LISTS.yn());
    addEventListener('pointerdown', () => this.current && this.onInput(), true);
    addEventListener('keydown', (e) => this._keydown(e));
  }

  get activeList() {
    return this.asking ? 'yn' : SCREENS[this.current].list;
  }

  // ---------- 화면 전환 ----------
  show(name) {
    if (this.current !== name) {
      this.openedAt = performance.now();
      this.glitch(0.35);
    }
    this.current = name;
    this.busy = false;
    showScreen(`screen-${name}`);
    setHidden($('osd'), false);
    this.mode(SCREENS[name].mode);
    const unlocked = Math.min(this.progress.unlocked, this.lastStory);
    if (name === 'title') {
      setHidden($('mi-continue'), unlocked < 1);
      $('mi-continue-tag').textContent = `LEVEL ${unlocked}`;
    } else if (name === 'tapes') {
      this.shelf.render(this.progress, this.archive);
      this._bindPointer('tapes', LISTS.tapes());
    }
    const start = name === 'title' && this.direct ? LISTS.title().indexOf($('btn-start')) : 0;
    this._select(SCREENS[name].list, name === 'tapes' ? unlocked : start);
  }

  hide() {
    this.current = null;
    this.asking = false;
    setHidden($('osd'), true);
    setHidden(this.dialog, true);
    showScreen(null);
    this.glitch(0, 0);
  }

  _back() {
    if (this.asking) return this._closeDialog();
    if (this.current === 'title') return;
    this.sound('uiBack');
    this.show('title');
  }

  // ---------- 선택 ----------
  _select(list, i) {
    const items = LISTS[list]();
    const at = (i + items.length) % items.length;
    this.focus[list] = at;
    if (list === 'tapes') items[at]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    items.forEach((el, k) => el.classList.toggle(list === 'tabs' ? 'active' : 'focus', k === at));
    if (list !== 'tabs') return;
    for (const body of $$('.tab-body')) setHidden(body, body.dataset.body !== items[at].dataset.tab);
  }

  _move(list, i) {
    const before = this.focus[list];
    this._select(list, i);
    if (this.focus[list] !== before) this.sound('uiMove');
  }

  _activate(list) {
    const el = LISTS[list]()[this.focus[list]];
    if (list === 'title') this._run(el.dataset.action);
    else if (list === 'yn') el.dataset.yn === 'yes' ? this._insert() : this._closeDialog();
    else if (!el.classList.contains('locked')) this._ask(Number(el.dataset.index));
    else {
      this.sound('denied');
      replay(el, (on) => el.classList.toggle('shake', on));
    }
  }

  _run(action) {
    if (action === 'continue') return this._ask(Math.min(this.progress.unlocked, this.lastStory));
    if (action === 'new') {
      if (this.direct) return this.onStart(this.linkedTape);
      return this._ask(this.linkedTape ?? 0);
    }
    this.sound('uiSelect');
    this.show(action);
  }

  // ---------- INSERT TAPE? ----------
  _ask(i) {
    if (i === this.levels.length) {
      this.sound('tapeInsert');
      return this.onArchive();
    }
    if (this.quick) return this.onStart(i);
    this.pending = i;
    this.asking = true;
    const { name, subtitle } = this.levels[i];
    $('dlg-tape').textContent = `TAPE ${i} · ${name} · ${subtitle}`;
    $$('.band', this.dialog)[0].style.clipPath = tornEdges();
    setHidden(this.dialog, false);
    this.mode('STOP ■');
    this._select('yn', 1);
    this.sound('uiSelect');
    this.glitch(0.5, 0.42);
  }

  _closeDialog() {
    this.asking = false;
    setHidden(this.dialog, true);
    this.sound('uiBack');
    this.glitch(0.2, 0);
    this.mode(SCREENS[this.current].mode);
  }

  _insert() {
    this.onInsert(this.pending);
    this.asking = false;
    this.busy = true;
    setHidden(this.dialog, true);
    setHidden($('insert-fx'), false);
    this.sound('tapeInsert');
    this.glitch(1, 0);
    setTimeout(() => {
      setHidden($('insert-fx'), true);
      this.busy = false;
      this.onStart(this.pending);
    }, INSERT_MS);
  }

  // ---------- 입력 ----------
  _bindPointer(list, items) {
    const ready = () => this.current && !this.busy && this.activeList === list;
    for (const el of items) {
      el.addEventListener('mouseenter', () => {
        if (ready()) this._move(list, LISTS[list]().indexOf(el));
      });
      el.addEventListener('click', (e) => {
        // detail 이 0이면 키보드가 만든 클릭이다. keydown 에서 이미 처리했다
        if (e.detail === 0 || !ready()) return;
        this._select(list, LISTS[list]().indexOf(el));
        if (list === 'tabs') this.sound('uiMove');
        else this._activate(list);
      });
    }
  }

  _keydown(e) {
    if (!this.current || this.busy) return;
    this.onInput();
    if (e.target instanceof HTMLInputElement && e.key.startsWith('Arrow')) return; // 슬라이더 조작은 그대로
    const list = this.activeList;
    const { prev, next } = STEP_KEYS[list];
    if (prev.includes(e.code)) this._move(list, this.focus[list] - 1);
    else if (next.includes(e.code)) this._move(list, this.focus[list] + 1);
    else if (CANCEL.includes(e.code)) this._back();
    else if (CONFIRM.includes(e.code) && list !== 'tabs') this._activate(list);
    else return;
    e.preventDefault();
  }

  // 메뉴가 떠 있는 동안 매 프레임: 시계와 테이프 카운터, 잠긴 테이프의 노이즈
  update() {
    if (!this.current) return;
    const now = performance.now();
    this.clock(clockText(Math.floor((now - this.bootedAt) / 1000)));
    this.counter(counterText(Math.floor((now - this.openedAt) / 1000)));
    if (this.current === 'tapes') this.shelf.drawNoise(now);
  }
}

// 찢어진 띠: 위아래 가장자리를 무작위로 뜯어 낸다
function tornEdges() {
  const n = 64;
  const edge = (y) => Array.from({ length: n + 1 }, (_, i) => `${(i / n) * 100}% ${y(Math.random() * 9)}%`);
  return `polygon(${[...edge((tear) => tear), ...edge((tear) => 100 - tear).reverse()].join(',')})`;
}
