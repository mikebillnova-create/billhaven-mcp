// Edge cases found when 1.4.0 was read through once more. One test per point. Run: node --test test/edges.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { strToU8, zipSync } from 'fflate'; import { handle } from '../src/mcp.mjs'; import { csvTable, gpcRows, isQrIban, parseLandQr, readBankFile, statementRows } from '../src/index.mjs'; import { pdfXml } from '../src/invoices.mjs'; import { eFactuur } from '../src/sepa.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bh-edge-')), put = (n, d) => { const p = path.join(dir, n); fs.writeFileSync(p, d); return p; };
const call = (name, args) => { const r = handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }).result; return r.structuredContent ?? r; };
const NL = 'NL91ABNA0417164300', DE = 'DE89370400440532013000', OWN = 'DE02120300000000202051';
const means = (code, kind, nr) => `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>${code}</ram:TypeCode>${kind ? `<ram:PayeePartyCreditorFinancialAccount><ram:${kind}>${nr}</ram:${kind}></ram:PayeePartyCreditorFinancialAccount>` : ''}</ram:SpecifiedTradeSettlementPaymentMeans>`;
const cii = (pay, { type = 380, ccy = 'EUR' } = {}) => `<rsm:CrossIndustryInvoice xmlns:rsm="a" xmlns:ram="b" xmlns:udt="c"><rsm:ExchangedDocument><ram:ID>R-1</ram:ID><ram:TypeCode>${type}</ram:TypeCode><ram:IssueDateTime><udt:DateTimeString format="102">20261220</udt:DateTimeString></ram:IssueDateTime></rsm:ExchangedDocument><rsm:SupplyChainTradeTransaction><ram:ApplicableHeaderTradeAgreement><ram:SellerTradeParty><ram:Name>Kaas BV</ram:Name></ram:SellerTradeParty></ram:ApplicableHeaderTradeAgreement><ram:ApplicableHeaderTradeSettlement><ram:PaymentReference>R-1</ram:PaymentReference><ram:InvoiceCurrencyCode>${ccy}</ram:InvoiceCurrencyCode>${pay}<ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:GrandTotalAmount>50.00</ram:GrandTotalAmount><ram:DuePayableAmount>50.00</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation></ram:ApplicableHeaderTradeSettlement></rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>`;
const pdf = (dict, xml) => Buffer.from(`%PDF-1.7\n1 0 obj\n<<${dict}/Length ${xml.length}>>\nstream\n${xml}\nendstream\nendobj\n%%EOF`);
const GPC = '0740000001000000005' + 'FIRMA'.padEnd(20) + '010126' + '0'.repeat(14) + '+' + '0'.repeat(14) + '+' + '0'.repeat(14) + '0' + '0'.repeat(14) + '0001310126\n', booking = (ccy) => '075' + '0'.repeat(44) + '1000000010000' + '2' + '0'.repeat(30) + '010126' + 'KLANT'.padEnd(20) + ccy + '010126';

