// Thresholds and spring parameters reuse the existing lock-screen gesture in ../app.js.
export function swipeTarget(progress, velocity, released = true) {
  return released && (progress > .34 || (progress > .055 && velocity > 1.5)) ? 1 : 0;
}

export function createSwipeOutro({ wrap, page, next, prompt, onComplete }) {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  let armed = false, phase = 'idle', pointer = null, progress = 0, motion = 0, wheelTimer = 0;
  let originY = 0, lastY = 0, lastTime = 0, velocity = 0, travel = 160, originProgress = 0;
  const clampSwipe = value => Math.max(0, Math.min(1, value));
  function paint(value) {
    progress = clampSwipe(value);
    const height = Math.max(1, wrap.clientHeight);
    page.style.transform = `translateY(${-progress * height}px)`;
    next.style.transform = `translateY(${(1 - progress) * height}px)`;
  }
  function setPhase(value) { phase = value; wrap.dataset.swipeState = value; }
  function finish() {
    if (phase === 'complete') return;
    paint(1); motion = 0; setPhase('complete'); prompt.hidden = true;
    next.setAttribute('aria-hidden', 'false'); next.inert = false;
    next.focus({ preventScroll: true }); page.inert = true;
    onComplete();
  }
  function settle(target, initialVelocity = 0) {
    cancelAnimationFrame(motion); clearTimeout(wheelTimer);
    setPhase(target ? 'settling' : 'returning');
    if (quiet.matches) { paint(target); if (target) finish(); else setPhase('ready'); return; }
    let position = progress, speed = initialVelocity, previous = performance.now();
    function tick(now) {
      const dt = Math.min((now - previous) / 1000, 1 / 30); previous = now;
      speed += (190 * (target - position) - 27 * speed) * dt;
      position += speed * dt; paint(position);
      if (Math.abs(target - position) < .001 && Math.abs(speed) < .008) {
        paint(target); motion = 0;
        if (target) finish(); else setPhase('ready');
        return;
      }
      motion = requestAnimationFrame(tick);
    }
    motion = requestAnimationFrame(tick);
  }
  function begin(event) {
    if(event.target.closest?.('button,input,dialog'))return;
    if (!armed || pointer !== null || phase === 'complete' || phase === 'settling' || event.button > 0) return;
    event.preventDefault(); cancelAnimationFrame(motion); clearTimeout(wheelTimer);
    pointer = event.pointerId; originY = lastY = event.clientY; lastTime = event.timeStamp;
    originProgress = progress; velocity = 0; travel = Math.max(160, wrap.clientHeight * .5);
    setPhase('dragging'); wrap.setPointerCapture(pointer);
  }
  wrap.addEventListener('pointerdown', begin);
  wrap.addEventListener('pointermove', event => {
    // A final upward pen stroke can continue directly into the page gesture.
    if (armed && pointer === null && event.buttons === 1 && phase === 'ready') begin(event);
    if (event.pointerId !== pointer) return;
    const dt = Math.max(1, event.timeStamp - lastTime);
    velocity = (lastY - event.clientY) / dt * 1000 / travel;
    lastY = event.clientY; lastTime = event.timeStamp;
    paint(originProgress + (originY - event.clientY) / travel);
  });
  function release(event) {
    if (event.pointerId !== pointer) return;
    const captured = pointer; pointer = null;
    const speed = event.timeStamp - lastTime > 90 ? 0 : velocity;
    const target = swipeTarget(progress, speed, event.type === 'pointerup');
    if (wrap.hasPointerCapture(captured)) wrap.releasePointerCapture(captured);
    settle(target, target ? Math.max(0, speed) : speed);
  }
  wrap.addEventListener('pointerup', release); wrap.addEventListener('pointercancel', release);
  wrap.addEventListener('lostpointercapture', event => {
    if (event.target === wrap && event.pointerId === pointer) { pointer = null; settle(0); }
  });
  wrap.addEventListener('wheel', event => {
    if (!armed || phase === 'complete' || phase === 'settling' || pointer !== null || event.deltaY <= 0) return;
    event.preventDefault(); cancelAnimationFrame(motion); clearTimeout(wheelTimer);
    travel = Math.max(160, wrap.clientHeight * .5);
    paint(progress + event.deltaY / travel);
    if (swipeTarget(progress, 0)) settle(1);
    else wheelTimer = setTimeout(() => settle(0), 150);
  }, { passive: false });
  function reset() {
    armed = false; cancelAnimationFrame(motion); clearTimeout(wheelTimer); motion = 0;
    const captured = pointer; pointer = null;
    if (captured !== null && wrap.hasPointerCapture(captured)) wrap.releasePointerCapture(captured);
    page.inert = false; next.inert = true; prompt.hidden = true; next.hidden = true;
    next.setAttribute('aria-hidden', 'true'); paint(0); page.style.transform = '';
    phase = 'idle'; delete wrap.dataset.swipeState;
  }
  window.addEventListener('resize', () => { if (armed && phase !== 'complete') { pointer = null; settle(0); } else if (phase === 'complete') paint(1); });
  return {
    active: () => armed,
    isComplete: () => phase === 'complete',
    complete() { if (armed && phase !== 'complete' && phase !== 'settling') settle(1); },
    setReady(ready) {
      if (!ready) { if (armed) reset(); return; }
      if (armed) return;
      armed = true; next.hidden = false; next.inert = true; prompt.hidden = false;
      paint(0); setPhase('ready');
    },
  };
}
