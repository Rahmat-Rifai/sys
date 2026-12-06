import "./context.js";

export function createContextStore(options = {}) {
  const storage = options.storage;
  const context = options.context || globalThis.ABAI_CONTEXT;
  const now = typeof options.now === "function" ? options.now : () => Date.now();
  if (!storage || typeof storage.get !== "function" || typeof storage.set !== "function") {
    throw new TypeError("storage dengan get/set diperlukan");
  }
  if (!context || typeof context.normalizeState !== "function") {
    throw new TypeError("modul konteks tidak tersedia");
  }
  const storageKey = options.storageKey || context.STORAGE_KEY;
  let queue = Promise.resolve();

  async function read() {
    const stored = await storage.get(storageKey);
    return context.normalizeState(stored?.[storageKey]);
  }

  function enqueue(mutator) {
    const task = queue.then(async () => {
      const current = await read();
      const result = mutator(current);
      if (!result || result.save === false) {
        return current;
      }
      await storage.set({ [storageKey]: result.state });
      return result.state;
    });
    queue = task.catch(() => {});
    return task;
  }

  return {
    load: () => enqueue((current) => ({ state: current, save: false })),
    setEnabled: (enabled) =>
      enqueue((current) => ({
        state: context.toggleState(current, enabled === true),
      })),
    clear: () =>
      enqueue((current) => ({
        state: context.clearEntries(current),
      })),
    append: (question, answer) =>
      enqueue((current) =>
        current.enabled
          ? { state: context.appendEntry(current, question, answer, now()) }
          : { state: current, save: false }
      ),
  };
}
