// Checks a bank file before it goes into an accounting program: which accounts, do the balances add up, which booking is odd, and will that program take it.
// Pure functions: no network, no DOM. MIT licence. The web page and the check_bank_file tool use this one file.
import { decode, camtRows, mt940Rows, csvTable, cleanIban } from './core.mjs';

/** What each program says about bank files, read on 29 December 2026 on the page in `src`. takes = formats; one = one account per import; camt = the kinds of CAMT it names; nl = MT940 from Dutch banks only. */
export const PROGRAMS = {
  odoo: { name: 'Odoo', takes: ['camt', 'csv'], camt: ['053'], src: 'https://www.odoo.com/documentation/19.0/applications/finance/accounting/bank/transactions.html' },
  erpnext: { name: 'ERPNext', takes: ['csv'], src: 'https://github.com/frappe/erpnext/blob/version-16/erpnext/accounts/doctype/bank_statement_import/bank_statement_import.py' },
  manager: { name: 'Manager', takes: ['camt', 'mt940', 'csv'], one: true, camt: ['052', '053'], src: 'https://guides.manager.io/banking/import-bank-statements/' },
  moneybird: { name: 'Moneybird', takes: ['camt', 'mt940'], camt: ['053'], nl: true, src: 'https://www.moneybird.nl/helpcenter/nl/articles/207567-transactiebestand-uploaden' },
  snelstart: { name: 'SnelStart', takes: ['camt', 'mt940'], camt: ['053'], days: 100, src: 'https://kennispleinweb.snelstart.nl/nl/bankafschriften-handmatig-inlezen-in-snelstart-web' },
  quickbooks: { name: 'QuickBooks Online', takes: ['csv'], rows: 999, bytes: 340_000, src: 'https://quickbooks.intuit.com/learn-support/en-global/help-article/import-transactions/manually-upload-transactions-quickbooks-online/L0rE9OXBz_ROW_en' },
  xero: { name: 'Xero', takes: ['csv'], one: true, rows: 99_999, src: 'https://central.xero.com/0/article/Import-a-CSV-bank-statement' },
  lexware: { name: 'Lexware Office', takes: ['csv'], bytes: 4_900_000, src: 'https://help.lexware.de/de-form/articles/548881-umsatze-per-csv-datei-importieren' },
};

const key = (r) => `${r.account}|${r.ccy}`, DATE = /^\d{4}-\d\d-\d\d$/;
const groupBy = (list, f) => { const m = new Map(); for (const x of list) { const k = f(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); } return m; };

