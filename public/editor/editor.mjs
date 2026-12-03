import { DIRECTIONS, point, idAt, label, edgeKey, clone, blankLevel, allRouteNodes, playableEdges, normalizeLevel, normalizeLevelPack, mergeLevelPack, mergeLibraryExport, isLevelNumber, renumberLibrary, alignLevelNumber, validateForPlay, createRun, advance, coverage, setSolutionEdges } from './engine.mjs?v=revisit-13';
import { createSwipeOutro } from './swipe.mjs?v=outro-9';
import { openEditorStorage } from './storage.mjs?v=sqlite-1';

const $ = id => document.getElementById(id);
const board = $('editor-board');
// Keep browser QA drafts separate from the user's actual level library.
const storagePrefix = new URLSearchParams(location.search).has('qa') ? 'one-line-editor-qa' : 'one-line-editor';
const DRAFT_KEY = `${storagePrefix}-draft-v1`;
const LIBRARY_KEY = `${storagePrefix}-library-v1`;
const STATE_KEY = `${storagePrefix}-state-v2`;
const undoStack = [], redoStack = [];
let level = blankLevel(), library = [], deletedLevels = [], currentId = null;
let lastEditorTool = 1;
let stage = 1, selected = null, anchor = null, erase = false, markingSolution = false, run = null;
let playHistory = [], pointerId = null, dragSeen = new Set(), lastDragNode = null;
let storageTimer = 0, selectedLamp = null;
let revisitMigrationNeeded = false;
document.body.inert = true;
const persistence = await openEditorStorage({ stateKey: STATE_KEY, prefix: storagePrefix, blank: blankLevel() });
try {
  const stored = persistence.initial;
  const isCurrent = stored?.version === 2 && Array.isArray(stored.library);
  const draft = isCurrent ? stored.draft : JSON.parse(localStorage.getItem(DRAFT_KEY));
  if (draft?.level) { level = normalizeLevel(draft.level, { allowIncomplete: true }); currentId = draft.id || null; }
  const saved = isCurrent ? stored.library : JSON.parse(localStorage.getItem(LIBRARY_KEY));
  const validRecord = item => { try { normalizeLevel(item.level, { allowIncomplete: true }); return typeof item.id === 'string' && item.id.length > 0; } catch { return false; } };
  if (Array.isArray(saved)) library = saved.filter(validRecord).map(item => ({ id: item.id, level: normalizeLevel(item.level, { allowIncomplete: true }) }));
  if (isCurrent && Array.isArray(stored.deleted)) deletedLevels = stored.deleted.filter(item => validRecord(item.record) && Number.isInteger(item.index) && item.index >= 0);
  const currentRecord = library.find(item => item.id === currentId);
  if (!currentRecord || (!isCurrent && level.title !== currentRecord.level.title)) currentId = null;
  if ((stored?.revisitDefaultsVersion ?? 0) < 1 && (draft?.level || library.length || deletedLevels.length)) {
    // Apply the new default once; later explicit per-level choices remain intact.
    level.repeatNodes = true;
    for (const record of library) record.level.repeatNodes = true;
    for (const entry of deletedLevels) entry.record.level.repeatNodes = true;
    revisitMigrationNeeded = true;
  }
} catch { /* A fresh blank editor remains usable when stored data is unavailable. */ }

function status(message, kind = '') { $('status').textContent = message; $('status').className = `status ${kind}`; }
function stateSnapshot(nextLibrary = library, nextId = currentId, nextLevel = level, nextDeleted = deletedLevels) {
  return { version: 2, revisitDefaultsVersion: 1, draft: { level: alignLevelNumber(nextLevel, nextId, nextLibrary), id: nextId }, library: nextLibrary, deleted: nextDeleted };
}
async function writeSnapshot(snapshot) {
  try {
    $('save-state').textContent = '正在保存…';
    await persistence.save(snapshot);
    $('save-state').textContent = persistence.mode === 'database' ? '草稿和关卡已保存到本地数据库。' : '草稿已自动保存到当前浏览器。';
    return true;
  } catch (error) {
    $('save-state').textContent = `保存失败：${error.message} 当前内容可用“导出 JSON”保留。`;
    return false;
  }
}
function store() {
  clearTimeout(storageTimer);
  return writeSnapshot(stateSnapshot());
}
function persist() { clearTimeout(storageTimer); storageTimer = setTimeout(store, 180); }
// Freeze input during an explicit save/switch so another click cannot act on a different level.
async function storageAction(action) {
  if (document.body.inert) return;
  const focused = document.activeElement;
  document.body.inert = true;
  try { await action(); }
  catch (error) { status(`操作失败：${error.message}`, 'error'); }
  finally { document.body.inert = false; if (focused?.isConnected) focused.focus({ preventScroll: true }); }
}
function cleanup() {
  setSolutionEdges(level, []);
  level.active = [...new Set([...level.active, ...allRouteNodes(level)])];
  const active = new Set(level.active);
  if (!active.has(level.start)) level.start = null;
  level.exact = level.exact.filter(rule => active.has(rule.node));
  level.sequence = level.sequence.filter(node => active.has(node));
  for (const [node, trigger] of Object.entries(level.triggers)) if (!active.has(node) || !level.lamps.some(lamp => lamp.id === trigger.lampId)) delete level.triggers[node];
  if (selected && !active.has(selected) && stage === 3) selected = null;
}
function commit(change, message = '') {
  const before = clone(level); change(); cleanup();
  if (JSON.stringify(before) === JSON.stringify(level)) return;
  undoStack.push(before); if (undoStack.length > 120) undoStack.shift(); redoStack.length = 0;
  persist(); render(); if (message) status(message);
}
function replaceLevel(next, id = null) {
  // A different level has its own editing history; old snapshots must not overwrite it.
  undoStack.length = 0; redoStack.length = 0;
  level = next; currentId = id; stage = lastEditorTool = 1; selected = anchor = run = null; erase = markingSolution = false;
  persist(); render();
}
function editUndo(redo = false) {
  cancelPointer();
  if (stage === 5) { playBack(); return; }
  const source = redo ? redoStack : undoStack, target = redo ? undoStack : redoStack;
  if (!source.length) return;
  target.push(clone(level)); level = source.pop(); selected = anchor = null;
  persist(); render(); status(redo ? '已重做。' : '已撤销，可用“重做”恢复。');
}
function removeNode(node) {
  level.active = level.active.filter(id => id !== node);
}
function changeStage(next) {
  cancelPointer();
  if (next === 5) {
    const errors = validateForPlay(level);
    if (errors.length) { status(errors.join(' '), 'error'); return; }
    if (stage >= 1 && stage <= 4) lastEditorTool = stage;
    run = createRun(level); playHistory = [];
  } else { run = null; lastEditorTool = next; }
  stage = next; selected = anchor = null; erase = markingSolution = false; pointerId = null;
  render();
  if (stage === 5) {
    status('从黄色起点开始，点击相邻点或沿线拖动。方向键也可以逐步试玩。');
    board.focus({ preventScroll: true }); checkResult();
  } else status(['', '画路线，也可以随时回到这里补线或擦除多余线段。', '单击一个路线点设为起点；点击另一个点即可更换。', '单击路线上的点，再选择它的属性。图标会立即更新。', '点画布边缘的方位放灯，也可在右侧调整灯的初始方向。'][stage]);
}

