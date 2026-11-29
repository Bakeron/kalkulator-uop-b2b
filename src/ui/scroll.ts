/**
 * Brings an element into sight by scrolling only its own scrolled box (audit of functions
 * 29.11.2026, point 10 f): `scrollIntoView` also scrolls every page around, so the demo in a frame
 * on the portfolio page moved that page too.
 */
import { motionReduced } from "./motion";

const scrolls = (el: HTMLElement) => el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY);

export function scrollWithin(el: Element, block: "start" | "center" = "start"): void {
  const behavior: ScrollBehavior = motionReduced() ? "auto" : "smooth";
  let box = el.parentElement;
  while (box && !scrolls(box)) box = box.parentElement;
  const r = el.getBoundingClientRect();
  if (!box) {
    // The document of this window (in a frame - the frame's own, never the page around it).
    const top = window.scrollY + r.top - (block === "center" ? (window.innerHeight - r.height) / 2 : 0);
    window.scrollTo({ top: Math.max(0, top), behavior });
    return;
  }
  const b = box.getBoundingClientRect();
  const delta = r.top - b.top - (block === "center" ? (b.height - r.height) / 2 : 0);
  box.scrollTo({ top: Math.max(0, box.scrollTop + delta), behavior });
}
