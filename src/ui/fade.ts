/**
 * Switching a tab or a part (plan A32, assumption A12): the old view fades out first, then the new
 * one fades in - no sliding, nothing moves aside. `box` carries data-fade="<scope>" while the old
 * view goes; CSS says which elements of the box fade for a scope (they always carry the opacity
 * transition). The change happens once the old view is gone - waited for, not timed, as a heavy
 * page may start the fade late - and the new elements come in from the hidden state once drawn. With
 * "Ogranicz animacje" the change happens at once.
 */
import { motionReduced } from "./motion";

const runs = new WeakMap<HTMLElement, number>();
/** The longest the new view waits hidden for the page to calm down. */
const CALM_MAX_MS = 400;

export function fadeSwap(box: HTMLElement | null, scope: string, change: () => void): void {
  if (!box || motionReduced()) {
    change();
    return;
  }
  const run = (runs.get(box) ?? 0) + 1;
  runs.set(box, run);
  box.dataset.fade = scope;
  // getAnimations() applies the new style first, so the fades just started are among them.
  const going = box
    .getAnimations({ subtree: true })
    .filter((a) => a instanceof CSSTransition && a.transitionProperty === "opacity")
    .map((a) => a.finished.catch(() => {}));
  void Promise.all(going).then(() => {
    // A newer switch took over (a second click while this one was fading).
    if (runs.get(box) !== run) return;
    change();
    // The new view is laid out and painted hidden first, and fades in once the frames come
    // steadily again (a heavy part measures and redraws itself after its first paint) - so the
    // fade is not spent while the page is busy. At most CALM_MAX_MS hidden.
    const start = performance.now();
    let last = start;
    let calm = 0;
    const wait = (now: number) => {
      if (runs.get(box) !== run) return;
      calm = now - last < 34 ? calm + 1 : 0;
      last = now;
      if (calm >= 2 || now - start > CALM_MAX_MS) delete box.dataset.fade;
      else requestAnimationFrame(wait);
    };
    requestAnimationFrame(wait);
  });
}