const swipeOutro = createSwipeOutro({
  wrap: $('board-wrap'), page: $('puzzle-page'), next: $('next-scene'), prompt: $('swipe-prompt'),
  onComplete() {
    $('play-heading').textContent = '上滑过渡完成';
    status('已上滑到下一幕。点击“重新开始”可以重放。', 'success');
    window.dispatchEvent(new CustomEvent('one-line:swipe-up-complete', { detail: { levelId: currentId, title: level.title, container: $('next-scene') } }));
  },
});

function triggerDescription(trigger) {
  if (!trigger) return '普通点';
  const lamp = level.lamps.find(item => item.id === trigger.lampId)?.name || '灯';
  if (trigger.kind === 'direction') return `经过此点，让${lamp}朝${DIRECTIONS[trigger.direction].name}`;
  if (trigger.kind === 'toggle') return `经过此点，切换${lamp}开关`;
  return `经过此点，让${lamp}${trigger.turn === 1 ? '顺' : '逆'}时针转 ${trigger.steps * 45}°`;
}
function propertyKind(trigger) {
  return !trigger ? 'none' : trigger.kind === 'rotate' ? (trigger.turn === 1 ? 'clockwise' : 'counterclockwise') : trigger.kind;
}
function iconPaths(trigger) {
  if (!trigger) return '<circle cx="0" cy="0" r="3" fill="currentColor" stroke="none"/>';
  if (trigger.kind === 'toggle') return '<path d="M0-9V-1M-5.7-5.7a8 8 0 1 0 11.4 0"/>';
  if (trigger.kind === 'direction') {
    const d = DIRECTIONS[trigger.direction], length = Math.hypot(d.x, d.y), ux = d.x / length, uy = d.y / length;
    const x = ux * 8, y = uy * 8;
    return `<path d="M${-ux * 8} ${-uy * 8}L${x} ${y}M${x - ux * 4 - uy * 3} ${y - uy * 4 + ux * 3}L${x} ${y}L${x - ux * 4 + uy * 3} ${y - uy * 4 - ux * 3}"/>`;
  }
  const start = -140 * Math.PI / 180, end = 140 * Math.PI / 180, r = 8;
  const sx = r * Math.cos(start), sy = r * Math.sin(start), x = r * Math.cos(end), y = r * Math.sin(end);
  const tx = -Math.sin(end), ty = Math.cos(end), nx = Math.cos(end), ny = Math.sin(end);
  const path = `<path d="M${sx} ${sy}A8 8 0 1 1 ${x} ${y}M${x - tx * 4 + nx * 3} ${y - ty * 4 + ny * 3}L${x} ${y}L${x - tx * 4 - nx * 3} ${y - ty * 4 - ny * 3}"/>`;
  return trigger.turn === -1 ? `<g transform="scale(-1 1)">${path}</g>` : path;
}
function iconSVG(trigger) {
  return `<svg viewBox="-12 -12 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPaths(trigger)}</svg>`;
}

