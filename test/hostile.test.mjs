// Files made to do harm: no name from inside a file leaves the chosen folder, no reader hangs, one payment never pays two invoices, no formula reaches a spreadsheet.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { handle } from '../src/mcp.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bh-hostile-')), put = (n, d) => { const p = path.join(dir, n); fs.writeFileSync(p, d); return p; }, call = (name, args) => handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }).result;

test('a currency that holds a path does not choose where the file goes', () => {
  const out = path.join(dir, 'out'), other = path.join(dir, 'other'); fs.mkdirSync(out); fs.mkdirSync(other);
  const f = put('wise.csv', 'Direction,Finished on,Source name,Source amount (after fees),Source currency,Target name,Target amount (after fees),Target currency,Reference\nOUT,2026-12-01,Me,10.00,x/../../other/name,You,10.00,EUR,invoice 7\n');
  const r = call('check_bank_file', { files: [f], program: 'xero', save_in: out }); assert.ok(!r.isError, r.content[0].text); assert.deepEqual([fs.readdirSync(out), fs.readdirSync(other)], [['xero-bank-XXX.csv'], []]);
});
test('crafted files are refused quickly by every tool that reads them', () => {
  const n = 60000, t0 = performance.now();
  for (const [name, body] of [['a.xml', '<' + 'a'.repeat(n)], ['b.xml', '<!--'.repeat(n / 4)], ['c.xml', `<Document><BkToCstmrStmt>${'<Stmt>'.repeat(n / 6)}</BkToCstmrStmt></Document>`], ['d.xml', `<Document><BkToCstmrStmt><Stmt>${'<Ntry>'.repeat(n / 6)}</Stmt></BkToCstmrStmt></Document>`], ['e.xml', "<a '\" ".repeat(n / 6)]]) {
    const p = put(name, body); call('match_payments', { file: p, invoices: [{ reference: '2026-0011', amount: '1' }] }); call('read_bank_statement', { file: p }); call('check_bank_file', { files: [p], program: 'moneybird' }); call('make_payment_file', { payer_name: 'Me', payer_iban: 'NL20INGB0001234567', save_as: path.join(dir, name + '.out.xml'), invoices: [p] });
  }
  assert.ok(performance.now() - t0 < 20000);
});
test('one payment that names two invoices does not mark both as paid', () => {
  const file = (t, a) => put(`pay${a}.csv`, `Date,Name,Description,Amount\n2026-12-01,Customer,${t},${a}\n`), ask = (f) => call('match_payments', { file: f, invoices: [{ reference: '2026-0011', amount: '50.00' }, { reference: '2026-0012', amount: '50.00' }] }).structuredContent;
  const once = ask(file('2026-0011 2026-0012', '50.00')); assert.deepEqual([once.paid, once.check, once.invoices[0].received], [0, 2, '50.00']); assert.match(once.invoices[1].why, /more than one invoice/);
  assert.equal(ask(file('2026-0011 2026-0012', '100.00')).paid, 2);
});
test('a formula behind a separator in a description stays text', () => {
  const out = path.join(dir, 'csv'); fs.mkdirSync(out); const r = call('check_bank_file', { files: [put('note.csv', 'Date,Name,Description,Amount\n2026-12-01,Jan,"x;=1+1;y,@z",10.00\n')], program: 'xero', save_in: out }).structuredContent;
  assert.match(fs.readFileSync(r.written[0].file, 'utf8'), /x; =1\+1;y, @z/);
});
