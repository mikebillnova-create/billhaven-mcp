// Tsjechische bankbestanden: GPC/ABO en de csv van Fio en Raiffeisenbank. Proefbestanden en nagerekende sommen: test/cz/LIJST.md. Gebruik: node --test test/gpc.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { decode, gpcRows, csvTable, statementRows, readBankFile, czIban } from '../src/core.mjs'; import { checkBankFiles } from '../src/bankcheck.mjs';
const lees = (n) => fs.readFileSync(new URL('cz/' + n, import.meta.url)), gpc = (n) => gpcRows(decode(lees(n))), som = (l, f) => l.filter(f).reduce((a, r) => a + r.cent, 0), bij = (r) => r.cent > 0, af = (r) => r.cent < 0;
test('sommen kloppen met de lijst', () => {
  for (const [n, open, close, inn, uit] of [['webwingscz-fio-single-debit.gpc', 0, -2420, 0, -2420], ['webwingscz-cp1250-diacritics.gpc', 0, 100, 100, 0], ['webwingscz-cs-reversals.gpc', 0, 0, 10000, -10000], ['myinvoice-ignore-transfer.gpc', 1000000, 878800, 10100, -131300]]) {
    const r = gpc(n), s = r.statements[0]; assert.deepEqual([s.open, s.close, som(r.rows, bij), som(r.rows, af), s.open + s.sum === s.close, r.unread], [open, close, inn, uit, true, []], n); assert.ok(r.rows.every((x) => x.ccy === (n.includes('fio') ? 'USD' : 'CZK') && /^20\d\d-/.test(x.date)), n);
  }
});
test('storno: code 3 is bij en 4 is af bij Česká spořitelna, elders is 4 bij en 5 af', () => {
  assert.deepEqual(gpc('webwingscz-cs-reversals.gpc').rows.map((r) => [r.cent, r.status]), [[10000, 'reversal'], [-10000, 'reversal']]);
  const kop = (open, close) => '074' + '0000002970297'.padStart(16, '0') + 'FIRMA'.padEnd(20) + '010126' + String(open).padStart(14, '0') + '+' + String(close).padStart(14, '0') + '+' + '0'.repeat(14) + '0' + '0'.repeat(14) + '0' + '001' + '310126', boek = (c, k) => '075' + '0000002970297'.padStart(16, '0') + '0'.repeat(16) + '1'.padEnd(13) + String(c).padStart(12, '0') + k + '1'.padStart(10, '0') + '0000000308' + '0'.repeat(10) + '150126' + 'KLANT'.padEnd(20) + '00203' + '150126';
  assert.equal(gpcRows([kop(1000, 1500), boek(500, '4')].join('\r\n')).rows[0].cent, 500); assert.equal(gpcRows([kop(1000, 500), boek(500, '4')].join('\r\n')).rows[0].cent, -500, 'alleen een 4: het saldo beslist');
  assert.deepEqual(gpcRows([kop(1000, 1000), boek(500, '4'), boek(500, '5')].join('\n')).rows.map((r) => r.cent), [500, -500]);
  assert.deepEqual(gpcRows([kop(0, 0), boek(500, 'x')].join('\n')).unread, [2], 'onleesbare boeking wordt gemeld'); assert.throws(() => gpcRows('074 zomaar tekst'), /gpc/);
});
test('gehusseld rekeningnummer van de Komerční banka', () => {
  const t = '074' + '7258226710500005' + 'FIRMA'.padEnd(20) + '010126' + '00000485720324' + '+' + '00000485725525' + '+' + '0'.repeat(14) + '0' + '00000000005201' + '0' + '001' + '020126' + '\r\n' + '075' + '7258226710500005' + '7234110730000000' + '1'.padEnd(13) + '000000005201' + '2' + '0000000001' + '0501000558' + '0000000001' + '020126' + 'PLATCE'.padEnd(20) + '01501' + '020126';
  const r = gpcRows(t); assert.deepEqual([r.accounts, r.rows[0].iban, r.rows[0].cent, r.rows[0].text, r.rows[0].ccy], [['500005-2267180257'], czIban('1107340237/0100'), 5201, 'VS 1 KS 0558 SS 1', 'CZK']); assert.equal(r.statements[0].open + r.statements[0].sum, r.statements[0].close);
});
test('letters, extra regels, meer afschriften', () => {
  assert.match(gpc('webwingscz-cp1250-diacritics.gpc').rows[0].name, /Žitá obědová/); assert.ok(gpc('webwingscz-csob-credit-with-details.gpc').rows[0].text.length > 10);
  const m = gpc('webwingscz-multi-statement-with-uhl1.gpc'); assert.equal(m.statements.length, 2); assert.deepEqual(m.statements.map((s) => s.sum), [1000, -500]);
});
test('de controle waarschuwt als het saldo niet klopt en anders niet', () => {
  const c = (n) => checkBankFiles([[n, lees(n)]]), codes = (n) => c(n).findings.filter((f) => f.level === 'bad').map((f) => f.code);
  assert.deepEqual(codes('myinvoice-ignore-transfer.gpc'), []); assert.deepEqual(codes('webwingscz-fio-single-debit.gpc'), []); for (const n of ['webwingscz-csob-credit-with-details.gpc', 'stancl-sample.gpc']) assert.ok(codes(n).includes('balance'), n);
  assert.equal(statementRows(lees('myinvoice-ignore-transfer.gpc')).format, 'gpc'); assert.equal(readBankFile(lees('myinvoice-ignore-transfer.gpc')).credits.length, 0, 'kronen tellen nooit als euro');
});
test('csv van Fio en Raiffeisenbank', () => {
  const f = csvTable(decode(lees('janlemon-fio.csv'))), r = csvTable(decode(lees('janlemon-raiffeisen.csv'))); assert.deepEqual([som(f.rows, bij), som(f.rows, af), f.rows[0].ccy], [500000, -300000, 'CZK']); assert.deepEqual([som(r.rows, bij), som(r.rows, af), r.rows[0].ccy], [2000000, -100000, 'CZK']);
  assert.deepEqual([f.rows[0].date, f.rows[0].name, f.rows[0].iban, r.rows[0].iban], ['2025-10-15', 'Ezpada s.r.o.', 'CZ8727000000000068536004', 'CZ3930300000001448367016']);
});
