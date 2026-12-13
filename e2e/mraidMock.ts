import type { Page } from "@playwright/test";

type MockControl = { ready: () => void; visible: (value: boolean) => void; state: (value: string) => void; opened: string[]; count: () => number };
declare global { interface Window { __mraidMock: MockControl } }

export async function installHost(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let state = "loading", viewable = false;
    const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
    const opened: string[] = [];
    const emit = (name: string, ...args: unknown[]) => { for (const fn of listeners.get(name) ?? []) fn(...args); };
    (window as unknown as { mraid: unknown }).mraid = {
      getState: () => state, isViewable: () => viewable,
      addEventListener: (name: string, fn: (...args: unknown[]) => void) => { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name)!.add(fn); },
      removeEventListener: (name: string, fn: (...args: unknown[]) => void) => listeners.get(name)?.delete(fn),
      open: (url: string) => opened.push(url),
    };
    window.__mraidMock = {
      ready: () => { state = "default"; emit("ready"); },
      visible: value => { viewable = value; emit("viewableChange", value); },
      state: value => { state = value; emit("stateChange", value); },
      opened, count: () => [...listeners.values()].reduce((n, set) => n + set.size, 0),
    };
  });
}
