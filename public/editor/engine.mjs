export const DIRECTIONS = [
  { name: '上', x: 0, y: -1 }, { name: '右上', x: 1, y: -1 },
  { name: '右', x: 1, y: 0 }, { name: '右下', x: 1, y: 1 },
  { name: '下', x: 0, y: 1 }, { name: '左下', x: -1, y: 1 },
  { name: '左', x: -1, y: 0 }, { name: '左上', x: -1, y: -1 },
];
export const point = id => id.split(',').map(Number);
export const idAt = (x, y) => `${x},${y}`;
export const label = id => { const [x, y] = point(id); return `${String.fromCharCode(65 + x)}${y + 1}`; };
export const edgeKey = (a, b) => [a, b].sort().join('|');
export const clone = value => JSON.parse(JSON.stringify(value));
export const blankLevel = () => ({ version: 1, type: 'one-line-light-editor', title: '未命名关卡', cols: 8, rows: 7, edges: [], active: [], start: null, repeatNodes: true, exact: [], sequence: [], lamps: [], triggers: {} });
export const allRouteNodes = level => [...new Set(level.edges.flat())];
export const playableEdges = level => { const active = new Set(level.active); return level.edges.filter(([a, b]) => active.has(a) && active.has(b)); };
export const isLevelNumber = title => /^\d+(?:\.\d+)?$/.test(String(title).trim());
export const alignLevelNumber = (level, id, library) => {
  const index = library.findIndex(record => record.id === id);
  return index >= 0 && isLevelNumber(level.title) ? { ...level, title: String(index + 1) } : level;
};
export const renumberLibrary = library => library.map((record, index) => isLevelNumber(record.level.title) ? { ...record, level: { ...record.level, title: String(index + 1) } } : record);

export function setSolutionEdges(level, keys, marked = true) {
  const routes = new Set(level.edges.map(edge => edgeKey(...edge)));
  const selected = new Set((level.solutionEdges || []).filter(key => routes.has(key)));
  for (const key of keys) {
    if (marked && routes.has(key)) selected.add(key);
    else if (!marked) selected.delete(key);
  }
  if (selected.size) level.solutionEdges = [...selected].sort();
  else delete level.solutionEdges;
}

