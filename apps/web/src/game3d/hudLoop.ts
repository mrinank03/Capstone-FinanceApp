// One animation-frame loop for every HUD element that mirrors the 3D world,
// instead of each one running its own. These write to the DOM, so they cost a
// style recalculation per tick: a compass needle gains nothing from updating
// faster than the eye can follow it. `hz` is per subscriber because a pin stuck
// to a beacon in the world does need to keep up with the render rate.

type HudFrame = { cb: () => void; interval: number; last: number };

const subscribers = new Set<HudFrame>();
let raf = 0;

function tick(now: number) {
    raf = requestAnimationFrame(tick);
    for (const s of subscribers) {
        if (now - s.last < s.interval) continue;
        s.last = now;
        s.cb();
    }
}

/** Calls `cb` at up to `hz` until the returned function is called. */
export function onHudFrame(cb: () => void, hz = 15): () => void {
    const entry = { cb, interval: 1000 / hz, last: 0 };
    subscribers.add(entry);
    if (subscribers.size === 1) raf = requestAnimationFrame(tick);
    return () => {
        subscribers.delete(entry);
        if (subscribers.size === 0) cancelAnimationFrame(raf);
    };
}
