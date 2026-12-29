import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { strToU8, zipSync } from 'fflate';
import { handle } from '../src/mcp.mjs';
const A = 'NL02RABO0123456789', B = 'NL20INGB0001234567', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bh-bank-')), put = (n, d) => { const p = path.join(dir, n); fs.writeFileSync(p, d); return p; }, box = (n) => { const p = path.join(dir, n); fs.mkdirSync(p); return p; };
const call = (args, name = 'check_bank_file') => handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }).result, say = (args) => { const r = call(args); assert.ok(r.isError); return r.content[0].text; };
const bal = (code, n, day) => `<Bal><Tp><CdOrPrtry><Cd>${code}</Cd></CdOrPrtry></Tp><Amt Ccy="EUR">${n.toFixed(2)}</Amt><CdtDbtInd>CRDT</CdtDbtInd><Dt><Dt>${day}</Dt></Dt></Bal>`;
const entry = (day, n, name, words) => `<Ntry><Amt Ccy="EUR">${Math.abs(n).toFixed(2)}</Amt><CdtDbtInd>${n < 0 ? 'DBIT' : 'CRDT'}</CdtDbtInd><Sts><Cd>BOOK</Cd></Sts><BookgDt><Dt>${day}</Dt></BookgDt><NtryDtls><TxDtls><RltdPties><${n < 0 ? 'Cdtr' : 'Dbtr'}><Pty><Nm>${name}</Nm></Pty></${n < 0 ? 'Cdtr' : 'Dbtr'}></RltdPties><RmtInf><Ustrd>${words}</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>`;
const stmt = (iban, open, close, day, ...e) => `<Stmt><Acct><Id><IBAN>${iban}</IBAN></Id><Ccy>EUR</Ccy></Acct>${bal('OPBD', open, day)}${bal('CLBD', close, day)}${e.join('')}</Stmt>`;
const camt = (...s) => `<?xml version="1.0" encoding="UTF-8"?>\n<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08"><BkToCstmrStmt>${s.join('\n')}</BkToCstmrStmt></Document>`;
const good = put('good.xml', camt(stmt(A, 100, 178.5, '2026-12-28', entry('2026-12-28', 98.5, 'Secret Customer', 'invoice 1'), entry('2026-12-28', -20, 'Printer', 'F-7'))));

