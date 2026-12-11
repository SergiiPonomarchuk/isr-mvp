"use strict";
// Canonical taxonomy 1.0 order. A domain summary never substitutes for its items.
const WIDTHS = Object.freeze([18,17,8,18,6,6,21,18,6,27]);
const VERSION = 'contribution-items-145-v2';
const contexts = ['work','family','private','crisis'];
const clamp = x => Math.min(100, Math.max(0, x));

function validate(items, domains, action) {
  if (!action && items && !Array.isArray(items) && Object.keys(items).length === 10) {
    items = WIDTHS.map((_, i) => items['d'+(i+1)]);
  }
  if (!Array.isArray(items) || items.length !== 10) throw Error('item_groups');
  return WIDTHS.map((width, i) => {
    const group = items[i];
    if (group === null && domains[i] === null) return Array(width).fill(null);
    if (!Array.isArray(group) || group.length !== width) throw Error('item_width');
    const result = Array.from(group, x => {
      if (x === null) return x;
      if (domains[i] === null || !Number.isFinite(x) || x < (action ? -100 : 0) || x > 100)
        throw Error('item_value');
      return x;
    });
    if (action && domains[i] !== null && result.every(x => x === null)) throw Error('missing_action_items');
    return result;
  });
}

function aggregate(rows) {
  const profiles = rows.map(r => ({weight:r.weight, items:validate(r.items, r.domains, false)}));
  const coverage = WIDTHS.map(n => Array.from({length:n}, () => ({count:0, weight:0})));
  const items = coverage.map((group, i) => group.map((slot, j) => {
    let sum = 0;
    for (const p of profiles) {
      const x = p.items[i][j];
      if (x === null || p.weight === 0) continue;
      slot.weight += p.weight;
      slot.count++;
      sum += p.weight*x;
    }
    if (!Number.isFinite(sum) || !Number.isFinite(slot.weight)) throw Error('item_overflow');
    return slot.weight ? clamp(sum/slot.weight) : null;
  }));
  return {items, coverage};
}

function prepare(input, factors) {
  const groups = validate(input.items, input.domains, false);
  return groups.map((group, i) => {
    let shift = 0;
    for (const k of contexts) shift += (input.shifts[k][i] ?? 0)*(input.activation.cs[k] ?? 0);
    return group.map(x => x === null ? null : clamp(clamp(x+shift)*factors[i]));
  });
}

function compare(current, action, history) {
  const groups = validate(action.items, action.domains, true);
  let dot = 0, an = 0, vn = 0, shared = 0;
  const corrected = current.map((group, i) => group.map((x, j) => {
    if (x === null) return null;
    const value = clamp(x*(history ? history.values[i] : 1));
    const score = groups[i][j];
    if (score !== null) {
      shared++;
      dot += score*value;
      an += score**2;
      vn += value**2;
    }
    return value;
  }));
  const alignment = an && vn ? Math.max(-1, Math.min(1, dot/(Math.sqrt(an)*Math.sqrt(vn)))) : 0;
  return {alignment, shared, corrected};
}

function cardItems(card) {
  return card.domains.map(d => d.items === null ? null : d.items.map(x => x === null ? null : x.score));
}

module.exports = {cardItems, VERSION, WIDTHS, validate, aggregate, prepare, compare};
