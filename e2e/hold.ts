import type { Page } from "@playwright/test";

// Control the relative order of downloads without relying on network speed or timers.
export async function hold(page: Page, url: RegExp | string) {
  type Outcome = "continue" | "abort";
  let release!: (outcome: Outcome) => void;
  const gate = new Promise<Outcome>((resolve) => {
    release = resolve;
  });
  let received!: (url: string) => void;
  const requested = new Promise<string>((resolve) => {
    received = resolve;
  });
  await page.route(url, async (route) => {
    received(route.request().url());
    if ((await gate) === "abort") await route.abort();
    else await route.continue();
  });
  return { requested, release };
}
