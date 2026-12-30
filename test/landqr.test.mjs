// Tsjechische en Zwitserse betaalcodes. Voorbeelden: ČBA-standaard 1.2 §5.2, qr-platba.cz, SIX "samples-data-schema" (Nr. 1) en ČNB-aanbeveling over symbolen. Gebruik: node --test test/landqr.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { parseLandQr as lees, czIban, czAccount, bankOf, isQrIban, validQrr, abroadMessage, asEpc } from '../src/landqr.mjs'; import { checkIban, parseEpc, epc, readText } from '../src/core.mjs';
const CZ = 'SPD*1.0*ACC:CZ3301000000000002970297*AM:555.55*CC:CZK*RF:7004139146*X-VS:0987654321*X-SS:1234567890*X-KS:0558*DT:20210430*MSG:PRISPEVEK NA NADACI';
const ch = (o = {}) => { const r = ['SPC', '0200', '1', o.iban ?? 'CH6431961000004421557', o.adr ?? 'S', 'Health insurance fit&kicking', 'Am Wasser', '1', '3000', 'Bern', 'CH', '', '', '', '', '', '', '', o.am ?? '111.00', o.ccy ?? 'CHF', 'S', 'Sarah Beispiel', 'Mustergasse', '1', '3600', 'Thun', 'CH', o.type ?? 'QRR', o.ref ?? '000008207791225857421286694', o.msg ?? 'Premium calculation July 2020', 'EPD', ...(o.rest || [])]; return r.join(o.nl ?? '\n'); };
test('QR platba: officieel voorbeeld', () => {
  const p = lees(CZ); assert.deepEqual([p.kind, p.account, p.bic, p.cent, p.ccy, p.vs, p.ss, p.ks, p.due, p.stop, p.warn], ['cz', '2970297/0100', 'KOMBCZPP', 55555, 'CZK', '0987654321', '1234567890', '0558', '2021-04-30', [], []]);
  assert.equal(abroadMessage(p), '/VS/0987654321/SS/1234567890/KS/0558 PRISPEVEK NA NADACI'); assert.equal(asEpc(p), null, 'kronen gaan niet via SEPA');
});
test('QR platba: tekens, volgorde en extra velden', () => {
  const p = lees('spd*1.0*msg:Kol%C3%A1%C4%8D%2A 100%*acc:CZ9106000000000000000123+AGBACZPP*am:1*');
  assert.deepEqual([p.msg, p.bic, p.cent, p.ccy, p.stop], ['Koláč* 100%', 'AGBACZPP', 100, 'CZK', []], 'een los procentteken blijft staan');
});
test('QR platba: wat je niet moet betalen', () => {
  const s = (t) => lees(t).stop, A = 'SPD*1.0*ACC:CZ9106000000000000000123*';
  assert.deepEqual(s('SPD*1.0*ACC:CZ9106000000000000000124*AM:1.00'), ['iban']); assert.deepEqual(s('SPD*1.0*AM:1.00'), ['iban']);
  assert.deepEqual(s(A + 'AM:1.00*ACC:CZ3301000000000002970297'), ['twice']); assert.deepEqual(s(A + 'AM:1.00*AM:1.00'), []);
  assert.deepEqual(s('SCD*1.0*ACC:CZ9106000000000000000123*AM:1.00'), ['debit']); for (const f of ['1,00', 'abc', '-5']) assert.deepEqual(s(A + 'AM:' + f), ['amount'], f);
  assert.deepEqual(s(A + 'AM:0.00'), ['zero']); for (const f of ['EURO', 'ABC', 'KČ']) assert.deepEqual(s(A + 'AM:1*CC:' + f), ['ccy'], f);
  const b = '0600' + '000000' + '0000000124'; let r = 0; for (const c of b + '123500') r = (r * 10 + Number(c)) % 97; const fout = `CZ${String(98 - r).padStart(2, '0')}${b}`;
  assert.equal(checkIban(fout), 'ok'); assert.deepEqual(s(`SPD*1.0*ACC:${fout}*AM:1.00`), ['account'], 'IBAN klopt, het Tsjechische nummer niet');
});
test('QR platba: om op te letten', () => {
  const w = (t) => lees('SPD*1.0*' + t).warn, A = 'ACC:CZ9106000000000000000123*';
  assert.deepEqual(w(A + 'CC:EUR'), ['ccy']); assert.deepEqual(w(A + 'FRQ:1M*DL:20270101'), ['repeat']); assert.deepEqual(w(A + 'X-VS:12345678901'), ['symbol']); assert.deepEqual(w('ACC:NL91ABNA0417164300*AM:5'), ['abroad']);
  const p = lees('SPD*1.0*' + A + 'ALT-ACC:CZ3301000000000002970297+KOMBCZPP,CZ7603000000000076327632'); assert.deepEqual([p.warn, p.other], [['alt'], ['CZ3301000000000002970297', 'CZ7603000000000076327632']]);
  assert.equal(abroadMessage(lees('SPD*1.0*' + A + 'X-VS:12a')), '', 'een kapot symbool gaat niet in het bericht');
});
test('rekeningnummer naar IBAN', () => {
  assert.equal(czIban('19-2000145399/0800'), 'CZ6508000000192000145399'); assert.equal(czIban(' 123 / 0600 '), 'CZ9106000000000000000123');
  for (const f of ['124/0600', '19-2000145398/0800', '1/0600', '123', '', null, '123/60', '0000000000/0800']) assert.equal(czIban(f), '', String(f));
  assert.equal(czAccount('CZ6508000000192000145399').text, '19-2000145399/0800'); assert.equal(czAccount('NL91ABNA0417164300'), null);
});
test('Zwitserse QR-rekening: officieel voorbeeld, elk regeleinde', () => {
  for (const nl of ['\n', '\r\n', '\r']) { const p = lees(ch({ nl })); assert.deepEqual([p.kind, p.name, p.address, p.cent, p.ccy, p.refType, p.qrIban, p.payer, p.stop], ['ch', 'Health insurance fit&kicking', 'Am Wasser 1, 3000 Bern, CH', 11100, 'CHF', 'QRR', true, 'Sarah Beispiel, Mustergasse 1, 3600 Thun, CH', []]); }
  assert.equal(abroadMessage(lees(ch())), '000008207791225857421286694 Premium calculation July 2020'); assert.equal(lees(ch({ am: '' })).cent, null);
  assert.equal(lees(ch({ rest: ['//S1/10/2027\\/42/11/270101/40/0:30'] })).nr, '2027/42');
});
test('Zwitserse QR-rekening: wat je niet moet betalen', () => {
  const s = (o) => lees(ch(o)).stop, N = { type: 'NON', ref: '', iban: 'CH5604835012345678009' };
  assert.deepEqual(s({ ref: '000008207791225857421286695' }), ['ref']); assert.deepEqual(s({ iban: 'CH6431961000004421558' }), ['iban']); assert.deepEqual(s({ iban: 'DE89370400440532013000', type: 'NON', ref: '' }), ['country']);
  assert.deepEqual(s({ iban: N.iban }), ['pair']); assert.deepEqual(s({ type: 'NON', ref: '' }), ['pair']); assert.deepEqual(s({ ...N, type: 'SCOR', ref: 'RF18539007547034' }), []); assert.deepEqual(s({ ...N, type: 'SCOR', ref: 'RF19539007547034' }), ['ref']);
  assert.deepEqual(s({ am: '0.00' }), ['zero']); assert.deepEqual(s({ ccy: 'USD' }), ['shape']); assert.deepEqual(s({ am: '1,00' }), ['shape']); assert.ok(lees('SPC\n0200\n1\nCH6431961000004421557').stop.includes('shape'));
  assert.deepEqual(lees(ch({ ...N, adr: 'K' })).warn, ['old']); assert.ok(lees(ch({ ccy: 'EUR' })).warn.includes('euro'));
});
test('betalen uit het buitenland', () => {
  const N = { type: 'SCOR', ref: 'RF18539007547034', iban: 'CH5604835012345678009', ccy: 'EUR' }, p = lees(ch(N)), e = asEpc(p);
  assert.deepEqual(parseEpc(epc(e)), { name: 'Health insurance fit&kicking', iban: N.iban, bic: 'UBSWCHZH80A', cent: 11100, ref: 'RF18539007547034' }, 'een RF-kenmerk gaat zonder woorden erachter');
  assert.equal(asEpc(lees(ch({ ccy: 'EUR' }))), null, 'nooit met een QR-IBAN'); assert.equal(asEpc(lees(ch({ ...N, ccy: 'CHF' }))), null); assert.equal(asEpc(lees(ch({ ...N, ref: 'RF19539007547034' }))), null, 'niet als we zeggen: betaal niet');
  const lang = lees(ch({ ...N, msg: 'x'.repeat(140) })), m = abroadMessage(lang); assert.ok(m === 'RF18539007547034');
});
test('banken en vormen', () => {
  assert.equal(bankOf('CZ6508000000192000145399').name, 'Česká spořitelna, a.s.'); assert.equal(bankOf('LI21088100002324013AA').bic, 'BLFLLI2X'); assert.equal(bankOf('CH0930000001234567890').name, 'PostFinance AG'); assert.equal(bankOf('NL91ABNA0417164300'), null);
  assert.ok(isQrIban('CH6431961000004421557') && !isQrIban('CH5604835012345678009')); assert.ok(validQrr('210000000003139471430009017') && !validQrr('0'.repeat(27)));
  for (const t of ['', null, 'BCD\n002\n1\nSCT', 'https://x.nl', 'SPD', 'SPC', 'SPD*ACC:1']) assert.equal(lees(t), null, String(t));
});
test('tegenlezing 29-12: kenmerk, BIC, munt en land gaan niet stil fout', () => {
  const s = (t) => lees('SPD*1.0*' + t), KB = 'ACC:CZ3301000000000002970297', N = { type: 'NON', ref: '', iban: 'CH5604835012345678009', ccy: 'EUR' };
  const rf = s(KB + '*AM:555.55*RF:7004139146'); assert.deepEqual([rf.ref, abroadMessage(rf)], ['7004139146', '7004139146']); assert.equal(lees(CZ).ref, '7004139146');
  for (const b of ['GIBACZPX', 'FOUT123']) { const p = s(`${KB}+${b}*AM:5`); assert.deepEqual([p.warn, p.bic, p.saidBic], [['bic'], 'KOMBCZPP', b]); } assert.deepEqual(s(KB + '+kombczppxxx*AM:5').warn, []);
  assert.equal(asEpc(s('ACC:CH6431961000004421557*AM:100.00*CC:EUR*RN:Test AG')), null, 'nooit een eurocode naar een QR-IBAN');
  assert.equal(asEpc(s('ACC:CH5604835012345678009*AM:100.00*CC:EUR*RN:Test AG')).bic, 'UBSWCHZH80A', 'Zwitserland vraagt een BIC');
  assert.deepEqual(s('ACC:UA213223130000026007233566001*AM:500.00').stop, []); assert.deepEqual(s('ACC:UA213223130000026007233566002*AM:500.00').stop, ['iban']); assert.equal(asEpc(s('ACC:UA213223130000026007233566001*AM:5*CC:EUR*RN:X')), null);
  const vol = lees(ch({ ...N, msg: 'A'.repeat(139) + 'Z' })); assert.ok(abroadMessage(vol).endsWith('AZ') && abroadMessage(vol).length === 140, 'laatste teken blijft staan');
  assert.deepEqual(lees(ch({ ...N, ref: 'RF18539007547034' })).stop, ['shape']); const regels = ch(N).split('\n'); for (const [i, v] of [[2, '2'], [5, ''], [10, ''], [12, 'Iemand anders']]) { const k = [...regels]; k[i] = v; assert.ok(lees(k.join('\n')).stop.includes('shape'), 'regel ' + (i + 1)); }
  assert.equal(czIban('19-2000 145 399/0800'), 'CZ6508000000192000145399'); assert.equal(czIban('19\u20132000145399/0800'), 'CZ6508000000192000145399'); assert.equal(s('ACC:CZ9106000000000000000123*FRQ:1M*DT:20270101').due, '2027-01-01'); assert.equal(lees('SCD*1.0*ACC:CZ9106000000000000000123*DT:20270101').due, '');
  assert.equal(bankOf('CH8430334000000000001')?.name.includes('Yapeal') || bankOf('CH8430334000000000001')?.name, true, 'bank zonder BIC staat wel in de lijst');
});
test('second reading of 1.4.0: numbers that are not right are named, and nothing is lost', () => {
  const Z = 'SPD*1.0*ACC:CZ6508000000192000145399*AM:100.00*CC:CZK'; assert.ok(lees(Z + '*RF:INV-42').warn.includes('symbol'));
  assert.ok(lees('SPD*1.0*ACC:CH5604835012345678009+POFICHBEXXX*AM:100.00*CC:EUR').warn.includes('bic'));
  assert.equal(asEpc(lees('SPD*1.0*ACC:DE89370400440532013000*AM:10.00*CC:EUR*RN:Firma*FRQ:1M')), null); assert.ok(asEpc(lees('SPD*1.0*ACC:DE89370400440532013000*AM:10.00*CC:EUR*RN:Firma')));
});
test('a bill text that starts with SPC is still a bill text', () => { const r = readText('SPC\nRechnung DE89370400440532013000\nBetrag: 100,00 EUR\n'); assert.deepEqual([r.iban, r.cent], ['DE89370400440532013000', 10000]); });
test('spaces around the first lines of a Swiss code', () => { const t = ch().replace('SPC\n0200', 'SPC \n 0200'); assert.equal(lees(t)?.kind, 'ch'); assert.equal(readText(t).cent, null); });
