// Library entry: everything in core, plus reading files (with zip) and drawing the QR code.
import qrcode from 'qrcode-generator';
import { deflateSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { checkIban, cleanIban, clip, epc, isBic, needsBic, parseAmount, readBankFile as readOne, statementRows as rowsOne } from './core.mjs';
export * from './core.mjs';
export { abroadMessage, asEpc, bankOf, isQrIban, parseLandQr, validQrr } from './landqr.mjs';
export { checkBankFiles, checkFor, isAccount, makeCsv, PROGRAMS, splitByAccount, unique } from './bankcheck.mjs';

const IBAN_ERROR = { empty: 'IBAN is missing', format: 'This is not an IBAN', country: 'IBAN is not from a SEPA country', length: 'IBAN has the wrong length for its country', checksum: 'IBAN check digits are wrong: there is a typing mistake in it' };

/** {name, iban, amount: "28.50" | 28.5 | null, reference?, bic?} -> {name, iban, bic, cent, reference, payload}. Throws an Error with a readable message.
 *  amount null means: the payer fills it in, for donations. Leaving it out stays an error, so a missing amount in your data is noticed. */
export function createPayment({ name, iban, amount, reference = '', bic = '' }) {
  const state = checkIban(iban), who = clip(name, 70), open = amount === null, cent = open ? null : parseAmount(typeof amount === 'number' ? amount.toFixed(2) : amount), swift = String(bic ?? '').replace(/\s/g, '').toUpperCase();
  if (state !== 'ok') throw new Error(IBAN_ERROR[state]);
  if (!who) throw new Error('Name of the receiver is missing');
  if (!open && !cent) throw new Error('Amount must be between 0.01 and 999999999.99 euro');
  if (swift ? !isBic(swift) : needsBic(iban)) throw new Error(swift ? 'This is not a BIC: it has 8 or 11 characters' : `Accounts in ${cleanIban(iban).slice(0, 2)} need the BIC of the bank in the code`);
  const b = { name: who, iban: cleanIban(iban), bic: swift, cent, ref: clip(reference, 140) };
  return { name: b.name, iban: b.iban, bic: swift, cent, reference: b.ref, payload: epc(b) };
}

const matrix = (text) => { const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(text)), 'Byte'); q.make(); return q; };
/** Payment text -> QR code as an SVG string. */
export function qrSvg(payload) {
  const q = matrix(payload), n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path d="${d}"/></svg>`;
}
/** Payment text -> QR code as PNG bytes (black and white, 4 modules of white around it). */
export function qrPng(payload, scale = 8) {
  const q = matrix(payload), n = q.getModuleCount(), size = (n + 8) * scale, line = Math.ceil(size / 8), raw = Buffer.alloc((line + 1) * size, 255);
  for (let y = 0; y < size; y++) {
    raw[y * (line + 1)] = 0;
    for (let x = 0; x < size; x++) { const r = Math.floor(y / scale) - 4, c = Math.floor(x / scale) - 4; if (r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c)) raw[y * (line + 1) + 1 + (x >> 3)] &= ~(128 >> (x & 7)); }
  }
  const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(size); head.writeUInt32BE(size, 4); head[8] = 1;
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function crc(b) { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; }

/** File names of bank files, also inside a zip. */
export const EXT = ['.xml', '.csv', '.txt', '.sta', '.swi', '.940', '.gpc', '.abo', '.mt940', '.053', '.c53', '.tab'];
/** Banks often hand out CAMT as a zip. Always returns a list of loose files. */
export function parts(input) {
  if (typeof input === 'string' || input[0] !== 0x50 || input[1] !== 0x4b) return [input];
  let size = 0; return Object.values(unzipSync(input, { filter: (z) => {
    if (!EXT.some((e) => z.name.toLowerCase().endsWith(e)) || /(^|\/)(\._|__MACOSX|readme|leesmij|liesmich)/i.test(z.name)) return false;
    if ((size += z.originalSize) > 6e7) throw new Error('The files in this zip are larger than 60 MB together'); return true;
  } }));
}
const formats = (all) => [...new Set(all.map((r) => r.format))].join(' + ');
/** CAMT, MT940 or GPC, also zipped -> {rows, accounts} with name, account and description per booking. */
export function statementRows(input) {
  const all = parts(input).map(rowsOne);
  if (!all.length) throw new Error('format');
  return { format: formats(all), rows: all.flatMap((r) => r.rows), accounts: [...new Set(all.flatMap((r) => r.accounts))] };
}
/** CAMT, MT940, GPC or CSV, also zipped -> {format, count, credits: [{cent, text, date}]}. */
export function readBankFile(input) {
  const all = parts(input).map(readOne);
  if (!all.length) throw new Error('columns');
  return { format: formats(all), count: all.reduce((n, r) => n + r.count, 0), credits: all.flatMap((r) => r.credits) };
}