/** A CSV has no opening and closing balance, but a balance column proves the same thing row by row. */
const total = (r) => r.cent + (r.fee || 0), before = (r) => r.balance - total(r), breaks = (l) => l.slice(1).flatMap((r, i) => (l[i].balance === before(r) ? [] : [[l[i], r, before(r) - l[i].balance]]));
/** The rows of each day put in the order of their balances, for a bank that lists one day in another order. Every booking leads from one balance to the next; `list` runs from old to new. */
function byBalance(list) {
  const out = []; let at = null;
  for (const day of groupBy(list, (r) => r.date).values()) {
    const next = new Map(), extra = new Map(), step = (k, d) => extra.set(k, (extra.get(k) || 0) + d); for (const r of [...day].reverse()) { const k = before(r); next.has(k) ? next.get(k).push(r) : next.set(k, [r]); step(k, 1); step(r.balance, -1); }
    // Start where the day before ended, else where a piece starts that nothing leads to.
    const starts = [at, ...day.map(before).filter((k) => extra.get(k) > 0), ...day.map(before)];
    for (const k of starts) while (next.get(k)?.length) {
      const stack = [[k, null]], path = []; while (stack.length) { const l = next.get(stack.at(-1)[0]); if (l?.length) { const r = l.pop(); stack.push([r.balance, r]); } else { const [, r] = stack.pop(); if (r) path.push(r); } }
      for (const r of path.reverse()) out.push(r); if (extra.get(k) > 0) { extra.set(k, extra.get(k) - 1); if (!extra.get(k)) break; }
    }
    at = out.at(-1).balance;
  }
  return out;
}
/** The rows from old to new. Banks list newest first or last, and sometimes the days one way and the bookings within a day the other way. "No gap" always means: this order exists, it follows the dates and every balance leads to the next. */
function inOrder(list) {
  const back = [...list].reverse(), rises = (l) => l.every((r, i) => !i || l[i - 1].date <= r.date), dated = list.every((r) => DATE.test(r.date)), fewest = (ways) => ways.map((l) => [breaks(l).length, l]).reduce((a, b) => (b[0] < a[0] ? b : a));
  const one = list.every((r) => r.date === list[0].date), as = dated && !one && rises(list), des = dated && !one && rises(back), byDay = (l) => [...l].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const best = fewest([...(des ? [] : [list]), ...(as ? [] : [back]), ...(dated ? [byDay(list), byDay(back)] : [])]);
  // One break in the bank's own order is a missing piece. Putting the pieces the other way round would hide it.
  return best[0] > 1 && dated ? fewest([best[1], byBalance(byDay(best[1]))])[1] : best[1];
}
function fromBalances(rows) {
  const statements = [], gaps = [];
  for (const list of groupBy(rows.filter((r) => !r.status && !r.isFee), key).values()) {
    const { account, ccy } = list[0], sum = list.reduce((a, r) => a + total(r), 0), days = list.map((r) => r.date).filter((d) => DATE.test(d)).sort();
    const s = { account, ccy, open: null, close: null, sum, sig: list.length > 1 ? list.map((r) => [r.date, r.cent, r.name, r.text].join('~')).join('|') : '', from: days[0] || '', to: days.at(-1) || '', end: days.at(-1) || '' };
    if (list.every((r) => r.balance !== null)) {
      const l = inOrder(list), bad = breaks(l);
      if (bad.length > Math.max(1, list.length / 2)) s.loose = true;
      else { s.open = before(l[0]); s.close = l.at(-1).balance; s.sum = s.close - s.open; for (const [a, b, cent] of bad) gaps.push({ account, ccy, from: a.date, to: b.date, cent, rows: [a, b] }); }
    }
    statements.push(s);
  }
  return { statements, gaps };
}
function read(input) {
  const text = decode(input);
  for (const [format, f] of [['camt', camtRows], ['mt940', mt940Rows]]) { let r; try { r = f(text); } catch { continue; } return { format, gaps: [], named: true, ...r }; }
  const c = csvTable(text); return { format: 'csv', version: 'CSV', cut: false, ...c, ...fromBalances(c.rows) };
}
/** The closing balance of one statement is the opening balance of the next. Statements of one day can be listed in either order. */
function chain(list) {
  const known = list.filter((s) => s.open !== null && s.close !== null), sort = (l) => l.sort((a, b) => (a.end < b.end ? -1 : a.end > b.end ? 1 : 0));
  const jumps = (l) => l.slice(1).flatMap((s, i) => (l[i].close === s.open ? [] : [{ account: s.account, ccy: s.ccy, from: l[i].to, to: s.from, cent: s.open - l[i].close, rows: [] }]));
  const one = jumps(sort([...known])), two = jumps(sort([...known].reverse())); return two.length < one.length ? two : one;
}
const ODD = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]|\u00c3[\u0080-\u00bf\u0192\u201a-\u2030\u0152\u0153\u0160\u0161\u0178\u017d\u017e]|\u00e2\u201a\u00ac|\u00e2\u20ac/;

/**
 * files: [[name, text or bytes], ...] -> {formats, versions, count, from, to, accounts, rows, findings}.
 * accounts: [{account, ccy, count, in, out, open, close, balance: 'ok' | 'off' | 'none'}]; findings: [{code, level: 'bad' | 'look' | 'info', rows, ...}], worst first.
 * Throws 'columns' (with .file) when a file is not a bank file we can read.
 */
