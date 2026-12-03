// ==UserScript==
// @name         Minesweeper Online 扫雷提示（英文站极速版）
// @namespace    local.minesweeperonline.fast
// @version      3.1.0.3
// @description  适配 minesweeperonline.com；保留 3.1.0 原版推理、概率与极速批量调度，仅读取可见格子。
// @match        https://www.minesweeperonline.com/*
// @match        https://minesweeperonline.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(() => {
  'use strict';
  const board = document.getElementById('game');
  if (!board || document.getElementById('mso-helper-toolbar')) return;

  // The solver below is byte-for-byte identical to the original 3.1.0.
  // This adapter reads only rendered DOM classes, counters and visible settings.
  const size = 16;
  let layout;
  let totalMines;
  let startedAt;
  function refreshLayout() {
    const first = document.getElementById('1_1');
    if (layout && first === layout.tiles[0] && board.contains(first)) return layout;
    const rows = new Map();
    for (const tile of board.querySelectorAll('.square[id]')) {
      const match = /^(\d+)_(\d+)$/.exec(tile.id);
      if (!match || tile.style.display === 'none') continue;
      const row = Number(match[1]), col = Number(match[2]);
      if (row < 1 || col < 1) continue;
      if (!rows.has(row)) rows.set(row, new Map());
      rows.get(row).set(col, tile);
    }
    const height = rows.size, width = rows.get(1)?.size ?? 0;
    if (!width || !height) throw new Error('棋盘尚未就绪，请稍后重试。');
    const tiles = [];
    for (let y = 1; y <= height; y++) for (let x = 1; x <= width; x++) {
      const tile = rows.get(y)?.get(x);
      if (!tile) throw new Error('棋盘结构不完整，已停止。');
      tiles.push(tile);
    }
    layout = { width, height, tiles };
    totalMines = undefined;
    startedAt = undefined;
    return layout;
  }
  function readCounter(prefix) {
    const digits = ['hundreds', 'tens', 'ones'].map(suffix => {
      const match = /^time([0-9-])$/.exec(document.getElementById(`${prefix}_${suffix}`)?.className ?? '');
      if (!match) throw new Error('无法读取网页计数器，已停止。');
      return match[1];
    });
    if (digits.slice(1).some(digit => digit === '-')) throw new Error('网页计数器格式不受支持。');
    return Number(digits.join(''));
  }
  const page = {
    get o() {
      const face = document.getElementById('face')?.className;
      if (face === 'facewin') return 2;
      if (face === 'facedead') return 3;
      if (face !== 'facesmile' && face !== 'faceooh' && face !== 'facepressed') {
        throw new Error('无法读取游戏状态，已停止。');
      }
      return startedAt !== undefined || readCounter('seconds') > 0 ? 1 : 0;
    },
    get n() { return totalMines; },
    get E() { return readCounter('mines'); },
    get i() { return startedAt ?? Date.now(); },
  };
  const hidden = -1;
  const flag = -2;
  const ink = { safe: '#008344', mine: '#d11b38' };

  function solve(cells, width, height) {
    const clues = [];
    const found = new Map();
    // 玩家插的旗也当作未知格，避免误旗导致错误提示。
    cells.forEach((value, index) => {
      if (value < 0) return;
      const x = index % width;
      const y = Math.floor(index / width);
      const neighbors = [];
      for (let yy = Math.max(0, y - 1); yy <= Math.min(height - 1, y + 1); yy++) {
        for (let xx = Math.max(0, x - 1); xx <= Math.min(width - 1, x + 1); xx++) {
          const cell = yy * width + xx;
          if (cells[cell] < 0) neighbors.push(cell);
        }
      }
      clues.push([neighbors, value]);
    });

    let conflict = false;
    function add(items, mines) {
      if (mines < 0 || mines > items.length) conflict = true;
      else if (mines === 0 || mines === items.length) {
        const value = mines === 0 ? 0 : 1;
        for (const cell of items) {
          if (found.has(cell) && found.get(cell) !== value) conflict = true;
          found.set(cell, value);
        }
      }
    }

    for (let round = 0; round < 30 && !conflict; round++) {
      const before = found.size;
      const known = new Map(found);
      const groups = [];
      const byCell = new Map();
      for (const [neighbors, value] of clues) {
        const items = neighbors.filter(cell => !known.has(cell));
        const mines = neighbors.reduce((left, cell) => left - (known.get(cell) ?? 0), value);
        add(items, mines);
        if (!items.length || mines < 0 || mines > items.length) continue;
        const group = { items, mines };
        groups.push(group);
        for (const cell of items) {
          if (!byCell.has(cell)) byCell.set(cell, []);
          byCell.get(cell).push(group);
        }
      }
      for (const small of groups) {
        for (const big of byCell.get(small.items[0])) {
          if (small === big || small.items.length > big.items.length) continue;
          if (!small.items.every(cell => big.items.includes(cell))) continue;
          add(big.items.filter(cell => !small.items.includes(cell)), big.mines - small.mines);
        }
      }
      if (found.size === before) break;
    }
    if (conflict) throw new Error('盘面数字互相矛盾，已停止提示。');
    return found;
  }

  // Count visible-board-compatible layouts by component and total mine count.
  // Flags are unknown cells, not trusted facts. No hidden game state is read.
  function estimateRisks(cells, width, height, totalMines, known, options = {}) {
    const risks = new Map(known);
    const unknown = [];
    for (let cell = 0; cell < cells.length; cell++) {
      if (cells[cell] < 0 && !known.has(cell)) unknown.push(cell);
    }
    const remaining = totalMines - [...known.values()].reduce((a, b) => a + b, 0);
    if (!Number.isInteger(remaining) || remaining < 0 || remaining > unknown.length) {
      throw new Error('剩余雷数与可见棋盘不一致，已停止概率猜测。');
    }
    const constraints = [];
    const byCell = new Map();
    const unique = new Map();
    cells.forEach((value, cell) => {
      if (value < 0) return;
      const items = [];
      let need = value;
      const x = cell % width, y = Math.floor(cell / width);
      for (let yy = Math.max(0, y - 1); yy <= Math.min(height - 1, y + 1); yy++) {
        for (let xx = Math.max(0, x - 1); xx <= Math.min(width - 1, x + 1); xx++) {
          const neighbor = yy * width + xx;
          if (cells[neighbor] >= 0) continue;
          if (known.has(neighbor)) need -= known.get(neighbor);
          else items.push(neighbor);
        }
      }
      if (need < 0 || need > items.length) throw new Error('棋盘数字矛盾，无法计算概率。');
      if (!items.length) return;
      const key = items.join(',');
      if (unique.has(key)) {
        if (unique.get(key) !== need) throw new Error('棋盘数字矛盾，无法计算概率。');
        return;
      }
      unique.set(key, need);
      const id = constraints.length;
      constraints.push({ items, need });
      for (const item of items) {
        if (!byCell.has(item)) byCell.set(item, []);
        byCell.get(item).push(id);
      }
    });
    if (!unknown.length) return { risks, approximate: false };
    if (remaining === 0 || remaining === unknown.length) {
      const forced = remaining === 0 ? 0 : 1;
      if (constraints.some(group => group.need !== forced * group.items.length)) {
        throw new Error('剩余雷数与数字不一致，已停止概率猜测。');
      }
      unknown.forEach(cell => risks.set(cell, forced));
      return { risks, approximate: false };
    }
    const components = [];
    const seen = new Set();
    for (const cell of byCell.keys()) {
      if (seen.has(cell)) continue;
      const items = [cell], ids = new Set();
      seen.add(cell);
      for (let i = 0; i < items.length; i++) {
        for (const id of byCell.get(items[i])) {
          if (ids.has(id)) continue;
          ids.add(id);
          for (const neighbor of constraints[id].items) {
            if (!seen.has(neighbor)) { seen.add(neighbor); items.push(neighbor); }
          }
        }
      }
      items.sort((a, b) => byCell.get(b).length - byCell.get(a).length || a - b);
      components.push({ items, ids: [...ids] });
    }
    const free = unknown.filter(cell => !byCell.has(cell));
    const neg = -Infinity;
    const addLog = (a, b) => a === neg ? b : b === neg ? a
      : Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b)));
    const add = (row, count, weight) => { row[count] = addLog(row[count] ?? neg, weight); };
    let approximate = false;
    const random = options.random ?? Math.random;
    const limit = options.nodeLimit ?? 120000;
    const exactMs = options.exactMs ?? 100;
    const sampleMs = options.sampleMs ?? 150;
    const maxAttempts = options.sampleAttempts ?? 3000;
    const maxMines = remaining;
    const tables = components.map(component => {
      const { items, ids } = component;
      const localIds = new Map(ids.map((id, i) => [id, i]));
      const links = items.map(cell => byCell.get(cell).map(id => localIds.get(id)));
      const initialNeed = ids.map(id => constraints[id].need);
      const initialLeft = ids.map(id => constraints[id].items.length);
      let need = initialNeed.slice(), left = initialLeft.slice();
      const values = new Uint8Array(items.length);
      let all = [], mines = items.map(() => []), safes = items.map(() => []);
      let solutions = 0;
      function record(count, weight) {
        solutions++;
        add(all, count, weight);
        values.forEach((value, i) => add(value ? mines[i] : safes[i], count, weight));
      }
      function allowed(index, value) {
        return links[index].every(id => need[id] - value >= 0 && need[id] - value <= left[id] - 1);
      }
      function assign(index, value, sign) {
        for (const id of links[index]) { need[id] -= value * sign; left[id] -= sign; }
      }
      let nodes = 0;
      const until = Date.now() + exactMs;
      const tooLarge = {};
      function search(index, count) {
        if (++nodes > limit || (nodes % 256 === 0 && Date.now() > until)) throw tooLarge;
        if (count > maxMines || count + items.length - index < Math.max(0, remaining - (unknown.length - items.length))) return;
        if (index === items.length) { record(count, 0); return; }
        for (let value = 0; value <= 1; value++) {
          if (!allowed(index, value)) continue;
          values[index] = value; assign(index, value, 1);
          search(index + 1, count + value);
          assign(index, value, -1);
        }
      }
      try { search(0, 0); }
      catch (error) {
        if (error !== tooLarge) throw error;
        // Discard truncated DFS counts. Sequential importance sampling weights
        // each successful layout by the inverse probability of drawing it.
        approximate = true;
        all = []; mines = items.map(() => []); safes = items.map(() => []); solutions = 0;
        const deadline = Date.now() + sampleMs;
        for (let attempt = 0; attempt < maxAttempts && (attempt === 0 || Date.now() < deadline); attempt++) {
          need = initialNeed.slice(); left = initialLeft.slice();
          let count = 0, weight = 0, valid = true;
          for (let i = 0; i < items.length; i++) {
            const choices = [0, 1].filter(value => count + value <= maxMines && allowed(i, value));
            if (!choices.length) { valid = false; break; }
            const value = choices[Math.floor(random() * choices.length)];
            weight += Math.log(choices.length);
            values[i] = value; count += value; assign(i, value, 1);
          }
          if (valid) record(count, weight);
        }
      }
      if (!solutions) throw new Error('概率分析未找到有效布局，请手动选择后继续。');
      return { items, all, mines, safes };
    });
    function convolve(a, b) {
      const result = [];
      for (let i = 0; i < a.length; i++) {
        if (a[i] === undefined) continue;
        for (let j = 0; j < b.length && i + j <= remaining; j++) {
          if (b[j] !== undefined) add(result, i + j, a[i] + b[j]);
        }
      }
      return result;
    }
    function chooseRow(n) {
      const result = [0];
      for (let k = 1; k <= Math.min(n, remaining); k++) result[k] = result[k - 1] + Math.log(n - k + 1) - Math.log(k);
      return result;
    }
    const prefix = [[0]], suffix = [];
    tables.forEach((table, i) => prefix.push(convolve(prefix[i], table.all)));
    suffix[tables.length] = chooseRow(free.length);
    for (let i = tables.length - 1; i >= 0; i--) suffix[i] = convolve(tables[i].all, suffix[i + 1]);
    const denominator = convolve(prefix[tables.length], suffix[tables.length])[remaining];
    if (!Number.isFinite(denominator)) throw new Error('概率布局与整盘雷数不匹配，请手动选择后继续。');
    function marginal(row, outside) {
      let result = neg;
      for (let k = 0; k < row.length; k++) {
        if (row[k] !== undefined && outside[remaining - k] !== undefined) result = addLog(result, row[k] + outside[remaining - k]);
      }
      return result;
    }
    function probability(mineWeight, safeWeight) {
      if (!approximate && mineWeight === neg) return 0;
      if (!approximate && safeWeight === neg) return 1;
      const p = Math.exp(mineWeight - addLog(mineWeight, safeWeight));
      // A missing sampled outcome is not proof of certainty.
      return Math.min(1 - (approximate ? 1e-6 : Number.EPSILON), Math.max(approximate ? 1e-6 : Number.MIN_VALUE, p));
    }
    tables.forEach((table, i) => {
      const outside = convolve(prefix[i], suffix[i + 1]);
      table.items.forEach((cell, j) => risks.set(cell, probability(marginal(table.mines[j], outside), marginal(table.safes[j], outside))));
    });
    if (free.length) {
      const smaller = chooseRow(free.length - 1);
      const mineRow = [, ...smaller];
      const outside = prefix[tables.length];
      const p = probability(marginal(mineRow, outside), marginal(smaller, outside));
      free.forEach(cell => risks.set(cell, p));
    }
    return { risks, approximate };
  }

  function lowestRisk(cells, analysis) {
    let choice;
    for (const [cell, risk] of analysis.risks) {
      if (cells[cell] >= 0 || risk >= 1) continue;
      if (!choice || risk < choice.risk || (risk === choice.risk && cells[cell] === hidden && cells[choice.cell] === flag)) {
        choice = { cell, risk, approximate: analysis.approximate };
      }
    }
    return choice;
  }

  function describeRisk(choice) {
    const percent = choice.risk * 100;
    const value = choice.risk === 0 ? '0%' : percent < 0.1 ? '<0.1%' : percent > 99.9 ? '>99.9%' : `${percent.toFixed(1)}%`;
    return `雷概率 ${value}（${choice.approximate ? '抽样估算' : '精确枚举'}）`;
  }


  const live = document.createElement('input');
  live.type = 'checkbox';
  live.checked = true;
  live.style.cssText = 'width:auto;height:auto';
  const liveLabel = document.createElement('label');
  liveLabel.append(live, ' 实时提示');

  const autoFlag = document.createElement('input');
  autoFlag.type = 'checkbox';
  autoFlag.checked = GM_getValue('autoFlag', true);
  autoFlag.style.cssText = 'width:auto;height:auto';
  const autoFlagLabel = document.createElement('label');
  autoFlagLabel.title = '控制是否自动标记确定的雷；概率猜测由旁边开关控制。通关后网站仍会自动标出剩余雷。';
  autoFlagLabel.append(autoFlag, ' 自动插旗');

  const probabilityGuess = document.createElement('input');
  probabilityGuess.type = 'checkbox';
  probabilityGuess.checked = GM_getValue('probabilityGuess', true);
  probabilityGuess.style.cssText = 'width:auto;height:auto';
  const probabilityLabel = document.createElement('label');
  probabilityLabel.title = '没有确定操作时，选择估算雷概率最低的格子。猜测仍可能踩雷；复杂局面使用抽样估算。';
  probabilityLabel.append(probabilityGuess, ' 概率猜测');

  const fastMode = document.createElement('input');
  fastMode.type = 'checkbox';
  fastMode.checked = GM_getValue('fastMode', true);
  fastMode.style.cssText = 'width:auto;height:auto';
  const fastLabel = document.createElement('label');
  fastLabel.title = '目标为 0 时，每轮连续开完全部确定安全格后再推理，轮次之间响应暂停；取消后逐格运行。';
  fastLabel.append(fastMode, ' 极速模式');

  const target = document.createElement('input');
  target.type = 'number';
  target.min = '0';
  target.step = 'any';
  target.value = '0';
  target.required = true;
  target.style.width = '5rem';
  const targetLabel = document.createElement('label');
  targetLabel.append('整局目标（秒，0 = 最快） ', target);

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '开始自动扫雷';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const toolbar = document.createElement('div');
  toolbar.style.cssText = 'margin:0.5rem auto;display:flex;gap:.65rem;justify-content:center;align-items:center;flex-wrap:wrap;padding:0 .5rem';
  // Keep intrinsic width stable: clearing status during a mouse-down must
  // never recenter the site's column and move the square before mouse-up.
  toolbar.style.width = 'min(480px, calc(100vw - 40px))';
  toolbar.style.boxSizing = 'border-box';
  status.style.cssText = 'flex-basis:100%;min-height:1.5em;overflow-wrap:anywhere';
  toolbar.id = 'mso-helper-toolbar';
  toolbar.append(liveLabel, autoFlagLabel, probabilityLabel, fastLabel, targetLabel, button, status);
  document.getElementById('game-container').after(toolbar);

  const overlay = document.createElement('canvas');
  overlay.style.cssText = 'position:fixed;pointer-events:none;z-index:9999;display:none';
  overlay.setAttribute('aria-hidden', 'true');
  document.body.append(overlay);
  const painter = overlay.getContext('2d');
  let readCache;
  let lastPaintAt = -Infinity;

  function locate() {
    if (overlay.style.display === 'none' || !layout) return;
    const first = layout.tiles[0].getBoundingClientRect();
    const last = layout.tiles[layout.tiles.length - 1].getBoundingClientRect();
    overlay.style.left = `${first.left}px`;
    overlay.style.top = `${first.top}px`;
    overlay.style.width = `${last.right - first.left}px`;
    overlay.style.height = `${last.bottom - first.top}px`;
  }

  function clear() {
    overlay.style.display = 'none';
    status.textContent = '';
  }

  function readTile(cell, width) {
    const grid = refreshLayout();
    if (width !== grid.width || !grid.tiles[cell]) throw new Error('棋盘已变化，已停止。');
    const name = grid.tiles[cell].className;
    // Exact class matching rejects pressed/animated/unknown tiles instead of
    // turning a transient open0 into a false zero clue.
    if (name === 'square blank' || name === 'square question') return hidden;
    if (name === 'square bombflagged') return flag;
    const match = /^square open([0-8])$/.exec(name);
    if (match) return Number(match[1]);
    throw new Error('有格子尚未识别或本局已结束，自动扫雷已停止。');
  }

  function readBoard(width, height) {
    const grid = refreshLayout();
    if (grid.width !== width || grid.height !== height) throw new Error('棋盘尺寸已变化。');
    const cells = grid.tiles.map((_, cell) => readTile(cell, width));
    const flags = cells.filter(value => value === flag).length;
    const counter = readCounter('mines');
    if (totalMines === undefined) {
      totalMines = counter + flags;
      // The site's three-digit display clamps large custom games at 999.
      if (counter === 999) {
        const configured = Number(document.getElementById('custom_mines')?.value);
        if (!document.getElementById('custom')?.checked || !Number.isInteger(configured) || configured < 999 + flags || configured >= cells.length) {
          throw new Error('雷数计数器已达上限，无法可靠确认总雷数。');
        }
        totalMines = configured;
      }
    }
    if (Math.min(totalMines - flags, 999) !== counter || totalMines < 0 || totalMines >= cells.length) {
      throw new Error('雷数与棋盘不一致，请重新开始自动扫雷。');
    }
    if (cells.some(value => value >= 0) && startedAt === undefined) {
      startedAt = Date.now() - readCounter('seconds') * 1000;
    }
    readCache = { width, height, cells };
    return cells;
  }

  function showHints(hints, width, guess) {
    overlay.width = layout.width * size;
    overlay.height = layout.height * size;
    painter.lineWidth = 3;
    for (const [cell, value] of hints) {
      painter.strokeStyle = value ? ink.mine : ink.safe;
      painter.setLineDash(value ? [4, 2] : []);
      painter.strokeRect((cell % width) * size + 2.5, Math.floor(cell / width) * size + 2.5, size - 5, size - 5);
    }
    if (guess && !hints.some(([cell]) => cell === guess.cell)) {
      painter.strokeStyle = '#d87900';
      painter.setLineDash([2, 2]);
      painter.strokeRect((guess.cell % width) * size + 2.5, Math.floor(guess.cell / width) * size + 2.5, size - 5, size - 5);
    }
    overlay.style.display = 'block';
    locate();
  }

  let timer;
  let taskSerial = 0;
  let queuedTask = 0;
  const taskChannel = new MessageChannel();
  taskChannel.port1.onmessage = event => {
    if (event.data !== queuedTask) return;
    queuedTask = 0;
    update();
  };

  function cancelSchedule() {
    clearTimeout(timer);
    timer = undefined;
    queuedTask = 0;
    taskSerial++;
  }

  function isFastRun() {
    return running && fastMode.checked && goalMs === 0;
  }
  let running = false;
  let goalMs = 0;
  let pendingMove;
  let retryMove;
  let stableAt = 0;
  let lastRiskText = '';
  let riskCache;

  function getRiskChoice(cells, width, height, known) {
    const key = `${width}x${height}:${page.n}:${cells.join(',')}`;
    if (riskCache?.key === key) return riskCache.choice;
    const choice = lowestRisk(cells, estimateRisks(cells, width, height, page.n, known));
    riskCache = { key, choice };
    return choice;
  }

  function stop(message) {
    cancelSchedule();
    running = false;
    pendingMove = undefined;
    retryMove = undefined;
    target.disabled = false;
    button.textContent = '开始自动扫雷';
    status.textContent = message && lastRiskText ? `${message}｜上次概率选择：${lastRiskText}` : message;
  }

  function schedule(delay = 0) {
    cancelSchedule();
    if (!live.checked && !running) return;
    const wait = Math.max(delay, stableAt - performance.now(), 0);
    if (isFastRun() && wait === 0) {
      // A posted task yields to input without nested setTimeout's delay clamp.
      queuedTask = ++taskSerial;
      taskChannel.port2.postMessage(queuedTask);
    } else {
      timer = setTimeout(update, wait);
    }
  }

  function canRunWithoutFlags() {
    return true;
  }

  function play(cell, width, right) {
    const grid = refreshLayout();
    const tile = grid.tiles[cell];
    if (width !== grid.width || !tile || !board.contains(tile)) throw new Error('棋盘已变化，已停止。');
    // The site binds handlers to document: dispatch BOTH down and up on the
    // actual square, so its internal left/right-button state is released.
    function click(rightButton) {
      const box = tile.getBoundingClientRect();
      for (const type of ['mousedown', 'mouseup']) tile.dispatchEvent(new MouseEvent(type, {
        // Do not pass the userscript sandbox's WindowProxy as UIEvent.view.
        // The site's handlers use target/button, so the default null is valid.
        bubbles: true, cancelable: true,
        button: rightButton ? 2 : 0,
        buttons: type === 'mousedown' ? (rightButton ? 2 : 1) : 0,
        clientX: box.left + box.width / 2, clientY: box.top + box.height / 2,
      }));
    }
    const wasQuestion = tile.className === 'square question';
    click(right);
    // With question marks enabled, ? -> blank -> flag takes two right clicks.
    if (right && wasQuestion && tile.className === 'square blank' && page.o < 2) click(true);
    if (!right && startedAt === undefined) startedAt = Date.now();
  }

  function runFastBatch(cells, hints, next, guess, width, height) {
    const moves = [
      // Drain every proven-safe square from this snapshot before flagging.
      ...hints.filter(([, value]) => value === 0),
      ...hints.filter(([, value]) => value === 1 && autoFlag.checked && page.E > 0),
    ];
    // Opening/guessing is one move only; never chain guesses from stale odds.
    if (!moves.length) moves.push(next);
    overlay.style.display = 'none';
    let count = 0;
    for (const [cell, value] of moves) {
      if (!running) return;
      if (page.o === 2 || page.o === 3) break;
      if (refreshLayout().width !== width || refreshLayout().height !== height) {
        readCache = undefined;
        break;
      }
      // A previous click may flood-open this square or automatically flag it.
      // Check only this tile, avoiding a full scan and solve after each click.
      let before = readTile(cell, width);
      if (before >= 0 || (value === 1 && (before === flag || page.E <= 0))) continue;
      if (guess && cell === guess.cell) {
        lastRiskText = `第 ${Math.floor(cell / width) + 1} 行第 ${cell % width + 1} 列，${describeRisk(guess)}`;
      }
      play(cell, width, Boolean(value) || before === flag);
      count++;
      if (page.o === 2 || page.o === 3) break;
      let after = readTile(cell, width);
      if (after === before) {
        stop('网站没有执行这一步，自动扫雷已停止。');
        return;
      }
      // A proven safe square with a mistaken player flag needs unflag + open.
      if (!value && before === flag && after === hidden) {
        before = after;
        play(cell, width, false);
        count++;
        if (page.o === 2 || page.o === 3) break;
        after = readTile(cell, width);
        if (after === before) {
          stop('网站没有执行这一步，自动扫雷已停止。');
          return;
        }
      }
      cells[cell] = after;
    }
    if (page.o === 2 || page.o === 3) {
      stop(page.o === 2 ? '本局已通关。' : '本局已结束，请先重新开始。');
      return;
    }
    status.textContent = `极速扫雷：本轮已处理全部确定操作（${count} 次）` + (lastRiskText ? `｜上次概率选择：${lastRiskText}` : '');
    // Yield between complete inference rounds, never partway through safe moves.
    schedule();
  }

  function update() {
    const fast = isFastRun();
    const paint = !fast || performance.now() - lastPaintAt >= 80;
    if (paint) {
      clear();
      lastPaintAt = performance.now();
    }
    try {
      const { width, height } = refreshLayout();
      if (!width || !height || !Number.isInteger(width) || !Number.isInteger(height)) {
        throw new Error('棋盘尚未就绪，或当前布局不受支持。');
      }
      if (page.o === 2 || page.o === 3) {
        stop(page.o === 2 ? '本局已通关。' : '本局已结束，请先重新开始。');
        return;
      }
      if (running && !canRunWithoutFlags()) return;
      const cells = readBoard(width, height);
      if (retryMove && cells[retryMove.cell] === retryMove.before) {
        stop('网站没有执行这一步，自动扫雷已停止。');
        return;
      }
      retryMove = undefined;
      const starting = cells.every(cell => cell < 0);
      const known = starting ? new Map() : solve(cells, width, height);
      const hints = [...known].filter(([cell, value]) => !value || cells[cell] !== flag);
      const safe = hints.find(([cell, value]) => !value && cells[cell] === hidden)
        ?? hints.find(([, value]) => !value);
      const mine = autoFlag.checked && page.E > 0
        ? hints.find(([, value]) => value === 1) : undefined;
      let guess;
      if (!starting && !safe && probabilityGuess.checked && (!running || !mine)) {
        guess = getRiskChoice(cells, width, height, known);
      }
      if (paint && live.checked && (hints.length || guess)) showHints(hints, width, guess);
      if (!running) {
        const safe = hints.filter(([, value]) => value === 0).length;
        status.textContent = starting ? '翻开第一格后会自动显示提示。' : hints.length
          ? `绿框：安全 ${safe} 格（如有旗，先取消）｜红色虚框：雷 ${hints.length - safe} 格`
          : '没找到新的确定解。';
        if (guess) status.textContent += `｜橙框：${describeRisk(guess)}，猜测可能踩雷。`;
        return;
      }
      if (starting && page.o !== 0) {
        stop('没有可用的起手格，请手动翻开第一格。');
        return;
      }
      const next = starting && cells.every(tile => tile === hidden)
        ? [Math.floor(height / 2) * width + Math.floor(width / 2), 0] : mine ?? safe ?? (guess ? [guess.cell, 0] : undefined);
      if (!next) {
        stop(probabilityGuess.checked ? '没有可用的开格位置，自动扫雷已停止。' : '没有新的确定操作；概率猜测已关闭。');
        return;
      }
      if (fast) {
        runFastBatch(cells, hints, next, guess, width, height);
        return;
      }
      const [cell, value] = next;
      const now = Date.now();
      if (!pendingMove || pendingMove.cell !== cell || pendingMove.value !== value) {
        // 用网站公开盘面的总雷数估算剩余安全格，目标到期后不再等待。
        const remainingSafe = Math.max(1, cells.filter(tile => tile < 0).length - page.n);
        const remainingMs = page.o === 1 ? Math.max(0, goalMs - (now - page.i)) : 0;
        const delay = Number.isFinite(remainingSafe) ? remainingMs / remainingSafe : 0;
        pendingMove = { cell, value, at: now + delay };
      }
      const wait = pendingMove.at - now;
      if (wait > 0) {
        status.textContent = guess ? `等待概率选择：${describeRisk(guess)}` : '自动扫雷：按目标时间安排下一步…';
        schedule(Math.min(wait, 2147483647));
        return;
      }
      pendingMove = undefined;
      retryMove = { cell, before: cells[cell] };
      if (guess) lastRiskText = `第 ${Math.floor(cell / width) + 1} 行第 ${cell % width + 1} 列，${describeRisk(guess)}`;
      status.textContent = lastRiskText ? `自动扫雷｜上次概率选择：${lastRiskText}` : '自动扫雷进行中…';
      play(cell, width, Boolean(value) || cells[cell] === flag);
      schedule();
    } catch (error) {
      stop(error.message);
    }
  }

  button.addEventListener('click', () => {
    if (running) {
      stop('自动扫雷已停止。');
      return;
    }
    goalMs = target.valueAsNumber * 1000;
    if (!target.reportValidity() || !Number.isFinite(goalMs)) return;
    if (!canRunWithoutFlags()) return;
    lastRiskText = '';
    totalMines = undefined;
    readCache = undefined;
    lastPaintAt = -Infinity;
    running = true;
    target.disabled = true;
    button.textContent = '停止自动扫雷';
    schedule();
  });
  live.addEventListener('change', () => {
    clear();
    schedule();
  });
  autoFlag.addEventListener('change', () => {
    GM_setValue('autoFlag', autoFlag.checked);
    pendingMove = undefined;
    if (running && !canRunWithoutFlags()) return;
    schedule();
  });
  probabilityGuess.addEventListener('change', () => {
    GM_setValue('probabilityGuess', probabilityGuess.checked);
    pendingMove = undefined;
    schedule();
  });

  fastMode.addEventListener('change', () => {
    GM_setValue('fastMode', fastMode.checked);
    pendingMove = undefined;
    readCache = undefined;
    lastPaintAt = -Infinity;
    schedule();
  });

  function afterInput(event) {
    if (!event.isTrusted) return;
    readCache = undefined;
    clear();
    if (running) stop('检测到手动操作，自动扫雷已停止。');
    // Touch long-press flags at 500 ms on this site; wait for its release.
    const delay = event.type === 'touchstart' ? 550 : 135;
    stableAt = Math.max(stableAt, performance.now() + delay);
    schedule();
  }
  for (const type of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'touchcancel']) {
    board.addEventListener(type, afterInput);
  }
  // Reset/rebuild detection also covers same-size restarts and imported games.
  // Own moves are synchronous; observers run after a complete move/batch.
  new MutationObserver(records => {
    const rebuilt = records.some(record => record.type === 'childList');
    const reset = records.some(record => record.target.id === 'face' && record.target.className === 'facesmile')
      && readCounter('seconds') === 0
      && layout?.tiles.every(tile => tile.className === 'square blank');
    if (rebuilt || reset) {
      layout = undefined;
      totalMines = undefined;
      startedAt = undefined;
      stableAt = 0;
      readCache = undefined;
      riskCache = undefined;
      lastRiskText = '';
      stop('');
      clear();
      schedule();
    } else if (!running) {
      schedule();
    }
  }).observe(board, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  document.addEventListener('keydown', event => {
    if (!event.isTrusted || !['F2', ' ', 'z', 'Z'].includes(event.key)) return;
    if ((event.key === 'z' || event.key === 'Z') && !event.ctrlKey && !event.metaKey) return;
    afterInput(event);
  }, true);
  window.addEventListener('scroll', locate, { passive: true });
  window.addEventListener('resize', locate);
  schedule();
})();