test('bank check: a sound file adds up, and no name or description comes back', () => {
  const r = call({ files: [good] }), s = r.structuredContent; assert.deepEqual([s.verdict, s.bookings, s.problems.length, s.accounts[0].opening, s.accounts[0].closing, s.accounts[0].in, s.accounts[0].out], ['balances add up', 2, 0, '100.00', '178.50', '98.50', '-20.00']);
  assert.doesNotMatch(r.content[0].text, /Secret|Printer|invoice 1|F-7/); assert.equal(s.file_format, 'camt.053.001.08');
  const z = put('bank.zip', zipSync({ 'a.xml': strToU8(fs.readFileSync(good, 'utf8')) })); assert.equal(call({ files: [z] }).structuredContent.bookings, 2);
});
test('bank check: missing booking, missing days, the same statement twice and an equal booking are found', () => {
  const off = call({ files: [put('off.xml', camt(stmt(A, 100, 150, '2026-12-28', entry('2026-12-28', 40, 'X', 'one'))))] }).structuredContent; assert.equal(off.verdict, 'fix first'); assert.equal(off.problems[0].statements[0].difference, '10.00'); assert.equal(off.accounts[0].balance, 'does not add up');
  const gap = call({ files: [good, put('later.xml', camt(stmt(A, 200, 210, '2026-12-30', entry('2026-12-30', 10, 'Y', 'two'))))] }).structuredContent; assert.match(gap.problems[0].problem, /a piece is missing/); assert.deepEqual([gap.problems[0].gaps[0].from, gap.problems[0].gaps[0].to, gap.problems[0].gaps[0].amount], ['2026-12-28', '2026-12-30', '21.50']);
  const twice = call({ files: [good, put('copy.xml', fs.readFileSync(good))] }).structuredContent; assert.match(twice.problems[0].problem, /twice/); assert.equal(twice.problems[0].level, 'fix first');
  const same = call({ files: [put('same.xml', camt(stmt(A, 0, 10, '2026-12-28', entry('2026-12-28', 5, 'Bakery', 'card'), entry('2026-12-28', 5, 'Bakery', 'card'))))] }), p = same.structuredContent.problems[0]; assert.deepEqual([p.level, p.count, p.examples[1].booking, p.examples[1].amount], ['check', 2, 2, '5.00']); assert.doesNotMatch(same.content[0].text, /Bakery/);
});
test('bank check: says if a program takes the file, writes what fits and never replaces a file', () => {
  const two = put('two.xml', camt(stmt(A, 100, 110, '2026-12-28', entry('2026-12-28', 10, 'Ana', '=HYPERLINK("x")')), stmt(B, 5, 3, '2026-12-28', entry('2026-12-28', -2, 'Bo', 'tea')))), out = box('out'), r = call({ files: [two], program: 'xero', save_in: out }).structuredContent;
  assert.equal(r.program.takes_this_file, false); assert.match(r.program.why.join(), /Xero does not take this format/); assert.match(r.program.source, /^https:/); assert.deepEqual(r.written.map((x) => [path.basename(x.file), x.rows]), [[`xero-${A}-EUR.csv`, 1], [`xero-${B}-EUR.csv`, 1]]);
  const csv = fs.readFileSync(r.written[0].file, 'utf8'); assert.match(csv, /^Date,Amount,Payee,Description,Reference\r\n28\/12\/2026,10\.00,Ana," =HYPERLINK/); if (process.platform !== 'win32') assert.equal(fs.statSync(r.written[0].file).mode & 0o777, 0o600);
  assert.match(say({ files: [two], program: 'xero', save_in: out }), /already exists/); assert.equal(fs.readFileSync(r.written[0].file, 'utf8'), csv);
  const split = call({ files: [two], program: 'moneybird', save_in: box('split') }).structuredContent; assert.equal(split.written.length, 2); assert.equal(call({ files: split.written.map((x) => x.file) }).structuredContent.verdict, 'balances add up'); assert.match(say({ files: [good], program: 'moneybird', save_in: out }), /takes this file as it is/);
  assert.match(say({ files: [good], save_in: out }), /needs program/); assert.match(say({ files: [good], program: 'odoo', save_in: path.join(dir, 'gone') }), /not an existing folder/); assert.match(say({ files: [good], program: 'constructor' }), /must be one of/); assert.match(say({ files: [] }), /1 to 60/);
});
test('bank check: only bank files, with the name of the file that is wrong', () => {
  assert.equal(call({ files: [put('empty.xml', camt())] }).structuredContent.verdict, 'no bookings in this file'); assert.equal(call({ files: [good], program: 'moneybird' }).structuredContent.program.can_write, 'nothing needed: use the file from the bank');
  const rabo = call({ files: [put('neg.sta', `:20:1\r\n:25:${A}\r\n:28C:1\r\n:60F:D261227EUR50,00\r\n:61:261228C20,00NTRFx\r\n:86:t\r\n:62F:D261228EUR30,00\r\n-\r\n`)], program: 'snelstart' }).structuredContent; assert.deepEqual([rabo.accounts[0].opening, rabo.accounts[0].closing, rabo.verdict, rabo.program.can_write], ['-50.00', '-30.00', 'balances add up', 'nothing yet: see why']);
  assert.match(say({ files: [put('secret.pem', 'x')] }), /Not a bank file/); assert.match(say({ files: [good, put('list.csv', 'a,b\n1,2')] }), /list\.csv: No column with amounts/); assert.match(say({ files: [path.join(dir, 'none.xml')] }), /File not found/);
});
test('bank files: Wise fees and PayPal amounts are read as money, and refused payments stay out', () => {
  const wise = put('wise.csv', 'ID,Status,Direction,Finished on,Source fee amount,Source fee currency,Source name,Source amount (after fees),Source currency,Target name,Target amount (after fees),Target currency,Reference\n1,COMPLETED,OUT,2026-12-01 10:00:00,0.50,EUR,Me,99.50,EUR,Ana,99.50,EUR,F-1\n2,CANCELLED,OUT,2026-12-02 10:00:00,0.40,EUR,Me,70.00,EUR,Bo,70.00,EUR,F-2\n');
  const s = call({ file: wise }, 'read_bank_statement').structuredContent, fee = s.rows.filter((r) => r.bank_fee); assert.deepEqual([s.totals.EUR.out, fee.length, fee[0].amount, s.rows[0].name, s.rows.find((r) => r.name === 'Bo').status], ['-100.00', 1, '-0.50', 'Ana', 'pending']); for (const r of s.rows) for (const k of ['all', 'nr', 'line', 'empty', 'isFee', 'fee']) assert.ok(!(k in r), k);
  const run = call({ file: put('run.csv', 'Date,Amount,Description,Balance\n2026-12-01,-10.00,Rent,90.00\n2026-12-02,5.00,Ana,95.00\n') }, 'read_bank_statement').structuredContent; assert.equal(run.rows[0].balance, '90.00');
});
test('bank check: an account number with a path in it cannot write outside the folder', () => {
  const out = box('safe'), f = put('evil.xml', camt(stmt(A, 0, 1, '2026-12-28', entry('2026-12-28', 1, 'x', 'y')), stmt(A, 0, 2, '2026-12-28', entry('2026-12-28', 2, 'x', 'y')).replace(`<IBAN>${A}</IBAN>`, '<Othr><Id>../../evil</Id></Othr>')));
  for (const program of ['xero', 'moneybird']) for (const w of call({ files: [f], program, save_in: out }).structuredContent.written) assert.equal(path.dirname(w.file), out);
  assert.equal(fs.readdirSync(out).length, 4);
});
