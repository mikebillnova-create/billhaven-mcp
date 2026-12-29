import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { zipSync, strToU8 } from 'fflate';
import * as B from '../src/index.mjs'; import { handle } from '../src/mcp.mjs';
const IBAN = 'NL91ABNA0417164300', RF = 'RF18539007547034', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bh-'));
const file = (n, d) => { const p = path.join(dir, n); fs.writeFileSync(p, d); return p; };
const entry = (amount, way, text) => `<Ntry><Amt Ccy="EUR">${amount}</Amt><CdtDbtInd>${way}</CdtDbtInd><Sts>BOOK</Sts><BookgDt><Dt>2026-12-28</Dt></BookgDt><NtryDtls><TxDtls><RltdPties><Dbtr><Nm>J. Jansen</Nm></Dbtr></RltdPties><RmtInf><Ustrd>${text}</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>`;
const camt = `<Document><BkToCstmrStmt><Stmt><Acct><Id><IBAN>${IBAN}</IBAN></Id></Acct>${entry('28.50', 'CRDT', RF)}${entry('10.00', 'CRDT', 'invoice 2026-0042')}${entry('45.00', 'CRDT', 'no reference')}${entry('9.99', 'DBIT', 'coffee')}</Stmt></BkToCstmrStmt></Document>`;
const mt940 = ':20:X\n:25:NL91ABNA0417164300EUR\n:60F:C261227EUR0,00\n:61:2612281228C50,00NTRFNONREF\n:86:/NAME/J. Jansen/REMI/invoice 7\n:62F:C261228EUR50,00\n-';
const call = (name, args) => handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }).result;

