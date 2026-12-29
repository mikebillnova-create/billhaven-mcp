// Files made to do harm: no name from inside a file leaves the chosen folder, no reader hangs, one payment never pays two invoices, no formula reaches a spreadsheet.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { deflateSync } from 'node:zlib'; import { zipSync } from 'fflate';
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
test('an invoice number is not found in a date, an amount or a balance', () => {
  const ask = (f, ...refs) => call('match_payments', { file: f, invoices: refs.map(([reference, amount]) => ({ reference, amount })) }).structuredContent.invoices.map((i) => i.status), f = put('dates.csv', 'Date,Name,Description,Amount,Balance\n2026-12-05,A,invoice 2026-0011 Valutadatum: 05-12-2026,50.00,1250.00\n2026-12-06,B,salary,900.00,2150.00\n2026-12-07,C,2026-0012/2026-12-07,70.00,2220.00\n');
  assert.deepEqual(ask(f, ['2026-0011', '50.00'], ['2026-0012', '70.00'], ['2026-12', '500.00'], ['12-2026', '1.00'], ['125000', '2.00']), ['paid', 'paid', 'not_found', 'not_found', 'not_found']);
  assert.deepEqual(ask(put('own.csv', 'Date,Description,Amount\n2026-12-08,invoice 2026-12-05,50.00\n2026-12-09,period 2026-12,60.00\n'), ['2026-12-05', '50.00'], ['2026-12', '60.00']), ['paid', 'paid']);
});
test('files that unpack to a lot, and long lists, do not keep the server busy', () => {
  const t0 = performance.now(), pdf = (n) => Buffer.concat([Buffer.from('%PDF-1.7\n'), ...Array.from({ length: n }, (_, i) => Buffer.concat([Buffer.from(`${i + 1} 0 obj <</Type /EmbeddedFile /Filter /FlateDecode>>\nstream\n`), deflateSync(Buffer.from(`<Invoice>${'<a/>'.repeat(4e6)}</Invoice>`)), Buffer.from('\nendstream endobj\n')]))]);
  assert.ok(call('make_payment_file', { payer_name: 'Me', payer_iban: 'NL20INGB0001234567', save_as: path.join(dir, 'pdf.xml'), invoices: [put('big.pdf', pdf(2))] }).isError);
  assert.ok(call('match_payments', { file: put('spaces.zip', zipSync({ 'a.csv': new Uint8Array(3e7).fill(32) })), invoices: [{ reference: '2026-0011', amount: '1' }] }).isError);
  assert.match(call('match_payments', { file: put('two.zip', zipSync({ 'a.csv': new Uint8Array(3.1e7), 'b.csv': new Uint8Array(3.1e7) })), invoices: [{ reference: '2026-0011', amount: '1' }] }).content[0].text, /60 MB/);
  const many = call('check_bank_file', { files: [put('many.csv', `Date,Account,Description,Amount\n${Array.from({ length: 10000 }, (_, i) => `2026-12-01,${1000000 + i},x,1.00`).join('\n')}\n`)] }).structuredContent; assert.deepEqual([many.bookings, many.number_of_accounts, many.accounts.length], [10000, 10000, 100]);
  assert.ok(call('match_payments', { file: put('same.csv', `Date,Description,Amount\n${'2026-12-01,2026-0011,1.00\n'.repeat(999)}`), invoices: Array.from({ length: 1000 }, () => ({ reference: '2026-0011', amount: '1' })) }).structuredContent.check === 1000);
  const box = path.join(dir, 'split'); fs.mkdirSync(box); call('check_bank_file', { files: [put('tags.xml', `<Document xmlns="camt.053.001.02"><BkToCstmrStmt>${'<a:Stmt>'.repeat(32000)}<Stmt></Stmt></BkToCstmrStmt></Document>`)], program: 'moneybird', save_in: box });
  assert.ok(performance.now() - t0 < 40000);
});
test('an invoice number with a date in it is still found, and small crafted files are quick', () => {
  const st = (d, a, ref, amount) => call('match_payments', { file: put('r.csv', `Date,Description,Amount\n2026-12-20,${d},${a}\n`), invoices: [{ reference: ref, amount }] }).structuredContent.invoices[0].status;
  assert.deepEqual([st('INV/2026/12/15', '50.00', 'INV/2026/12/15', '50.00'), st('RE-15.12.2026', '50.00', 'RE 15.12.2026', '50.00'), st('deposit 125.00 EUR', '125.00', '12500', '125.00')], ['paid', 'paid', 'check']);
  const t0 = performance.now(); for (const [n, d] of [['w.csv', `Amount${',name'.repeat(8000)}\n${'1\n'.repeat(500)}`], ['d.csv', `Date,Amount\n2026-12-01,5${'-'.repeat(98000)}5\n`], ['s.sta', `:20:1\n:25:NL20INGB0001234567\n:60F:C261201EUR1,00\n:61:261201C1,00NTRFx\n:86:/NAME/x/REMI/a${'/'.repeat(98000)}b\n:62F:C261201EUR2,00\n-\n`]]) call('check_bank_file', { files: [put(n, d)] }); assert.ok(performance.now() - t0 < 8000);
});
