// Rekenkern van het betaalbestand: rijen uit Excel of e-facturen -> één SEPA-bestand (pain.001). Geen schermcode. Tests: test/sepa.test.mjs.
import * as B from './core.mjs';

// ---------------------------------------------------------------- rijen uit Excel: naam, IBAN, bedrag, kenmerk (volgorde maakt niet uit)
const isIban = (x) => /^[A-Z]{2}\d{2}[A-Z0-9 .-]{10,40}$/i.test(x) && /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(B.cleanIban(x));
const isBedrag = (x) => /[.,]\d{1,2}\D*$|€|EUR/i.test(x) && !B.isoDate(x) && B.parseAmount(x);
export function betaalRijen(tekst) {
  const rijen = [], fout = [], tabel = String(tekst).split(/\r?\n/).map((r) => r.split(/\t|;/).map((x) => x.trim()));
  // Welke kolom is het bedrag? De kop zegt het, anders de kolom waar de meeste cellen centen of een euroteken hebben. Een factuurnummer wordt zo nooit een bedrag.
  const kop = tabel.find((c) => c.some(Boolean)) ?? [], stem = [], getal = (x) => !isIban(x) && !B.isBic(x) && !B.isoDate(x) && B.parseAmount(x);
  tabel.forEach((c) => c.forEach((x, k) => { if (!isIban(x) && isBedrag(x)) stem[k] = (stem[k] ?? 0) + 1; }));
  const top = Math.max(0, ...stem.filter(Boolean)), kol = kop.some(isIban) ? -1 : kop.findIndex((x) => /^(bedrag|betrag|amount|summe|total|totaal|te betalen|zahlbetrag)/i.test(x)), geldKol = kol >= 0 ? kol : top ? stem.indexOf(top) : -1;
  tabel.forEach((cel, i) => {
    if (!cel.some(Boolean)) return;
    const ib = cel.findIndex(isIban), met = cel.flatMap((x, k) => (k !== ib && isBedrag(x) ? [k] : [])), los = cel.flatMap((x, k) => (getal(x) ? [k] : []));
    const a = geldKol >= 0 && getal(cel[geldKol] ?? '') && (kol >= 0 || met.length < 2) ? geldKol : met.length === 1 ? met[0] : !met.length && los.length === 1 ? los[0] : -1;
    if (ib < 0 && (a < 0 || cel === kop)) { if (cel !== kop) fout.push(i + 1); return; }
    if (ib < 0 || a < 0) return void fout.push(i + 1);
    // Een naam als HOFFMANN heeft de vorm van een BIC: alleen een BIC uit het land van de rekening telt.
    const iban = B.cleanIban(cel[ib]), bic = cel.find((x) => B.isBic(x) && x.slice(4, 6) === iban.slice(0, 2)) ?? '', rest = cel.filter((x, k) => k !== ib && k !== a && x && x !== bic && !(B.isBic(x) && x.endsWith('XXX')) && !B.isoDate(x) && !/^(EUR|€)$/i.test(x));
    // De naam is de eerste cel met letters en zonder cijfers; staat die er niet, dan de eerste cel met letters.
    const naam = rest.find((x) => /\p{L}{2}/u.test(x) && !/\d/.test(x)) ?? rest.find((x) => /\p{L}{2}/u.test(x)) ?? '';
    rijen.push({ name: B.clip(naam, 70), iban, bic, cent: B.parseAmount(cel[a]), ref: B.clip(rest.filter((x) => x !== naam).join(' '), 140) });
  });
  return { rijen, fout };
}