const STEP = 64, PAD = 88;
function dimensions() { return { w: (level.cols - 1) * STEP + PAD * 2, h: (level.rows - 1) * STEP + PAD * 2 }; }
function xy(id) { const [x, y] = point(id); return [PAD + x * STEP, PAD + y * STEP]; }
const escape = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
function svgLine(a, b, attrs = '') {
  const [x1, y1] = xy(a), [x2, y2] = xy(b);
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-linecap="round" ${attrs}/>`;
}
function lampPosition(index, w, h) {
  return [[w / 2, 23], [w - 25, 24], [w - 24, h / 2], [w - 25, h - 24], [w / 2, h - 23], [25, h - 24], [24, h / 2], [25, 24]][index];
}
function renderBoard() {
  const { w, h } = dimensions(); board.setAttribute('viewBox', `0 0 ${w} ${h}`);
  board.style.cursor = stage === 1 ? (erase ? 'crosshair' : 'crosshair') : 'pointer';
  const active = new Set(level.active), playable = new Set(playableEdges(level).map(edge => edgeKey(...edge)));
  const data = stage === 5 ? coverage(level, run) : null;
  const handEdges = new Set(stage === 5 ? run.used : []);
  const solutionEdges = new Set(stage === 5 ? [] : level.solutionEdges || []);
  let svg = '<desc>四个可随时切换的编辑工具：画路线、设起点、点属性、灯光方向。试玩是独立操作。</desc>';
  for (let x = 0; x < level.cols; x++) svg += `<text x="${PAD + x * STEP}" y="${PAD - 33}" text-anchor="middle" class="board-axis">${String.fromCharCode(65 + x)}</text>`;
  for (let y = 0; y < level.rows; y++) svg += `<text x="${PAD - 32}" y="${PAD + y * STEP + 4}" text-anchor="middle" class="board-axis">${y + 1}</text>`;
  for (const [a, b] of level.edges) {
    const key = edgeKey(a, b), allowed = playable.has(key);
    if (stage === 5 && !allowed) continue;
    const reference = solutionEdges.has(key);
    const color = reference ? '#226f40' : stage === 1 || allowed ? '#b5b7b8' : '#e1e2e2';
    svg += svgLine(a, b, `data-edge="${key}"${reference ? ' data-solution="true"' : ''} stroke="${color}" stroke-width="${reference ? 7 : 5}"`);
    if (stage !== 5) {
      if (markingSolution) {
        const [ax, ay] = xy(a), [bx, by] = xy(b);
        svg += `<g class="reference-hit" data-edge="${key}" role="button" tabindex="0" aria-label="${label(a)} 到 ${label(b)}，参考解线段" aria-pressed="${reference}"><rect x="${Math.min(ax, bx) - 9}" y="${Math.min(ay, by) - 9}" width="${Math.abs(bx - ax) + 18}" height="${Math.abs(by - ay) + 18}" rx="6" fill="transparent"/></g>`;
      } else svg += svgLine(a, b, `data-edge="${key}" stroke="transparent" stroke-width="19"`);
    }
  }
  if (data) {
    for (const segment of data.shadow.segments) svg += svgLine(segment.a, segment.b, 'stroke="#b8bec7" stroke-width="2.5" stroke-dasharray="5 5" pointer-events="none"');
    for (const [a, b] of playableEdges(level)) {
      const key = edgeKey(a, b);
      if (data.shadow.edges.has(key)) svg += svgLine(a, b, 'stroke="#555f72" stroke-width="7" stroke-dasharray="7 4" pointer-events="none"');
      if (handEdges.has(key)) {
        svg += svgLine(a, b, 'stroke="#af8700" stroke-width="8" pointer-events="none"');
        svg += svgLine(a, b, 'stroke="#ffc800" stroke-width="5" pointer-events="none"');
      }
    }
  }
  const displayedLamps = stage === 5 ? run.lamps : level.lamps;
  if (stage === 4 || stage === 5) for (let direction = 0; direction < 8; direction++) {
    const lamps = displayedLamps.filter(lamp => lamp.direction === direction);
    if (stage === 5 && !lamps.length) continue;
    const [x, y] = lampPosition(direction, w, h), on = lamps.some(lamp => lamp.on);
    const lampNames = lamps.map(lamp => lamp.name).join(' / ');
    const title = lamps.length ? `${lampNames}：灯在${DIRECTIONS[direction].name}，影子向${DIRECTIONS[(direction + 4) % 8].name}` : `在${DIRECTIONS[direction].name}放灯`;
    svg += `<g data-direction="${direction}" role="button" tabindex="0" aria-label="${escape(title)}"><title>${escape(title)}</title><circle cx="${x}" cy="${y}" r="19" fill="${on ? '#fff2b1' : '#f4f4f1'}" stroke="${lamps.some(lamp => lamp.id === selectedLamp) ? '#806200' : '#d1d2ce'}" stroke-width="1.5" ${lamps.length ? '' : 'stroke-dasharray="3 3"'}/><text x="${x}" y="${y + 4}" text-anchor="middle" class="board-lamp-label" fill="${on ? '#5b4700' : '#65696e'}">${lamps.length ? escape(lampNames.slice(0, 7)) : DIRECTIONS[direction].name}</text></g>`;
  }
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) {
    const id = idAt(x, y); if (stage === 5 && !active.has(id)) continue;
    const [cx, cy] = xy(id), isActive = active.has(id), isStart = id === level.start;
    const exact = level.exact.find(rule => rule.node === id), trigger = level.triggers[id];
    const manual = data?.hand.has(id), shade = data?.shadow.nodes.has(id);
    let fill = stage === 1 ? '#c8cbcc' : isActive ? '#303337' : '#d9dcdc';
    let stroke = 'none', radius = isActive && stage !== 1 ? 8 : 4;
    if (isActive && (trigger || exact)) fill = '#303337';
    if (isStart || manual) { fill = '#ffc800'; stroke = '#a17b00'; radius = 11; }
    else if (shade) { fill = '#555f72'; stroke = '#394457'; radius = 10; }
    if (exact || trigger) radius = Math.max(radius, 12);
    const info = `${label(id)}${isStart ? '，起点' : ''}${isActive ? '，路线点' : '，网格点'}${exact ? `，指定第 ${exact.order} 个经过` : ''}${trigger ? `，${triggerDescription(trigger)}` : ''}${shade ? '，当前影子覆盖' : ''}`;
    svg += `<g data-node="${id}" role="button" tabindex="0" aria-label="${escape(info)}"><title>${escape(info)}</title><circle cx="${cx}" cy="${cy}" r="22" fill="transparent"/>`;
    if (id === selected || id === anchor) svg += `<circle cx="${cx}" cy="${cy}" r="20" fill="#fff8da" stroke="#947300" stroke-width="1.5" stroke-dasharray="3 3"/>`;
    if (manual && shade) svg += `<circle cx="${cx}" cy="${cy}" r="16" fill="none" stroke="#555f72" stroke-width="3"/>`;
    if (trigger) svg += `<circle cx="${cx}" cy="${cy}" r="17" fill="none" stroke="#806200" stroke-width="1.5"/>`;
    svg += `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`;
    if (trigger) svg += `<g data-property-icon="${propertyKind(trigger)}" transform="translate(${cx} ${cy})" fill="none" stroke="${isStart || manual ? '#332900' : '#fff'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">${iconPaths(trigger)}</g>`;
    else if (exact) svg += `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-family="inherit" font-size="11" font-weight="650" fill="${isStart || manual ? '#332900' : '#fff'}" pointer-events="none">${exact.order}</text>`;
    else if (isStart) svg += `<text x="${cx}" y="${cy + 3.5}" text-anchor="middle" class="board-rule-label">起</text>`;
    if (trigger && exact) svg += `<circle cx="${cx + 17}" cy="${cy - 17}" r="8" fill="#fff6d0" stroke="#806200" stroke-width="1" pointer-events="none"/><text x="${cx + 17}" y="${cy - 14}" text-anchor="middle" font-size="9" font-family="inherit" fill="#332900" pointer-events="none">${exact.order}</text>`;
    if (stage >= 2 && isActive && (id === selected || trigger || exact)) svg += `<text x="${cx}" y="${cy + 32}" text-anchor="middle" class="board-node-label">${label(id)}</text>`;
    if (stage === 5 && id === run.path.at(-1)) svg += `<circle cx="${cx}" cy="${cy}" r="${radius + 5}" fill="none" stroke="#303337" stroke-width="2" pointer-events="none"/>`;
    svg += '</g>';
  }
  board.innerHTML = svg;
}

function makeRuleRow(text, remove) {
  const row = document.createElement('div'); row.className = 'rule-row';
  const span = document.createElement('span'); span.textContent = text;
  const button = document.createElement('button'); button.textContent = '移除'; button.type = 'button'; button.addEventListener('click', remove);
  row.append(span, button); return row;
}
function emptyRow(text) { const p = document.createElement('p'); p.className = 'rule-empty'; p.textContent = text; return p; }
function renderLibrary() {
  const list = $('level-library'); list.replaceChildren();
  $('level-count').textContent = `${library.length} 关`;
  $('restore-deleted').hidden = !deletedLevels.length;
  $('restore-deleted').title = `可连续恢复最近删除的 ${deletedLevels.length} 关`;
  const index = library.findIndex(record => record.id === currentId);
  $('save-level').textContent = index >= 0 ? '保存修改' : '保存为关卡';
  $('current-level-state').textContent = index >= 0 ? `当前：第 ${index + 1} 关` : '当前：新关草稿，尚未加入列表';
  if (!library.length) {
    const item = document.createElement('li'); item.className = 'library-empty';
    item.textContent = '还没有保存关卡。画好后点“保存为关卡”。'; list.append(item); return;
  }
  library.forEach((record, position) => {
    const row = document.createElement('li'); row.className = `saved-level-row${record.id === currentId ? ' is-current' : ''}`;
    const open = document.createElement('button'); open.className = 'level-open';
    open.setAttribute('aria-label', `打开第 ${position + 1} 关：${record.level.title}`);
    if (record.id === currentId) open.setAttribute('aria-current', 'true');
    const title = document.createElement('span'); title.className = 'saved-level-title'; title.textContent = record.level.title || '未命名关卡'; title.title = title.textContent;
    const meta = document.createElement('span'); meta.className = 'saved-level-meta';
    meta.textContent = `第 ${position + 1} 关 · ${record.level.active.length} 点 · ${record.level.edges.length} 段${record.id === currentId ? ' · 当前' : ''}`;
    open.append(title, meta); open.addEventListener('click', () => storageAction(() => openSavedLevel(record.id)));
    const remove = document.createElement('button'); remove.className = 'level-delete'; remove.textContent = '删除';
    remove.setAttribute('aria-label', `删除第 ${position + 1} 关：${record.level.title}`);
    remove.addEventListener('click', () => storageAction(() => deleteSavedLevel(record.id)));
    row.append(open, remove); list.append(row);
  });
}
function renderRules() {
  $('exact-list').replaceChildren(...(level.exact.length ? level.exact.map(rule => makeRuleRow(`第 ${rule.order} 个 → ${label(rule.node)}`, () => commit(() => { level.exact = level.exact.filter(item => item.node !== rule.node); }, '已移除指定序号。'))) : [emptyRow('尚未指定。在画布选一点后设置。')]));
  $('sequence-list').replaceChildren(...(level.sequence.length ? level.sequence.map((node, i) => makeRuleRow(`${i + 1}. ${label(node)}`, () => commit(() => { level.sequence = level.sequence.filter(id => id !== node); }, '已移除顺序点。'))) : [emptyRow('尚未指定。可以自由经过路线上的点。')]));
}
function renderLamps() {
  const container = $('lamp-list'); container.replaceChildren();
  $('add-lamp').disabled = level.lamps.length >= 8;
  if (!level.lamps.length) container.append(emptyRow('还没有灯。可以先试纯一笔画，再添加光影。'));
  for (const lamp of level.lamps) {
    const row = document.createElement('div'); row.className = 'lamp-row'; row.id = `row-${lamp.id}`;
    const heading = document.createElement('div'); heading.className = 'lamp-heading';
    const name = document.createElement('span'); name.textContent = lamp.name;
    const remove = document.createElement('button'); remove.textContent = '移除'; remove.addEventListener('click', () => commit(() => { level.lamps = level.lamps.filter(item => item.id !== lamp.id); }, '已移除灯及其关联机关。'));
    heading.append(name, remove);
    const controls = document.createElement('div'); controls.className = 'lamp-controls';
    const select = document.createElement('select'); select.id = `direction-${lamp.id}`; select.setAttribute('aria-label', `${lamp.name}的位置`);
    DIRECTIONS.forEach((dir, i) => { const option = new Option(`灯在${dir.name} → 影子向${DIRECTIONS[(i + 4) % 8].name}`, i); select.add(option); });
    select.value = String(lamp.direction); select.addEventListener('change', () => commit(() => { lamp.direction = Number(select.value); }, '已更新灯的位置。'));
    const checkLabel = document.createElement('label'); checkLabel.className = 'check-label';
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = lamp.on; checkbox.setAttribute('aria-label', `${lamp.name}初始开灯`);
    checkbox.addEventListener('change', () => commit(() => { lamp.on = checkbox.checked; }, `已设置${lamp.name}初始${checkbox.checked ? '开灯' : '关灯'}。`));
    checkLabel.append(checkbox, '开灯'); controls.append(select, checkLabel);
    row.append(heading, controls); container.append(row);
  }
}
function renderSelected() {
  const exists = selected && level.active.includes(selected);
  $('selected-node-title').textContent = exists ? `${label(selected)} · 点属性` : '选择一个路线点';
  $('select-node-hint').hidden = Boolean(exists); $('node-controls').hidden = !exists;
  if (!exists) return;
  const exact = level.exact.find(rule => rule.node === selected);
  $('exact-order').value = exact ? String(exact.order) : '';
  $('exact-order').max = String(level.repeatNodes ? level.edges.length + 1 : level.active.length);
  $('append-sequence').disabled = level.sequence.includes(selected);
  $('append-sequence').textContent = level.sequence.includes(selected) ? '已加入必经顺序' : '加入必经顺序';
  $('trigger-lamp').replaceChildren(...level.lamps.map(lamp => new Option(lamp.name, lamp.id)));
  const trigger = level.triggers[selected];
  const property = propertyKind(trigger);
  for (const button of document.querySelectorAll('[data-property]')) button.setAttribute('aria-pressed', String(button.dataset.property === property));
  $('node-property-summary').textContent = trigger ? triggerDescription(trigger) : '普通点不改变灯光。';
  $('trigger-options').hidden = !trigger;
  $('rotation-options').hidden = trigger?.kind !== 'rotate';
  $('direction-options').hidden = trigger?.kind !== 'direction';
  if (trigger) {
    $('trigger-lamp').value = trigger.lampId; $('trigger-turn').value = String(trigger.turn); $('trigger-steps').value = String(trigger.steps); $('trigger-once').checked = trigger.once;
    $('trigger-direction').value = String(trigger.direction ?? 4);
  }
}
function renderPlay() {
  if (stage !== 5 || !run) { swipeOutro.setReady(false); return; }
  const data = coverage(level, run);
  swipeOutro.setReady(level.outro === 'swipe-up' && data.won);
  $('play-heading').textContent = swipeOutro.isComplete() ? '上滑过渡完成' : data.won ? '当前满足通关条件' : '逐步试玩';
  $('play-progress').textContent = `覆盖 ${data.coveredEdges.size} / ${data.targetEdges.size} 段线`;
  $('play-event').textContent = run.lastEvent || `当前是第 ${run.path.length} 个经过点`;
  $('play-path').textContent = run.path.map(label).join(' → ');
  $('play-back').disabled = playHistory.length === 0;
  $('play-lamps').replaceChildren(...(run.lamps.length ? run.lamps.map(lamp => {
    const row = document.createElement('div'); row.className = 'runtime-lamp';
    const name = document.createElement('span'); name.textContent = lamp.name;
    const state = document.createElement('span'); state.textContent = lamp.on ? `灯在${DIRECTIONS[lamp.direction].name}` : `关灯 · ${DIRECTIONS[lamp.direction].name}`;
    row.append(name, state); return row;
  }) : [emptyRow('本关没有灯光。')]));
}
function render() {
  level = alignLevelNumber(level, currentId, library);
  const titles = ['', '画出可走的路线', '点一个圆点作为起点', '点选圆点，设置它的属性', '设置灯光的初始方向', '试试这张图怎么玩'];
  const helps = ['', '沿圆点拖动，也可点击两点画直线。随时回来补线或擦除多余路线。', '单击路线上的点设为起点；换一个点，再单击一次即可。', '顺时针、逆时针和定向属性会直接显示对应箭头图标。', '点击画布周围的八个方位放灯，或在右侧调整已有灯。', '手画与当前影子合并覆盖全部目标线段才通关；可以经过影子节点，不能重画已有影子线段。'];
  $('stage-title').textContent = titles[stage]; $('stage-help').textContent = helps[stage];
  if (stage === 1 && markingSolution) {
    $('stage-title').textContent = '手动标出绿色参考解';
    $('stage-help').textContent = '沿圆点画绿色路线；点已有线段可标绿或取消。绿色是手动参考，试玩时隐藏，不代表已验证唯一解。';
  }
  for (const button of document.querySelectorAll('[data-stage]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.stage) === stage));
  }
  $('level-title').value = level.title; $('grid-cols').value = String(level.cols); $('grid-rows').value = String(level.rows);
  $('grid-cols').disabled = $('grid-rows').disabled = $('level-title').disabled = stage === 5;
  $('swipe-outro').checked = level.outro === 'swipe-up'; $('swipe-outro').disabled = stage === 5;
  $('start-settings').hidden = stage !== 2;
  $('start-summary').textContent = level.start ? `起点：${label(level.start)}` : '还没有起点';
  $('node-settings').hidden = $('rules-settings').hidden = stage !== 3;
  $('lamp-settings').hidden = stage !== 4;
  $('play-settings').hidden = stage !== 5;
  $('repeat-nodes').checked = level.repeatNodes;
  $('erase-tool').hidden = stage !== 1; $('erase-tool').setAttribute('aria-pressed', String(erase));
  $('solution-tool').hidden = stage !== 1; $('solution-tool').setAttribute('aria-pressed', String(markingSolution));
  $('solution-legend').hidden = stage === 5 || !level.solutionEdges?.length;
  $('undo').disabled = stage === 5 ? !playHistory.length : !undoStack.length;
  $('undo').textContent = stage === 5 ? '退一步' : '撤销';
  $('redo').hidden = stage === 5; $('redo').disabled = !redoStack.length;
  $('play-toggle').textContent = stage === 5 ? '返回编辑' : '开始试玩';
  for (const button of document.querySelectorAll('[data-shadow-overlap]')) button.setAttribute('aria-pressed', String(button.dataset.shadowOverlap === (level.shadowOverlap || 'allow')));
  $('shadow-mode-help').textContent = stage === 5 ? '两种模式都只拦影子线段，允许经过影子节点。切换规则会从起点重新试玩。' : '两种模式都只拦影子线段，允许经过影子节点；可以随时开始试玩比较。';
  $('board-summary').textContent = stage === 5 ? `手画 ${run.used.length} 段 · 当前经过 ${run.path.length} 个点` : `${level.cols} × ${level.rows} 网格 · ${level.edges.length} 段路线 · ${level.active.length} 个路线点${level.start ? ` · 起点 ${label(level.start)}` : ''}${level.solutionEdges?.length ? ` · 参考解 ${level.solutionEdges.length} 段` : ''}`;
  renderLibrary(); renderRules(); renderLamps(); renderSelected(); renderPlay(); renderBoard();
}

function connect(a, b) {
  if (a === b) return;
  const [ax, ay] = point(a), [bx, by] = point(b);
  if (ax !== bx && ay !== by) { status('先连接同一行或同一列的点；拐弯时在转角点再画一段。', 'error'); return; }
  const dx = Math.sign(bx - ax), dy = Math.sign(by - ay), count = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  commit(() => {
    const keys = new Set(level.edges.map(edge => edgeKey(...edge))), active = new Set(level.active);
    const reference = [];
    for (let i = 0; i < count; i++) {
      const p = idAt(ax + dx * i, ay + dy * i), q = idAt(ax + dx * (i + 1), ay + dy * (i + 1));
      if (!keys.has(edgeKey(p, q))) level.edges.push([p, q].sort());
      if (markingSolution) reference.push(edgeKey(p, q));
      active.add(p); active.add(q);
    }
    level.active = [...active];
    if (markingSolution) setSolutionEdges(level, reference);
  });
  status(markingSolution ? '绿色参考解已标记。关闭“标参考解”后可补其他路线；点击绿色线段可取消标记。' : '路线已更新。可以继续补线，或切换“设起点”“点属性”“灯光方向”。');
}
function toggleSolutionEdge(key) {
  const marked = !level.solutionEdges?.includes(key);
  anchor = null;
  commit(() => setSolutionEdges(level, [key], marked), marked ? '已标为绿色参考解。再次点击可取消标记。' : '已取消参考解标记，路线保留。');
}
function removeEdge(key) {
  commit(() => {
    const removed = level.edges.find(edge => edgeKey(...edge) === key);
    level.edges = level.edges.filter(edge => edgeKey(...edge) !== key);
    const remaining = new Set(allRouteNodes(level));
    for (const node of removed || []) if (!remaining.has(node)) removeNode(node);
  }, '已擦除线段；撤销可以恢复。');
}
function handleNode(node, dragging = false) {
  if (stage === 1) {
    if (erase) {
      commit(() => {
        const affected = level.edges.filter(edge => edge.includes(node)).flat();
        level.edges = level.edges.filter(edge => !edge.includes(node));
        const remaining = new Set(allRouteNodes(level));
        for (const id of affected) if (!remaining.has(id)) removeNode(id);
        removeNode(node);
      }, `已擦除 ${label(node)} 相连的路线。`);
      anchor = null;
    } else {
      if (anchor && anchor !== node) connect(anchor, node);
      anchor = node; renderBoard();
    }
  } else if (stage === 2) {
    if (!level.active.includes(node)) { status('先在“画路线”中画出经过这个点的路线，再把它设为起点。', 'error'); return; }
    selected = node;
    commit(() => { level.start = node; }, `起点已设为 ${label(node)}。随时可以点另一个路线点更换。`);
    renderBoard();
  } else if (stage === 3) {
    if (!level.active.includes(node)) { status('先在“画路线”中画出经过这个点的路线，再设置属性。', 'error'); return; }
    selected = node; renderSelected(); renderBoard(); status(`正在设置 ${label(node)}。`);
  } else if (stage === 5) {
    if (node === run.path.at(-1)) return;
    const result = advance(level, run, node);
    if (!result.ok) { if (!dragging || result.reason.includes('影子')) status(result.reason, 'error'); return; }
    playHistory.push(clone(run)); run = result.state; render();
    status(run.lastEvent || `第 ${run.path.length} 个经过点：${label(node)}。`); checkResult();
  }
}
function checkResult() {
  if (stage === 5 && coverage(level, run).won) status(level.outro === 'swipe-up' ? '全部目标线段已覆盖，向上滑进入下一幕。也可按方向键 ↑。' : '全部目标线段已覆盖，当前已满足通关条件。可以继续试走，观察闭环和灯光变化。', 'success');
}
function playBack() {
  if (!playHistory.length) return;
  run = playHistory.pop(); render(); status('已退回上一步；灯光与机关状态也一并恢复。');
}
function resetPlay() { run = createRun(level); playHistory = []; render(); status('已回到起点，灯光恢复初始状态。'); checkResult(); }

function eventPoint(event) {
  const matrix = board.getScreenCTM(); if (!matrix) return null;
  const p = board.createSVGPoint(); p.x = event.clientX; p.y = event.clientY;
  const local = p.matrixTransform(matrix.inverse());
  const x = Math.round((local.x - PAD) / STEP), y = Math.round((local.y - PAD) / STEP);
  if (x < 0 || y < 0 || x >= level.cols || y >= level.rows) return null;
  if (Math.hypot(local.x - PAD - x * STEP, local.y - PAD - y * STEP) > STEP * .34) return null;
  return idAt(x, y);
}
function cancelPointer() {
  const previous = pointerId; pointerId = null; lastDragNode = null; dragSeen.clear();
  if (previous !== null && board.hasPointerCapture(previous)) board.releasePointerCapture(previous);
}
board.addEventListener('pointerdown', event => {
  if (swipeOutro.active()) return;
  if (event.button !== 0 || event.isPrimary === false) return;
  cancelPointer();
  const direction = event.target.closest('[data-direction]');
  if (direction) { if (stage === 4) activateDirection(Number(direction.dataset.direction)); return; }
  const edge = event.target.closest('[data-edge]');
  if (stage === 1 && markingSolution && edge) { event.preventDefault(); board.focus({ preventScroll: true }); toggleSolutionEdge(edge.dataset.edge); return; }
  if (stage === 1 && erase && edge) { removeEdge(edge.dataset.edge); return; }
  const node = eventPoint(event); if (!node) return;
  event.preventDefault(); board.focus({ preventScroll: true });
  pointerId = event.pointerId; dragSeen = new Set([node]); lastDragNode = node;
  board.setPointerCapture(event.pointerId); handleNode(node);
});
board.addEventListener('pointermove', event => {
  if (swipeOutro.active()) return;
  if (!event.buttons) { cancelPointer(); return; }
  if (event.pointerId !== pointerId) return;
  if (stage !== 1 && stage !== 5) return;
  const node = eventPoint(event); if (!node || node === lastDragNode) return;
  lastDragNode = node;
  if (stage === 1 && erase) { if (dragSeen.has(node)) return; dragSeen.add(node); }
  if (stage === 1 && anchor && !erase) {
    const [x, y] = point(anchor), [nx, ny] = point(node);
    if (x !== nx && y !== ny) return;
  }
  handleNode(node, true);
});
function endPointer(event) { if (event.pointerId === pointerId) { pointerId = null; lastDragNode = null; dragSeen.clear(); } }
board.addEventListener('pointerup', endPointer); board.addEventListener('pointercancel', endPointer); board.addEventListener('lostpointercapture', endPointer);
board.addEventListener('keydown', event => {
  if (swipeOutro.active() && ['ArrowUp', 'Enter', ' '].includes(event.key)) { event.preventDefault(); swipeOutro.complete(); return; }
  if (swipeOutro.active() && event.key.startsWith('Arrow')) { event.preventDefault(); return; }
  const edge = event.target.closest('[data-edge]');
  if (stage === 1 && markingSolution && edge && ['Enter', ' '].includes(event.key)) { event.preventDefault(); toggleSolutionEdge(edge.dataset.edge); board.focus({ preventScroll: true }); return; }
  const direction = event.target.closest('[data-direction]');
  if (direction && ['Enter', ' '].includes(event.key)) { event.preventDefault(); if (stage === 4) activateDirection(Number(direction.dataset.direction)); return; }
  const target = event.target.closest('[data-node]');
  if (target && ['Enter', ' '].includes(event.key)) { event.preventDefault(); handleNode(target.dataset.node); return; }
  if (stage === 5) {
    const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
    if (delta) { event.preventDefault(); const [x, y] = point(run.path.at(-1)); handleNode(idAt(x + delta[0], y + delta[1])); }
    if (event.key === 'Backspace') { event.preventDefault(); playBack(); }
  }
  if (event.key === 'Escape') { anchor = null; if (stage === 5) changeStage(lastEditorTool); else renderBoard(); }
});
document.addEventListener('keydown', event => {
  if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); editUndo(event.shiftKey); }
});

function addLamp(direction = null) {
  if (level.lamps.length >= 8) { status('当前最多可以放 8 盏灯。', 'error'); return; }
  const occupied = new Set(level.lamps.map(lamp => lamp.direction));
  const slot = direction ?? [7, 0, 1, 2, 3, 4, 5, 6].find(index => !occupied.has(index)) ?? 7;
  const nameNumbers = new Set(level.lamps.map(lamp => lamp.name)); let number = 1;
  while (nameNumbers.has(`灯 ${number}`)) number++;
  const id = `lamp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  commit(() => { level.lamps.push({ id, name: `灯 ${number}`, direction: slot, on: true }); selectedLamp = id; }, `已放置灯 ${number}。灯在${DIRECTIONS[slot].name}，影子向${DIRECTIONS[(slot + 4) % 8].name}。`);
}
function activateDirection(direction) {
  const existing = level.lamps.find(lamp => lamp.direction === direction);
  if (existing) { selectedLamp = existing.id; renderBoard(); $(`direction-${existing.id}`)?.focus(); status(`正在设置${existing.name}。`); }
  else addLamp(direction);
}
function setProperty(choice) {
  if (!selected) return;
  const existing = level.triggers[selected];
  commit(() => {
    if (choice === 'none') { delete level.triggers[selected]; return; }
    if (!level.lamps.length) {
      const id = `lamp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      level.lamps.push({ id, name: '灯 1', direction: 7, on: true });
    }
    const kind = ['clockwise', 'counterclockwise'].includes(choice) ? 'rotate' : choice;
    const spec = { kind, lampId: existing?.lampId || level.lamps[0].id, turn: choice === 'counterclockwise' ? -1 : 1, steps: existing?.steps || 1, once: existing?.once || false };
    if (kind === 'direction') spec.direction = existing?.direction ?? 4;
    level.triggers[selected] = spec;
  });
  status(choice === 'none' ? `${label(selected)} 已恢复为普通点。` : `${label(selected)}：${triggerDescription(level.triggers[selected])}。可在“灯光方向”中调整初始灯位。`);
}
function updateTrigger() {
  if (!selected || !level.triggers[selected]) return;
  const spec = { ...level.triggers[selected], lampId: $('trigger-lamp').value, once: $('trigger-once').checked };
  if (spec.kind === 'rotate') { spec.turn = Number($('trigger-turn').value); spec.steps = Number($('trigger-steps').value); }
  if (spec.kind === 'direction') spec.direction = Number($('trigger-direction').value);
  commit(() => { level.triggers[selected] = spec; }, `${label(selected)}：${triggerDescription(spec)}。`);
}

document.querySelectorAll('[data-stage]').forEach(button => button.addEventListener('click', () => changeStage(Number(button.dataset.stage))));
$('play-toggle').addEventListener('click', () => changeStage(stage === 5 ? lastEditorTool : 5));
for (const button of document.querySelectorAll('[data-shadow-overlap]')) button.addEventListener('click', () => {
  const mode = button.dataset.shadowOverlap;
  if ((level.shadowOverlap || 'allow') === mode) return;
  cancelPointer();
  commit(() => { level.shadowOverlap = mode; });
  if (stage === 5) {
    run = createRun(level); playHistory = []; render(); checkResult();
  }
  status(`已切换为“${mode === 'allow' ? '允许重合' : '禁止重合'}”${stage === 5 ? '，从起点重新试玩。' : '，开始试玩即可体验。'}`);
});
for (const button of document.querySelectorAll('[data-property]')) {
  const choice = button.dataset.property;
  const display = choice === 'none' ? null : choice === 'direction' ? { kind: 'direction', direction: 4 } : choice === 'toggle' ? { kind: 'toggle' } : { kind: 'rotate', turn: choice === 'counterclockwise' ? -1 : 1 };
  button.querySelector('.property-icon').innerHTML = iconSVG(display);
  button.addEventListener('click', () => setProperty(choice));
}
DIRECTIONS.forEach((dir, index) => $('trigger-direction').add(new Option(`灯光向${dir.name}`, index)));
$('solution-tool').addEventListener('click', () => { cancelPointer(); markingSolution = !markingSolution; erase = false; anchor = null; render(); status(markingSolution ? '沿圆点画参考解，或点击已有线段标绿；绿色标记不改变试玩判定。' : '参考解标记已保留。可以继续补其他路线、起点与机关。'); });
$('erase-tool').addEventListener('click', () => { cancelPointer(); erase = !erase; markingSolution = false; anchor = null; render(); status(erase ? '点击线段或圆点擦除；撤销可恢复。' : '继续沿圆点画路线。'); });
$('undo').addEventListener('click', () => editUndo()); $('redo').addEventListener('click', () => editUndo(true));
let titleBeforeEdit = null;
$('level-title').addEventListener('focus', () => { titleBeforeEdit = clone(level); });
$('level-title').addEventListener('input', () => { level.title = $('level-title').value.slice(0, 80); persist(); });
$('level-title').addEventListener('change', () => {
  if (titleBeforeEdit && titleBeforeEdit.title !== level.title) {
    undoStack.push(titleBeforeEdit); redoStack.length = 0;
    $('undo').disabled = false;
  }
  titleBeforeEdit = null;
  if (!level.title.trim()) { level.title = '未命名关卡'; $('level-title').value = level.title; }
  persist();
});
for (const field of ['cols', 'rows']) $('grid-' + field).addEventListener('change', () => {
  const value = Number($('grid-' + field).value);
  if (!Number.isInteger(value) || value < 3 || value > 20) { render(); status('行列数需要是 3～20 之间的整数。', 'error'); return; }
  const all = [...allRouteNodes(level), ...level.active];
  if (all.some(node => point(node)[field === 'cols' ? 0 : 1] >= value)) { render(); status('缩小后会切掉已有路线或关卡点。请先擦除边缘内容，再缩小网格。', 'error'); return; }
  commit(() => { level[field] = value; }, '网格尺寸已更新。');
});
$('set-exact').addEventListener('click', () => {
  if (!selected) return;
  const order = Number($('exact-order').value), max = level.repeatNodes ? playableEdges(level).length + 1 : level.active.length;
  if (!Number.isInteger(order) || order < 1 || order > max) { status(`序号需要是 1～${max} 之间的整数，第 1 个点就是起点。`, 'error'); return; }
  if (level.exact.some(rule => rule.order === order && rule.node !== selected)) { status(`第 ${order} 个经过点已经指定给其他点，请先移除那条规则。`, 'error'); return; }
  commit(() => { level.exact = level.exact.filter(rule => rule.node !== selected); level.exact.push({ node: selected, order }); level.exact.sort((a, b) => a.order - b.order); }, `必须在第 ${order} 个经过 ${label(selected)}。`);
});
$('append-sequence').addEventListener('click', () => { if (selected && !level.sequence.includes(selected)) commit(() => { level.sequence.push(selected); }, '已追加到必经顺序。'); });
$('repeat-nodes').addEventListener('change', () => commit(() => { level.repeatNodes = $('repeat-nodes').checked; }, '已更新节点再次经过规则。'));
$('swipe-outro').addEventListener('change', () => commit(() => { if ($('swipe-outro').checked) level.outro = 'swipe-up'; else delete level.outro; }, '已更新通关后的上滑过渡。'));
$('add-lamp').addEventListener('click', () => addLamp());
for (const id of ['trigger-lamp', 'trigger-turn', 'trigger-steps', 'trigger-direction', 'trigger-once']) $(id).addEventListener('change', updateTrigger);
$('play-back').addEventListener('click', playBack); $('play-reset').addEventListener('click', resetPlay);

function nextLevelId() {
  return `level-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function availableTitle(base) {
  const names = new Set(library.map(record => record.level.title));
  let candidate = base.slice(0, 80), number = 2;
  while (names.has(candidate)) { const suffix = `（${number++}）`; candidate = base.slice(0, 80 - suffix.length) + suffix; }
  return candidate;
}
async function persistCurrentLevel(asNew, announce) {
  let definition;
  try { definition = normalizeLevel(level, { allowIncomplete: true }); }
  catch (error) { status(`暂时不能保存：${error.message} 当前内容仍在页面中。`, 'error'); return false; }
  const selectedIndex = library.findIndex(item => item.id === currentId);
  const index = asNew ? -1 : selectedIndex;
  const position = index >= 0 ? index : selectedIndex >= 0 ? selectedIndex + 1 : library.length;
  const id = index >= 0 ? currentId : nextLevelId();
  if (index < 0) {
    const base = (definition.title || '未命名关卡').trim() || '未命名关卡';
    const original = library.find(item => item.id === currentId);
    definition.title = isLevelNumber(base) || base === '未命名关卡' ? String(position + 1) : availableTitle(asNew && original?.level.title === base ? `${base.slice(0, 76)}（副本）` : base);
  }
  const record = { id, level: clone(definition) }, records = [...library];
  if (index < 0) records.splice(position, 0, record); else records[index] = record;
  const nextLibrary = renumberLibrary(records); definition = clone(nextLibrary[position].level);
  clearTimeout(storageTimer);
  if (!await writeSnapshot(stateSnapshot(nextLibrary, id, definition))) {
    status('保存失败，当前内容请导出 JSON 保留。', 'error'); return false;
  }
  library = nextLibrary; currentId = id; level = definition; render();
  if (announce) status(index < 0 ? `已保存新关“${definition.title}”，共 ${library.length} 关。原有关卡保留。` : `已保存“${definition.title}”的修改，共 ${library.length} 关。`, 'success');
  return true;
}
function saveLevel(announce = true) {
  return persistCurrentLevel(false, announce);
}
function saveLevelAsNew() {
  return persistCurrentLevel(true, true);
}
async function createLevelAfterCurrent() {
  try {
    const records = [...library];
    let index = records.findIndex(record => record.id === currentId);
    if (index >= 0) records[index] = { id: currentId, level: normalizeLevel(level, { allowIncomplete: true }) };
    else if (level.edges.length || level.active.length || level.lamps.length || level.title !== '未命名关卡') {
      records.push({ id: nextLevelId(), level: normalizeLevel(level, { allowIncomplete: true }) }); index = records.length - 1;
    }
    const position = index >= 0 ? index + 1 : records.length, id = nextLevelId();
    const next = { ...blankLevel(), cols: level.cols, rows: level.rows, title: String(position + 1) };
    records.splice(position, 0, { id, level: next });
    const nextLibrary = renumberLibrary(records), nextLevel = clone(nextLibrary[position].level);
    clearTimeout(storageTimer);
    if (!await writeSnapshot(stateSnapshot(nextLibrary, id, nextLevel))) throw new Error('无法保存新关卡。');
    library = nextLibrary; replaceLevel(nextLevel, id);
    status(`已新建第 ${position + 1} 关，后续关卡编号已顺延，共 ${library.length} 关。`, 'success');
    return true;
  } catch (error) { status(`新建失败：${error.message}`, 'error'); return false; }
}
function hasCurrentWork() {
  return Boolean(currentId || level.edges.length || level.active.length || level.lamps.length || level.title !== '未命名关卡' || level.cols !== 8 || level.rows !== 7);
}
async function openSavedLevel(id) {
  const record = library.find(item => item.id === id); if (!record || id === currentId) return;
  if (hasCurrentWork() && !await saveLevel(false)) return;
  replaceLevel(normalizeLevel(record.level, { allowIncomplete: true }), record.id);
  status(`已打开“${level.title}”。切换前的修改已保留。`);
}
async function deleteSavedLevel(id) {
  const index = library.findIndex(record => record.id === id); if (index < 0) return;
  const current = id === currentId, removed = clone(library[index]);
  if (current) removed.level = clone(level);
  const nextLibrary = renumberLibrary(library.filter(record => record.id !== id));
  const nextDeleted = [...deletedLevels, { record: removed, index }];
  const adjacent = current ? nextLibrary[Math.min(index, nextLibrary.length - 1)] : null;
  const nextId = current ? adjacent?.id || null : currentId;
  const nextLevel = current ? adjacent ? normalizeLevel(adjacent.level, { allowIncomplete: true }) : blankLevel() : alignLevelNumber(level, currentId, nextLibrary);
  clearTimeout(storageTimer);
  if (!await writeSnapshot(stateSnapshot(nextLibrary, nextId, nextLevel, nextDeleted))) {
    status('删除失败：无法保存变更。请先导出 JSON。', 'error'); return;
  }
  library = nextLibrary; deletedLevels = nextDeleted;
  if (current) replaceLevel(nextLevel, nextId); else { level = nextLevel; render(); }
  status(`已删除“${removed.level.title}”，剩 ${library.length} 关。可点“撤销删除”恢复。`);
}
async function restoreDeletedLevel() {
  const entry = deletedLevels.at(-1); if (!entry) return;
  if (library.some(record => record.id === entry.record.id)) { status('这关已经在列表里，无需重复恢复。'); return; }
  const records = [...library]; records.splice(Math.min(entry.index, records.length), 0, clone(entry.record));
  const nextLibrary = renumberLibrary(records), nextLevel = alignLevelNumber(level, currentId, nextLibrary);
  const nextDeleted = deletedLevels.slice(0, -1);
  clearTimeout(storageTimer);
  if (!await writeSnapshot(stateSnapshot(nextLibrary, currentId, nextLevel, nextDeleted))) {
    status('恢复失败：无法保存变更。', 'error'); return;
  }
  library = nextLibrary; deletedLevels = nextDeleted; level = nextLevel; render();
  status(`已恢复“${entry.record.level.title}”，共 ${library.length} 关。`, 'success');
}
$('save-level').addEventListener('click', () => storageAction(() => saveLevel()));
$('save-as-new').addEventListener('click', () => storageAction(saveLevelAsNew));
$('restore-deleted').addEventListener('click', () => storageAction(restoreDeletedLevel));
$('new-level').addEventListener('click', () => storageAction(createLevelAfterCurrent));
$('export-level').addEventListener('click', () => {
  try {
    const normalized = normalizeLevel(level);
    const blob = new Blob([JSON.stringify(normalized, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url;
    a.download = `${(level.title || '一笔画关卡').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60)}.json`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    status('已导出关卡 JSON，之后可在编辑器中重新导入。', 'success');
  } catch (error) { status(`暂时不能导出：${error.message}`, 'error'); }
});
function libraryExport() {
  const savedIndex = library.findIndex(record => record.id === currentId);
  return {
    type: 'one-line-light-library', version: 1, exportedAt: new Date().toISOString(),
    source: { url: location.href, storageKey: STATE_KEY, order: 'editor-library' },
    levels: library.map(record => clone(record.level)),
    levelIds: library.map(record => record.id),
    draft: {
      id: currentId, savedOrder: savedIndex < 0 ? null : savedIndex + 1,
      matchesSaved: savedIndex < 0 ? null : JSON.stringify(level) === JSON.stringify(library[savedIndex].level),
      level: clone(level),
    },
  };
}
$('export-library').addEventListener('click', () => {
  try {
    const exported = libraryExport();
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url;
    a.download = '一笔画全部关卡.json';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    status(`已导出 ${exported.levels.length} 个已保存关卡，当前草稿另附在文件中。`, 'success');
  } catch (error) { status(`暂时不能导出：${error.message}`, 'error'); }
});
$('import-level').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', () => storageAction(async () => {
  const file = $('import-file').files[0]; if (!file) return;
  try {
    if (file.size > 1024 * 1024) throw new Error('文件超过 1 MB，请选择关卡 JSON。');
    const parsed = JSON.parse(await file.text());
    if (parsed.type === 'one-line-light-library') {
      const imported = mergeLibraryExport(library, parsed);
      clearTimeout(storageTimer);
      if (!await writeSnapshot(stateSnapshot(imported.library, imported.draft.id, imported.draft.level))) throw new Error('无法保存全部关卡。');
      library = imported.library; replaceLevel(imported.draft.level, imported.draft.id);
      status(`已导入 ${parsed.levels.length} 个关卡和当前草稿，共 ${library.length} 关。`, 'success');
      $('import-file').value = ''; return;
    }
    if (parsed.type === 'one-line-light-pack') {
      const pack = normalizeLevelPack(parsed);
      if (hasCurrentWork() && !await saveLevel(false)) { $('import-file').value = ''; return; }
      const nextLibrary = mergeLevelPack(library, pack, nextLevelId);
      const target = nextLibrary.find(record => record.level.title === '6');
      if (!await writeSnapshot(stateSnapshot(nextLibrary, target.id, target.level))) throw new Error('无法保存关卡包。');
      library = nextLibrary; replaceLevel(clone(target.level), target.id);
      status('已装入第 6～8 关，其他关卡保持原样。', 'success');
      $('import-file').value = ''; return;
    }
    const next = normalizeLevel(parsed);
    if (hasCurrentWork() && !await saveLevel(false)) { $('import-file').value = ''; return; }
    replaceLevel(next); status(`已导入“${level.title}”，可以继续调整。`, 'success');
  } catch (error) { status(`导入失败：${error.message} 当前关卡保持原样。`, 'error'); }
  $('import-file').value = '';
}));
window.addEventListener('beforeunload', () => persistence.remember(stateSnapshot()));
window.addEventListener('pagehide', () => persistence.flush(stateSnapshot()));
window.addEventListener('blur', cancelPointer);
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelPointer(); store(); } });
render();
if (revisitMigrationNeeded) {
  const saved = await store();
  status(saved ? '现有关卡已允许再次经过节点，线段仍不能重复手画。' : '节点回访规则已更新，但保存失败，请导出 JSON。', saved ? 'success' : 'error');
} else if (level.edges.length || level.active.length) status('已恢复上次的草稿。可以继续编辑或进入试玩。');
if (persistence.error) {
  $('save-state').textContent = `本地数据库暂不可用：${persistence.error.message}`;
  status(persistence.error.message, 'error');
} else $('save-state').textContent = persistence.mode === 'database' ? '草稿和关卡已保存到本地数据库。' : '草稿自动保存在当前浏览器。';
document.body.inert = false;
