'use strict';

// Record snapshots of a squared notebook. Column zero is the ones column.
// A snapshot keeps Back and Replay independent of the animation clock.
function buildLesson({ a, b, op, answer }) {
  const digits = n => Array.from(String(n), Number).reverse();
  const places = ['ones', 'tens', 'hundreds', 'thousands', 'ten-thousands'];
  const rows = [];
  const frames = [];
  const width = op === 3 ? String(a).length + String(b).length :
    Math.max(String(a).length, String(answer).length) + 1;
  const sign = ['+', '−', '×', '÷'][op];

  function row(value, offset = 0) {
    const cells = Array(width).fill('');
    if (value !== undefined) digits(value).forEach((d, i) => { cells[offset + i] = d; });
    const line = { cells };
    rows.push(line);
    return line;
  }

  function record(text, ...active) {
    frames.push({ text, rows: rows.map(line => ({ ...line, cells: [...line.cells] })), active });
  }

  function addColumns(x, y, notes) {
    const result = row();
    const length = Math.max(x.length, y.length);
    let carry = 0;
    for (let i = 0; i < length; i++) {
      const sum = (x[i] || 0) + (y[i] || 0) + carry;
      const expression = [x[i] ?? 0, y[i] ?? 0, ...(carry ? [carry] : [])].join(' + ');
      result.cells[i] = sum % 10;
      carry = Math.floor(sum / 10);
      if (carry) notes.cells[i + 1] = carry;
      record(`In the ${places[i]}, ${expression} = ${sum}. Write ${sum % 10}.` +
        (carry ? ` Carry 1 to the ${places[i + 1]}.` : ''), i);
    }
    if (carry) {
      result.cells[length] = carry;
      record(`Write the last 1 in the ${places[length]}.`, length);
    }
  }

  function subtract(notes) {
    const x = digits(a);
    const y = digits(b);
    const result = row();
    for (let i = 0; i < x.length; i++) {
      const lower = y[i] || 0;
      if (x[i] < lower) {
        let j = i + 1;
        while (x[j] === 0) j++;
        for (; j > i; j--) {
          x[j]--;
          x[j - 1] += 10;
          notes.cells[j] = x[j];
          notes.cells[j - 1] = x[j - 1];
          record(`Trade 1 from the ${places[j]} column for 10 in the ${places[j - 1]} column. Now we have ${x[j - 1]} ${places[j - 1]}.`, j, j - 1);
        }
      }
      result.cells[i] = x[i] - lower;
      record(`In the ${places[i]}, ${x[i]} − ${lower} = ${result.cells[i]}.`, i);
    }
    for (let i = x.length - 1; i > 0 && result.cells[i] === 0; i--) result.cells[i] = '';
  }

  function multiply(notes) {
    const factors = digits(b);
    const products = [];
    for (const [shift, factor] of factors.entries()) {
      notes.cells.fill('');
      const product = row();
      products.push(product);
      if (shift) {
        product.cells[0] = 0;
        record(`${factor} is in the tens place. We are multiplying by ${factor * 10}, so put a zero in the ones column.`, 0);
      }
      if (!factor) {
        product.cells[0] = 0;
        record(`Any number times zero is zero. Write 0 for ${a} × 0.`, 0);
        continue;
      }
      let carry = 0;
      for (const [i, digit] of digits(a).entries()) {
        const total = digit * factor + carry;
        const expression = `${digit} × ${factor}` + (carry ? ' + ' + carry : '');
        const last = i === String(a).length - 1;
        product.cells[i + shift] = total % 10;
        carry = Math.floor(total / 10);
        if (carry && last) product.cells[i + shift + 1] = carry;
        else if (carry) notes.cells[i + 1] = carry;
        record(`${expression} = ${total}. Write ${last ? total : total % 10}.` +
          (carry && !last ? ` Carry ${carry} to the next digit.` : ''), i, i + shift);
      }
    }
    if (products.length === 2) {
      notes.cells.fill('');
      products[1].line = true;
      products[1].cells[width - 1] = '+';
      record('Add the two rows to combine the ones and tens groups.');
      addColumns(digits(a * factors[0]), digits(a * factors[1] * 10), notes);
    }
  }

  function divide() {
    const quotient = row();
    const dividend = row(a);
    const length = String(a).length;
    dividend.bracket = length;
    digits(b).forEach((digit, i) => { dividend.cells[length + i] = digit; });
    record(`Start on the left. Take enough digits to make at least ${b}.`);
    let part = 0;
    let started = false;
    for (let i = length - 1; i >= 0; i--) {
      part = part * 10 + dividend.cells[i];
      if (!started && part < b) continue;
      if (started) {
        if (part < 10) rows.at(-1).cells[i + 1] = '';
        rows.at(-1).cells[i] = dividend.cells[i];
        record(`Bring down the ${dividend.cells[i]}. Now divide ${part} by ${b}.`, i);
      }
      started = true;
      const digit = Math.floor(part / b);
      quotient.cells[i] = digit;
      record(digit === 0 ? `${part} is smaller than ${b}. Write 0 above to keep the place.` :
        `${digit} × ${b} fits into ${part}, but ${digit + 1} × ${b} is too big. Write ${digit} above.`, i);
      const take = digit * b;
      const line = row(take, i);
      line.cells[i + String(take).length] = '−';
      line.line = true;
      line.offset = i;
      line.count = String(part).length;
      record(`Multiply back. ${digit} × ${b} = ${take}.`, i);
      row(part - take, i);
      record(`Subtract. ${part} − ${take} = ${part - take}.`, i);
      part -= take;
    }
  }

  if (op === 3) {
    divide();
  } else {
    const notes = row();
    notes.notes = true;
    row(a);
    const bottom = row(b);
    bottom.cells[width - 1] = sign;
    bottom.line = true;
    record('Line up the ones on the right. Start there and work to the left.', 0);
    if (op === 0) addColumns(digits(a), digits(b), notes);
    if (op === 1) subtract(notes);
    if (op === 2) multiply(notes);
  }
  const result = op === 3 ? rows[0] : rows.at(-1);
  result.result = true;
  record(`${a} ${sign} ${b} = ${answer}.` + (op === 3 ? ` Check it! ${answer} × ${b} = ${a}.` : ' Read the answer from left to right.'));
  return { frames, width, height: rows.length };
}

if (typeof module !== 'undefined') module.exports = buildLesson;