export function normalizeLevel(input, { allowIncomplete = false } = {}) {
  if (!input || input.type !== 'one-line-light-editor' || input.version !== 1) throw new Error('文件不是本编辑器的关卡 JSON（version 1）。');
  const level = blankLevel();
  for (const field of ['cols', 'rows']) {
    if (!Number.isInteger(input[field]) || input[field] < 3 || input[field] > 20) throw new Error('网格行列数需要在 3～20 之间。');
    level[field] = input[field];
  }
  const validNode = id => {
    if (typeof id !== 'string' || !/^\d+,\d+$/.test(id)) return false;
    const [x, y] = point(id); return x >= 0 && y >= 0 && x < level.cols && y < level.rows;
  };
  const nodes = (array, name) => {
    if (!Array.isArray(array) || array.length > 400 || array.some(id => !validNode(id))) throw new Error(`${name}包含无效或超出网格的点。`);
    if (new Set(array).size !== array.length) throw new Error(`${name}不能重复包含同一个点。`);
    return [...array];
  };
  level.title = typeof input.title === 'string' ? input.title.slice(0, 80) : level.title;
  if (!Array.isArray(input.edges) || input.edges.length > 760) throw new Error('路线数据无效。');
  const seenEdges = new Set();
  level.edges = input.edges.map(edge => {
    if (!Array.isArray(edge) || edge.length !== 2 || !edge.every(validNode)) throw new Error('路线端点无效。');
    const [a, b] = edge.map(point);
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) throw new Error('路线只能连接上下左右相邻的点。');
    const key = edgeKey(...edge);
    if (seenEdges.has(key)) throw new Error('文件中存在重复路线。');
    seenEdges.add(key); return [...edge].sort();
  });
  if (input.solutionEdges !== undefined) {
    if (!Array.isArray(input.solutionEdges) || input.solutionEdges.length > 760 || input.solutionEdges.some(key => typeof key !== 'string' || !seenEdges.has(key)) || new Set(input.solutionEdges).size !== input.solutionEdges.length) throw new Error('参考解标记必须使用已有线段，且不能重复。');
    setSolutionEdges(level, input.solutionEdges);
  }
  level.active = [...new Set([...nodes(input.active, '关卡点'), ...allRouteNodes(level)])];
  if (input.start !== null && !validNode(input.start)) throw new Error('起点位置无效。');
  level.start = input.start;
  level.repeatNodes = input.repeatNodes === undefined ? true : Boolean(input.repeatNodes);
  if (input.outro !== undefined) {
    if (input.outro !== 'swipe-up') throw new Error('收尾方式无效。');
    level.outro = input.outro;
  }
  if (input.shadowOverlap !== undefined) {
    if (!['allow', 'forbid'].includes(input.shadowOverlap)) throw new Error('影子重叠规则无效。');
    level.shadowOverlap = input.shadowOverlap;
  }
  level.sequence = nodes(input.sequence || [], '必经顺序');
  if (level.sequence.some(id => !level.active.includes(id))) throw new Error('必经顺序中的点必须先加入关卡。');
  const exact = input.exact || [];
  if (!Array.isArray(exact) || exact.length > 400) throw new Error('指定步数数据无效。');
  const orders = new Set(), exactNodes = new Set();
  const maxOrder = level.repeatNodes ? level.edges.length + 1 : Math.max(1, level.active.length);
  level.exact = exact.map(rule => {
    if (!rule || !level.active.includes(rule.node) || !Number.isInteger(rule.order) || rule.order < 1 || rule.order > (allowIncomplete ? 761 : maxOrder)) throw new Error('指定步数需使用关卡点，序号也不能超过可走范围。');
    if (orders.has(rule.order) || exactNodes.has(rule.node)) throw new Error('同一个序号或同一个指定点不能设置两次。');
    orders.add(rule.order); exactNodes.add(rule.node); return { node: rule.node, order: rule.order };
  }).sort((a, b) => a.order - b.order);
  if (!Array.isArray(input.lamps) || input.lamps.length > 8) throw new Error('最多支持 8 盏灯。');
  const lampIds = new Set();
  level.lamps = input.lamps.map((lamp, i) => {
    if (!lamp || typeof lamp.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(lamp.id) || lampIds.has(lamp.id) || !Number.isInteger(lamp.direction) || lamp.direction < 0 || lamp.direction > 7) throw new Error('灯光数据无效。');
    lampIds.add(lamp.id);
    return { id: lamp.id, name: String(lamp.name || `灯 ${i + 1}`).slice(0, 30), direction: lamp.direction, on: Boolean(lamp.on) };
  });
  if (!input.triggers || Array.isArray(input.triggers) || typeof input.triggers !== 'object') throw new Error('机关数据无效。');
  for (const [node, trigger] of Object.entries(input.triggers)) {
    if (!level.active.includes(node) || !trigger || !lampIds.has(trigger.lampId) || !['rotate', 'toggle', 'direction'].includes(trigger.kind)) throw new Error('机关必须放在路线点上，并指定已有的灯。');
    if (trigger.kind === 'rotate' && (!Number.isInteger(trigger.turn) || ![-1, 1].includes(trigger.turn) || !Number.isInteger(trigger.steps) || trigger.steps < 1 || trigger.steps > 7)) throw new Error('旋转机关的角度或方向无效。');
    if (trigger.kind === 'direction' && (!Number.isInteger(trigger.direction) || trigger.direction < 0 || trigger.direction > 7)) throw new Error('定向机关需要指定八方向中的一个。');
    level.triggers[node] = { kind: trigger.kind, lampId: trigger.lampId, turn: trigger.turn || 1, steps: trigger.steps || 1, once: Boolean(trigger.once) };
    if (trigger.kind === 'direction') level.triggers[node].direction = trigger.direction;
  }
  return level;
}

export function normalizeLevelPack(input) {
  if (!input || input.type !== 'one-line-light-pack' || input.version !== 1 || !Array.isArray(input.levels) || input.levels.length !== 3) throw new Error('关卡包需要包含第 6～8 关。');
  const levels = input.levels.map(level => normalizeLevel(level));
  if (new Set(levels.map(level => level.title)).size !== 3 || levels.some(level => !['6', '7', '8'].includes(level.title))) throw new Error('关卡包的名称必须为 6、7、8。');
  return { type: input.type, version: 1, levels };
}