// == Independent precision timer: no solver or move-scheduling changes ==
(() => {
  'use strict';
  const board = document.getElementById('game');
  const toolbar = document.getElementById('mso-helper-toolbar');
  if (!board || !toolbar || document.getElementById('mso-precision-time')) return;

  const display = document.createElement('span');
  display.id = 'mso-precision-time';
  display.style.cssText = 'flex-basis:100%;min-height:1.5em;font-variant-numeric:tabular-nums';
  display.title = '从首次开格事件到触发通关或踩雷的最后一次操作事件，使用浏览器单调时钟计时；不包含结束后的成绩弹窗。';
  toolbar.append(display);

  let state = 'idle';
  let firstAt;
  let candidateAt;
  let lastActionAt;
  let refresh;

  function faceState() {
    return document.getElementById('face')?.className ?? '';
  }
  function secondsStarted() {
    return ['hundreds', 'tens', 'ones'].some(part => {
      const value = document.getElementById(`seconds_${part}`)?.className;
      return value && value !== 'time0';
    });
  }
  function hasOpenedSquares() {
    return !!board.querySelector('.square.open0, .square.open1, .square.open2, .square.open3, .square.open4, .square.open5, .square.open6, .square.open7, .square.open8');
  }
  function paint(at, result = '') {
    const elapsed = Math.max(0, at - firstAt);
    display.textContent = `本局用时：${(elapsed / 1000).toFixed(3)} 秒（${elapsed.toFixed(1)} ms）${result}`;
  }
  function reset() {
    clearInterval(refresh);
    refresh = undefined;
    firstAt = candidateAt = lastActionAt = undefined;
    state = 'idle';
    display.textContent = '本局用时：0.000 秒（等待首次开格）';
  }
  function markUntracked() {
    clearInterval(refresh);
    refresh = undefined;
    candidateAt = undefined;
    state = 'untracked';
    display.textContent = '本局起点未记录；重新开局后自动精确计时。';
  }

  // Observe both the helper's synthetic input and the player's native input.
  // First-open timing uses mouse-up/touch-end, when this site opens a square.
  function recordAction(event) {
    if (state === 'ended' || state === 'untracked') return;
    const square = event.target?.closest?.('.square');
    const keyboard = event.type === 'keydown';
    if (keyboard ? event.key !== ' ' : !square || !board.contains(square)) return;
    if (keyboard && state !== 'running') return;
    const face = faceState();
    if (face === 'facewin' || face === 'facedead') return;
    const now = performance.now();
    lastActionAt = now;
    if (state === 'idle' && candidateAt === undefined &&
        (event.type === 'touchend' || (event.type === 'mouseup' && event.button === 0))) {
      candidateAt = now;
    }
  }
  for (const type of ['mousedown', 'mouseup', 'touchend', 'keydown']) {
    document.addEventListener(type, recordAction, { capture: true, passive: true });
  }

  new MutationObserver(records => {
    const face = faceState();
    const ended = face === 'facewin' || face === 'facedead';
    if (records.some(record => record.type === 'childList')) {
      reset();
      if (secondsStarted() || hasOpenedSquares() || ended) markUntracked();
      return;
    }
    // A new game may reuse all of the previous game's DOM nodes.
    if (face === 'facesmile' && !secondsStarted() && !hasOpenedSquares()) {
      reset();
      return;
    }
    if (state === 'idle' && candidateAt !== undefined && (secondsStarted() || ended)) {
      firstAt = candidateAt;
      state = 'running';
      paint(firstAt);
      // Low-frequency display refresh only; timestamps do not use this interval.
      refresh = setInterval(() => paint(performance.now()), 100);
    }
    if (state === 'running' && ended) {
      clearInterval(refresh);
      refresh = undefined;
      state = 'ended';
      // Dialogs can block MutationObserver delivery. The final input timestamp
      // is already captured, so entering a score cannot inflate the result.
      paint(lastActionAt ?? performance.now(), face === 'facewin' ? '｜已通关' : '｜已踩雷');
    }
  }).observe(board, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });

  reset();
  if (secondsStarted() || hasOpenedSquares() || ['facewin', 'facedead'].includes(faceState())) {
    markUntracked();
  }
})();
