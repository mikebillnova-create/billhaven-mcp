// Bank payment codes outside the European EPC code: the Czech QR platba (SPAYD, ČBA standard 1.2) and the Swiss QR-bill (SIX guidelines 2.4).
// Reads and checks them, and says what to type when your own bank cannot scan them. Pure functions: no network, no DOM.
import { checkIban, cleanIban, czAccount, validRf, clip, isBic, isLandQr, mod97, needsBic } from './core.mjs';
export { czAccount, czIban } from './core.mjs';
import { CZ, CH } from './banklijst.mjs';

// ---------------------------------------------------------------- account numbers and banks
let cz, ch;
/** {name, bic} of the bank behind a Czech, Swiss or Liechtenstein IBAN, from the lists of the ČNB and SIX. null when unknown. */
export function bankOf(iban) {
  const i = cleanIban(iban), land = i.slice(0, 2);
  if (land === 'CZ') { cz ??= new Map(CZ.split('\n').map((r) => r.split('|')).map(([k, name, bic]) => [k, { name, bic }])); return cz.get(i.slice(4, 8)) || null; }
  if (land !== 'CH' && land !== 'LI') return null;
  ch ??= new Map(CH.split('\n').flatMap((r) => { const [bic, name, ids] = r.split('|'); return ids.split(' ').map((n) => [parseInt(n, 36), { name, bic }]); }));
  return ch.get(Number(i.slice(4, 9))) || null;
}
/** A QR-IBAN only works together with a QR reference. */
export const isQrIban = (iban) => checkIban(iban) === 'ok' && /^(CH|LI)\d{2}3[01]\d{3}/.test(cleanIban(iban));
const TEN = [0, 9, 4, 6, 8, 2, 7, 1, 3, 5];
export const validQrr = (s) => /^\d{27}$/.test(s) && !/^0+$/.test(s) && (10 - [...s.slice(0, 26)].reduce((c, d) => TEN[(c + Number(d)) % 10], 0)) % 10 === Number(s[26]);

// ---------------------------------------------------------------- reading
const cents = (s) => (/^\d{1,9}(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : null), 
  // A Czech code may name an account outside SEPA. That number can still be right.
  known = (s) => { const c = s && checkIban(s); return c === 'ok' || (c === 'country' && /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s) && mod97(s.slice(4) + s.slice(0, 4)) === 1); };
const currencies = new Set(Intl.supportedValuesOf?.('currency') ?? []), currency = (s) => /^[A-Z]{3}$/.test(s) && (!currencies.size || currencies.has(s));
const day = (s) => { const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s || ''), d = m && `${m[1]}-${m[2]}-${m[3]}`; return d && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d ? d : ''; };
/**
 * Text of a scanned code -> {kind: 'cz'|'ch', name, address, iban, bic, bank, cent, ccy, ref, msg, due, vs, ss, ks, payer, stop, warn}, or null when it is neither.
 * stop: do not pay with this code. warn: worth knowing. cent is null when the amount is not in the code.
 */