// ---------------------------------------------------------------- e-factuur (XRechnung, ZUGFeRD/Factur-X, Peppol): UBL of CII
/** XML -> boom zonder naamruimten: {n: naam, a: kenmerken, k: kinderen, t: tekst}. Verwijzingen naar buiten (DTD) worden geweigerd. */
export function boom(xml) {
  const x = String(xml).replace(/^\uFEFF/, ''); if (/<!DOCTYPE|<!ENTITY/i.test(x)) throw new Error('xml');
  // Een opening zonder sluiting laat het zoeken hieronder bij elke '<' tot het eind lopen: 50 KB rommel kostte zo seconden.
  if ([['<!--', '-->'], ['<![CDATA[', ']]>'], ['<?', '?>']].some(([a, b]) => x.lastIndexOf(a) > x.lastIndexOf(b))) throw new Error('xml');
  const top = { n: '', a: '', k: [], t: '' }, pad = [top]; let na = 0, n1 = 0;
  for (const m of x.matchAll(/<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<(\/?)([^\s/<>"']+)((?:\s(?:"[^"<]*"|'[^'<]*'|[^"'<>])*?)?)(\/?)>/g)) {
    if (++n1 > 5e5) throw new Error('xml'); // geen factuur heeft een half miljoen onderdelen
    const nu = pad.at(-1); nu.t += ent(x.slice(na, m.index)); na = m.index + m[0].length;
    if (m[1] !== undefined) nu.t += m[1];
    else if (m[3]) {
      const n = m[3].split(':').pop();
      if (m[2]) { if (pad.length < 2 || nu.n !== n) throw new Error('xml'); pad.pop(); } else { const e = { n, a: m[4], k: [], t: '' }; nu.k.push(e); if (!m[5]) pad.push(e); if (pad.length > 60) throw new Error('xml'); }
    }
  }
  if (pad.length !== 1 || top.k.length !== 1) throw new Error('xml');
  // Peppol verpakt een factuur soms in een envelop (SBDH): dan is de factuur erin wat telt.
  return top.k[0]?.n === 'StandardBusinessDocument' ? top.k[0].k.find((y) => /^(Invoice|CreditNote|CrossIndustryInvoice)$/.test(y.n)) ?? top.k[0] : top.k[0];
}
const ent = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|quot|apos|amp));/gi, (_, h, d, w) => (w ? { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[w.toLowerCase()] : String.fromCodePoint(h ? parseInt(h, 16) : +d)));
export const alle = (e, pad) => pad.split('/').reduce((l, n) => l.flatMap((y) => y.k.filter((k) => k.n === n)), e ? [e] : []);
export const een = (e, pad) => alle(e, pad)[0], tekst = (e, pad, n = 300) => B.clip(een(e, pad)?.t, n);
export const cent = (s) => (/^\s*[+-]?(\d+\.?\d*|\.\d+)\s*$/.test(s) ? Math.round(Number(s) * 100) : NaN);
const munt = (e) => /\bcurrencyID\s*=\s*["']\s*([^"'\s]+)/.exec(e?.a ?? '')?.[1] ?? '';
export const dag = (s) => (/^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : /^\d{4}-\d\d-\d\d/.test(s) ? s.slice(0, 10) : '');
const OVER = new Set(['1', '30', '31', '42', '57', '58', '97', 'ZZZ', '']); // overschrijving of niet nader bepaald; 59/49 = incasso, 48/54/55 = kaart
/** E-factuur -> {nr, seller, name, iban, bic, cent, ccy, ref, due, date, code, soort: 'betaal' | 'incasso' | 'credit' | 'anders' | 'nul' | 'valuta', total}. Werpt 'xml' of 'factuur'. */
export function eFactuur(xml, r = boom(xml)) {
  let f;
  if (r.n === 'CrossIndustryInvoice') {
    const T = een(r, 'SupplyChainTradeTransaction'), S = een(T, 'ApplicableHeaderTradeSettlement'), M = alle(S, 'SpecifiedTradeSettlementPaymentMeans'), V = een(T, 'ApplicableHeaderTradeAgreement/SellerTradeParty');
    const over = (k) => M.find((y) => een(y, `PayeePartyCreditorFinancialAccount/${k}`) && OVER.has(tekst(y, 'TypeCode'))), m = over('IBANID') ?? over('ProprietaryID') ?? M[0], som = een(S, 'SpecifiedTradeSettlementHeaderMonetarySummation');
    f = { nr: tekst(r, 'ExchangedDocument/ID'), type: tekst(r, 'ExchangedDocument/TypeCode'), date: dag(tekst(r, 'ExchangedDocument/IssueDateTime/DateTimeString')), seller: tekst(V, 'Name'), payee: tekst(S, 'PayeeTradeParty/Name'), acc: tekst(m, 'PayeePartyCreditorFinancialAccount/AccountName'),
      iban: tekst(m, 'PayeePartyCreditorFinancialAccount/IBANID') || tekst(m, 'PayeePartyCreditorFinancialAccount/ProprietaryID'), bic: tekst(m, 'PayeeSpecifiedCreditorFinancialInstitution/BICID'), code: tekst(m, 'TypeCode'),
      ref: tekst(S, 'PaymentReference'), ccy: tekst(S, 'InvoiceCurrencyCode'), munt: munt(een(som, 'DuePayableAmount')), codes: M.map((y) => tekst(y, 'TypeCode')), rek: M.map((y) => tekst(y, 'PayeePartyCreditorFinancialAccount/IBANID') || tekst(y, 'PayeePartyCreditorFinancialAccount/ProprietaryID')), machtiging: tekst(S, 'SpecifiedTradePaymentTerms/DirectDebitMandateID'), cent: cent(een(som, 'DuePayableAmount')?.t ?? ''), total: cent(een(som, 'GrandTotalAmount')?.t ?? ''), due: dag(alle(S, 'SpecifiedTradePaymentTerms/DueDateDateTime/DateTimeString').map((y) => y.t.trim())[0] ?? '') };
  } else if (r.n === 'Invoice' || r.n === 'CreditNote') {
    const M = alle(r, 'PaymentMeans'), m = M.find((y) => een(y, 'PayeeFinancialAccount/ID') && OVER.has(tekst(y, 'PaymentMeansCode'))) ?? M[0], V = een(r, 'AccountingSupplierParty/Party'), som = een(r, 'LegalMonetaryTotal');
    f = { nr: tekst(r, 'ID'), type: r.n === 'CreditNote' ? '381' : tekst(r, 'InvoiceTypeCode'), date: dag(tekst(r, 'IssueDate')), seller: tekst(V, 'PartyLegalEntity/RegistrationName') || tekst(V, 'PartyName/Name'), payee: tekst(r, 'PayeeParty/PartyName/Name'), acc: tekst(m, 'PayeeFinancialAccount/Name'),
      iban: tekst(m, 'PayeeFinancialAccount/ID'), bic: tekst(m, 'PayeeFinancialAccount/FinancialInstitutionBranch/ID'), code: tekst(m, 'PaymentMeansCode'),
      ref: tekst(m, 'PaymentID'), ccy: tekst(r, 'DocumentCurrencyCode'), munt: munt(een(som, 'PayableAmount')), codes: M.map((y) => tekst(y, 'PaymentMeansCode')), rek: M.map((y) => tekst(y, 'PayeeFinancialAccount/ID')), machtiging: M.map((y) => tekst(y, 'PaymentMandate/ID')).find(Boolean), cent: cent(een(som, 'PayableAmount')?.t ?? ''), total: cent(een(som, 'TaxInclusiveAmount')?.t ?? ''), due: dag(tekst(r, 'DueDate') || tekst(m, 'PaymentDueDate')) };
  } else throw new Error('factuur');
  if (!Number.isFinite(f.cent) || !f.ccy) throw new Error('factuur');
  // Creditnotacodes: EN 16931, regel BR-CL-01. Een incasso naast een overschrijving telt als incasso, anders betaal je twee keer.
  const incasso = f.machtiging || f.codes.some((c) => /^(49|59)$/.test(c));
  // First whether there is anything to pay, then the currency: a credit note in dollars is still a credit note.
  const soort = /^(81|83|261|262|296|308|381|396|420|458|502|503|532)$/.test(f.type) || f.cent < 0 ? 'credit' : f.cent === 0 ? 'nul' : incasso ? 'incasso' : !OVER.has(f.code) ? 'anders' : f.ccy !== 'EUR' || (f.munt && f.munt !== 'EUR') ? 'valuta' : 'betaal';
  return { nr: f.nr, seller: f.seller, name: B.clip(f.acc || f.payee || f.seller, 70), iban: /^[A-Z]{2}\d{2}/.test(B.cleanIban(f.iban)) ? B.cleanIban(f.iban) : String(f.iban ?? '').trim(), bic: B.cleanIban(f.bic), cent: f.cent, ccy: f.munt || f.ccy, ref: B.clip(f.ref || f.nr, 140), due: f.due, date: f.date, code: f.code, total: f.total, soort, meer: new Set(f.rek.map(B.cleanIban).filter(Boolean)).size > 1 };
}

// ---------------------------------------------------------------- controle van de lijst
/** Per rij wat er mis is: 'naam' | 'iban' | 'eigen' (de rekening die betaalt: vaak een factuur die je zelf stuurde) | 'bic' (rekening buiten de EER) | 'bedrag', en een waarschuwing 'dubbel' als dezelfde betaling er twee keer in staat. */
export function keur(rijen, eigen = '') {
  const gezien = new Map(), zelf = B.cleanIban(eigen);
  return rijen.map((r, i) => {
    const mis = [!schoon(r.name).length && 'naam', B.checkIban(r.iban) !== 'ok' ? 'iban' : B.cleanIban(r.iban) === zelf ? 'eigen' : B.needsBic(r.iban) && !B.isBic(r.bic || '') && 'bic', !(Number.isInteger(r.cent) && r.cent > 0 && r.cent <= 99999999999) && 'bedrag'].filter(Boolean);
    const k = [B.cleanIban(r.iban), r.cent, schoon(r.ref).toUpperCase()].join('|'), eerder = gezien.get(k); if (eerder === undefined) gezien.set(k, i);
    return { mis, dubbel: eerder ?? -1 };
  });
}

// ---------------------------------------------------------------- pain.001
const NAAR = { ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss', æ: 'ae', Æ: 'Ae', ø: 'o', Ø: 'O', å: 'a', Å: 'A', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ð: 'd', þ: 'th', œ: 'oe', Œ: 'Oe', ı: 'i', '&': '+', '’': "'", '‘': "'", '´': "'", '`': "'", '–': '-', '—': '-', _: '-', '€': 'EUR' };
/** Alleen de tekens die elke SEPA-bank aanneemt; ä wordt ae, é wordt e. Een / aan het begin of eind en // mogen niet. */
export const schoon = (s, n = 70) => B.clip([...String(s ?? '').normalize('NFC')].map((c) => NAAR[c] ?? c).join('').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^A-Za-z0-9/\-?:().,'+ ]/g, ' ').replace(/\/{2,}/g, '/'), n).replace(/^[/ ]+|[/ ]+$/g, '');
const VORM = /^(gmbh|mbh|ohg|kg|ag|ug|se|eg|ev|co|ltd|llc|inc|bv|nv|vof|sa|sarl|sas|srl|spa|und|and|the|van|der|den|de|von|en|et)$/;
/** Staat de rekening op een andere naam dan de leverancier? Dezelfde als alle woorden van de kortste naam in de andere staan. */
export const andereNaam = (a, b) => { const w = (s) => (schoon(s, 300).toLowerCase().replace(/\./g, '').match(/[a-z0-9]{2,}/g) ?? []).filter((y) => !VORM.test(y)), [m, n] = [w(a), w(b)].sort((x, y) => x.length - y.length); return !!a && !!b && schoon(a).toLowerCase() !== schoon(b).toLowerCase() && (!m.length || !m.every((y) => n.includes(y))); };
/** Letters die geen enkele SEPA-bank aanneemt (Grieks, Cyrillisch): die vallen in het bestand weg. */
export const verlies = (s) => [...String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '')].some((c) => /\p{L}/u.test(c) && !NAAR[c] && !/[A-Za-z]/.test(c));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const geld = (c) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
/** Belgisch gestructureerd kenmerk (+++010/8068/17183+++) -> 12 cijfers, of ''. Laatste twee = eerste tien mod 97 (Febelfin §3.4). */
export const ogm = (ref) => { const d = String(ref ?? '').replace(/[+*/\s]/g, ''); return /^\d{12}$/.test(d) && (Number(d.slice(0, 10)) % 97 || 97) === Number(d.slice(10)) ? d : ''; };
export const totaal = (rijen) => rijen.reduce((s, r) => s + r.cent, 0);
/** Eerstvolgende werkdag (ma-vr) vanaf d; feestdagen kent de bank zelf. */
export function werkdag(d) { const x = new Date(`${d}T12:00:00Z`); while ([0, 6].includes(x.getUTCDay())) x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }
/** van = {name, iban}; rijen = [{name, iban, bic?, cent, ref}]. versie '09' (nu) of '03' (oudere banksoftware). */
export function pain001({ van, rijen, dag: wanneer, id, nu = new Date(), versie = '09' }) {
  if (!rijen.length) throw new Error('leeg');
  if (!schoon(van.name)) throw new Error('vanNaam');
  if (B.checkIban(van.iban) !== 'ok') throw new Error('vanIban');
  if (keur(rijen, van.iban).some((k) => k.mis.length)) throw new Error('rij');
  if (!/^\d{4}-\d\d-\d\d$/.test(wanneer)) throw new Error('dag');
  const nieuw = versie === '09', BIC = nieuw ? 'BICFI' : 'BIC', ns = `urn:iso:std:iso:20022:tech:xsd:pain.001.001.${versie}`, n = rijen.length, som = geld(totaal(rijen));
  const mid = schoon(id ?? `BH-${nu.toISOString().replace(/\D/g, '').slice(0, 14)}`, 35);
  const bank = (bic) => `<FinInstnId>${B.isBic(bic || '') ? `<${BIC}>${bic}</${BIC}>` : '<Othr><Id>NOTPROVIDED</Id></Othr>'}</FinInstnId>`;
  const vast = (wie, ref) => `<RmtInf><Strd><CdtrRefInf><Tp><CdOrPrtry><Cd>SCOR</Cd></CdOrPrtry><Issr>${wie}</Issr></Tp><Ref>${ref}</Ref></CdtrRefInf></Strd></RmtInf>`;
  const kenmerk = ({ ref, iban }) => { const s = schoon(ref, 140), be = /^BE/i.test(B.cleanIban(iban)) && ogm(ref); return !s ? '' : be ? vast('BBA', be) : B.validRf(s) ? vast('ISO', B.cleanIban(s)) : `<RmtInf><Ustrd>${esc(s)}</Ustrd></RmtInf>`; };
  const post = (r, i) => `<CdtTrfTxInf><PmtId><EndToEndId>${mid.slice(0, 30)}-${i + 1}</EndToEndId></PmtId><Amt><InstdAmt Ccy="EUR">${geld(r.cent)}</InstdAmt></Amt>${B.isBic(r.bic || '') ? `<CdtrAgt>${bank(r.bic)}</CdtrAgt>` : ''}<Cdtr><Nm>${esc(schoon(r.name))}</Nm></Cdtr><CdtrAcct><Id><IBAN>${B.cleanIban(r.iban)}</IBAN></Id></CdtrAcct>${kenmerk(r)}</CdtTrfTxInf>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Document xmlns="${ns}"><CstmrCdtTrfInitn><GrpHdr><MsgId>${mid}</MsgId><CreDtTm>${nu.toISOString().slice(0, 19)}</CreDtTm><NbOfTxs>${n}</NbOfTxs><CtrlSum>${som}</CtrlSum><InitgPty><Nm>${esc(schoon(van.name))}</Nm></InitgPty></GrpHdr>\n<PmtInf><PmtInfId>${mid.slice(0, 33)}-1</PmtInfId><PmtMtd>TRF</PmtMtd><BtchBookg>true</BtchBookg><NbOfTxs>${n}</NbOfTxs><CtrlSum>${som}</CtrlSum><PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl></PmtTpInf><ReqdExctnDt>${nieuw ? `<Dt>${wanneer}</Dt>` : wanneer}</ReqdExctnDt><Dbtr><Nm>${esc(schoon(van.name))}</Nm></Dbtr><DbtrAcct><Id><IBAN>${B.cleanIban(van.iban)}</IBAN></Id></DbtrAcct><DbtrAgt>${bank(van.bic)}</DbtrAgt><ChrgBr>SLEV</ChrgBr>\n${rijen.map(post).join('\n')}\n</PmtInf></CstmrCdtTrfInitn></Document>\n`;
}