export function mergeLevelPack(library, input, makeId) {
  if (library.length > 8) throw new Error('关卡顺序已调整，请使用“全部关卡”文件导入，避免覆盖其他关卡。');
  const pack = normalizeLevelPack(input), next = [...library];
  for (const level of pack.levels) {
    const matches = next.map((record, index) => record.level.title === level.title ? index : -1).filter(index => index >= 0);
    if (matches.length > 1 || (matches.length && matches[0] < 5)) throw new Error('关卡名称或顺序有冲突，前五关保持原样。');
    if (matches.length) next[matches[0]] = { id: next[matches[0]].id, level: clone(level) };
    else next.push({ id: makeId(), level: clone(level) });
  }
  return next;
}

export function mergeLibraryExport(library, input) {
  if (!input || input.type !== 'one-line-light-library' || input.version !== 1 || !Array.isArray(input.levels) || !Array.isArray(input.levelIds) || input.levels.length !== input.levelIds.length || input.levels.length > 1000) throw new Error('全部关卡文件的列表或版本无效。');
  const ids = input.levelIds;
  if (ids.some(id => typeof id !== 'string' || !id.length || id.length > 200) || new Set(ids).size !== ids.length) throw new Error('关卡 ID 不能为空或重复。');
  const imported = input.levels.map((value, index) => ({ id: ids[index], level: normalizeLevel(value, { allowIncomplete: true }) }));
  const records = new Map(imported.map(record => [record.id, record]));
  const next = renumberLibrary([...imported, ...library.filter(record => !records.has(record.id))]);
  if (!input.draft || (input.draft.id !== null && !records.has(input.draft.id))) throw new Error('草稿关联的关卡无效。');
  const draft = { id: input.draft.id, level: alignLevelNumber(normalizeLevel(input.draft.level, { allowIncomplete: true }), input.draft.id, next) };
  return { library: next, draft };
}

export function validateForPlay(level) {
  const errors = [];
  if (!playableEdges(level).length) errors.push('先画一条路线。');
  if (!level.start || !level.active.includes(level.start)) errors.push('切到“设起点”，点击一个路线点作为起点。');
  const max = level.repeatNodes ? playableEdges(level).length + 1 : level.active.length;
  for (const rule of level.exact) {
    if (rule.order > max) errors.push(`第 ${rule.order} 个经过点超出本关可走范围。`);
    if (rule.order === 1 && rule.node !== level.start) errors.push('第 1 个经过点必须是起点。');
    if (rule.node === level.start && rule.order !== 1 && !level.repeatNodes) errors.push('起点已经是第 1 个点，不能再规定为其他序号。');
  }
  if (level.sequence.indexOf(level.start) > 0 && !level.repeatNodes) errors.push('起点已先经过，需要把它放在必经顺序的第一项或移出顺序。');
  const fixed = new Map(level.exact.map(rule => [rule.node, rule.order]));
  let previous = 0;
  for (const node of level.sequence) {
    if (fixed.has(node)) {
      if (fixed.get(node) <= previous) errors.push('必经顺序与指定序号冲突。');
      previous = fixed.get(node);
    }
  }
  return [...new Set(errors)];
}

export function createRun(level) {
  const sequenceIndex = level.sequence[0] === level.start ? 1 : 0;
  return { path: [level.start], used: [], lamps: clone(level.lamps), fired: [], sequenceIndex, events: [], lastEvent: '' };
}

export function shadowData(level, run) {
  const nodes = new Set(), edges = new Set(), segments = [];
  if (run.path.length < 2) return { nodes, edges, segments };
  const targetNodes = new Set(level.active);
  const targetEdges = new Set(playableEdges(level).map(edge => edgeKey(...edge)));
  for (const lamp of run.lamps.filter(lamp => lamp.on)) {
    const dir = DIRECTIONS[lamp.direction];
    const translate = node => { const [x, y] = point(node); return idAt(x - dir.x, y - dir.y); };
    for (const node of run.path) { const projected = translate(node); if (targetNodes.has(projected)) nodes.add(projected); }
    for (let i = 1; i < run.path.length; i++) {
      const a = translate(run.path[i - 1]), b = translate(run.path[i]);
      const key = edgeKey(a, b); segments.push({ a, b, lampId: lamp.id });
      if (targetEdges.has(key)) edges.add(key);
    }
  }
  return { nodes, edges, segments };
}