export function parseLandQr(text) {
  const t = String(text ?? '').replace(/^\ufeff/, '').trim();
  return !isLandQr(t) ? null : /^SPC/i.test(t) ? swiss(t) : spayd(t);
}
function spayd(t) {
  const f = {}, stop = [], warn = [];
  for (const part of t.split('*').slice(2)) {
    const at = part.indexOf(':'); if (at < 1) continue;
    const v = part.slice(at + 1).trim().replace(/(?:%[0-9a-f]{2})+/gi, (x) => { try { return decodeURIComponent(x); } catch { return x; } });
    const k = part.slice(0, at).trim().toUpperCase();
    if (k in f && f[k] !== v && !stop.includes('twice')) stop.push('twice');
    f[k] ??= v;
  }
  const [acc = '', said = ''] = (f.ACC || '').toUpperCase().split('+').map((x) => x.trim()), debit = /^SCD/i.test(t), iban = cleanIban(acc), a = czAccount(iban), bank = bankOf(iban), cent = f.AM ? cents(f.AM) : null, ccy = (f.CC || 'CZK').toUpperCase();
  if (debit) stop.push('debit');
  if (!known(iban)) stop.push('iban'); else if (a && !a.ok) stop.push('account');
  if (cent === 0) stop.push('zero'); else if (f.AM && !cent) stop.push('amount');
  if (!currency(ccy)) stop.push('ccy');
  if (known(iban) && !a) warn.push('abroad');
  if (a?.ok && !bank) warn.push('bank');
  else if (said && known(iban) && (!isBic(said) || (bank?.bic && said.slice(0, 8) !== bank.bic.slice(0, 8)))) warn.push('bic');
  if (ccy !== 'CZK' && !stop.includes('ccy')) warn.push('ccy');
  if (f.FRQ) warn.push('repeat');
  if (f['ALT-ACC']) warn.push('alt');
  const sym = (k) => { const v = f['X-' + k] || ''; if (v && !/^\d{1,10}$/.test(v) && !warn.includes('symbol')) warn.push('symbol'); return clip(v, 35); };
  if (f.RF && !/^\d{1,16}$/.test(f.RF) && !warn.includes('symbol')) warn.push('symbol');
  return { kind: 'cz', name: clip(f.RN, 70), address: '', iban, account: a?.text || '', bic: bank?.bic || (isBic(said) ? said : ''), saidBic: clip(said, 20), bank: bank?.name || '', cent, ccy, ref: clip(f.RF, 35), msg: clip(f.MSG, 140), due: debit ? '' : day(f.DT), vs: sym('VS'), ss: sym('SS'), ks: sym('KS'), payer: '', qrIban: isQrIban(iban), other: (f['ALT-ACC'] || '').split(',').map((x) => cleanIban(x.split('+')[0])).filter(Boolean), stop, warn };
}
function swiss(t) {
  const r = t.split(/\r\n|\n|\r/).map((x) => x.trim()), at = (i) => r[i] || '', stop = [], warn = [], iban = cleanIban(at(3)), qr = isQrIban(iban), bank = bankOf(iban), ccy = at(19), type = at(27), ref = at(28).replace(/[^A-Za-z0-9]/g, '').toUpperCase(), cent = at(18) ? cents(at(18)) : null;
  const who = (i) => ({ name: clip(at(i + 1), 70), address: at(i) === 'K' ? [at(i + 2), at(i + 3), at(i + 6)] : [[at(i + 2), at(i + 3)].filter(Boolean).join(' '), [at(i + 4), at(i + 5)].filter(Boolean).join(' '), at(i + 6)] });
  const to = who(4), by = who(20);
  if (at(1).slice(0, 2) !== '02' || at(2) !== '1' || !/^[SK]$/.test(at(4)) || !at(5) || !at(10) || (at(4) === 'S' && (!at(8) || !at(9))) || r.slice(11, 18).some(Boolean) || (type === 'NON' && ref) || !/^(CHF|EUR)$/.test(ccy) || !/^(QRR|SCOR|NON)$/.test(type) || at(30) !== 'EPD' || (at(18) && cent === null)) stop.push('shape');
  if (!known(iban)) stop.push('iban'); else if (!/^(CH|LI)/.test(iban)) stop.push('country');
  else if (qr !== (type === 'QRR') && !stop.includes('shape')) stop.push('pair');
  if ((type === 'QRR' && !validQrr(ref)) || (type === 'SCOR' && !validRf(ref))) stop.push('ref');
  if (cent === 0) stop.push('zero');
  if (at(4) === 'K' || at(20) === 'K') warn.push('old');
  if (qr && ccy === 'EUR') warn.push('euro');
  if (known(iban) && !bank) warn.push('bank');
  const info = [at(29), ...r.slice(31).filter((x) => x.startsWith('//'))], nr = /^\/\/S1(?:\/(?!10\/)\d\d\/(?:\\.|[^/\\])*)*\/10\/((?:\\.|[^/\\])+)/.exec(info.find((x) => x.startsWith('//S1')) || '');
  return { kind: 'ch', name: to.name, address: to.address.filter(Boolean).join(', '), iban, account: '', bic: bank?.bic || '', bank: bank?.name || '', cent, ccy, ref, refType: type, msg: clip(at(29), 140), nr: nr ? nr[1].replace(/\\(.)/g, '$1') : '', due: '', vs: '', ss: '', ks: '', payer: [by.name, by.address.filter(Boolean).join(', ')].filter(Boolean).join(', '), qrIban: qr, other: [], stop, warn };
}

// ---------------------------------------------------------------- paying from another country
/**
 * What goes in the message field when you pay with a bank abroad. Czech symbols as /VS/123 (recommendation of the ČNB and the ČBA), for a Swiss bill the reference first.
 * At most 140 characters, never half a reference, and nothing behind an RF reference: the program of the company does not recognise it then. A Czech code without symbols can carry its own payment number (RF).
 */
export function abroadMessage(p) {
  const code = p.kind === 'cz' ? ['vs', 'ss', 'ks'].filter((k) => /^\d{1,10}$/.test(p[k])).map((k) => `/${k.toUpperCase()}/${p[k]}`).join('') || (/^\d{1,16}$/.test(p.ref) ? p.ref : '') : p.ref, room = p.refType === 'SCOR' ? 0 : code ? 139 - code.length : 140;
  return [code, room ? clip(p.msg, room) : ''].filter(Boolean).join(' ');
}
/**
 * The same bill as fields for an EPC code (GiroCode), or null when that cannot work: only euro, never a QR-IBAN, a standing order or a number that is not right, and nothing we told you not to pay.
 * An RF reference goes alone: with words behind it the program of the company does not recognise it.
 */
export const asEpc = (p) => (p.ccy === 'EUR' && !p.stop.length && !p.warn.some((k) => k === 'repeat' || k === 'symbol') && !p.qrIban && p.name && checkIban(p.iban) === 'ok' && (p.bic || !needsBic(p.iban)) ? { name: p.name, iban: p.iban, bic: needsBic(p.iban) ? p.bic : '', cent: p.cent, ref: abroadMessage(p) } : null);
