'use strict';
const D = require('../../multiplayer/emberwake/js/data');
const H = require('../../multiplayer/emberwake/js/homestead');

// Only the current and preceding days can affect gameplay. Advance lazily
// even when the whole room was offline at midnight.
class Derby {
  constructor(sea, board) {
    this.sea = sea;
    this.board = board;
  }
  current(day = this.sea.utcDay()) {
    const old = this.board;
    if (old && old.day < day) {
      this.board = old.day === day - 1 && Object.keys(old.today).length ?
        { day, today: {}, yesterday: old.today, paid: [] } : null;
    }
    return this.board;
  }
  record(g, id, mm) {
    const day = this.sea.utcDay();
    const board = this.current(day) || (this.board = { day, today: {}, yesterday: {}, paid: [] });
    if (board.day !== day || board.today[id]?.mm >= mm) return false;
    g.recordFlash = { id, mm, previous: board.today[id]?.mm || 0 };
    board.today[id] = { number: g.crew.number, mm };
    return true;
  }
  standings(g, flag) {
    const board = this.current();
    const display = entries => Object.fromEntries(Object.entries(entries || {}).map(([id, r]) =>
      [id, { ...r, name: flag(r.number).name }]));
    return { today: display(board?.today), yesterday: display(board?.yesterday),
      paid: board?.paid.includes(g.crew.number) || false, judge: this.sea.camps.judge() };
  }
  claim(g) {
    const day = this.sea.utcDay(), board = this.current(day), number = g.crew.number;
    const wins = Object.values(board?.yesterday || {}).filter(r => r.number === number).length;
    if (!wins || board.day !== day)
      return g.notify('Maris · No records yesterday. Check Angling for today’s lengths to beat.');
    if (board.paid.includes(number)) return g.notify('Maris · You already collected yesterday’s prizes.');
    const reward = Object.fromEntries(Object.entries(H.recordReward).map(([id, n]) => [id, wins * n]));
    if (!g.give(reward)) return false;
    board.paid.push(number);
    g.notify('Maris · ' + wins + ' winning catch' + (wins > 1 ? 'es' : '') + ' · ' +
      Object.entries(reward).map(([id, n]) => n + ' × ' + D.items[id].name).join(', '));
    return true;
  }
}
module.exports = { Derby };