export function checkBankFiles(files) {
  const parts = files.map(([name, data]) => { try { return { name, ...read(data) }; } catch (e) { e.file = name; throw e; } });
  const rows = parts.flatMap((p) => p.rows.map((r) => ({ ...r, file: p.name, line: r.line ?? null }))), booked = rows.filter((r) => r.status !== 'pending'), findings = [];
  const add = (code, level, list, more = {}) => { if (list.length) findings.push({ code, level, rows: list.filter((x) => x?.cent !== undefined && x.nr), n: list.length, ...more }); };
  add('cut', 'bad', parts.filter((p) => p.cut), { files: parts.filter((p) => p.cut).map((p) => p.name) });
  for (const p of parts) add('unread', 'bad', p.unread || [], { file: p.name, lines: p.unread, format: p.format });
  // The same statement in two files (or twice in one) would book every payment twice.
  const all = parts.flatMap((p) => p.statements.map((s) => ({ ...s, csv: p.format === 'csv' }))), seen = new Map(), statements = [];
  for (const s of all) { const k = s.open === null && s.sig ? key(s) + s.sig : s.open === null || (!s.sum && s.open === s.close) ? Symbol('one') : [s.account, s.ccy, s.open, s.close, s.sum, s.from, s.to].join('|'); if (seen.has(k)) seen.get(k).again = (seen.get(k).again || 1) + 1; else { seen.set(k, s); statements.push(s); } }
  const twice = statements.filter((s) => s.again); add('twice', 'bad', twice, { statements: twice });
  const off = statements.filter((s) => s.open !== null && s.close !== null && s.sum !== null && s.open + s.sum !== s.close); add('balance', 'bad', off, { statements: off.map((s) => ({ ...s, diff: s.close - s.open - s.sum })) });
  // Exactly the same booking twice. A different bank reference proves that they are two payments.
  const same = twice.length ? [] : [...groupBy(booked.filter((r) => !r.isFee && r.cent), (r) => [key(r), r.date, r.cent, r.name, r.iban, r.text, r.ref, r.bank || '', r.balance ?? ''].join('|')).values()].filter((l) => l.length > 1), when = (r) => r.date || r.value;
  // A statement that opens too low or too high overlaps the one before when a booking on those days is in both, also with other words but for exactly the difference. Otherwise something is missing.
  const both = same.filter((l) => new Set(l.map((r) => r.file)).size > 1), days2 = groupBy(same, (l) => key(l[0])), like = new Set([...groupBy(booked, (r) => `${key(r)}|${r.cent}|${when(r)}`)].filter(([, l]) => new Set(l.map((r) => r.file)).size > 1).map(([k]) => k));
  const jumps = [...groupBy(statements, key).values()].flatMap(chain), early = (g) => g.from && g.to && g.to <= g.from && ((days2.get(key(g)) || []).some((l) => when(l[0]) >= g.to && when(l[0]) <= g.from) || like.has(`${key(g)}|${-g.cent}|${g.to}`) || like.has(`${key(g)}|${-g.cent}|${g.from}`));
  const over = jumps.filter(early), gaps = [...parts.flatMap((p) => p.gaps), ...jumps.filter((g) => !early(g)).map((g) => (g.to && g.to < g.from ? { ...g, from: g.to, to: g.from } : g))];
  // Equal bookings in two files can also be two payments, or the same costs on two accounts. It is an overlap when nearly every booking that one of the files holds on the days they share has its date and amount in the other file too; one of them may have other words by now. Balances that follow each other prove the opposite, unless the bookings cancel out.
  const own = groupBy(booked.filter((r) => !r.isFee && r.cent && DATE.test(when(r))), key), blind = new Set(statements.filter((s) => s.open === null).map(key)); // a booking of 0.00 proves nothing
  const covers = ([k, groups]) => {
    const per = groupBy(own.get(k) || [], (r) => r.file), sound = !blind.has(k), pairs = new Map();
    for (const l of groups) { const f = [...new Set(l.map((r) => r.file))]; for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) pairs.set(`${f[i]}\u0000${f[j]}`, [f[i], f[j]]); }
    return [...pairs.values()].some(([a, b]) => {
      const x = per.get(a), y = per.get(b); if (!x || !y) return false;
      const edge = (z) => z.reduce(([p, q], r) => [when(r) < p ? when(r) : p, when(r) > q ? when(r) : q], ['9', '']), [p1, q1] = edge(x), [p2, q2] = edge(y), from = p1 > p2 ? p1 : p2, to = q1 < q2 ? q1 : q2;
      const [s1, s2] = [x, y].map((z) => groupBy(z.filter((r) => when(r) >= from && when(r) <= to), (r) => `${when(r)}|${r.cent}`)), size = (m) => [...m.values()].reduce((n, g) => n + g.length, 0);
      const shared = [...s1].flatMap(([d, g]) => g.slice(0, s2.get(d)?.length || 0)); return shared.length >= .9 * Math.min(size(s1), size(s2)) && !(sound && shared.reduce((n, r) => n + r.cent, 0));
    });
  };
  if (gaps.length) findings.push({ code: 'gap', level: 'bad', rows: gaps.flatMap((g) => g.rows), n: gaps.length, gaps });
  const loose = statements.filter((s) => s.loose); add('column', 'look', loose);
  add('nodate', 'bad', booked.filter((r) => !DATE.test(r.date || r.value)));
  const per = groupBy(statements, (s) => s.account), wrong = new Set([...off, ...gaps, ...over, ...loose].map(key));
  const accounts = [...groupBy(rows, key).values()].map((l) => {
    const st = (per.get(l[0].account) || []).filter((s) => (s.ccy || l[0].ccy) === l[0].ccy), b = l.filter((r) => r.status !== 'pending'), days = b.map((r) => r.date || r.value).filter((d) => DATE.test(d)).sort(), known = st.filter((s) => s.open !== null && s.close !== null && s.sum !== null).sort((x, y) => (x.end < y.end ? -1 : x.end > y.end ? 1 : 0));
    const bad = wrong.has(key(l[0])), sum = (f) => b.filter(f).reduce((a, r) => a + r.cent, 0);
    return { account: l[0].account, ccy: l[0].ccy, count: b.filter((r) => !r.isFee).length, in: sum((r) => r.cent > 0), out: sum((r) => r.cent < 0), from: days[0] || '', to: days.at(-1) || '', open: known[0]?.open ?? null, close: known.at(-1)?.close ?? null, balance: bad ? 'off' : known.length && known.length === st.length ? 'ok' : 'none' };
  });
  if (accounts.length > 1) findings.push({ code: 'accounts', level: 'look', rows: [], n: accounts.length });
  const lap = !twice.length && (over.length || [...groupBy(both, (l) => key(l[0]))].some(covers)); if (lap) findings.push({ code: 'overlap', level: 'bad', rows: both.map((l) => l[0]), n: both.length || over.length, gaps: over });
  add('double', 'look', (lap ? same.filter((l) => !both.includes(l)) : same).flat());
  const named = new Set(parts.filter((p) => p.named).map((p) => p.name)), real = booked.filter((r) => named.has(r.file) && !r.isFee);
  add('nodesc', 'look', real.filter((r) => !r.text || r.empty));
  add('chars', 'look', booked.filter((r) => ODD.test([r.name, r.text, r.ref].join(' '))));
  add('pending', 'info', rows.filter((r) => r.status === 'pending'));
  add('reversal', 'info', rows.filter((r) => r.status === 'reversal'));
  const days = booked.map((r) => r.date || r.value).filter((d) => DATE.test(d)).sort(), rank = { bad: 0, look: 1, info: 2 }; findings.sort((a, b) => rank[a.level] - rank[b.level]);
  return { formats: [...new Set(parts.map((p) => p.format))], versions: [...new Set(parts.map((p) => p.version).filter(Boolean))], count: booked.filter((r) => !r.isFee).length, from: days[0] || '', to: days.at(-1) || '', accounts, rows, findings, noname: real.filter((r) => !r.name).length };
}

