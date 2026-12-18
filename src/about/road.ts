import { icon } from "../articles/symbols";
import { createScene, bend, lapTime } from "./scene";
export function mountRoad(gallery: HTMLElement, motion: MediaQueryList, en: boolean) {
  const t = (zh: string, english: string) => (en ? english : zh);
  const game = gallery.querySelector<HTMLElement>(".bio-drive")!;
  const view = game.querySelector("canvas")!;
  const pause = game.querySelector<HTMLButtonElement>(".drive-toggle")!;
  const start = game.querySelector<HTMLButtonElement>(".drive-start")!;
  const tips = game.querySelector<HTMLElement>("#drive-tips")!;
  const notice = game.querySelector<HTMLElement>("[role=status]")!;
  const draw = createScene(view, gallery.querySelector<HTMLCanvasElement>(".bio-encore canvas")!);
  const lap = 18;
  let disposed = false;
  let distance = 0,
    elapsed = 0,
    carX = 0,
    steer = 0;
  let auto = true,
    paused = motion.matches,
    visible = false,
    last = 0,
    frame = 0;
  const done = () => distance >= 1;
  const offRoad = () => Math.abs(carX) > 0.86;
  function announcePosition() {
    const position =
      carX < -0.25 ? t("偏左", "Left") : carX > 0.25 ? t("偏右", "Right") : t("居中", "Center");
    const direction = bend(distance) > 0 ? t("右弯", "Right turn") : t("左弯", "Left turn");
    const ground = offRoad() ? t("草地", "Grass") : t("赛道", "Track");
    notice.textContent = `${direction} · ${ground} · ${position}`;
  }
  function sync() {
    pause.disabled = done();
    pause.innerHTML = icon(paused || done() ? "play" : "pause");
    pause.setAttribute(
      "aria-label",
      paused || done() ? t("继续行驶", "Resume driving") : t("暂停行驶", "Pause driving"),
    );
    start.textContent = auto
      ? t("开始驾驶", "Take the wheel")
      : done()
        ? t("再跑一圈", "Race again")
        : t("重新开始", "Restart");
    const result = t("单圈用时 ", "Lap time ") + lapTime(elapsed);
    const prompt = t(
      "按左右方向键或点箭头转向，驶入草地会减速。",
      "Steer with the arrow keys or buttons. Grass slows you down.",
    );
    tips.textContent = done()
      ? result
      : (paused ? t("已暂停 · ", "Paused · ") : auto ? t("演示中 · ", "Demo · ") : "") + prompt;
    if (done()) notice.textContent = result;
    else if (paused) notice.textContent = t("已暂停", "Paused");
    else if (!auto) announcePosition();
    else notice.textContent = "";
  }
  function tick(time: number) {
    if (disposed) return;
    if (!last) last = time;
    const dt = Math.min(0.1, (time - last) / 1000);
    if (dt >= 1 / 30) {
      last = time;
      const before = offRoad(),
        curve = bend(distance);
      const speed = !auto && before ? 0.55 : 1;
      const delta = Math.min(lap * (1 - distance), dt * speed);
      elapsed += delta / speed;
      distance = Math.min(1, distance + delta / lap);
      if (auto) {
        carX = bend(distance) * 0.17;
        if (done()) distance = elapsed = 0;
      } else {
        // A constant steering impulse per tap also works on touch screens.
        steer = Math.max(-1.04, Math.min(1.04, steer - curve * delta * 0.46));
        const previousZone = Math.round(carX * 2);
        carX += Math.sign(steer - carX) * Math.min(Math.abs(steer - carX), dt * 2.7);
        if (done()) sync();
        else if (
          previousZone !== Math.round(carX * 2) ||
          before !== offRoad() ||
          curve * bend(distance) <= 0
        )
          announcePosition();
      }
      draw(distance, carX, elapsed);
    }
    if (!done()) frame = requestAnimationFrame(tick);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = 0;
    if (
      !disposed &&
      visible &&
      !document.hidden &&
      !paused &&
      !done() &&
      !document.querySelector("dialog[open]")
    )
      frame = requestAnimationFrame(tick);
  }
  function restart() {
    auto = paused = false;
    distance = elapsed = carX = steer = 0;
    draw(distance, carX, elapsed);
    sync();
    schedule();
  }
  function move(side: number) {
    if (auto || done()) restart();
    steer = Math.max(-1.04, Math.min(1.04, steer + side * 0.37));
    if (paused) toggle();
  }
  function toggle() {
    if (done()) return;
    paused = !paused;
    schedule();
    sync();
  }
  start.onclick = restart;
  pause.onclick = toggle;
  game.querySelector<HTMLButtonElement>(".drive-left")!.onclick = () => move(-1);
  game.querySelector<HTMLButtonElement>(".drive-right")!.onclick = () => move(1);
  view.onclick = (e) => {
    game.focus({ preventScroll: true });
    move(e.offsetX < view.clientWidth / 2 ? -1 : 1);
  };
  game.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      if (!e.repeat) move(e.key === "ArrowLeft" ? -1 : 1);
    } else if (e.target === game && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (!e.repeat) {
        if (done() || (auto && e.key === "Enter")) restart();
        else toggle();
      }
    }
  };
  const region = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  const dialogs = new MutationObserver(schedule);
  // Work dialogs are inserted on demand. Observe open changes without reacting to canvas or status updates.
  dialogs.observe(document.body, { subtree: true, attributeFilter: ["open"] });
  function reduce() {
    if (motion.matches && !paused) toggle();
  }
  document.addEventListener("visibilitychange", schedule);
  motion.addEventListener("change", reduce);
  region.observe(view);
  draw(distance, carX, elapsed);
  sync();
  return {
    restart,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      region.disconnect();
      dialogs.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      motion.removeEventListener("change", reduce);
    },
  };
}
