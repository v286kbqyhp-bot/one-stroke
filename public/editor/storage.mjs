// Local SQLite is authoritative. Browser storage is retained for migration/recovery.
export async function openEditorStorage({ stateKey, prefix, blank }) {
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const cache = snapshot => { try { localStorage.setItem(stateKey, JSON.stringify(snapshot)); } catch { /* SQLite still saves when browser storage is full/disabled. */ } };
  const pendingKey = `${stateKey}-pending`;
  let initial = read(stateKey);
  if (!initial?.draft?.level || !Array.isArray(initial.library)) {
    const draft = read(`${prefix}-draft-v1`), library = read(`${prefix}-library-v1`);
    initial = draft?.level || library?.length ? { version: 2, draft: draft?.level ? draft : { id: library[0].id, level: library[0].level }, library: library || [], deleted: [] } : null;
  }
  let mode = 'browser', revision = 0, databaseId = null, failure = null, tail = Promise.resolve(), lastSaved = null;
  const request = async (path, payload) => {
    const body = payload === undefined ? undefined : JSON.stringify(payload);
    const response = await fetch(`/api/editor/${path}`, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body, cache: 'no-store', signal: AbortSignal.timeout(10000), keepalive: !!body && new TextEncoder().encode(body).length < 60000 });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.error || '本地数据库暂时无法保存。');
      if (response.status === 409) failure = error;
      throw error;
    }
    return data;
  };
  const accept = data => { revision = data.revision; databaseId = data.databaseId; lastSaved = JSON.stringify(data.snapshot); cache(data.snapshot); };
  if (prefix === 'one-line-editor' && ['http:', 'https:'].includes(location.protocol)) {
    try {
      const health = await fetch('/api/editor/health', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (health.ok && (await health.json()).service === 'one-line-editor') {
        mode = 'database';
        let data = await request('state');
        if (!data.snapshot) {
          const seed = initial || (await request('seed')).snapshot || { version: 2, revisitDefaultsVersion: 1, draft: { id: null, level: blank }, library: [], deleted: [] };
          data = await request('bootstrap', { snapshot: seed });
        }
        const pending = read(pendingKey);
        if (pending && pending.databaseId === data.databaseId) {
          if (JSON.stringify(pending.snapshot) === JSON.stringify(data.snapshot)) localStorage.removeItem(pendingKey);
          else if (pending.revision === data.revision) {
            data = await request('state', { snapshot: pending.snapshot, revision: data.revision, databaseId: data.databaseId });
            localStorage.removeItem(pendingKey);
          } else {
            initial = pending.snapshot;
            throw new Error('浏览器中有未入库的草稿，同时数据库已更新。请先导出当前内容，再刷新读取数据库；当前保存已暂停，避免覆盖。');
          }
        }
        accept(data); initial = data.snapshot;
      } else if (health.status !== 404) {
        throw new Error('本地数据库服务异常，请用“启动关卡编辑器.command”重新启动。');
      }
    } catch (error) { mode = 'error'; failure = error; }
  }
  const remember = snapshot => {
    if (mode !== 'database' || failure || JSON.stringify(snapshot) === lastSaved) return;
    try { localStorage.setItem(pendingKey, JSON.stringify({ databaseId, revision, snapshot })); } catch { /* Best effort for abrupt browser termination. */ }
  };
  return {
    initial, mode, error: failure,
    save(snapshot) {
      const copy = structuredClone(snapshot);
      const task = tail.catch(() => {}).then(async () => {
        if (failure) throw failure;
        if (mode === 'browser') { localStorage.setItem(stateKey, JSON.stringify(copy)); return; }
        remember(copy);
        let data;
        try { data = await request('state', { snapshot: copy, revision, databaseId }); }
        catch (error) {
          // A rejected delete/import must not be replayed later as a recovery save.
          const pending = read(pendingKey);
          if (pending && JSON.stringify(pending.snapshot) === JSON.stringify(copy)) localStorage.removeItem(pendingKey);
          throw error;
        }
        accept(data);
        // Do not discard a newer recovery snapshot queued while this write was pending.
        const pending = read(pendingKey);
        if (pending && JSON.stringify(pending.snapshot) === JSON.stringify(copy)) localStorage.removeItem(pendingKey);
      });
      tail = task;
      return task;
    },
    remember,
    flush(snapshot) {
      if (mode === 'browser') { try { localStorage.setItem(stateKey, JSON.stringify(snapshot)); } catch { /* Keep the current page available for export. */ } return; }
      remember(snapshot);
      if (mode === 'database' && !failure && JSON.stringify(snapshot) !== lastSaved) {
        navigator.sendBeacon('/api/editor/state', new Blob([JSON.stringify({ snapshot, revision, databaseId })], { type: 'application/json' }));
      }
    },
  };
}
