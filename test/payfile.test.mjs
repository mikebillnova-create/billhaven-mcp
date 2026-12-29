import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { deflateSync } from 'node:zlib';
import { handle } from '../src/mcp.mjs'; import { pdfXml } from '../src/invoices.mjs';
const NL = 'NL91ABNA0417164300', OWN = 'DE02120300000000202051', DE = 'DE89370400440532013000', BE = 'BE68539007547034', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bh-pay-')), inbox = path.join(dir, 'inbox'); fs.mkdirSync(inbox);
const call = (args) => handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'make_payment_file', arguments: { payer_name: 'Own Shop', payer_iban: OWN, ...args } } }).result;
const ubl = (nr, name, iban, amount, code = 58, ref = '') => `<Invoice xmlns:cbc="b" xmlns:cac="a"><cbc:ID>${nr}</cbc:ID><cbc:IssueDate>2026-12-20</cbc:IssueDate><cbc:DueDate>2027-01-10</cbc:DueDate><cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode><cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode><cac:AccountingSupplierParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>${name}</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty><cac:PaymentMeans><cbc:PaymentMeansCode>${code}</cbc:PaymentMeansCode><cbc:PaymentID>${ref}</cbc:PaymentID><cac:PayeeFinancialAccount><cbc:ID>${iban}</cbc:ID></cac:PayeeFinancialAccount></cac:PaymentMeans><cac:LegalMonetaryTotal><cbc:TaxInclusiveAmount>${amount}</cbc:TaxInclusiveAmount><cbc:PayableAmount>${amount}</cbc:PayableAmount></cac:LegalMonetaryTotal></Invoice>`;
const pdf = (xml) => { const z = deflateSync(Buffer.from(xml)); return Buffer.concat([Buffer.from(`%PDF-1.7\n1 0 obj\n<</Type/EmbeddedFile/Subtype/text#2Fxml/Filter/FlateDecode/Length ${z.length}>>\nstream\n`), z, Buffer.from('\nendstream\nendobj\n%%EOF')]); };
const put = (n, d) => fs.writeFileSync(path.join(inbox, n), d);
put('a.xml', ubl('RE-1', 'Müller GmbH', DE, '119.00')); put('b.pdf', pdf(ubl('F-7', 'Dubois', BE, '20.00', 30, '+++010/8068/17183+++'))); put('c.xml', ubl('RE-2', 'Strom AG', DE, '80.00', 59)); put('d.pdf', '%PDF-1.7\nplain'); put('own.xml', ubl('MINE-1', 'Own Shop', OWN, '55.00')); put('e.xml', ubl('RE-1', 'Müller GmbH', DE, '119.00')); put('notes.txt', 'x');

