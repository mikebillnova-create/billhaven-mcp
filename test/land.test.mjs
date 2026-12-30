// Swiss and Czech codes, a Czech bank file and an e-invoice, through the MCP server.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { handle } from '../src/mcp.mjs'; import { strToU8, zipSync } from 'fflate';
const call = (name, args) => { const r = handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }).result; return r.structuredContent ?? r; };
const swiss = (iban, type, ref, am = '111.00') => ['SPC', '0200', '1', iban, 'S', 'Praxis Muster', 'Am Wasser', '1', '3000', 'Bern', 'CH', '', '', '', '', '', '', '', am, 'CHF', '', '', '', '', '', '', '', type, ref, 'Rechnung 42', 'EPD'].join('\n');
test('check_payment reads Swiss and Czech codes and never calls francs or crowns euro', () => {
  const a = call('check_payment', { qr_text: swiss('CH5604835012345678009', 'SCOR', 'RF18539007547034') }).qr; assert.deepEqual([a.kind, a.do_not_pay, a.bic, a.amount, a.currency, a.message_when_paying_from_abroad], ['Swiss QR-bill', false, 'UBSWCHZH80A', '111.00', 'CHF', 'RF18539007547034']);
  const b = call('check_payment', { qr_text: swiss('CH6431961000004421557', 'QRR', '000008207791225857421286695') }).qr; assert.ok(b.do_not_pay && /check digit/.test(b.why[0]) && !('message_when_paying_from_abroad' in b));
  const c = call('check_payment', { qr_text: 'SPD*1.0*ACC:CZ6508000000192000145399*AM:1450.00*CC:CZK*X-VS:20270042' }).qr; assert.deepEqual([c.kind, c.czech_account, c.currency, c.message_when_paying_from_abroad], ['Czech QR platba', '19-2000145399/0800', 'CZK', '/VS/20270042']);
});
test('read_bank_statement and check_bank_file read a Czech GPC file', () => {
  const file = fileURLToPath(new URL('cz/myinvoice-ignore-transfer.gpc', import.meta.url)), r = call('read_bank_statement', { file }); assert.deepEqual([r.file_format, r.bookings, r.totals.CZK.in, r.totals.CZK.out], ['gpc', 6, '101.00', '-1313.00']); assert.ok(!call('check_bank_file', { files: [file] }).isError);
});
test('read_invoice says whether to pay, and to which account', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bh-')), ubl = (type, extra = '') => `<?xml version="1.0"?><Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><cbc:ID>RE-7</cbc:ID><cbc:IssueDate>2026-12-01</cbc:IssueDate><cbc:DueDate>2026-12-31</cbc:DueDate><cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode><cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode><cac:AccountingSupplierParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>Muster GmbH</cbc:RegistrationName></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty><cac:PaymentMeans><cbc:PaymentMeansCode>${type}</cbc:PaymentMeansCode>${extra}</cac:PaymentMeans><cac:LegalMonetaryTotal><cbc:PayableAmount currencyID="EUR">119.00</cbc:PayableAmount></cac:LegalMonetaryTotal></Invoice>`;
  fs.writeFileSync(path.join(dir, 'a.xml'), ubl(58, '<cac:PayeeFinancialAccount><cbc:ID>DE89370400440532013000</cbc:ID></cac:PayeeFinancialAccount>')); fs.writeFileSync(path.join(dir, 'b.xml'), ubl(59)); fs.writeFileSync(path.join(dir, 'c.xml'), '<x/>');
  const [a, b, c] = call('read_invoice', { files: [dir] }).invoices; assert.deepEqual([a.pay, a.supplier, a.amount, a.iban, a.iban_check, a.due], [true, 'Muster GmbH', '119.00', 'DE89 3704 0044 0532 0130 00', 'ok', '2026-12-31']); assert.ok(!b.pay && /direct debit/.test(b.why_not)); assert.ok(c.problem);
  // Not in euro still has to be paid; only not with a SEPA payment.
  fs.writeFileSync(path.join(dir, 'd.xml'), ubl(58).replaceAll('EUR', 'CHF')); const d = call('read_invoice', { files: [path.join(dir, 'd.xml')] }).invoices[0]; assert.deepEqual([d.pay, d.currency, d.why_not], [true, 'CHF', undefined]); assert.match(d.look_out_for[0], /foreign payment/);
  // The currency of the amount counts, and a card payment in another currency is still paid by card.
  fs.writeFileSync(path.join(dir, 'e.xml'), ubl(58).replace('currencyID="EUR"', 'currencyID="USD"')); fs.writeFileSync(path.join(dir, 'f.xml'), ubl(48).replaceAll('EUR', 'CHF')); const [e, f] = call('read_invoice', { files: [path.join(dir, 'e.xml'), path.join(dir, 'f.xml')] }).invoices; assert.deepEqual([e.currency, f.pay], ['USD', false]);
});
test('check_payment gives every field of a Czech code, and no message for a QR-IBAN', () => {
  const a = call('check_payment', { qr_text: 'SPD*1.0*ACC:CZ3301000000000002970297*AM:555.55*CC:CZK*X-VS:111*X-SS:222*X-KS:0558*MSG:Faktura 42*ALT-ACC:CZ7603000000000076327632' }).qr; assert.deepEqual([a.variable_symbol, a.specific_symbol, a.constant_symbol, a.message, a.other_accounts?.length], ['111', '222', '0558', 'Faktura 42', 1]);
  const b = call('check_payment', { qr_text: swiss('CH6431961000004421557', 'QRR', '000008207791225857421286694') }).qr; assert.ok(!('message_when_paying_from_abroad' in b) && b.note);
});
test('a Czech account number keeps its dash, and an empty zip is an error', () => {
  assert.match(JSON.stringify(call('check_bank_file', { files: [fileURLToPath(new URL('cz/stancl-sample.gpc', import.meta.url))] })), /111-1111111111/);
  const z = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bh-')), 'a.zip'); fs.writeFileSync(z, zipSync({ 'foto.jpg': strToU8('x') })); assert.match(JSON.stringify(call('read_bank_statement', { file: z })), /No bank file in this zip/);
});
test('a zip with a GPC file and a CSV, and an older Swiss code', () => {
  const z = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bh-')), 'b.zip'); fs.writeFileSync(z, zipSync({ 'a.gpc': fs.readFileSync(new URL('cz/webwingscz-cp1250-diacritics.gpc', import.meta.url)), 'b.csv': strToU8('Datum;Bedrag;Naam\n01-06-2026;100,00;X\n') }));
  const r = call('read_bank_statement', { file: z }); assert.deepEqual([r.file_format, r.bookings], ['gpc + csv', 2]);
  const old = call('check_payment', { qr_text: swiss('CH5604835012345678009', 'SCOR', 'RF18539007547034').replace('0200', '0100') }).qr; assert.deepEqual([old.kind, old.do_not_pay], ['Swiss QR-bill', true]);
  assert.match(call('check_payment', { iban: 'CH6431961000004421557' }).iban.note, /QR-IBAN/);
});
