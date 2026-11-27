const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../brand/player-fallback.js'), 'utf8');
const servers = [
  { id: 'cinesrc', name: 'Server 1' },
  { id: 'vidbolt', name: 'Server 2' },
  { id: 'vidstuck', name: 'Server 3' }
];

function harness() {
  const listeners = new Set(), slots = [], effects = [];
  let cursor = 0, current, frame, loading = true, server = servers[0].id, attempt = 0, sessionKey = 'movie:1', active = true;
  const same = (a, b) => a && b && a.length === b.length && a.every((value, i) => value === b[i]);
  const react = {
    useRef(initial) { const index = cursor++; return slots[index] ??= { current: initial }; },
    useState(initial) { const index = cursor++; if (!(index in slots)) slots[index] = initial; return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }]; },
    useEffect(fn, deps) { const index = cursor++; if (!same(slots[index]?.deps, deps)) effects.push(() => { slots[index]?.cleanup?.(); slots[index] = { deps, cleanup: fn() }; }); }
  };
  const context = vm.createContext({ E: react, URL, Set, window: { addEventListener: (type, fn) => listeners.add(fn), removeEventListener: (type, fn) => listeners.delete(fn) } });
  vm.runInContext(source, context);
  const selectServer = id => { server = id; attempt++; };
  const setLoading = value => { loading = value; };
  function render() {
    cursor = 0;
    const url = 'https://' + server + '.test/player';
    const key = sessionKey + ':' + server + ':' + attempt;
    if (frame?.key !== key) frame = { key, contentWindow: {}, getAttribute: () => url };
    current = context.machviewUsePlayerFallback({ servers, server, selectServer, active, source: url, sessionKey, attempt, setLoading });
    current.frameRef.current = frame;
    effects.splice(0).forEach(effect => effect());
    return current;
  }
  render();
  return {
    context, render,
    get state() { return { server, attempt, loading, ...current }; },
    get frame() { return frame; },
    emit(data, override = {}) { const event = { data, source: frame.contentWindow, origin: new URL(frame.getAttribute('src')).origin, ...override }; [...listeners].forEach(fn => fn(event)); },
    newSession(key) { sessionKey = key; server = servers[0].id; attempt = 0; render(); },
    inactive() { active = false; render(); },
    dispose() { slots.forEach(slot => slot?.cleanup?.()); },
    listenerCount: () => listeners.size
  };
}

test('CineSrc documented missing-title errors advance exactly once, in display order', () => {
  const h = harness();
  h.emit({ type: 'cinesrc:error', error: 'Not found' });
  h.emit({ type: 'cinesrc:error', error: 'Duplicate' });
  assert.equal(h.state.server, 'vidbolt'); assert.equal(h.state.attempt, 1);
  h.render();
  h.emit(JSON.stringify({ type: 'PLAYER_EVENT', data: { event: 'not_found' } }));
  assert.equal(h.state.server, 'vidstuck');
});

test('wrong origins, unrelated windows, and stale frames cannot switch servers', () => {
  const h = harness(), oldFrame = h.frame;
  h.emit({ type: 'cinesrc:error' }, { origin: 'https://unrelated.test' });
  h.emit({ type: 'cinesrc:error' }, { source: {} });
  assert.equal(h.state.server, 'cinesrc');
  h.emit({ type: 'cinesrc:error' }); h.render();
  h.emit({ type: 'error' }, { source: oldFrame.contentWindow, origin: 'https://cinesrc.test' });
  assert.equal(h.state.server, 'vidbolt');
});

test('load, ready, buffering, pause, malformed messages, and silence do not trigger fallback', () => {
  const h = harness();
  h.state.onLoad({ currentTarget: h.frame });
  for (const data of [null, [], 'invalid json', {}, { type: 'cinesrc:ready' }, { type: 'pause' }, { type: 'buffering' }, { type: 'timeupdate', currentTime: 0 }, { type: 'analytics', error: true }, { type: 'cinesrc:nextepisode', internalNavigation: true }]) h.emit(data);
  h.render();
  assert.equal(h.state.server, 'cinesrc'); assert.equal(h.state.loading, false);
});

test('playback acknowledgement updates status without changing servers', () => {
  const h = harness(); h.emit({ type: 'cinesrc:play' }); h.render();
  assert.equal(h.state.server, 'cinesrc'); assert.equal(h.state.text, 'Playing on Server 1');
  assert.equal(h.state.loading, false);
});

test('end of list stops, repeated errors cannot loop, and retry starts from Server 1', () => {
  const h = harness();
  for (const data of [{ type: 'cinesrc:error' }, { type: 'error' }, { type: 'error' }]) { h.emit(data); h.render(); }
  assert.equal(h.state.server, 'vidstuck'); assert.equal(h.state.exhausted, true);
  assert.equal(h.state.loading, false);
  const attempt = h.state.attempt; h.emit({ type: 'error' }); h.render();
  assert.equal(h.state.attempt, attempt);
  h.state.retry(); h.render();
  assert.equal(h.state.server, 'cinesrc'); assert.equal(h.state.exhausted, false);
});

test('manual selection can retry a failed server and rejects queued old-frame errors', () => {
  const h = harness(); h.emit({ type: 'cinesrc:error' }); h.render();
  const oldFrame = h.frame;
  h.state.choose('cinesrc');
  h.emit({ type: 'error' }, { source: oldFrame.contentWindow });
  h.render(); assert.equal(h.state.server, 'cinesrc');
  h.emit({ type: 'cinesrc:error' }); h.render(); assert.equal(h.state.server, 'vidbolt');
});

test('next control works without provider events and does not claim the provider failed', () => {
  const h = harness(); h.state.next(); h.render();
  assert.equal(h.state.server, 'vidbolt'); assert.equal(h.state.text, 'Trying Server 2.');
});

test('new title or episode gets a fresh failure list and Server 1', () => {
  const h = harness(); h.emit({ type: 'cinesrc:error' }); h.render();
  h.newSession('tv:1:2:3');
  assert.equal(h.state.server, 'cinesrc'); assert.equal(h.state.exhausted, false);
  assert(!h.state.text.includes('couldn’t'));
  h.emit({ type: 'cinesrc:error' }); h.render(); assert.equal(h.state.server, 'vidbolt');
});

test('frame error advances but an old load/error handler cannot affect a new attempt', () => {
  const h = harness(), stale = h.state, oldFrame = h.frame;
  h.state.onError({ currentTarget: h.frame }); h.render();
  assert.equal(h.state.server, 'vidbolt'); assert.equal(h.state.loading, true);
  stale.onLoad({ currentTarget: oldFrame }); stale.onError({ currentTarget: oldFrame });
  assert.equal(h.state.loading, true); assert.equal(h.state.server, 'vidbolt');
});

test('inactive players ignore errors and effect cleanup removes all listeners', () => {
  const h = harness(); assert.equal(h.listenerCount(), 1);
  h.inactive(); h.emit({ type: 'cinesrc:error' });
  assert.equal(h.listenerCount(), 0); assert.equal(h.state.server, 'cinesrc');
  h.dispose(); assert.equal(h.listenerCount(), 0);
});

test('provider-specific messages do not impersonate another provider and payload size is bounded', () => {
  const h = harness(), signal = h.context.machviewPlayerSignal;
  assert.equal(signal('vidbolt', { type: 'cinesrc:error' }), null);
  assert.equal(signal('cinesrc', 'x'.repeat(16385)), null);
  assert.equal(signal('vidbolt', { type: 'PLAYER_EVENT', data: { event: 'playing' } }), 'playing');
});