test('payment file: a folder of invoices plus a loose payment, what may not be paid stays out, nothing is overwritten', () => {
  const to = path.join(dir, 'pay.xml'), r = call({ save_as: to, invoices: [inbox], payments: [{ name: 'Bakery Sun', iban: NL, amount: '28.50', reference: '2027-0042' }] }), s = r.structuredContent, xml = fs.readFileSync(to, 'utf8');
  assert.deepEqual([s.payments, s.total, s.list.map((x) => x.amount)], [3, '167.50', ['28.50', '119.00', '20.00']]);
  assert.deepEqual(s.left_out.map((x) => [x.from, x.why.split(':')[0]]), [['notes.txt', 'not an .xml or .pdf file'], ['c.xml', 'direct debit'], ['d.pdf', 'no readable e-invoice inside this PDF'], ['e.xml', 'same payment as a.xml'], ['own.xml', 'this is the account that pays']]);
  assert.deepEqual(s.list.map((x) => x.supplier ?? ''), ['', '', '']);
  assert.match(xml, /<NbOfTxs>3<\/NbOfTxs><CtrlSum>167\.50</); assert.match(xml, /<Issr>BBA<\/Issr><\/Tp><Ref>010806817183</); assert.match(xml, /<Nm>Mueller GmbH</); if (process.platform !== 'win32') assert.equal(fs.statSync(to).mode & 0o777, 0o600);
  assert.match(call({ save_as: to, payments: [{ name: 'x', iban: NL, amount: '1' }] }).content[0].text, /already exists/); assert.equal(fs.readFileSync(to, 'utf8'), xml);
});
test('payment file: refuses what it cannot be sure about', () => {
  const to = path.join(dir, 'no.xml'), one = [{ name: 'x', iban: NL, amount: '1.00' }], say = (a) => call({ save_as: to, payments: one, ...a }).content[0].text;
  assert.match(say({ payer_iban: 'NL91ABNA0417164301' }), /payer_iban/); assert.match(say({ save_as: path.join(dir, 'no.sh') }), /\.xml/); assert.match(say({ invoices: [path.join(inbox, 'notes.txt')] }), /Not an invoice file/); assert.match(say({ date: '2020-01-01' }), /today or later/); assert.match(say({ save_as: path.join(dir, 'gone', 'a.xml') }), /Cannot write/);
  const bad = call({ save_as: to, payments: [{ name: 'x', iban: 'NL91ABNA0417164301', amount: '1.00' }, { name: '', iban: NL, amount: 'soon' }] }); assert.ok(bad.isError); assert.deepEqual(bad.structuredContent.left_out.map((x) => x.why), ['IBAN is not valid', 'name is missing; amount is missing or not readable']); assert.ok(!fs.existsSync(to));
  assert.equal(pdfXml(new Uint8Array(pdf('<html></html>'))).length, 0);
});
test('the tool list says which two tools can write', () => {
  const t = handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' }).result.tools; assert.equal(t.length, 7); assert.deepEqual(t.filter((x) => !x.annotations.readOnlyHint).map((x) => x.name), ['make_payment_file', 'check_bank_file']);
});
test('payment file: an account in another name is pointed out, and a file made to waste time is given up quickly', () => {
  const f = path.join(dir, 'other.xml'); fs.writeFileSync(f, ubl('T-9', 'Deutsche Telekom', DE, '10.00').replace(`<cbc:ID>${DE}</cbc:ID>`, `<cbc:ID>${DE}</cbc:ID><cbc:Name>J. Doe</cbc:Name>`));
  const s = call({ save_as: path.join(dir, 'other-pay.xml'), invoices: [f] }).structuredContent; assert.deepEqual([s.list[0].name, s.list[0].supplier, /not in the name/.test(s.list[0].check)], ['J. Doe', 'Deutsche Telekom', true]);
  for (const x of ['stream\n', '<</Type/EmbeddedFile>>stream\n', ' obj<</EmbeddedFile>>stream\n<a>endstream ']) { const t = performance.now(); pdfXml(Buffer.from('%PDF ' + x.repeat(3e6 / x.length))); assert.ok(performance.now() - t < 1500, x + Math.round(performance.now() - t)); }
});
test('payment file: links in a folder count, two invoices in one PDF and an impossible date are refused, the list shows what the file says', () => {
  const box = path.join(dir, 'box'); fs.mkdirSync(box); fs.symlinkSync(path.join(inbox, 'a.xml'), path.join(box, 'link.xml')); fs.writeFileSync(path.join(box, 'two.pdf'), Buffer.concat([pdf(ubl('A', 'Müller GmbH', DE, '10.00')), pdf(ubl('B', 'Müller GmbH', BE, '999.00'))])); fs.mkdirSync(path.join(box, 'sub'));
  const s = call({ save_as: path.join(dir, 'box.xml'), invoices: [box], payments: [{ name: 'Shop', iban: NL, amount: '1.00', reference: 'Счёт-17' }] }).structuredContent;
  assert.deepEqual(s.left_out.map((x) => [x.from, x.why.slice(0, 22)]), [['sub', 'folder, not opened'], ['two.pdf', 'two different invoices']]); assert.deepEqual(s.list.map((x) => x.reference), ['-17', 'RE-1']); assert.match(s.list[0].check, /some letters/);
  assert.match(call({ save_as: path.join(dir, 'd.xml'), payments: [{ name: 'x', iban: NL, amount: '1.00' }], date: '2027-02-30' }).content[0].text, /today or later/);
});
test('payment file: credit notes and other currencies stay out, whatever way they are written', () => {
  const box = path.join(dir, 'odd'); fs.mkdirSync(box); const w = (n, x) => fs.writeFileSync(path.join(box, n), x), base = ubl('K-1', 'Kaas BV', NL, '50.00');
  w('a-credit381.xml', base.replace('>380<', '>381<')); w('b-creditnote.xml', base.replaceAll('Invoice', 'CreditNote')); w('c-dollar.xml', base.replace('>EUR<', '>USD<')); w('d-pound.xml', base.replace('>EUR<', '>GBP<')); w('e-minus.xml', ubl('K-2', 'Kaas BV', NL, '-50.00')); w('f-good.xml', ubl('K-3', 'Kaas BV', NL, '12.00'));
  const s = call({ save_as: path.join(dir, 'odd-pay.xml'), invoices: [box] }).structuredContent; assert.deepEqual([s.payments, s.total, s.list[0].from], [1, '12.00', 'f-good.xml']); assert.deepEqual(s.left_out.map((x) => x.from).sort(), ['a-credit381.xml', 'b-creditnote.xml', 'c-dollar.xml', 'd-pound.xml', 'e-minus.xml']); assert.ok(s.left_out.every((x) => x.why));
});