const LAND = /^[A-Z]{2}\d\d/;
/** Will this program take the file? -> {ok: true | false | null (cannot tell), reasons: [code...], make: 'csv' | 'split' | null, not: [accounts it refuses, also in a file of their own]}. Nothing is made from a file that is cut off or has bookings in it twice. The codes are explained in the page and in the tool. */
export function checkFor(report, id) {
  const p = PROGRAMS[id], has = (c) => report.findings.some((f) => f.code === c), reasons = [], csv = p.takes.includes('csv'), native = report.formats.every((f) => p.takes.includes(f));
  if (!native) reasons.push(id === 'erpnext' && report.formats.includes('mt940') ? 'erp15' : 'format');
  else if (report.formats.includes('csv')) reasons.push('columns');
  if (p.camt && report.versions.some((v) => /camt\./.test(v) && !p.camt.some((k) => v.includes(`camt.${k}`)))) reasons.push(p.camt.length > 1 ? 'no054' : 'only053');
  // Rules about one account. With several accounts in the file, the others can still go in after splitting.
  const mt = report.formats.includes('mt940'), RULE = { nlbank: (a) => p.nl && mt && LAND.test(a.account) && !a.account.startsWith('NL'), ccy: (a) => a.ccy !== 'EUR' && (id === 'snelstart' || (id === 'moneybird' && mt)), rabo: (a) => id === 'snelstart' && mt && /^NL\d\dRABO/.test(a.account) };
  const not = report.accounts.filter((a) => Object.values(RULE).some((f) => f(a))); for (const [c, f] of Object.entries(RULE)) if (report.accounts.some(f)) reasons.push(c);
  if (p.nl && mt && report.accounts.some((a) => !LAND.test(a.account))) reasons.push('nlmaybe'); if (p.takes.includes('mt940') && report.versions.includes('MT942')) reasons.push('mt942'); // no IBAN in the file, so the country of the bank is not in there
  if (p.one && report.accounts.length > 1) reasons.push('one');
  if (id === 'lexware' && (has('nodesc') || report.noname)) reasons.push('empty');
  if (id === 'manager' && report.rows.some((r) => r.empty)) reasons.push('oldmanager');
  if (p.rows && report.accounts.some((a) => a.count > p.rows)) reasons.push('rows');
  if (p.days && report.from && (Date.parse(report.to) - Date.parse(report.from)) / 864e5 > p.days) reasons.push('long');
  const bad = report.findings.some((f) => f.level === 'bad'), refused = reasons.some((r) => ['format', 'only053', 'no054'].includes(r)) || not.length === report.accounts.length;
  return { ok: !bad && reasons.length && reasons.every((r) => ['columns', 'nlmaybe', 'mt942'].includes(r)) ? null : !reasons.length && !bad, reasons, make: ['cut', 'twice', 'overlap'].some(has) ? null : csv ? 'csv' : new Set(report.accounts.map((a) => a.account)).size > 1 && !refused ? 'split' : null, not: not.map((a) => a.account) };
}

