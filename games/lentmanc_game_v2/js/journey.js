'use strict';

(function expose(root) {
  const story = root.AdventureStory || require('./story');
  const dialogue = root.Dialogue || require('./dialogue');
  const storageKey = 'great-adventure.3d.v1';

  function fresh() {
    return { facts: { zone: 'wood' }, events: [], history: [], position: [0, 18, 0] };
  }

  function commit(state, event) {
    if (
      !Array.isArray(event) ||
      !event.length ||
      event.length > 10 ||
      !event.every((key) => typeof key === 'string' && key.length <= 32)
    )
      throw new Error('Invalid event');
    const [id, ...choices] = event;
    const point = story.sites(state.facts).find((item) => item.id === id);
    if (state.facts.ending || !point || point.locked || point.done) throw new Error('Invalid destination');
    const result = dialogue.replay(story.scenes[id], state.facts, choices, 'aren');
    const facts = { ...result.facts, [id]: true };
    const entry = {
      id,
      zone: state.facts.zone,
      label: point.label,
      reply: result.lastReply,
      lines: result.transcript,
    };
    return {
      facts,
      events: [...state.events, event],
      history: [...state.history, entry],
      position: facts.zone === state.facts.zone ? state.position : [0, 18, 0],
    };
  }

  function encode({ events, position }) {
    return JSON.stringify({ version: 1, events, position });
  }

  function restore(raw) {
    if (typeof raw !== 'string' || raw.length > 8192) return fresh();
    try {
      const record = JSON.parse(raw);
      const { version, events, position } = record;
      if (
        version !== 1 ||
        Object.keys(record).length !== 3 ||
        !Array.isArray(events) ||
        events.length > 64 ||
        !Array.isArray(position) ||
        position.length !== 3 ||
        !position.every((n) => Number.isFinite(n) && Math.abs(n) <= 32)
      )
        return fresh();
      return { ...events.reduce(commit, fresh()), position };
    } catch {
      return fresh();
    }
  }
  const api = { storageKey, fresh, commit, encode, restore };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Journey = api;
})(globalThis);
