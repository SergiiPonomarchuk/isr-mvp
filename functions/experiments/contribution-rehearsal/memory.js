"use strict";

// Deterministic store for offline schedule and race checks.
function create() {
  let state = new Map();
  let sequence = 0;
  let tail = Promise.resolve();
  const get = async key => structuredClone(state.get(key.join("/")) ?? null);
  function atomic(callback) {
    const pending = tail.then(async () => {
      const time = { seconds: ++sequence, nanoseconds: 0 };
      const next = new Map(state);
      const set = (key, value) => next.set(key.join("/"), { time, request_time: time, value: structuredClone(value) });
      const create = (key, value) => {
        if (next.has(key.join("/"))) throw new Error("duplicate_record");
        set(key, value);
      };
      const result = await callback({ get, create, set });
      state = next;
      return result;
    });
    tail = pending.catch(() => {});
    return pending;
  }
  return { get, getMany: keys => Promise.all(keys.map(get)), atomic };
}

module.exports = { create };