test('payment: checks first, then the exact EPC text', () => {
  assert.equal(B.createPayment({ name: 'Bakery Sun', iban: 'nl91 abna 0417 1643 00', amount: '28.50', reference: '2027-0042' }).payload, `BCD\n002\n1\nSCT\n\nBakery Sun\n${IBAN}\nEUR28.50\n\n\n2027-0042`);
  assert.equal(B.createPayment({ name: 'x', iban: IBAN, amount: 28.5 }).cent, 2850);
  for (const [bad, why] of [[{ iban: 'NL91ABNA0417164301' }, /typing mistake/], [{ iban: 'US12345678901234' }, /SEPA/], [{ amount: '0' }, /Amount/], [{ name: ' ' }, /Name/]]) assert.throws(() => B.createPayment({ name: 'x', iban: IBAN, amount: '1', ...bad }), why);
});
test('payment: open amount only on purpose, BIC only where the standard asks for it', () => {
  assert.equal(B.createPayment({ name: 'Animal Shelter', iban: IBAN, amount: null, reference: 'Donation' }).payload, `BCD\n002\n1\nSCT\n\nAnimal Shelter\n${IBAN}\n\n\n\nDonation`);
  assert.throws(() => B.createPayment({ name: 'x', iban: IBAN }), /Amount/); assert.throws(() => B.createPayment({ name: 'x', iban: IBAN, amount: '' }), /Amount/);
  const CH = 'CH9300762011623852957', p = B.createPayment({ name: 'x', iban: CH, amount: '5', bic: 'posochbe xxx' }); assert.equal(p.payload.split('\n')[4], 'POSOCHBEXXX'); assert.equal(B.parseEpc(p.payload).bic, 'POSOCHBEXXX');
  assert.throws(() => B.createPayment({ name: 'x', iban: CH, amount: '5' }), /CH need the BIC/); assert.throws(() => B.createPayment({ name: 'x', iban: IBAN, amount: '5', bic: 'ABNA' }), /not a BIC/);
  assert.match(call('create_payment_qr', { name: 'x', iban: IBAN }).content[0].text, /Amount is missing/); assert.match(call('create_payment_qr', { name: 'x', iban: IBAN, amount: '0', open_amount: true }).content[0].text, /Amount must/);
  const o = call('create_payment_qr', { name: 'x', iban: IBAN, open_amount: true }).structuredContent; assert.equal(o.amount, null); assert.ok(!o.share_as_bill_link && /No amount/.test(o.note)); assert.equal(call('check_payment', { qr_text: o.qr_text }).structuredContent.qr.amount, null);
});
test('bank files: zip, CAMT, MT940 and CSV give the same kind of answer', () => {
  const zip = zipSync({ 'a.xml': strToU8(camt), 'b.sta': strToU8(mt940), 'readme.pdf': strToU8('x') });
  assert.deepEqual([B.readBankFile(zip).count, B.readBankFile(zip).credits.length], [5, 4]);
  assert.deepEqual(B.statementRows(mt940).rows.map((r) => [r.date, r.cent, r.name, r.text]), [['2026-12-28', 5000, 'J. Jansen', 'invoice 7']]);
  assert.equal(B.readBankFile('Date;Amount;Description\n2026-12-28;-3,00;a\n2026-12-28;4,00;b').credits[0].cent, 400);
  assert.throws(() => B.readBankFile('hello world'), /columns/);
});
test('MCP, both protocol generations', () => {
  const old = handle({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18' } }).result; assert.equal(old.protocolVersion, '2025-06-18');
  assert.equal(handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  const meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} };
  const d = handle({ jsonrpc: '2.0', id: 'a', method: 'server/discover', params: { _meta: meta } }).result; assert.ok(d.supportedVersions.includes('2026-07-28') && d.resultType === 'complete');
  const l = handle({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: { _meta: meta } }).result; assert.equal(l.tools.length, 8); assert.ok(l.ttlMs && l.cacheScope === 'public' && l.resultType === 'complete'); assert.ok(l.tools.every((t) => !t.run && t.annotations.readOnlyHint === !['make_payment_file', 'check_bank_file'].includes(t.name)));
  assert.equal(handle({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: { _meta: { ...meta, 'io.modelcontextprotocol/protocolVersion': '1900-01-01' } } }).error.code, -32022);
  assert.equal(handle({ jsonrpc: '2.0', id: 4, method: 'nope' }).error.code, -32601);
});
test('tools: QR with image and links, check, reference', () => {
  const q = call('create_payment_qr', { name: 'Bäckerei & Söhne', iban: IBAN, amount: '28.50', reference: 'R 1' }); assert.equal(q.content[0].type, 'image');
  const u = new URL(q.structuredContent.print_or_download); assert.equal(new URLSearchParams(u.hash.slice(1)).get('name'), 'Bäckerei & Söhne'); assert.ok(!u.hash.includes('+'));
  assert.match(call('create_payment_qr', { name: 'x', iban: 'NL00AB', amount: '1' }).content[0].text, /wrong length/);
  const c = call('check_payment', { qr_text: q.structuredContent.qr_text, reference: RF }).structuredContent; assert.equal(c.qr.result, 'ok'); assert.equal(c.reference.valid_rf, true);
  assert.match(call('check_payment', { qr_text: 'https://example.com/pay' }).structuredContent.qr.note, /website/);
  assert.ok(B.validRf(call('create_reference', { invoice_number: '2027-0042' }).structuredContent.reference)); assert.ok(B.validRf(call('create_reference', {}).structuredContent.reference));
});
test('tools: matching returns only the matches, and only bank files are opened', () => {
  const f = file('bank.xml', camt), m = call('match_payments', { file: f, invoices: [{ reference: RF, amount: '28.50' }, { reference: '2026-0042', amount: '20' }, { reference: '2026-0099', amount: '45' }, { reference: '2026-0100', amount: '1' }] }).structuredContent;
  assert.deepEqual(m.invoices.map((i) => i.status), ['paid', 'check', 'check', 'not_found']); assert.ok(!JSON.stringify(m).includes('Jansen') && !JSON.stringify(m).includes('coffee'));
  assert.match(call('match_payments', { file: f, invoices: [] }).content[0].text, /1 to 1000/); assert.equal(call('read_bank_statement', { file: f, offset: -5, limit: 1e9 }).structuredContent.offset, 0);
  const s = call('read_bank_statement', { file: f, direction: 'in', limit: 1 }).structuredContent; assert.deepEqual([s.bookings, s.selected, s.rows.length, s.totals.EUR.in, s.totals.EUR.out], [4, 3, 1, '83.50', '-9.99']);
  for (const [p, why] of [[file('id_rsa', 'secret'), /Not a bank file/], [path.join(dir, 'no.xml'), /not found/], [file('note.txt', 'hello'), /No column/]]) { const r = call('read_bank_statement', { file: p }); assert.ok(r.isError); assert.match(r.content[0].text, why); }
  fs.symlinkSync(path.join(dir, 'id_rsa'), path.join(dir, 'link.xml')); assert.match(call('read_bank_statement', { file: path.join(dir, 'link.xml') }).content[0].text, /Not a bank file/);
});
test('process: one JSON line per answer on stdout, nothing for a notification', async () => {
  const p = spawn(process.execPath, ['src/mcp.mjs'], { cwd: new URL('..', import.meta.url) }); let out = ''; p.stdout.on('data', (d) => { out += d; });
  p.stdin.write('{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25"}}\n{"jsonrpc":"2.0","method":"notifications/initialized"}\nnot json\n{"jsonrpc":"2.0","id":2,"method":"tools/list"}\n'); p.stdin.end(); await new Promise((r) => p.on('close', r));
  assert.deepEqual(out.trim().split('\n').map((l) => JSON.parse(l).id), [1, null, 2]);
});
test('match: a piece of a date, a time or an amount is not an invoice number, and the number itself is found next to them', () => {
  const status = (ref, text) => B.match([{ id: 1, ref, cent: 12500 }], [{ cent: 12500, text, date: '2026-12-08' }])[0]?.status;
  for (const [ref, ...texts] of [['12-2026', '05.12.2026', 'dd.05-12-2026', '05.12.2026,rent', '01.12.2026-31.12.2026', '05 12 2026', '05/12/2026 10:04'], ['2026-12', '2026-12-05', '2026-12-01-2026-12-31', '2026-12-05T10:04:21'], ['2026.01', 'order 2026-01-15', 'total 2,026.01'], ['12500', 'EUR125.00', '125.00USD', '125,00'], ['100421', '05.12.2026 10:04:21'], ['2026-125', '31.12.2026 125,00']]) for (const t of texts) assert.equal(status(ref, t), 'maybe', `${ref} in ${t}`);
  for (const [ref, ...texts] of [['2026-12', 'invoice 2026-12 of 05-12-2026', '2026-12-05 invoice 2026/12'], ['2026.01', 'invoice 2026.01, 125,00 EUR'], ['12500', 'invoice 12500, 125,00'], ['20260042', 'invoice 20260042,43', '20260042,20260043'], ['2026-12-05', 'invoice 2026-12-05'], ['2027-0042', '2027-0042-2']]) for (const t of texts) assert.equal(status(ref, t), 'paid', `${ref} in ${t}`);
});
test('csv: the currency is read from the heading or from above the table, and Lastschrift is money out', () => {
  const read = (t) => B.csvTable(t).rows.map((r) => [r.cent, r.ccy]);
  assert.deepEqual(read('Konto:;CH9300762011623852957\nWährung:;CHF\nDatum;Avisierungstext;Gutschrift in CHF;Lastschrift in CHF\n01.12.2026;A;1\'250.00;\n02.12.2026;B;;-20.50\n'), [[125000, 'CHF'], [-2050, 'CHF']]);
  assert.deepEqual([read('Currency: USD\nDate,Description,Amount\n2026-12-01,a,5.00\n'), read('Date,Description,Amount (GBP)\n2026-12-01,a,5.00\n'), read('Date,Description,Amount\n2026-12-01,paid 5 USD,5.00\n'), read('Datum;Betrag (EUR);Verwendungszweck\n01.12.2026;5,00;USD\n')], [[[500, 'USD']], [[500, 'GBP']], [[500, 'EUR']], [[500, 'EUR']]]);
  assert.equal(B.csvRows('Datum;Text;Gutschrift in CHF;Lastschrift in CHF\n01.12.2026;RE 2026-0042;125.00;\n').length, 0);
});
