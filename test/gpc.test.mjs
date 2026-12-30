// Tsjechische bankbestanden: GPC/ABO en de csv van Fio en Raiffeisenbank. Proefbestanden en nagerekende sommen: test/cz/LIJST.md. Gebruik: node --test test/gpc.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { strToU8, zipSync } from 'fflate'; import { statementRows as zipRows } from '../src/index.mjs';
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
const KOP = (open, close) => '074' + '0000002970297'.padStart(16, '0') + 'FIRMA'.padEnd(20) + '010126' + String(open).padStart(14, '0') + '+' + String(close).padStart(14, '0') + '+' + '0'.repeat(14) + '0' + '0'.repeat(14) + '0' + '001' + '310126', BOEK = (c, k, kind = '00203') => '075' + '0000002970297'.padStart(16, '0') + '0'.repeat(16) + '1'.padEnd(13) + String(c).padStart(12, '0') + k + '1'.padStart(10, '0') + '0000000308' + '0'.repeat(10) + '150126' + 'KLANT'.padEnd(20) + kind + '150126';
test('another currency is never called crowns, also with a letter or a payment type in front', () => {
  for (const [kind, ccy] of [['00203', 'CZK'], ['Z0978', 'EUR'], ['00752', 'SEK'], ['00392', 'JPY'], ['00999', 'XXX'], ['01501', 'CZK'], ['02502', 'XXX'], ['00000', 'CZK'], ['     ', 'CZK']]) assert.equal(gpcRows([KOP(0, 100), BOEK(100, '2', kind)].join('\n')).rows[0].ccy, ccy, kind);
});
test('a file with thousands of statements and only code 4 does not keep the reader busy', () => {
  const n = 20000, t = Date.now(), r = gpcRows([...Array(n).fill(KOP(0, 0)), ...Array(n).fill(BOEK(100, '4'))].join('\n')); assert.equal(r.rows.length, n); assert.ok(Date.now() - t < 10000, `${Date.now() - t} ms`);
  assert.equal(gpcRows([KOP(1000, 900), BOEK(100, '4')].join('\n')).rows[0].cent, -100); assert.equal(gpcRows([KOP(1000, 1100), BOEK(100, '4')].join('\n')).rows[0].cent, 100);
});
test('GPC and ABO files inside a zip are read', () => {
  const zip = zipSync({ 'leden.GPC': strToU8([KOP(0, 100), BOEK(100, '2')].join('\r\n')), 'unor.abo': strToU8([KOP(100, 300), BOEK(200, '2')].join('\r\n')) }), r = zipRows(zip); assert.deepEqual([r.format, r.rows.map((x) => x.cent)], ['gpc', [100, 200]]);
});
test('the account number: spaces, the start of the IBAN, a bank number, and only digits that pass the check in both orders', () => {
  const kop = (acc, end = '') => '074' + acc + 'FIRMA'.padEnd(20) + '010126' + '0'.repeat(14) + '+' + '0'.repeat(14) + '+' + '0'.repeat(14) + '0' + '0'.repeat(14) + '0' + '001' + '310126' + end, een = (...a) => gpcRows(kop(...a)).accounts[0];
  assert.equal(een('1000000005      '), '1000000005'); assert.equal(een('7050000019000000'), '109057'); assert.equal(een('0040010000500005', 'CZ520100'), 'CZ5201005000050100000040');
  assert.equal(czIban('123/0000'), ''); assert.equal(gpc('webwingscz-csob-credit-with-details.gpc').rows.some((r) => r.iban === '19-17608/0100'), true);
});
test('two currencies in one statement: its balances are not used', () => { const s = gpcRows([KOP(10000, 30000), BOEK(10000, '2', '00978'), BOEK(10000, '2')].join('\n')).statements[0]; assert.deepEqual([s.open, s.close], [null, null]); });
test('a file that stops halfway is named as such', () => { const r = gpcRows([KOP(0, 100), BOEK(100, '2'), BOEK(100, '2').slice(0, 70)].join('\n')); assert.deepEqual([r.cut, r.rows.length, r.unread], [true, 1, [3]]); assert.equal(gpcRows([KOP(0, 100), BOEK(100, '2')].join('\n')).cut, false); });
const cz = (kop, ...r) => csvTable([kop, ...r].join('\n')).rows;
test('a Czech CSV is in crowns unless it says otherwise, and takes the booked amount', () => {
  for (const [kop, rij] of [['Měna účtu: CZK\nDatum;Částka;Protiúčet', '01.06.2026;500,00;123/0600'], ['Datum;Částka;Měna;Protiúčet', '01.06.2026;500,00;Kč;123/0600'], ['Datum;Částka;Měna;Protiúčet', '01.06.2026;500,00;czk;123/0600'], ['Datum;Částka (Kč);Protiúčet', '01.06.2026;500,00;123/0600'], ['Datum;Objem;Protiúčet', '01.06.2026;500,00;123/0600']]) assert.equal(cz(kop, rij)[0].ccy, 'CZK', kop);
  for (const [kop, rij] of [['Datum;Částka;Měna;Protiúčet', '01.06.2026;500,00;EUR;123/0600'], ['Datum;Částka (EUR);Protiúčet', '01.06.2026;500,00;123/0600'], ['Datum;Částka (€);Protiúčet', '01.06.2026;500,00;123/0600'], ['Datum;Částka;Měna;Protiúčet', '01.06.2026;500,00;€;123/0600'], ['Datum;Částka;Protiúčet', '01.06.2026;500,00 €;123/0600'], ['Měna účtu: EUR\nDatum;Částka;Protiúčet', '01.06.2026;500,00;123/0600']]) assert.equal(cz(kop, rij)[0].ccy, 'EUR', kop);
  const r = cz('Datum;Částka v původní měně;Původní měna;Částka v měně účtu;Měna účtu;Číslo účtu', '01.06.2026;-100,00;USD;-2350,00;CZK;7614519001/5500')[0]; assert.deepEqual([r.cent, r.ccy, r.account], [-235000, 'CZK', '7614519001/5500']);
  assert.equal(cz('Datum provedení;Datum splatnosti;Datum zaúčtování;Částka;Měna účtu', '31/01/2019;;01/02/2019;-10,00;CZK')[0].date, '2019-02-01');
});
test('only a payment in crowns in a Czech file becomes a Czech IBAN', () => {
  assert.equal(cz('Datum;Objem;Měna;Protiúčet;Kód banky', '01.06.2026;100,00;CZK;19-2000145399;0800')[0].iban, 'CZ6508000000192000145399'); assert.equal(cz('Datum;Objem;Měna;Protiúčet;Kód banky', '01.06.2026;100,00;EUR;2000145399;1100')[0].iban, '2000145399/1100');
  assert.equal(cz('Datum;Objem;Měna;Protiúčet;Kód banky', '01.06.2026;100,00;CZK;19-2000145399;')[0].iban, '19-2000145399'); assert.equal(cz('Buchungstag;Betrag;Kontonummer;Verwendungszweck', '01.06.2026;100,00;2970297/0100;Rechnung 1')[0].iban, '2970297/0100');
  assert.equal(cz('Datum;Bedrag;Naam;Omschrijving;VS', '01-06-2026;100,00;Klant;Factuur 1;INTERN')[0].text, 'Factuur 1');
});
test('letters: Western files stay Western, Czech ones are Czech', () => {
  const w = (s, set) => Uint8Array.from([...s], (c) => { for (let i = 0; i < 256; i++) if (new TextDecoder(set).decode(Uint8Array.of(i)) === c) return i; throw new Error(c); });
  for (const s of ['Date;Amount;Name;Description\n01-06-2026;100,00;François Mìna;Hèlène £50 Voilà\n', 'Date;Amount;Description\n01-06-2026;1,00;castka;Crème £50\n']) assert.equal(decode(w(s, 'windows-1252')), s);
  const c = '"Datum";"Objem";"Popis"\n"01.06.2026";"500,00";"Dvořák číslo"\n'; assert.equal(decode(w(c, 'windows-1250')), c);
  const g = lees('webwingscz-cp1250-diacritics.gpc'); assert.match(decode(Uint8Array.from([13, 10, ...g])), /obědová/);
});
test('a fixed space between thousands', () => { const r = cz('Datum;Částka;Měna;Protiúčet', '01.06.2026;-12\u00a0500,00;CZK;123/0600')[0]; assert.deepEqual([r.cent, r.ccy], [-1250000, 'CZK']); });
