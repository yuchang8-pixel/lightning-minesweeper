const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const source = fs.readFileSync(process.argv[2], 'utf8');
function runFixture(saved = new Map(), nativeAutoFlag = false, setup = {}) {
  const timers = new Map();
  const actions = [];
  const stats = { fullReads:0, tileReads:0, timerPosts:0, messagePosts:0, paintCalls:0, pixelReads:0 };
  const messages = new Map();
  let messageId = 0;
  let now = 0;
  let observerCallback;
  const eventListeners = {};
  const elements = [];
  const cells = setup.cells?.slice() ?? [1, -1, 1, -1];
  const pixelWidth = cells.length * 25;
  let nextTimer = 0;
  let page;
  const color = value => value + 20;
  const pixels = value => new Uint32Array(625).fill(color(value));
  class Element {
    constructor(tag) {
      this.tag = tag;
      this.style = {};
      this.children = [];
      this.listeners = {};
      this.textContent = '';
      elements.push(this);
    }
    append(...items) { this.children.push(...items); }
    after(item) { this.afterElement = item; }
    setAttribute() {}
    addEventListener(name, fn) { (this.listeners[name] ??= []).push(fn); }
    emit(name, event = {}) { for (const fn of this.listeners[name] ?? []) fn(event); }
    reportValidity() { return true; }
    get valueAsNumber() { return Number(this.value); }
    getContext() {
      const canvas = this;
      return {
        clearRect() {}, strokeRect() { stats.paintCalls++; }, setLineDash() {},
        drawImage(image) { canvas.image = image; },
        getImageData(sx=0, sy=0, sw=canvas.width, sh=canvas.height) {
          if (canvas === board) {
            const full = sw === board.width && sh === board.height;
            if (full) stats.fullReads++; else stats.tileReads++;
            const data = new Uint32Array(sw * sh);
            for(let y=0;y<sh;y++) for(let x=0;x<sw;x++) data[y*sw+x]=color(cells[Math.floor((sx+x)/25)]);
            if(setup.corrupt && setup.corrupt()) data[data.length-1]=123456;
            stats.pixelReads += data.length;
            return {data: new Uint8ClampedArray(data.buffer)};
          }
          return {data: new Uint8ClampedArray(pixels(canvas.image.value).buffer)};
        },
      };
    }
  }
  const table = new Element('table');
  const board = new Element('canvas');
  Object.assign(board, {width:pixelWidth, height:25, offsetWidth:pixelWidth, offsetHeight:25, clientWidth:pixelWidth, clientHeight:25, clientLeft:0, clientTop:0});
  board.closest = () => table;
  board.getBoundingClientRect = () => ({left:0, top:0, width:pixelWidth, height:25});
  board.dispatchEvent = event => {
    const cell = Math.floor(event.clientX / 25);
    actions.push({cell, button:event.button});
    now += setup.actionMs ?? 0;
    if (setup.onAction) setup.onAction({cell,event,cells,page,board});
    if (setup.ignoreMoves) return;
    if (event.button === 2) { cells[cell] = cells[cell] === -2 ? -1 : -2; page.E += cells[cell] === -2 ? -1 : 1; }
    else {
      if (setup.many) {
        assert.ok(!setup.mineCells.has(cell), 'A batch must never open a mine');
        assert.equal(cells[cell], -1, 'Never re-click a flood-opened tile');
        cells[cell] = 0;
        for(const other of setup.flood?.[cell] ?? []) cells[other]=0;
        if(!setup.keepRunning && cells.every((v,i)=>setup.mineCells.has(i)||v>=0)) page.o=2;
      } else {
        assert.equal(cell, setup.expectedOpen ?? 3, 'Must select the expected safe or lowest-risk square');
        cells[cell] = 0; page.o = setup.endState ?? 2;
      }
    }
    board.emit(event.type, event);
  };
  const native = {checked:nativeAutoFlag};
  const body = new Element('body');
  const document = {
    body,
    createElement: tag => new Element(tag),
    querySelector: selector => selector === 'canvas#paf' ? board : {value:'0'},
    getElementById: id => id === 'af' ? native : null,
  };
  const image = value => ({value, complete:true, naturalWidth:25, naturalHeight:25});
  page = {o:1, E:setup.totalMines ?? 1, n:setup.totalMines ?? 1, i:100000+now, sgf:[image(-1), image(-2)], bgf:Array.from({length:9}, (_, n) => image(n))};
  vm.runInNewContext(source, {
    document, unsafeWindow:page,
    GM_getValue:(key, fallback) => saved.has(key) ? saved.get(key) : fallback,
    GM_setValue:(key, value) => saved.set(key, value),
    window:{addEventListener(name, fn) {eventListeners[name]=fn;}},
    MessageChannel:class {
      constructor() {
        this.port1={onmessage:null};
        this.port2={postMessage: data => { stats.messagePosts++; messages.set(++messageId,()=>this.port1.onmessage({data})); }};
      }
    },
    MutationObserver:class { constructor(fn) {observerCallback=fn;} observe() {} },
    MouseEvent:class {constructor(type, init) {Object.assign(this, init, {type, isTrusted:false});}},
    performance:{now:()=>now}, Date:{now:()=>100000+now},
    setTimeout:(fn, delay=0) => {stats.timerPosts++; timers.set(++nextTimer, ()=>{now+=Math.max(4,delay);fn();}); return nextTimer;},
    clearTimeout:id => timers.delete(id),
  });
  const tick = () => {
    const queue = messages.size ? messages : timers;
    const entry = queue.entries().next().value;
    if(!entry) return false;
    queue.delete(entry[0]); entry[1](); return true;
  };
  const checkbox = elements.find(e => e.tag === 'label' && e.children.includes(' 自动插旗')).children[0];
  const button = elements.find(e => e.tag === 'button');
  const guessing = elements.find(e => e.tag === 'label' && e.children.includes(' 概率猜测')).children[0];
  const status = elements.find(e => e.tag === 'span');
  tick(); // Initial live-hint calculation.
  const fast = elements.find(e=>e.tag==='label'&&e.children.includes(' 极速模式'))?.children[0];
  const target = elements.find(e=>e.tag==='input'&&e.type==='number');
  return {actions, checkbox, guessing, button, status, native, tick, saved, stats, cells, board, fast, target,
    time:()=>now, manual:()=>board.emit('mousedown',{isTrusted:true,type:'mousedown'}), resize:()=>observerCallback()};
}

module.exports = {runFixture};