export function coverage(level, run) {
  const shadow = shadowData(level, run);
  const hand = new Set(run.path), handEdges = new Set(run.used);
  const targetEdges = new Set(playableEdges(level).map(edge => edgeKey(...edge)));
  const coveredEdges = new Set([...handEdges, ...shadow.edges].filter(edge => targetEdges.has(edge)));
  const missingEdges = [...targetEdges].filter(edge => !coveredEdges.has(edge));
  const exactSatisfied = level.exact.every(rule => run.path[rule.order - 1] === rule.node);
  const sequenceSatisfied = run.sequenceIndex === level.sequence.length;
  return { hand, handEdges, shadow, targetEdges, coveredEdges, missingEdges, won: targetEdges.size > 0 && missingEdges.length === 0 && exactSatisfied && sequenceSatisfied };
}

export function advance(level, run, next) {
  const current = run.path.at(-1);
  const edge = edgeKey(current, next);
  if (!playableEdges(level).some(pair => edgeKey(...pair) === edge)) return { ok: false, reason: '这两个点之间没有可走路线。' };
  if (run.used.includes(edge)) return { ok: false, reason: '这条线已经手画过，不能重复走。' };
  if (!level.repeatNodes && run.path.includes(next)) return { ok: false, reason: '这个点已经经过。可在规则中开启“允许再次经过节点”。' };
  const occupied = shadowData(level, run);
  if (occupied.edges.has(edge)) return { ok: false, reason: '这条线段已被当前影子占住，不能重画；可以从其他线段经过同一个点。' };
  const order = run.path.length + 1;
  const expected = level.exact.find(rule => rule.order === order);
  if (expected && next !== expected.node) return { ok: false, reason: `第 ${order} 个点必须经过 ${label(expected.node)}。` };
  const assigned = level.exact.find(rule => rule.node === next);
  if (assigned && assigned.order !== order && !level.repeatNodes) return { ok: false, reason: `${label(next)} 需要留到第 ${assigned.order} 个再经过。` };
  const seqPosition = level.sequence.indexOf(next);
  if (seqPosition > run.sequenceIndex) return { ok: false, reason: `先经过 ${label(level.sequence[run.sequenceIndex])}，再经过 ${label(next)}。` };
  const state = clone(run); state.path.push(next); state.used.push(edge); state.lastEvent = '';
  if (seqPosition === state.sequenceIndex) state.sequenceIndex++;
  const trigger = level.triggers[next];
  if (trigger && (!trigger.once || !state.fired.includes(next))) {
    const lamp = state.lamps.find(lamp => lamp.id === trigger.lampId);
    if (lamp) {
      if (trigger.kind === 'toggle') lamp.on = !lamp.on;
      else if (trigger.kind === 'direction') lamp.direction = trigger.direction;
      else lamp.direction = (lamp.direction + trigger.turn * trigger.steps + 8) % 8;
      const event = trigger.kind === 'toggle' ? `${label(next)}：${lamp.name}${lamp.on ? '开灯' : '关灯'}` : trigger.kind === 'direction' ? `${label(next)}：${lamp.name}朝${DIRECTIONS[lamp.direction].name}` : `${label(next)}：${lamp.name}${trigger.turn === 1 ? '顺' : '逆'}时针转 ${trigger.steps * 45}°`;
      state.lastEvent = event; state.events.push(event); state.fired.push(next);
    }
  }
  if (level.shadowOverlap === 'forbid') {
    const projected = shadowData(level, state);
    if (state.used.some(edge => projected.edges.has(edge))) {
      return { ok: false, reason: '这一笔会让影子与手画线段重合，已退回这一步。' };
    }
  }
  return { ok: true, state };
}
