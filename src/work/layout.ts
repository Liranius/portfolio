// Measure the cover, text and actions separately so text moves without scaling.
const parts = [".picture", ".project-name", ".actions", ".info p"];
type Snapshot = Map<string, DOMRect[]>;
export function capture(body: HTMLElement): Snapshot {
  const before: Snapshot = new Map();
  for (const row of body.querySelectorAll(".item")) {
    before.set(
      row.id,
      parts.map((selector) => row.querySelector(selector)!.getBoundingClientRect()),
    );
  }
  return before;
}
function coverPath(a: DOMRect, b: DOMRect) {
  function at(offset: number, size: number): Keyframe {
    const x = 1 + (a.width / b.width - 1) * (1 - size);
    const y = 1 + (a.height / b.height - 1) * (1 - size);
    return {
      offset,
      transformOrigin: "0 0",
      transform: `translate(${(a.left - b.left) * (1 - offset)}px, ${(a.top - b.top) * (1 - offset)}px) scale(${x}, ${y})`,
    };
  }
  return [at(0, 0), a.width > b.width ? at(0.64, 0.91) : at(0.36, 0.09), at(1, 1)];
}
export function animateLayout(body: HTMLElement, before: Snapshot) {
  const gallery = body.querySelector("#gallery")!;
  gallery.classList.add("moving");
  const animations: Animation[] = [];
  function move(node: Element, frames: Keyframe[], duration: number, delay: number) {
    animations.push(
      node.animate(frames, {
        duration,
        delay,
        fill: "backwards",
        easing: "cubic-bezier(.22,.78,.18,1)",
      }),
    );
  }
  const after = capture(body);
  const end = { transform: "none", opacity: 1 };
  for (const [i, row] of [...gallery.children].entries()) {
    const from = before.get(row.id),
      to = after.get(row.id)!;
    const delay = Math.min(Math.floor(i / 2), 2) * 32;
    if (!from) {
      move(row, [{ opacity: 0, transform: "translateY(15px)" }, end], 330, delay + 90);
      continue;
    }
    parts.forEach((selector, k) => {
      const a = from[k],
        b = to[k];
      if (!b.width || Math.min(a.top, b.top) > innerHeight + 120) return;
      const node = row.querySelector(selector)!;
      if (selector === ".picture") move(node, coverPath(a, b), 510, delay);
      else if (selector === ".info p" && Math.abs(a.width - b.width) > 2)
        move(node, [{ opacity: 0, transform: "translateY(8px)" }, end], 280, delay + 145);
      else
        move(
          node,
          [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, end],
          490,
          delay,
        );
    });
  }
  const aside = body.querySelector("#showcase");
  if (aside)
    move(aside, [{ opacity: 0, transform: "translateY(12px) scale(.975)" }, end], 340, 150);
  let running = true;
  void Promise.allSettled(animations.map((a) => a.finished)).then(() => {
    if (running) gallery.classList.remove("moving");
  });
  return () => {
    running = false;
    for (const animation of animations) animation.cancel();
    gallery.classList.remove("moving");
  };
}