/** An account in a file name: only when it looks like an account number, so a name or a sentence in that column never ends up there. */
export const isAccount = (a) => { const s = cleanIban(a).replace(/\//g, ''), n = s.replace(/\D/g, '').length; return s.length <= 34 && /^[A-Z]{0,2}\d[A-Z0-9]*$/.test(s) && n >= 6 && n * 2 >= s.length - 8; };
const inName = (a) => (isAccount(a) ? cleanIban(a).replace(/[^A-Z0-9]/g, '') : 'account');
/** Two files with the same name get a number, so nothing is lost when they are saved. */
export const unique = (files) => { const n = new Map(); return files.map((f) => { const k = (n.get(f.name) || 0) + 1; n.set(f.name, k); return k > 1 ? { ...f, name: f.name.replace(/(\.\w+)$/, `_${k}$1`) } : f; }); };
const eu = (d) => d.split('-').reverse(), amount = (c) => (c / 100).toFixed(2), uniq = (...l) => l.filter((x, i) => x && !l.slice(0, i).some((y) => y && y.includes(x))).join(' ');
const LAYOUT = {
  odoo: { head: ['Date', 'Label', 'Partner Name', 'Bank Account Number', 'Amount'], row: (r) => [r.day, r.label, r.name, r.iban, amount(r.cent)] },
  erpnext: { head: ['Date', 'Deposit', 'Withdrawal', 'Description', 'Reference Number', 'Bank Account', 'Currency'], row: (r) => [r.day, r.cent > 0 ? amount(r.cent) : '', r.cent < 0 ? amount(-r.cent) : '', r.full, r.ref, r.account, r.ccy] },
  manager: { head: ['Date', 'Description', 'Reference', 'Amount'], row: (r) => [r.day, r.full, r.ref, amount(r.cent)] },
  quickbooks: { head: ['Date', 'Description', 'Amount'], row: (r) => [eu(r.day).join('/'), r.full, amount(r.cent)] },
  xero: { head: ['Date', 'Amount', 'Payee', 'Description', 'Reference'], row: (r) => [eu(r.day).join('/'), amount(r.cent), r.name, r.label, r.ref] },
  lexware: { sep: ';', head: ['Buchungsdatum', 'Auftraggeber/Empfänger', 'Verwendungszweck', 'Betrag'], row: (r) => [eu(r.day).join('.'), r.name || 'Unbekannt', r.label, amount(r.cent).replace('.', ',')], none: 'Ohne Verwendungszweck' },
};
// A cell that starts with = + - @ would run as a formula when somebody opens the file in Excel. A space in front keeps it text and importers trim it.
// The same after ; and , inside a text, also with quotes or spaces in between: Excel splits there when the computer uses the other separator.
const cell = (v, sep) => { const s = String(v ?? '').replace(/[\r\n\t]+/g, ' ').replace(/^(?=[=+@]|-(?!\d+[.,]\d\d$))|(?=[=+@-])(?<=[;,][\s"']*)/g, ' '); return s.includes(sep) || /["]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** One CSV per account and currency in the columns of that program: [{name, text, rows}]. perFile splits further; limits of the program itself always count. Not booked and 0.00 rows stay out. */
export function makeCsv(report, id, { perFile = 0 } = {}) {
  const l = LAYOUT[id], p = PROGRAMS[id], sep = l.sep || ',', max = Math.min(perFile || Infinity, p.rows || Infinity), size = (s) => new TextEncoder().encode(s).length, files = [];
  for (const list of groupBy(report.rows.filter((r) => r.cent && r.status !== 'pending' && /^\d{4}-/.test(r.date || r.value)), key).values()) {
    const chunks = [[]]; let bytes = 0;
    for (const r of list) {
      const label = uniq(r.text, r.ref) || l.none || r.name || 'No description', line = l.row({ ...r, day: r.date || r.value, label, full: [r.name, uniq(r.text, r.ref)].filter(Boolean).join(' - ') || 'No description' }).map((v) => cell(v, sep)).join(sep), n = size(line) + 2;
      if (chunks.at(-1).length >= max || (p.bytes && bytes + n > p.bytes)) { chunks.push([]); bytes = 0; } chunks.at(-1).push(line); bytes += n;
    }
    chunks.forEach((c, i) => files.push({ name: `${id}-${[list[0].account ? inName(list[0].account) : 'bank', list[0].ccy.replace(/[^A-Z]/g, ''), ...(chunks.length > 1 ? [String(i + 1).padStart(2, '0')] : [])].join('-')}.csv`, rows: c.length, text: [l.head.join(sep), ...c].join('\r\n') + '\r\n' }));
  }
  return unique(files);
}

/** One CAMT or MT940 file with several accounts -> one file per account, with the bank's own lines unchanged: [{account, name, text}]. */
export function splitByAccount(input) {
  const text = decode(input), out = new Map(), put = (a, s) => out.set(a, (out.get(a) || '') + s);
  if (/<(?:[\w-]+:)?BkToCstmr/.test(text)) {
    const ends = [...text.matchAll(/<(\/?)((?:[\w-]+:)?(?:Stmt|Rpt|Ntfctn))>\s*/g)]; if (!ends.length || !ends.at(-1)[1]) return []; // cut off
    // Every opening tag with the first closing tag of the same name. An opening tag without one is skipped at once, so a crafted file does not keep this busy.
    const last = new Map(ends.map((e, i) => (e[1] ? [e[2], i] : ['', -1]))), hits = []; for (let i = 0; i < ends.length; i++) { const [, shut, name] = ends[i]; if (shut || !(last.get(name) > i)) continue; let j = i + 1; while (!ends[j][1] || ends[j][2] !== name) j++; hits.push({ index: ends[i].index, 0: text.slice(ends[i].index, ends[j].index + ends[j][0].length) }); i = j; } if (!hits.length) return [];
    const before = text.slice(0, hits[0].index).replace(/^(\ufeff?<\?xml[^>]*encoding=["'])[^"']+/i, '$1UTF-8'), after = text.slice(hits.at(-1).index + hits.at(-1)[0].length);
    for (const h of hits) put(camtRows(`<Document><BkToCstmrStmt>${h[0]}</BkToCstmrStmt></Document>`).accounts[0] || 'bank', h[0]);
    return [...out].map(([account, s]) => ({ account, name: `camt-${inName(account)}.xml`, text: before + s + after }));
  }
  // MT940: a statement runs from :20: to the line with a dash. Some banks write one header above the whole file, others above every statement.
  const lines = text.match(/[^\n]*\n|[^\n]+$/g) || [], top = lines.findIndex((r) => /^\s*:20:/.test(r)); if (top < 0) return [];
  const blocks = []; let head = lines.slice(0, top).join(''), wait = head, now = null;
  for (const r of lines.slice(top)) {
    if (/^\s*:20:/.test(r)) { if (now) blocks.push(now); now = { own: wait, body: r, done: false }; wait = ''; }
    else if (now.done && !/^\s*:\d\d/.test(r)) wait += r;
    else { now.body += r; if (/^-/.test(r)) now.done = true; }
  }
  blocks.push(now); const shared = blocks.length > 1 && blocks.slice(1).every((b) => !b.own.trim()) ? head : '';
  for (const b of blocks) { const a = mt940Rows(b.body + '\n').accounts[0] || 'bank'; put(a, (shared ? (out.has(a) ? '' : shared) : b.own) + b.body.replace(/([^\n])$/, '$1\r\n')); }
  return [...out].map(([account, s]) => ({ account, name: `mt940-${inName(account)}.sta`, text: s }));
}
