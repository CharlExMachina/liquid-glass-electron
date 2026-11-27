// A page gets no event when an element moves. While anything is going on (scrolling, the pointer, a key, a transition
// or an animation starting, a picture loading, the window resizing, or a watcher's own wake()), every watcher looks
// every frame; after QUIET frames in which none of them saw anything change, once every REST ms, and any of those
// brings the look every frame back at once.

/** Looks at what it watches, once a frame: true if it saw something change. */
export type Look = () => boolean;

const looks = new Set<Look>();
// frames of nothing changing before the look every frame becomes one every REST ms
export const QUIET = 30, REST = 1000;
const EVENTS = ['scroll', 'wheel', 'pointermove', 'pointerdown', 'pointerup', 'touchmove', 'keydown', 'transitionrun', 'animationstart', 'load', 'play', 'seeked'];
let frame = 0, timer = 0, quiet = 0;

/** Call `look` every frame while anything is going on, once a second otherwise. Returns what stops it. */
export function watch(look: Look): () => void {
  looks.add(look);
  if (looks.size === 1) listen(true);
  wake();
  return () => {
    if (looks.delete(look) && !looks.size) listen(false);
  };
}

/** Something may have moved: look every frame again. */
export function wake() {
  quiet = 0;
  if (frame || !looks.size) return;
  clearTimeout(timer);
  timer = 0;
  frame = requestAnimationFrame(tick);
}

function tick() {
  frame = 0;
  if (!looks.size) return;
  let saw = false;
  for (const look of [...looks]) saw = look() || saw;
  quiet = saw ? 0 : quiet + 1;
  if (quiet < QUIET) frame = requestAnimationFrame(tick);
  else timer = window.setTimeout(() => {
    timer = 0;
    frame = requestAnimationFrame(tick);
  }, REST);
}

function listen(on: boolean) {
  for (const type of EVENTS) {
    if (on) document.addEventListener(type, wake, { capture: true, passive: true });
    else document.removeEventListener(type, wake, { capture: true });
  }
  if (on) {
    window.addEventListener('resize', wake);
    document.addEventListener('visibilitychange', wake);
  } else {
    window.removeEventListener('resize', wake);
    document.removeEventListener('visibilitychange', wake);
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = timer = 0;
  }
}
