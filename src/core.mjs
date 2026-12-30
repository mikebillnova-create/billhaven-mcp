// BillHaven core: payment QR codes, payment references and bank files. MIT licence.
// Pure functions: no network, no DOM, no dependencies. The web app, the npm package and the MCP server all use this one file.

// ---------------------------------------------------------------- amounts (always in cents)
/** "1.234,56", "1,234.56", "12,5", "12" -> cents. null when it is not an amount. */
export function parseAmount(s) {
  const t = String(s ?? '').replace(/[€\s\u00a0']|EUR/gi, '');
  if (!/^\d[\d.,]*$/.test(t)) return null;
  const dot = t.lastIndexOf('.'), comma = t.lastIndexOf(','), dec = Math.max(dot, comma);
  let whole = t, rest = '';
  if (dec >= 0) {
    const after = t.slice(dec + 1), both = dot >= 0 && comma >= 0;
    // "1.234" is a thousand; "1.23" and "1.2" are decimals
    if (after.length <= 2 || (both && after.length !== 3)) { whole = t.slice(0, dec); rest = after; }
    if (rest.length > 2) return null;
  }
  const groups = whole.split(/[.,]/);
  if (groups.length > 1 && !(groups[0].length >= 1 && groups[0].length <= 3 && groups.slice(1).every((g) => g.length === 3))) return null;
  const cent = Number(groups.join('') || '0') * 100 + Number((rest + '00').slice(0, 2));
  return Number.isSafeInteger(cent) && cent >= 1 && cent <= 99_999_999_999 ? cent : null;
}
export const formatAmount = (cent, lang = 'en') =>
  new Intl.NumberFormat({ en: 'en-IE', nl: 'nl-NL', de: 'de-DE' }[lang] || lang, { style: 'currency', currency: 'EUR' }).format(cent / 100);
/** Bank files write amounts with a sign: "-12,50", "12,50-", "(12.50)", "+12,50". */
const signed = (s) => { const t = String(s ?? '').trim(); if (t.length > 40) return null; const neg = /^[-−(]|-$/.test(t); const c = parseAmount(t.replace(/^[+\-−(]+|[)\-]+$/g, '')); return c === null ? null : neg ? -c : c; };

// ---------------------------------------------------------------- IBAN and payment reference
export const cleanIban = (s) => String(s ?? '').replace(/[\s.-]/g, '').toUpperCase();
export const prettyIban = (s) => cleanIban(s).replace(/(.{4})(?=.)/g, '$1 ');
export const mod97 = (s) => {
  let r = 0;
  for (const c of s) { const v = parseInt(c, 36); r = (v > 9 ? r * 100 + v : r * 10 + v) % 97; }
  return r;
};
// Lengths from the IBAN registry, SEPA countries only: a payment QR to a country outside SEPA works nowhere.
export const SEPA = { AD: 24, AL: 28, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18, FR: 27, GB: 22, GI: 23, GR: 27, HR: 21, HU: 28, IE: 22, IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MD: 24, ME: 22, MK: 19, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, RS: 22, SE: 24, SI: 19, SK: 24, SM: 27, VA: 22 };
/** 'ok' | 'empty' | 'format' | 'country' | 'length' | 'checksum' */
export function checkIban(s) {
  const i = cleanIban(s);
  if (!i) return 'empty';
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(i)) return 'format';
  const len = SEPA[i.slice(0, 2)];
  if (!len) return 'country';
  if (i.length !== len) return 'length';
  return mod97(i.slice(4) + i.slice(0, 4)) === 1 ? 'ok' : 'checksum';
}
/** ISO 11649 creditor reference (RF + 2 check digits), so a typing mistake never matches by accident. */
export function makeRf(core) {
  const k = String(core).toUpperCase();
  return `RF${String(98 - mod97(k + 'RF00')).padStart(2, '0')}${k}`;
}
export function validRf(ref) {
  const r = String(ref ?? '').replace(/[\s.-]/g, '').toUpperCase();
  return /^RF\d{2}[0-9A-Z]{1,21}$/.test(r) && mod97(r.slice(4) + r.slice(0, 4)) === 1;
}
export const prettyRf = (r) => r.replace(/(.{4})(?=.)/g, '$1 ');
export function randomRf(random = globalThis.crypto) {
  return makeRf([...random.getRandomValues(new Uint8Array(12))].map((x) => x % 10).join(''));
}
/** Every valid RF reference with 12 digits in free text, also when a bank put spaces in it. */
export function findRf(text) {
  const out = [];
  for (const m of String(text ?? '').toUpperCase().matchAll(/R\s?F((?:[ .\-/]?\d){14})(?!\d)/g)) {
    const r = 'RF' + m[1].replace(/\D/g, '');
    if (validRf(r) && !out.includes(r)) out.push(r);
  }
  return out;
}

// ---------------------------------------------------------------- Czech account numbers
const WEIGHT = [1, 2, 4, 8, 5, 10, 9, 7, 3, 6], mod11 = (s) => [...s].reverse().reduce((a, c, i) => a + Number(c) * WEIGHT[i], 0) % 11 === 0;
/** Czech IBAN -> {text: '19-2000145399/0800', ok}. ok is false when the number breaks the check of ČNB decree 169/2011. */
export function czAccount(iban) {
  const m = /^CZ\d{2}(\d{4})(\d{6})(\d{10})$/.exec(cleanIban(iban)); if (!m) return null;
  const pre = m[2].replace(/^0+/, ''), nr = m[3].replace(/^0+/, '');
  return { text: `${pre && pre + '-'}${nr || '0'}/${m[1]}`, bank: m[1], ok: mod11(m[2]) && mod11(m[3]) && (nr.match(/[1-9]/g) || []).length >= 2 };
}
/** '19-2000145399/0800' -> IBAN, or '' when it is not a valid Czech account number. */
export function czIban(text) {
  const m = /^(?:(\d{1,6})\s*-\s*)?(\d{2,10})\s*\/\s*(?!0000)(\d{4})$/.exec(String(text ?? '').replace(/[\u2010-\u2015]/g, '-').replace(/(?<=\d) (?=\d)/g, '').trim()); if (!m) return '';
  const b = m[3] + (m[1] || '').padStart(6, '0') + m[2].padStart(10, '0'), iban = `CZ${String(98 - mod97(b + 'CZ00')).padStart(2, '0')}${b}`; return czAccount(iban).ok ? iban : '';
}

// ---------------------------------------------------------------- payment QR (EPC069-12, also known as GiroCode)
export const clip = (s, n) => String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, n);
/** EPC069-12 leaves the BIC out inside the EEA and asks for it elsewhere in SEPA. */
const NOT_EEA = new Set(['AD', 'AL', 'CH', 'GB', 'GI', 'MC', 'MD', 'ME', 'MK', 'RS', 'SM', 'VA']);
export const needsBic = (iban) => NOT_EEA.has(cleanIban(iban).slice(0, 2));
export const isBic = (s) => /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(s);
/** {name, iban, cent, ref, bic?} -> the text that goes into the QR code. Check the fields first (checkIban, parseAmount). cent 0 or null leaves the amount open. */
export function epc(b) {
  // An RF reference belongs in the structured field, but more bank apps take over the free text field. Without an amount the payer fills it in (donations).
  const lines = ['BCD', '002', '1', 'SCT', b.bic || '', b.name, b.iban, b.cent ? `EUR${Math.floor(b.cent / 100)}.${String(b.cent % 100).padStart(2, '0')}` : '', '', '', b.ref || ''];
  while (lines.at(-1) === '') lines.pop();
  const p = lines.join('\n');
  if (new TextEncoder().encode(p).length > 331) throw new Error('too_long');
  return p;
}
export function parseEpc(payload) {
  const r = String(payload ?? '').replace(/\r\n?/g, '\n').split('\n').map((x) => x.trim());
  if (r[0] !== 'BCD' || r[3] !== 'SCT') return null;
  const m = /^EUR(\d+(?:\.\d{1,2})?)$/.exec(r[7] || '');
  return { name: r[5] || '', iban: cleanIban(r[6]), ...(r[4] && { bic: r[4] }), cent: m ? Math.round(Number(m[1]) * 100) : null, ref: r[9] || r[10] || '' };
}

/** The text of a Swiss QR-bill or a Czech QR platba. Those are in francs or crowns, so never read them as a bill in euros. */
export const isLandQr = (s) => /^\s*(?:SPC[^\S\r\n]*[\r\n]\s*\d{4}\s*[\r\n]|S[PC]D\*\d+\.\d+\*)/i.test(String(s ?? ''));

// ---------------------------------------------------------------- reading pasted invoice text
/** Finds IBAN, amount, name, reference and due date in pasted invoice text. Anything uncertain stays empty. */
export function readText(text) {
  const t = String(text ?? '').replace(/\u00a0/g, ' ');
  const e = parseEpc(t.trim());
  if (e) return e;
  const out = { iban: '', cent: null, name: '', ref: '', due: '' };
  if (isLandQr(t)) return out;
  for (const m of t.toUpperCase().matchAll(/\b[A-Z]{2}\d{2}(?:[ .-]?[A-Z0-9]){11,30}/g)) {
    const len = SEPA[m[0].slice(0, 2)], i = len && cleanIban(m[0]).slice(0, len);
    if (i && checkIban(i) === 'ok') { out.iban = i; break; }
  }
  const lines = t.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const amounts = (r) => [...r.matchAll(/(?<![\d.,:/-])\d{1,3}(?:[., ]\d{3})*[.,]\d{2}(?![\d.,-]|\s?%)/g)].map((m) => parseAmount(m[0])).filter(Boolean);
  const total = lines.filter((r) => /te betalen|te voldoen|totaal|to pay|amount due|balance due|total|zahlbetrag|gesamt|rechnungsbetrag|zu zahlen/i.test(r) && !/subtot|excl|netto|zwischen/i.test(r)).flatMap(amounts);
  const all = lines.flatMap(amounts);
  out.cent = total.length ? Math.max(...total) : new Set(all).size === 1 ? all[0] : null;
  // The receiver: "t.n.v. X" also occurs in the middle of a sentence, so stop where the sentence goes on.
  const STOP = /\s*(?:[;|·•\n(]|,(?!\s*(?:Inc|Ltd|LLC)\b)|\s[-–]\s|\b(?:onder vermelding|met vermelding|o\.?v\.?v\b|o\.v\.v|onder opgave|inzake|graag|quoting|with (?:the )?reference|please|reference|unter angabe|mit (?:dem )?verwendungszweck|verwendungszweck|bei der|bank(?:leitzahl)?:|bic|swift|iban|rekening|konto|account|sort code|kvk|btw|ust|vat|tel|e-?mail|factuur|rechnung|invoice)\b|\s(?:te|in)\s(?=[A-Z])|\s(?=[A-Z]{2}\d{2}[ \dA-Z]{10})).*$/is;
  const tidy = (x) => { const y = clip(x.replace(STOP, ''), 70).replace(/[\s,:-]+$/, ''); return /[A-Za-zÀ-ž]{4,}\.$/.test(y) ? y.slice(0, -1) : y; };
  const who = (re) => { const m = re.exec(t); return m ? tidy(m[1]) : ''; };
  out.name = who(/(?<![\p{L}\d])(?:t\.?\s?n\.?\s?v\.?|ten name van|name of account|account (?:holder|name)|payable to|in favou?r of|beneficiary|payee|kontoinhaber(?:in)?|zahlungsempfänger(?:in)?|rekeninghouder|naam (?:ontvanger|begunstigde)|begunstigde)\s*[:.]?\s+([^\n]+)/iu)
    || who(/^[ \t]*(?:naam|empfänger)\s*[:.]?\s+([^\n]+)/imu);
  // The payment reference: it always has a digit in it and is never a date or an amount.
  const REF = String.raw`(\d{2,}(?: \d{2,})+(?![\d.,/-])|[A-Z0-9][A-Z0-9./_-]{0,34})`;
  const ref = (label) => {
    for (const m of t.matchAll(new RegExp(String.raw`(?<![\p{L}\d])(?:${label})\s*[:#.]?\s*#?${REF}`, 'giu'))) {
      const v = m[1].replace(/[./_-]+$/, '');
      if (/\d/.test(v) && v.length > 1 && !isoDate(v) && !/^\d{1,3}(?:[.,]\d{3})*[.,]\d{2}$/.test(v)) return clip(v, 140);
    }
    return '';
  };
  const NR = String.raw`factuur\s?-?(?:nummer|nr\.?|no\.?)|rechnungs?\s?-?(?:nummer|nr\.?|no\.?)|invoice\s?(?:number|nr\.?|no\.?|num\.?|#|id)`;
  // Table layout: "Invoice number  Date" on one line, the values on the next.
  const row = lines.findIndex((r) => new RegExp(`^(?:${NR})(?!\\d)`, 'i').test(r) && !/\d/.test(r)), cell = row >= 0 ? /^[A-Z0-9][A-Z0-9./_-]*/i.exec(lines[row + 1] || '')?.[0] || '' : '';
  out.ref = ref('betalingskenmerk|payment ref(?:erence)?|verwendungszweck') || ref(String.raw`(?:onder vermelding van|o\.?\s?v\.?\s?v\.?|unter angabe|quoting)(?:\s(?:het|de|der|des|the|van))*(?:\s(?:${NR}))?`)
    || ref(NR) || (/\d/.test(cell) && !isoDate(cell) ? cell : '') || ref('factuur|rechnung|invoice') || ref(String.raw`(?<!(?:uw|your|ihre?)\s)(?:kenmerk|reference)`);
  const d = /(?:vervaldatum|uiterlijk|v[oó][oó]r(?= \d)|due(?: date)?|pay by|fällig(?: am)?|zahlbar bis|bis(?: zum)?(?= \d))\D{0,12}(\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{4})/i.exec(t);
  if (d) out.due = isoDate(d[1]);
  return out;
}
/** dd-mm-yyyy, dd.mm.yyyy, dd/mm/yyyy or yyyy-mm-dd -> yyyy-mm-dd; '' for an impossible date. */
export function isoDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) || (() => { const k = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(String(s).trim()); return k && [0, k[3], k[2].padStart(2, '0'), k[1].padStart(2, '0')]; })();
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? `${m[1]}-${m[2]}-${m[3]}` : '';
}
/** Bank dates also come as 20261228, 28.12.26 and "2026-12-28 10:33:12". Unknown forms stay as they are. */
function bankDate(s) {
  const t = String(s ?? '').trim().split(/[ T]/)[0];
  const k = /^(\d{4})(\d{2})(\d{2})$/.exec(t), j = /^(\d{1,2}[./-]\d{1,2}[./-])(\d{2})$/.exec(t);
  return isoDate(k ? `${k[1]}-${k[2]}-${k[3]}` : j ? `${j[1]}20${j[2]}` : t) || t;
}

