/* Istoric Undo/Redo pe instantanee (șiruri). Tastarea în aceeași casetă, la sub 1 s, se comasează. */
(function (global) {
  'use strict';
  function createHistory(limit) {
    let past = [], future = [], current = null, lastTag = null, lastAt = 0;
    const move = (from, to) => {
      if (!from.length) return null;
      to.push(current);
      current = from.pop();
      lastTag = null;
      return current;
    };
    return {
      record(state, tag, now) {
        if (state === current) return;
        const merge = tag && tag === lastTag && now - lastAt < 1000;
        if (current !== null && !merge) past.push(current);
        if (past.length > (limit || 200)) past.shift();
        current = state;
        future = [];
        lastTag = tag || null;
        lastAt = now;
      },
      undo: () => move(past, future),
      redo: () => move(future, past),
    };
  }
  global.createHistory = createHistory;
  if (typeof module !== 'undefined' && module.exports) module.exports = createHistory;
})(typeof window !== 'undefined' ? window : globalThis);