test('Czech CSV: a euro sign or EUR in the currency column or in the amount itself is euro', () => {
  const row = (head, r) => csvTable(`${head}\n${r}\n`).rows.map((x) => [x.cent, x.ccy]);
  for (const c of ['€', '€ ', 'EUR']) assert.deepEqual(row('Datum;Částka;Měna;Protiúčet', `01.06.2026;500,00;${c};123/0600`), [[50000, 'EUR']], c);
  for (const a of ['500,00 €', '500,00€', '500,00 EUR', '500,00EUR', '€ 500,00', '€500,00', 'EUR 500,00']) assert.deepEqual(row('Datum;Částka;Protiúčet', `01.06.2026;${a};123/0600`), [[50000, 'EUR']], a);
  assert.deepEqual(row('Datum;Částka;Protiúčet', '01.06.2026;-€500,00;123/0600'), [[-50000, 'EUR']]); assert.deepEqual(row('Datum;Částka;Protiúčet', '01.06.2026;500,00;123/0600'), [[50000, 'CZK']]);
});
test('CII invoice: a transfer to an account that is not given as an IBAN is found behind a card payment', () => {
  const f = eFactuur(cii(means(48) + means(30, 'ProprietaryID', NL))); assert.deepEqual([f.soort, f.iban, f.code], ['betaal', NL, '30']);
  assert.equal(eFactuur(cii(means(30, 'ProprietaryID', '123456') + means(30, 'IBANID', NL))).iban, NL, 'the IBAN goes first'); assert.equal(eFactuur(cii(means(30, 'ProprietaryID', NL) + means(30, 'ProprietaryID', DE))).meer, true);
});
test('PDF: the invoice inside is found without the optional /Type /EmbeddedFile', () => {
  const xml = cii(means(30, 'IBANID', NL)); for (const d of ['/Type/EmbeddedFile/Subtype/text#2Fxml', '/Subtype /text#2Fxml', '/Subtype/application#2fxml']) assert.equal(pdfXml(pdf(d, xml)).length, 1, d);
  assert.equal(pdfXml(pdf('/Type/Metadata/Subtype/XML', xml)).length, 0); const r = call('read_invoice', { files: [put('a.pdf', pdf('/Subtype/text#2Fxml', xml))] }).invoices[0]; assert.deepEqual([r.pay, r.amount, r.iban], [true, '50.00', 'NL91 ABNA 0417 1643 00']);
});
test('payment file: an invoice that is settled between partners (code 97) says so in the list', () => {
  const s = call('make_payment_file', { payer_name: 'Own Shop', payer_iban: OWN, save_as: path.join(dir, '97-pay.xml'), invoices: [put('97.xml', cii(means(97, 'IBANID', NL)))] }); assert.match(s.list[0].check, /code 97/);
});
test('Swiss code with a fixed space behind SPC', () => {
  const t = ['SPC\u00a0', '0200', '1', 'CH5604835012345678009', 'S', 'Muster AG', 'Weg', '1', '3000', 'Bern', 'CH', '', '', '', '', '', '', '', '10.00', 'CHF', '', '', '', '', '', '', '', 'NON', '', '', 'EPD'].join('\n'); assert.deepEqual([parseLandQr(t)?.kind, parseLandQr(t)?.cent], ['ch', 1000]);
});
test('Czech code: a reference that is not valid is shown and named, and is not used in the message', () => {
  const q = call('check_payment', { qr_text: 'SPD*1.0*ACC:CZ6508000000192000145399*AM:10.00*CC:CZK*RF:INV-42' }).qr; assert.equal(q.reference, 'INV-42'); assert.match(q.look_out_for.join(), /not a valid number/); assert.equal(q.message_when_paying_from_abroad, '');
});
test('the QR-IBAN note only comes with a valid IBAN', () => {
  const note = (iban) => !!call('check_payment', { iban }).iban.note; assert.deepEqual(['CH4431999123000889012', 'CH4431999123000889013', 'CH0030000'].map(note), [true, false, false]); assert.equal(isQrIban('CH0030000'), false);
});
test('GPC: a currency number with spaces in front is that currency', () => { assert.deepEqual(['00978', '0 978', '  978', '00203', '01501', '     '].map((c) => gpcRows(GPC + booking(c)).rows[0].ccy), ['EUR', 'EUR', 'EUR', 'CZK', 'CZK', 'CZK']); });
test('match_payments counts bookings in every currency, and names every kind of file in a zip', () => {
  const csv = 'Datum;Částka;Měna;Protiúčet\n01.06.2026;500,00;CZK;123/0600\n02.06.2026;-20,00;CZK;123/0600\n03.06.2026;70,00;EUR;123/0600\n', r = readBankFile(strToU8(csv)); assert.deepEqual([r.format, r.count, r.credits.map((c) => c.cent)], ['csv', 3, [7000]]);
  const z = readBankFile(zipSync({ 'a.gpc': strToU8(GPC + booking('00203')), 'b.csv': strToU8(csv) })); assert.deepEqual([z.format, z.count, z.credits.length], ['gpc + csv', 4, 1]); assert.equal(statementRows(zipSync({ 'a.gpc': strToU8(GPC + booking('00203')) })).format, 'gpc');
});
test('CII: a credit note or a direct debit in dollars is named as such by both invoice tools', () => {
  const files = [put('credit.xml', cii(means(30, 'IBANID', NL), { type: 381, ccy: 'USD' })), put('debit.xml', cii(means(59, 'IBANID', NL), { ccy: 'USD' }))], why = [/^credit note/, /^direct debit/];
  call('read_invoice', { files }).invoices.forEach((x, i) => { assert.equal(x.pay, false); assert.match(x.why_not, why[i]); });
  const s = call('make_payment_file', { payer_name: 'Own Shop', payer_iban: OWN, save_as: path.join(dir, 'usd.xml'), invoices: files, payments: [{ name: 'x', iban: NL, amount: '1.00' }] }); assert.equal(s.payments, 1); s.left_out.forEach((x, i) => assert.match(x.why, why[i]));
});