// ---------------------------------------------------------------- bank file: CSV
/** CSV rows with quotes and line breaks inside quotes. Without `sep` the first line decides. */
export function parseCsv(text, sep) {
  const t = String(text).replace(/^\ufeff/, '');
  if (!sep) { const head = t.split(/\r?\n/, 1)[0]; sep = [';', ',', '\t'].map((s) => [head.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1]; }
  // Each row remembers its line in the file (not enumerable, so rows stay plain arrays).
  let line = 1; const row = () => Object.defineProperty([], 'line', { value: line, writable: true }), rows = [row()]; let cell = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]; if (c === '\n') line++;
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell) q = true;
    else if (c === sep) { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n' && !cell.trim() && !rows.at(-1).length) { cell = ''; rows.at(-1).line = line; } // an empty line
    else if (c === '\n') { rows.at(-1).push(cell.replace(/\r$/, '')); cell = ''; if (rows.push(row()) > 1e6) throw new Error('rows'); }
    else cell += c;
  }
  rows.at(-1).push(cell.replace(/\r$/, ''));
  return rows.filter((r) => r.some((x) => x.trim()));
}
const NUMBER = /^[+\-−(]?\s?(?:(?:€|EUR)\s?)?\d[\d.,'\s]*[)-]?(\s?EUR|\s?€)?$/;
const OUT = /^(af|afschrijving(en)?|debet|debit|d|s|soll|dbit|out|lastschrift)$/i;
/** Column numbers when this row is the heading of a bank export, else null. The rows below must have a number in the amount column. */
function heading(rows, at) {
  const head = rows[at].map((k) => k.trim().toLowerCase()), find = (re) => head.findIndex((k) => re.test(k)), all = (re) => head.flatMap((k, i) => (re.test(k) ? [i] : []));
  if (head.length < 2 || head.length > 200) return null;
  let amount = find(/^(bedrag|amount|betrag|transactiebedrag|montant|importe|importo|umsatz(?!typ|art|anz))/);
  // Czech banks can put the original amount and the costs next to the booked amount.
  const cz = head.some((k) => /^(částka|castka|objem|zaúčtovan|proti[úu][čc]|m[ěe]na( [úu][čc]tu)?$|číslo (proti)?účtu|cislo (proti)?uctu|kód banky|kod banky|datum (proveden|zaúčtov|zauctov|splatnosti))/.test(k));
  if (amount < 0 && cz) amount = [/^zaúčtovaná částka/, /^částka v měně účtu/, /^(částka|castka|objem)(?!.*(poplat|původn|puvodn))/].map(find).find((i) => i >= 0) ?? -1;
  // Wise has a second export with a source and a target amount next to each other; PayPal calls the amount Gross.
  const wise = { from: find(/^source amount/), to: find(/^target amount/), fee: find(/^source fee amount/), fromCcy: find(/^source currency/), toCcy: find(/^target currency/) }, both = amount < 0 && wise.from >= 0 && wise.to >= 0;
  if (both) amount = wise.from;
  if (amount < 0) amount = find(/^(gross|brutto|bruto)$/);
  if (amount < 0) amount = find(/bedrag|amount|betrag/);
  const c = {
    amount, credit: find(/^(credit|crédit|haben|gutschrift|bijschrijving|paid in|money in)\b(?!.*debit)/), debit: find(/^(debit|débit|debet|soll|belastung|lastschrift|afschrijving|paid out|money out)\b(?!.*credit)/),
    dir: find(/af ?\/? ?bij|debit ?\/? ?credit|credit ?\/? ?deb[ie]t|soll ?\/ ?haben|^dc$|direction/), date: [/^datum (zaúčtov|zauctov)/, /^datum proveden/, /^(completed date|date completed|finished on|booking date|buchungstag|buchungsdatum|datum|date)/, /datum|date|buchung(stag)?$/].map(find).find((i) => i >= 0) ?? -1, state: find(/^(status|state|info)$/),
    ...(both && { wise }), fee: both ? wise.fee : head.includes('balance') ? find(/^fee$/) : -1, net: find(/^(net|netto)$/), memo: find(/^balance impact$/), balance: find(/^(saldo na |running balance$|balance$)/),
    cz, account: find(/^(auftragskonto|iban\/bban|rekening|rekeningnummer|account|account name|číslo účtu|cislo uctu)$/), iban: find(/^(tegenrekening|partner iban|counterparty$|payee account number|account number|kontonummer|beneficiary iban|protiúčet|protiucet|číslo protiúčtu|číslo účtu protistrany|iban$)/), code: find(/^(kód banky|kod banky protiuctu)$/),
    names: all(/^(naam \/ omschrijving|naam tegenpartij|naam|name|partner name|counterparty name|payer( name)?|payee( name)?|merchant|beg[uü]n?e?stigter|beguenstigter|auftraggeber|empf[aä]e?nger|zahlungspflichtig|zahlungsempf|source name|target name|název protiúčtu|nazev protiuctu|název protistrany)/),
    texts: all(/^(mededelingen|omschrijving(-\d)?|description|verwendungszweck|payment reference|reference|betalingskenmerk|invoice number|remittance|note|zpráva|zpráva pro příjemce|popis pro prijemce|variabilní symbol)$/).concat(cz ? all(/^vs$/) : []), ccy: head.flatMap((k, i) => (/^(currency|valuta|valutacode|munt|muntsoort|devise|devies|w.{1,2}hrung|m[ěe]na( [úu][čc]tu)?)$/.test(k) ? [i] : [])),
  };
  const cols = c.amount >= 0 ? [c.amount] : c.credit >= 0 ? [c.credit, c.debit].filter((i) => i >= 0) : [];
  c.head = head;
  return cols.length && rows.slice(at + 1, at + 6).some((r) => cols.some((i) => NUMBER.test((r[i] || '').trim()))) ? c : null;
}
// Three Dutch exports have no heading. The balance or the direction column proves that we read the right column.
function headless(rows) {
  const r = rows[0], cents = (s) => Math.round(Number(String(s).replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) * 100);
  if (r.length >= 7 && /^(debet|credit)$/i.test(r[3]) && NUMBER.test(r[2])) return { amount: 2, dir: 3, date: 0, account: 1, names: [4], iban: 5, texts: [7] }; // Triodos
  if (r.length >= 17 && /^[A-Z]{3}$/.test(r[7]) && /^[A-Z]{3}$/.test(r[9]) && NUMBER.test(r[10])) return { amount: 10, date: 0, ccy: [9], account: 1, iban: 2, names: [3], texts: [17] }; // ASN, SNS
  if (r.length >= 8 && /^[A-Z]{3}$/.test(r[1]) && /^\d{8}$/.test(r[2]) && cents(r[4]) - cents(r[3]) === cents(r[6])) return { amount: 6, date: 2, ccy: [1], account: 0, balance: 4, texts: [7], skip: [3, 5] }; // ABN AMRO (tab)
  return null;
}
// A file without a currency column can name it in the heading ("Gutschrift in CHF") or above the table ("Currency: CHF"). Only then it is not the euro.
const UNIT = /\b(aed|aud|bgn|brl|cad|chf|cny|czk|dkk|eur|gbp|hkd|huf|ils|inr|isk|jpy|nok|nzd|pln|ron|sek|sgd|thb|try|usd|zar)\b/i;
const crowns = (s) => s.replace(/\bkč(?!\p{L})/giu, 'CZK').replace(/€/g, ' EUR ');
const unitOf = (c, above) => (UNIT.exec(crowns(`${c.head?.[c.amount] || ''} ${c.head?.[c.credit] || ''}`)) || UNIT.exec(above.map((r) => /(?:w.{1,2}hrung|currency|munt|muntsoort|devises?|m[eě]na(?: [úu][čc]tu)?)\W{1,4}([a-z]{3})\b/i.exec(crowns(r.join(' ')))?.[1]).find(Boolean) || ''))?.[1].toUpperCase() || (c.cz ? 'CZK' : 'EUR');
const NOT_BOOKED = /vorgemerkt|pending|revert|declin|failed|cancel|refunded|denied|expired|on hold|geweigerd|geannuleerd|refus|storniert/i;
/** The other account. Only a payment in crowns in a Czech file turns 19-2000145399/0800 into an IBAN: Slovak numbers look the same and get another country. */
const other = (nr, bank, cz, ccy) => { const x = cz && bank && nr && !nr.includes('/') ? `${nr}/${bank}` : nr; return (cz && ccy === 'CZK' && czIban(x)) || (cz && /^\d[\d -]*(\/\d{4})?$/.test(x) ? x : cleanIban(nr)); };
/**
 * Every row of a bank CSV: {rows: [{nr, date, cent, ccy, name, iban, text, ref, account, status, line, balance, all}], unread, named}.
 * status is '' for a booking, 'pending' for not booked or refused. unread = rows with a date but no amount. Throws 'columns' when no amount column is recognised.
 */
export function csvTable(text) {
  // The first part of the file tells the separator and the heading; after that the whole file is read once.
  let best = null; const start = text.length > 2e5 ? text.slice(0, 2e5) : text;
  for (const sep of [';', ',', '\t']) {
    const rows = parseCsv(start, sep);
    for (let i = 0; i < Math.min(rows.length, 40); i++) {
      const c = heading(rows, i);
      if (c) { if (!best || rows[i].length > best.width) best = { c, sep, from: i + 1, width: rows[i].length }; break; }
    }
    if (!best && rows.length) { const c = headless(rows); if (c) best = { c, sep, from: 0, width: 0 }; }
  }
  if (!best) throw new Error('columns');
  const { c } = best, every = parseCsv(text, best.sep), rows = every.slice(best.from), unit = c.ccy?.length && !c.cz ? 'EUR' : unitOf(c, every.slice(0, best.from)), cell = (r, i) => (i >= 0 ? (r[i] || '').trim() : ''), at = (r, i) => cell(r, i ?? -1), money = (s) => (/^[+-]?0+([.,]0+)?$/.test(s) ? 0 : signed(s));
  // 12/28/2026 can only be American; then the whole file is.
  const slash = rows.map((r) => /^(\d{1,2})\/(\d{1,2})\/\d{4}/.exec(at(r, c.date))).filter(Boolean), us = slash.some((m) => +m[2] > 12) && !slash.some((m) => +m[1] > 12);
  // `all` is where an invoice number is looked for: dates, amounts and balances are not part of that.
  const skip = new Set([c.amount, c.credit, c.debit, c.balance, c.fee, c.net, c.date, c.account, ...(c.skip || []), ...(c.head || []).flatMap((k, i) => (/datum|\bdate\b|buchungstag|valuta|wertstellung|(created|finished) on$|amount|betrag|bedrag|částka|castka|objem|poplat|saldo|balance/.test(k) && !/ref|kenmerk|betreff|n[ru]m|number|omschr|descr|invoice|factuur|rechnung/.test(k) ? [i] : []))]);
  const out = [], unread = [], names = c.names || [], own = (k, re) => re.test(c.head?.[k] || '');
  rows.forEach((r, k) => {
    let cent = c.amount >= 0 ? money(cell(r, c.amount)) : null, own3 = (c.ccy || []).map((i) => crowns(cell(r, i)).trim().toUpperCase()).filter((x) => /^[A-Z]{3}$/.test(x)), ccy = own3.find((x) => x !== 'EUR') || own3[0] || (c.cz && /€|EUR/i.test(cell(r, c.amount)) ? 'EUR' : unit), fee = 0;
    if (c.amount < 0) { const plus = signed(cell(r, c.credit)), min = signed(cell(r, c.debit)); cent = plus ? Math.abs(plus) : min ? -Math.abs(min) : [c.credit, c.debit].some((i) => money(cell(r, i)) === 0) ? 0 : null; }
    if (cent !== null && OUT.test(at(r, c.dir))) cent = -Math.abs(cent);
    if (c.wise) { const inn = /^in$/i.test(at(r, c.dir)); const own = cell(r, inn ? c.wise.toCcy : c.wise.fromCcy).toUpperCase(); ccy = !own ? 'EUR' : /^[A-Z]{3}$/.test(own) ? own : 'XXX'; if (inn) cent = money(cell(r, c.wise.to)); fee = inn ? 0 : -Math.abs(money(at(r, c.fee)) || 0); }
    else if (c.net >= 0 && cent !== null) { const n = money(cell(r, c.net)); fee = n === null ? 0 : n - cent; }
    else if (at(r, c.fee)) fee = -(money(at(r, c.fee)) || 0);
    const date = bankDate(us ? at(r, c.date).replace(/^(\d{1,2})\/(\d{1,2})\//, '$2/$1/') : at(r, c.date));
    if (cent === null) { if (isoDate(date)) unread.push(r.line); return; }
    // Money that only moves between your own Wise balances, or a PayPal line that does not change the balance, is not a payment.
    const status = NOT_BOOKED.test(at(r, c.state)) || (c.wise && /neutral/i.test(at(r, c.dir))) || /memo/i.test(at(r, c.memo)) ? 'pending' : '';
    const side = names.filter((i) => own(i, cent < 0 ? /payee|target|empf|beg/ : /payer|source|auftrag|pflichtig/)), name = [...side, ...names.filter((i) => !own(i, cent < 0 ? /payer|source|pflichtig/ : /payee|target|zahlungsempf/))].map((i) => cell(r, i)).find(Boolean) || '';
    const texts = (c.texts || []).map((i) => cell(r, i)).filter(Boolean), row = { nr: k + 1, line: r.line, date, value: date, cent, ccy, name, iban: other(at(r, c.iban), at(r, c.code), c.cz, ccy), text: tidy([...new Set(texts)].join(' ')), ref: '', account: at(r, c.account), status, balance: money(at(r, c.balance)), all: r.filter((_, i) => !skip.has(i)).join(' ').replace(/\s+/g, ' ').trim() };
    if (fee && !status) row.fee = fee;
    out.push(row);
    if (row.fee) out.push({ ...row, cent: fee, name: '', iban: '', text: `Fee ${row.text || row.name}`.trim(), all: '', balance: null, fee: 0, isFee: true });
  });
  return { rows: out, unread, named: !!(names.length && c.texts?.length), balances: c.balance >= 0 };
}
const euros = (rows) => rows.filter((r) => r.cent && !r.status && r.ccy === 'EUR').map((r) => ({ cent: r.cent, text: r.all || r.text, date: r.date }));
/** Every booking in a bank CSV: [{cent, text, date}], cent is negative for money out. Not booked, refused or another currency never counts as a payment. */
export const csvRows = (text) => euros(csvTable(text).rows);
/** Bank CSV -> money received only. */
export const readBankCsv = (text) => csvRows(text).filter((x) => x.cent > 0);

// ---------------------------------------------------------------- bank file: CAMT.052 / 053 / 054 (ISO 20022)
const ent = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const tidy = (s) => ent(s).replace(/\s+/g, ' ').trim();
const first = (x, re) => { const m = re.exec(x); return m ? tidy(m[1]) : ''; };
const every = (x, re) => [...x.matchAll(re)].map((m) => tidy(m[1])).filter(Boolean);
// Plain searching on purpose: a pattern that looks for a missing closing tag starts again at every opening tag, and a file made for that keeps the reader busy for hours.
const blocks = (x, tag) => { const out = [], a = `<${tag}>`, b = `</${tag}>`; for (let i = x.indexOf(a), j; i >= 0 && (j = x.indexOf(b, i)) >= 0; i = x.indexOf(a, j)) out.push({ body: x.slice(i + a.length, j), index: i }); return out; };
const part = (x, tag) => { const a = x.indexOf(`<${tag}>`), b = a < 0 ? -1 : x.indexOf(`</${tag}>`, a); return b < 0 ? '' : x.slice(a + tag.length + 2, b); };
/** Line number of a position, for files where a person has to find the booking back. */
const liner = (t) => { const at = []; for (let i = t.indexOf('\n'); i >= 0; i = t.indexOf('\n', i + 1)) at.push(i); return (pos) => { let a = 0, b = at.length; while (a < b) { const m = (a + b) >> 1; if (at[m] < pos) a = m + 1; else b = m; } return a + 1; }; };
/**
 * {rows: [{nr, line, date, value, cent, ccy, name, iban, text, ref, account, status, bank, empty}], accounts, statements, unread, version, cut}. cent is negative for money out.
 * statements: [{account, ccy, open, close, sum, from, to}] with the balances the bank wrote in the file (null when it did not). Throws 'camt' for other files.
 */
export function camtRows(xml) {
  const raw = String(xml); if (!/<(?:\w+:)?BkToCstmr/.test(raw) || raw.lastIndexOf('<!--') > raw.lastIndexOf('-->')) throw new Error('camt');
  const x = raw.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, '')).replace(/<(\/?)[A-Za-z0-9_]+:/g, '<$1').replace(/\bCcy\s*=\s*["']([A-Z]{3})["']/g, 'Ccy="$1"');
  if (!/<BkToCstmr(Stmt|AcctRpt|DbtCdtNtfctn)(V\d\d)?>/.test(x)) throw new Error('camt');
  const rows = [], accounts = new Set(), statements = [], unread = [], line = liner(x); let nr = 0, exact = true;
  const LEVEL = ['Stmt', 'Rpt', 'Ntfctn'];
  for (const { body: st, index: at, tag } of LEVEL.flatMap((tag) => blocks(x, tag).map((b) => ({ ...b, tag }))).sort((a, b) => a.index - b.index)) {
    const base = at + tag.length + 2; let sum = 0, first1 = '', last1 = '';
    const acc = part(st.split('<Ntry>')[0], 'Acct'), account = first(acc, /<IBAN>([^<]+)</) || first(acc, /<Othr>\s*<Id>([^<]+)</);
    if (account) accounts.add(account);
    const saldo = (...codes) => { for (const code of codes) for (const { body: b } of blocks(st, 'Bal')) { const m = first(part(b, 'Tp'), /<Cd>\s*([A-Z]{4})\s*</) === code && /<Amt Ccy="([A-Z]{3})">\s*([\d.]+)\s*</.exec(b); if (m) return { cent: Math.round(Number(m[2]) * 100) * (/<CdtDbtInd>\s*DBIT/.test(b) ? -1 : 1), ccy: m[1], date: first(part(b, 'Dt') || b, /([\d-]{10})/) }; } return null; };
    for (const { body: n, index } of blocks(st, 'Ntry')) {
      nr++;
      const head = n.split('<NtryDtls>')[0], date = (t) => first(part(head, t), /<(?:Dt|DtTm)>\s*([\d-]{10})/);
      const reversal = /<RvslInd>\s*(true|1)\s*</.test(head), open = /PDNG|INFO|FUTR/.test(part(head, 'Sts')), parts = blocks(n, 'TxDtls').map((b) => b.body);
      const money = (s) => { const m = /<Amt Ccy="([A-Z]{3})">\s*([\d.]+)\s*</.exec(s); return m && { ccy: m[1], cent: Math.round(Number(m[2]) * 100) }; };
      const whole = money(head); if (!whole) { unread.push(line(base + index)); continue; }
      if (/<Amt Ccy="[A-Z]{3}">\s*\d+\.\d\d\d*[1-9]/.test(head)) exact = false;
      const booked = date('BookgDt') || date('ValDt'); if (!open) sum += /<CdtDbtInd>\s*DBIT/.test(head) ? -whole.cent : whole.cent; if (booked) { if (!first1 || booked < first1) first1 = booked; if (booked > last1) last1 = booked; }
      const bank = first(head, /<AcctSvcrRef>([^<]+)</) || first(head, /<NtryRef>([^<]+)</), empty = /<(TxDtls|NtryDtls)\s*(\/>|>\s*<\/\1>)/.test(n);
      // Split a batch booking only when the parts add up to exactly the booked amount.
      const each = parts.map(money), split = parts.length > 1 && each.every((b) => b && b.ccy === whole.ccy) && each.reduce((a, b) => a + b.cent, 0) === whole.cent;
      (split ? parts : [parts.length === 1 ? parts[0] : n]).forEach((d, i) => {
        const out = /<CdtDbtInd>\s*DBIT/.test(head), b = split ? each[i] : whole, other = part(d, out ? 'Cdtr' : 'Dbtr');
        const text = [...every(d, /<Ustrd>([^<]*)</g), ...blocks(d, 'CdtrRefInf').map((b) => first(b.body, /<Ref>([^<]*)</)).filter(Boolean)];
        rows.push({ nr, line: line(base + index), bank: bank && bank + (split ? '#' + i : ''), empty, date: date('BookgDt'), value: date('ValDt'), cent: out ? -b.cent : b.cent, ccy: b.ccy, name: first(other, /<Nm>([^<]+)</), iban: first(part(d, out ? 'CdtrAcct' : 'DbtrAcct'), /<IBAN>([^<]+)</),
          text: text.join(' ') || first(n, /<AddtlNtryInf>([^<]*)</), ref: every(d, /<EndToEndId>([^<]*)</g).filter((r) => r !== 'NOTPROVIDED').join(' '), account, status: reversal ? 'reversal' : open ? 'pending' : '' });
      });
    }
    const open = saldo('OPBD', 'PRCD'), close = saldo('CLBD');
    statements.push({ account, ccy: (open || close)?.ccy || first(acc, /<Ccy>([A-Z]{3})</), open: open?.cent ?? null, close: close?.cent ?? null, sum: exact ? sum : null, from: first1 || open?.date || '', to: last1 || close?.date || '', end: close?.date || last1 });
  }
  return { rows, accounts: [...accounts], statements, unread, version: (/camt\.05[234]\.001\.\d\d/.exec(xml) || [`camt.05${{ S: 3, A: 2, D: 4 }[/<BkToCstmr([SAD])/.exec(x)[1]]}`])[0], cut: !/<\/Document>\s*$/.test(x) || [...LEVEL, 'Ntry'].some((t) => x.lastIndexOf(`<${t}>`) > x.lastIndexOf(`</${t}>`)) };
}

// ---------------------------------------------------------------- bank file: MT940 (SWIFT)
/** Same result as camtRows. Reads :25: account, :60F: currency, :61: bookings and :86: descriptions. Throws 'mt940' for other files. */
export function mt940Rows(text) {
  const t = String(text).replace(/\r\n?/g, '\n');
  if (!/^:?[ \t]*:61:/m.test(t) && !/^:6[02][FM]:/m.test(t)) throw new Error('mt940');
  const rows = [], accounts = new Set(), statements = [], unread = [], line = liner(t); let account = '', ccy = 'EUR', row = null, nr = 0, now = null;
  const saldo = (s) => { const m = /^([CD])(\d{2})(\d{2})(\d{2})([A-Z]{3})(\d+)(?:,(\d*))?/.exec(s.trim()); return m && { cent: (+m[6] * 100 + +((m[7] || '') + '00').slice(0, 2)) * (m[1] === 'D' ? -1 : 1), ccy: m[5], date: `20${m[2]}-${m[3]}-${m[4]}` }; };
  for (const { 1: tag, 2: raw, index } of t.matchAll(/^:(\d{2}[A-Z]?):([\s\S]*?)(?=\n:\d{2}[A-Z]?:|\n-\}?|(?![\s\S]))/gm)) {
    if (tag === '25') {
      const line = raw.split('\n')[0].trim(), i = (/[A-Z]{2}\d{2}[A-Z0-9]{11,30}/.exec(line) || [''])[0].slice(0, SEPA[(/[A-Z]{2}(?=\d{2}[A-Z0-9]{11})/.exec(line) || [])[0]] || 34);
      account = i || line.replace(/\s?[A-Z]{3}$/, ''); accounts.add(account); row = null;
    }
    else if (/^60[FM]$/.test(tag)) { const b = saldo(raw); ccy = b?.ccy || ccy; row = null; now = { account, ccy, open: b?.cent ?? null, close: null, sum: 0, from: '', to: '', end: '' }; statements.push(now); }
    else if (/^62[FM]$/.test(tag)) { const b = saldo(raw); if (now && b) { now.close = b.cent; now.end = b.date; now.from ||= b.date; now.to ||= b.date; } row = null; }
    else if (tag === '61') {
      const m = /^(\d{2})(\d{2})(\d{2})(?:(\d{4})| {4})?(R?[CD])[A-Z]?(\d[\d ]*(?:,\d*)?)\s?[A-Z](?:[A-Z0-9]{2,3}| {3})([^\n]*)/.exec(raw.trim());
      nr++; if (!m) { row = null; unread.push(line(index)); continue; }
      const value = `20${m[1]}-${m[2]}-${m[3]}`, plus = m[5] === 'C' || m[5] === 'RD', [heel, dec = ''] = m[6].replace(/ /g, '').split(',');
      // Citi and ASN leave four spaces when there is no booking date. The booking date has no year; around New Year it can fall in the year next to the value date.
      let year = 2000 + +m[1]; if (m[4]) { const diff = +m[4].slice(0, 2) - +m[2]; year += diff > 6 ? -1 : diff < -6 ? 1 : 0; }
      const cent = +heel * 100 + +(dec + '00').slice(0, 2);
      row = { nr, line: line(index), bank: (m[7].split('//')[1] || '').trim(), date: m[4] ? `${year}-${m[4].slice(0, 2)}-${m[4].slice(2)}` : value, value, cent: plus ? cent : -cent, ccy, name: '', iban: '', text: '', ref: m[7].split('//')[0].trim().replace(/^(NONREF|EREF\+?|PREF|MARF|KREF\+?)$/i, ''), account, status: m[5][0] === 'R' ? 'reversal' : '' };
      rows.push(row); if (now) { now.sum += row.cent; if (!now.from || row.date < now.from) now.from = row.date; if (row.date > now.to) now.to = row.date; }
    } else if (tag === '86' && row) { Object.assign(row, mt86(raw, row.ref)); row = null; }
  }
  return { rows, accounts: [...accounts], statements, unread, version: statements.length ? 'MT940' : 'MT942', /* an interim report has no opening balance */ cut: statements.length > 0 && now.close === null };
}
const ibanIn = (s) => (s.toUpperCase().match(/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g) || []).find((i) => checkIban(i) === 'ok') || '';
/** The description line comes in three styles: /NAME/x/REMI/y (Dutch banks), ?20x?32y (German banks) or free text. */
function mt86(raw, ref) {
  let flat = raw.replace(/\n/g, '');
  if (/^\d{3}.*>2\d/.test(flat)) flat = flat.replace(/>(\d\d)/g, '?$1'); // Triodos writes > instead of ?
  if (/\?[23]\d/.test(flat)) {
    const f = Object.fromEntries(flat.split('?').slice(1).map((s) => [s.slice(0, 2), s.slice(2)])), join = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => f[a + i] || '').join('');
    const text = join(20, 29) + join(60, 63), sub = (k) => (new RegExp(`${k}\\+(.*?)(?=(?:EREF|KREF|MREF|CRED|DEBT|SVWZ|ABWA|IBAN|BIC)\\+|$)`).exec(text) || [])[1];
    return { name: tidy((f[32] || '') + (f[33] || '')), iban: ibanIn(f[31] || '') || ibanIn(text), text: tidy(sub('SVWZ') ?? text), ref: tidy(sub('EREF') || ref).replace(/^NOTPROVIDED$/i, '') };
  }
  if (/\/(NAME|REMI|IBAN|EREF|CNTP)\//.test(flat)) {
    const sub = (k) => (new RegExp(`/${k}/(.*?)(?=/(?:TRTP|TYPE|RTYP|CNTP|NAME|REMI|IBAN|BIC|EREF|MARF|CSID|ORDP|BENM|ID|ISDT|TRCD|PURP|ADDR|SVCL|SWOC|SWOD|ULTD|ULTC|ULTB|CRDTRREFTP|CRDTRREF|OCMT|PREF|KREF)/|$)`).exec(flat) || [])[1]?.replace(/(?<!\/)\/+$/, '') || '';
    const cntp = sub('CNTP').split('/');
    return { name: tidy(sub('NAME') || cntp[2] || ''), iban: ibanIn(sub('IBAN') || cntp[0]) || ibanIn(flat), text: tidy(sub('REMI').replace(/^(USTD|STRD)\/\/|^STRD\/CUR\//, '')) || tidy(flat), ref: tidy(sub('EREF') || ref).replace(/^NOTPROVIDED$/i, '') };
  }
  return { iban: ibanIn(flat), text: tidy(raw.replace(/\n/g, ' ')) };
}

// ---------------------------------------------------------------- bank file: GPC, also called ABO (Czech banks)
const GPC_ORDER = [15, 13, 14, 11, 6, 7, 8, 9, 10, 12, 0, 1, 2, 3, 4, 5], unmix = (t) => { const s = []; GPC_ORDER.forEach((p, i) => { s[p] = t[i]; }); return s.join(''); };
// ISO 4217 numbers. Some banks put 0203 here, others a payment type (1501, 2502) whose first digit only says crowns or another currency.
const GPC_CCY = Object.fromEntries('036AUD 124CAD 156CNY 203CZK 208DKK 344HKD 348HUF 356INR 376ILS 392JPY 398KZT 554NZD 578NOK 643RUB 702SGD 710ZAR 752SEK 756CHF 764THB 784AED 826GBP 840USD 941RSD 946RON 949TRY 975BGN 978EUR 980UAH 985PLN'.split(' ').map((x) => ['0' + x.slice(0, 3), x.slice(3)]));
const gpcCcy = (kind) => { const k = kind.slice(1).trim().padStart(4, '0'); return GPC_CCY[k] || (/^0\d*[1-9]\d*$/.test(k) || /^2\d{3}$/.test(k) ? 'XXX' : 'CZK'); };
/**
 * Same result as camtRows. 074 opens a statement, 075 is a booking, 076, 078 and 079 are more words for it. Throws 'gpc' for other files.
 * Two things differ per bank and are not named in the file: the account number can be stored in another order (the check digits tell), and code 4 is money in at most banks but money out
 * at Česká spořitelna and Air Bank (those also use 3, the others also use 5; with only a 4 the balances decide).
 */
export function gpcRows(text) {
  const lines = String(text).split(/\r\n|\n|\r/).map((l, i) => ({ t: l, line: i + 1, k: l.slice(0, 3) }));
  if (!lines.some(({ t }) => /^074[\d ]{16}.{20}\d{6}[\d ]{14}[+\- 0]/.test(t))) throw new Error('gpc');
  const at = (l, a, b) => l.t.slice(a - 1, b), num = (x) => x.trim().replace(/ /g, '0').padStart(16, '0'), day = (x) => { const m = /^(\d{2})(\d{2})(\d{2})$/.exec(x); return m && isoDate(`${m[1]}.${m[2]}.20${m[3]}`) || ''; };
  const money = (x) => (/^ *\d+ *$/.test(x) ? Number(x) : null), real = (x) => (x.slice(6).match(/[1-9]/g) || []).length > 1 && mod11(x.slice(0, 6)) && mod11(x.slice(6)), heads = lines.filter((l) => l.k === '074'), own = heads.map((l) => num(at(l, 4, 19)));
  // KB gives the start of the IBAN, which settles it. Otherwise judge by the own account, then by the accounts of the others, and when a number is valid both ways by the zeros in front.
  const vote = (l) => l.reduce((n, x) => n + real(unmix(x)) - real(x), 0), zeros = (x) => x.search(/[1-9]|$/), start = (l, x) => { const m = /^(CZ\d\d)(\d{4})$/.exec(at(l, 115, 122)); return m && czIban(`${x.slice(0, 6)}-${x.slice(6)}/${m[2]}`).startsWith(m[1]) ? 1 : 0; };
  const mixed = (heads.reduce((n, l, i) => n + start(l, unmix(own[i])) - start(l, own[i]), 0) || vote(own) || vote(lines.filter((l) => l.k === '075').map((l) => num(at(l, 20, 35)))) || own.reduce((n, x) => n + (real(x) && real(unmix(x)) ? zeros(unmix(x)) - zeros(x) : 0), 0)) > 0, plain = (x) => (mixed ? unmix(num(x)) : num(x));
  const short = (x) => [x.slice(0, 6).replace(/^0+/, ''), x.slice(6).replace(/^0+/, '')].filter(Boolean).join('-');
  const rows = [], statements = [], unread = []; let now = null, row = null, nr = 0;
  // The last line stops halfway: the file was not saved completely.
  const tail = lines.findLast((l) => l.t.trim()), short0 = (tail.k === '074' && tail.t.length < 75) || (tail.k === '075' && tail.t.length < 122) ? tail : null;
  for (const l of lines) {
    if (l.k === '074') {
      const n = plain(at(l, 4, 19)), land = /^CZ\d{2}(\d{4})$/.exec(at(l, 115, 122)), sign = (p) => (at(l, p, p) === '-' ? -1 : 1), saldo = (a) => { const c = money(at(l, a, a + 13)); return c === null ? null : c * sign(a + 14) || 0; };
      now = { account: (land && czIban(`${n.slice(0, 6)}-${n.slice(6)}/${land[1]}`)) || short(n), ccy: '', open: saldo(46), close: saldo(61), sum: 0, by: {}, from: '', to: '', end: day(at(l, 109, 114)) }; statements.push(now); row = null;
    } else if (l.k === '075') {
      nr++; row = null; const cent = money(at(l, 49, 60)), code = at(l, 61, 61); if (!now || cent === null || !/[1-5]/.test(code) || l === short0) { unread.push(l.line); continue; }
      const kind = at(l, 118, 122), other = plain(at(l, 20, 35)), bank = at(l, 74, 77), sym = (a, b) => at(l, a, b).trim().replace(/^0+/, ''), value = day(at(l, 92, 97)), ks = sym(78, 81), ss = sym(82, 91);
      row = { nr, line: l.line, st: now, code, bank: at(l, 36, 48).trim(), date: day(at(l, 123, 128)) || value || now.end, value, cent, ccy: gpcCcy(kind), name: tidy(at(l, 98, 117)), iban: /[1-9]/.test(other) ? (/[1-9]/.test(bank) && czIban(`${other.slice(0, 6)}-${other.slice(6)}/${bank}`)) || short(other) + (/[1-9]/.test(bank) ? `/${bank}` : '') : '', words: [], ref: sym(62, 71), symbols: [ks && `KS ${at(l, 78, 81)}`, ss && `SS ${ss}`], account: now.account, status: /[345]/.test(code) ? 'reversal' : '' };
      if (now.ccy && now.ccy !== row.ccy) now.mixed = true; now.ccy = row.ccy; now.by[code] = (now.by[code] || 0) + cent; rows.push(row);
    } else if (row && /^07[689]$/.test(l.k)) row.words.push(...(l.k === '076' ? [l.t.slice(35)] : [at(l, 4, 38), at(l, 39, 73), l.t.slice(73)]).map((w) => w.trim()));
  }
  const codes = new Set(rows.map((r) => r.code)), usual = { 1: -1, 2: 1, 3: 1, 4: 1, 5: -1 }, sporitelna = { ...usual, 4: -1 };
  const fits = (d) => statements.filter((s) => s.open !== null && s.open + Object.entries(s.by).reduce((n, [c, cent]) => n + cent * d[c], 0) === s.close).length;
  const sign = codes.has('3') ? sporitelna : codes.has('5') || !codes.has('4') || fits(usual) >= fits(sporitelna) ? usual : sporitelna;
  for (const r of rows) {
    const s = r.st, words = r.words.filter(Boolean).join(' '); r.cent *= sign[r.code]; s.sum += r.cent; if (!s.from || r.date < s.from) s.from = r.date; if (r.date > s.to) s.to = r.date;
    r.iban ||= ibanIn(words); r.text = tidy([words, r.ref && `VS ${r.ref}`, ...r.symbols].filter(Boolean).join(' ')) || r.name; for (const k of ['st', 'code', 'words', 'symbols']) delete r[k];
  }
  // Two currencies in one statement: its balances say nothing about either of them.
  for (const s of statements) { if (s.mixed) s.open = s.close = null; s.ccy ||= 'CZK'; delete s.by; delete s.mixed; s.end ||= s.to; s.from ||= s.end; s.to ||= s.end; }
  return { rows, accounts: [...new Set(statements.map((s) => s.account))], statements, unread, version: 'GPC', cut: !!short0 };
}

// ---------------------------------------------------------------- any bank file, and ticking off
const CZECH = /(?<=^|[;,\t"])\s*(?:m[ěe]na( [úu][čc]tu)?|[čc][áa]stka[^;,\t"]*|objem|proti[úu][čc]et|(č[íi]slo|n[áa]zev) (proti)?[úu]čtu|popis|zpr[áa]va[^;,\t"]*|k[óo]d banky|pozn[áa]mka|datum (proveden|zaúčtov|splatnosti)[^;,\t"]*|vs|variabiln[íi] symbol)\s*(?=[;,\t"]|$)/gi;
/** Bytes -> text. Bank CSVs are often Windows-1252; reading those as UTF-8 breaks names. */
export function decode(bytes) {
  if (typeof bytes === 'string') return bytes;
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) return new TextDecoder(bytes[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(bytes); // Excel "Unicode text"
  const own = /encoding=["']([\w-]+)/i.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 120)));
  if (own) try { return new TextDecoder(own[1]).decode(bytes); } catch { /* unknown name */ }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { /* an older set of letters */ }
  // Czech files use Windows-1250. A GPC file shows it in its first line, a CSV in a heading with two or more Czech or Slovak column names. A name such as Mìna in a booking is not enough.
  const t = new TextDecoder('windows-1250').decode(bytes.subarray(0, 5000)), czech = /^\s*(UHL1|074[\d ]{16}.{20}\d{6}[\d ]{14}[+\- 0])/.test(t) || t.split(/[\r\n]+/).slice(0, 40).some((l) => (l.match(CZECH) || []).length > 1);
  return new TextDecoder(czech ? 'windows-1250' : 'windows-1252').decode(bytes);
}
const received = (rows) => rows.filter((r) => r.cent > 0 && r.ccy === 'EUR' && !r.status).map((r) => ({ cent: r.cent, text: [r.name, r.iban, r.text, r.ref].filter(Boolean).join(' '), date: r.date || r.value }));
/** CAMT -> booked money received in EUR: [{cent, text, date}]. */
export const readCamt = (xml) => received(camtRows(xml).rows);
/** Every format with a reader of its own; anything else should be a CSV. */
export const READERS = [['camt', camtRows], ['mt940', mt940Rows], ['gpc', gpcRows]];
/** CAMT, MT940 or GPC (text or bytes) -> {format, rows, accounts} with name, account and description per booking. Throws 'format' for other files. */
export function statementRows(input) {
  const text = decode(input);
  for (const [format, read] of READERS) { try { return { format, ...read(text) }; } catch { /* next format */ } }
  throw new Error('format');
}
/** Any bank file (text or bytes) -> {format, count, credits}. count = all bookings read, in any currency; credits = euros received. Throws 'columns' when unreadable. */
export function readBankFile(input) {
  const text = decode(input);
  try { const { format, rows } = statementRows(text); return { format, count: rows.length, credits: received(rows) }; } catch { /* then it should be a CSV */ }
  const { rows } = csvTable(text);
  return { format: 'csv', count: rows.filter((r) => r.cent && !r.status).length, credits: euros(rows).filter((r) => r.cent > 0) };
}
// Dates, times and amounts in a description. 2026-12 is not an invoice number when it is a piece of 05.12.2026, and 12500 not when it reads 125.00.
const OTHER = /(?<!\d)(?:(?:19|20)\d\d([-./ ])(?:0?[1-9]|1[0-2])\1(?:0?[1-9]|[12]\d|3[01])|(?:0?[1-9]|[12]\d|3[01])([-./ ])(?:0?[1-9]|[12]\d|3[01])\2(?:(?:19|20)\d\d|\d\d)|\d\d?:\d\d(?::\d\d)?)(?!\d)|(?<!\d)(?<!\d[-.,/])(?:\d{1,3}(?:[.,]\d{3})+|\d{1,7})[.,]\d\d(?!\d)(?![.,]\d)/g;
/** Is this number in the text on its own, so not only as a piece of a date, a time or an amount, or as one of those written in another way? */
function named(own, ref, l) {
  const o = l.other ??= [...l.text.matchAll(OTHER)].map((m) => [m.index, m.index + m[0].length]), at = new RegExp(own.source, 'g'); let k = 0;
  for (let m; (m = at.exec(l.text)); at.lastIndex = m.index + 1) {
    const from = m.index, to = from + m[0].length; while (k < o.length && o[k][1] <= from) k++;
    let n = k; while (n < o.length && o[n][0] < to && o[n][0] >= from && o[n][1] <= to && (o[n][1] - o[n][0] < to - from || m[0] === ref)) n++;
    if (n === o.length || o[n][0] >= to) return true;
  }
  return false;
}
/**
 * Ticks off open invoices [{id, ref, cent}]. Reference and amount = 'paid'; reference with another amount = 'check'; only the same amount = 'maybe'.
 * One payment can name several invoices: those are 'paid' only when the money covers all of them exactly, otherwise 'check' with shared: true.
 */
export function match(open, credits) {
  const flat = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, ''), names = new Map(), out = [], rest = [], look = credits.map((c) => ({ c, text: String(c.text).toUpperCase(), rfs: findRf(c.text), flat: flat(c.text) }));
  const found = open.map((b) => {
    const rf = validRf(b.ref) ? flat(b.ref) : '', key = flat(b.ref ?? '');
    // Your own invoice number: spaces and dashes may differ, but 2026-11 is not 2026-118.
    const own = !rf && key.length >= 5 && new RegExp((/^\d/.test(key) ? '(?<!\\d)' : '') + [...key].join('[^A-Z0-9]*') + (/\d$/.test(key) ? '(?!\\d)' : ''));
    const asIs = String(b.ref ?? '').trim().toUpperCase(), hits = look.filter((l) => (rf ? l.rfs.includes(rf) || l.flat.includes(rf) : own && l.flat.includes(key) && named(own, asIs, l))).map((l) => l.c);
    for (const c of hits) names.has(c) ? names.get(c).push(b) : names.set(c, [b]); return { b, hits };
  });
  const sum = (l) => l.reduce((a, c) => a + c.cent, 0), mine = new Map(found.map((f) => [f.b, f])), done = new Set();
  for (const f of found) {
    if (!f.hits.length) { rest.push(f.b); continue; } if (done.has(f.b)) continue;
    // Everything that hangs together through payments that name more than one invoice.
    const group = new Set([f.b]), money = new Set(); for (const b of group) for (const c of mine.get(b).hits) if (!money.has(c)) { money.add(c); names.get(c).forEach((o) => group.add(o)); }
    const all = sum([...money]) === sum([...group]);
    for (const b of group) {
      const { hits } = mine.get(b), alone = sum(hits.filter((c) => names.get(c).length === 1)), shared = group.size > 1, paid = shared ? all || alone === b.cent : alone === b.cent; done.add(b);
      out.push({ id: b.id, status: paid ? 'paid' : 'check', got: shared && paid ? b.cent : sum(hits), date: hits.at(-1).date, text: hits.at(-1).text, ...(shared && !paid && { shared }) });
    }
  }
  // Only the amount is the same: a hint, and never with a payment that already belongs to another invoice.
  for (const b of rest) { const same = credits.filter((c) => c.cent === b.cent && !names.has(c)); if (same.length) out.push({ id: b.id, status: 'maybe', got: b.cent, date: same.length === 1 ? same[0].date : '', text: same.length === 1 ? same[0].text : '' }); }
  const at = new Map(open.map((b, i) => [b.id, i])); return out.sort((x, y) => at.get(x.id) - at.get(y.id));
}
