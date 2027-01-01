'use strict';

// Host-neutral dialogue interpreter. A session owns its draft until the last line.
// Branch names and option IDs, never display text, are the persistence contract.
(function expose(root) {
  // A content error should be detected before the host enters modal input.
  function validate(graph) {
    if (!Object.hasOwn(graph, 'start')) throw new Error('Missing start');
    for (const branch of Object.values(graph)) {
      if (!Array.isArray(branch) || !branch.length) throw new Error('Empty branch');
      for (const line of branch) {
        if (!line.speaker || !['string', 'function'].includes(typeof line.text)) throw new Error('Missing line');
        if (line.next && !Object.hasOwn(graph, line.next)) throw new Error('Unknown branch');
        const ids = new Set();
        for (const option of line.options || []) {
          if (!option.id || !option.label || ids.has(option.id) || !Object.hasOwn(graph, option.next)) {
            throw new Error('Invalid reply');
          }
          if (option.require && !option.hint) throw new Error('Missing lock reason');
          ids.add(option.id);
        }
      }
    }
  }

  function open(graph, context = {}, player = 'player') {
    validate(graph);
    const draft = { ...context };
    const transcript = [];
    const selections = [];
    let id = 'start',
      index = 0,
      lastReply = '',
      closed = false;

    function read() {
      if (closed) return null;
      const line = graph[id]?.[index];
      if (!line) throw new Error('Unknown dialogue line ' + id + '/' + index);
      const options = (line.options || [])
        .filter((option) => !option.when || option.when(draft))
        .map((option) => ({
          id: option.id,
          label: option.label,
          source: option.source,
          locked: option.require && !option.require(draft) ? option.hint : null,
        }));
      if (line.options && !options.some((o) => !o.locked)) throw new Error('No available reply');
      return {
        speaker: line.speaker,
        text: typeof line.text === 'function' ? line.text(draft) : line.text,
        voice: line.voice,
        cue: line.cue,
        notice: line.notice,
        continueLabel: line.continueLabel,
        options,
      };
    }

    function advance(choice) {
      const view = read();
      if (!view || transcript.length >= 128) throw new Error('Inactive or excessive dialogue');
      const line = graph[id][index];
      const option = view.options.find((item) => item.id === choice);
      if (view.options.length ? !option || option.locked : choice !== undefined) {
        throw new Error('Unavailable reply');
      }
      transcript.push({ speaker: view.speaker, text: view.text });
      Object.assign(draft, line.set);
      const selected = option && line.options.find((item) => item.id === choice);
      if (selected) {
        selections.push(choice);
        lastReply = option.label;
        transcript.push({ speaker: player, text: option.label });
        Object.assign(draft, selected.set);
      }
      const next = selected ? selected.next : line.next;
      if (next) {
        id = next;
        index = 0;
      } else if (++index === graph[id].length) closed = true;
      return read();
    }

    const history = () => transcript.map((entry) => ({ ...entry }));
    function result() {
      if (!closed) throw new Error('Unfinished dialogue');
      return { facts: { ...draft }, transcript: history(), selections: selections.slice(), lastReply };
    }
    return { read, advance, result, history };
  }

  function replay(graph, context, replies, player) {
    const session = open(graph, context, player);
    let cursor = 0;
    while (session.read()) session.advance(session.read().options.length ? replies[cursor++] : undefined);
    if (cursor !== replies.length) throw new Error('Extra replies');
    return session.result();
  }
  const api = { open, replay, validate };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Dialogue = api;
})(globalThis);
