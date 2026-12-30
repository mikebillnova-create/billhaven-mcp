// Invoices on disk -> payments. XML e-invoices (UBL, CII) and PDFs with an e-invoice inside (ZUGFeRD, Factur-X). No network, no writing.
import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decode } from './core.mjs';
import { eFactuur } from './sepa.mjs';

export const path = (p) => resolve(String(p ?? '').replace(/^~(?=[\\/])/, homedir()));
const OK = ['.xml', '.pdf'];

/** The XML files embedded in a PDF. A stream object can never sit inside a compressed object, so plain searching finds them all, by the type or, as that is optional, by the kind of file; an encrypted PDF gives nothing. */
export function pdfXml(bytes) {
  const s = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).toString('latin1'), out = []; let past = 0, n = 0, room = 6e7;
  for (const m of s.matchAll(/\/EmbeddedFile\b|\/Subtype\s*\/(?:text|application)#2[Ff]xml\b/g)) {
    // Bounded on purpose: a file made to waste time must not keep the reader busy.
    if (m.index < past) continue; if (++n > 200 || out.length > 2 || room <= 0) break;
    const near = s.slice(m.index, m.index + 4000), st = /\bstream\r?\n/.exec(near); if (!st || near.slice(0, st.index).includes('endobj')) continue;
    const head = s.slice(Math.max(0, m.index - 4000), m.index), dict = head.slice(head.lastIndexOf(' obj') + 1) + near.slice(0, st.index);
    const from = m.index + st.index + st[0].length, end = s.indexOf('endstream', from); if (end < 0) break; past = end;
    let raw = Buffer.from(s.slice(from, end), 'latin1');
    if (/\/FlateDecode\b/.test(dict)) try { raw = inflateSync(raw, { maxOutputLength: 2e7 }); } catch (e) { if (e.code === 'ERR_BUFFER_TOO_LARGE') room -= 2e7; continue; }
    room -= raw.length;
    if (/<(?:[\w-]+:)?(CrossIndustryInvoice|Invoice|CreditNote)[\s>]/.test(raw.toString('latin1'))) out.push(new Uint8Array(raw));
  }
  return out;
}

/** Files and folders (one level) -> the .xml and .pdf files in them. What a folder holds besides that goes into `skipped`. */
export function list(paths, skipped = []) {
  const all = paths.flatMap((x) => { const p = realpathSync(path(x)); return statSync(p).isDirectory() ? readdirSync(p).sort().map((f) => join(p, f)).filter((f) => { const s = statSync(f, { throwIfNoEntry: false }), ok = s?.isFile() && OK.includes(extname(f).toLowerCase()); if (!ok) skipped.push({ from: basename(f), why: s?.isDirectory() ? 'folder, not opened' : 'not an .xml or .pdf file' }); return ok; }) : [p]; });
  for (const p of all) if (!OK.includes(extname(p).toLowerCase())) throw new Error(`Not an invoice file: ${basename(p)}. Allowed: ${OK.join(' ')}`);
  return [...new Set(all)];
}

/** One invoice file -> {file, invoice} or {file, problem}. */
export function readInvoice(p) {
  const file = basename(p); if (statSync(p).size > 2e7) return { file, problem: 'larger than 20 MB' };
  const bytes = new Uint8Array(readFileSync(p)), pdf = bytes[0] === 0x25 && bytes[1] === 0x50;
  const all = (pdf ? pdfXml(bytes) : [bytes]).flatMap((x) => { try { return [eFactuur(decode(x))]; } catch { return []; } }); // other attachments drop out
  if (new Set(all.map((f) => [f.nr, f.cent, f.iban].join('|'))).size > 1) return { file, problem: 'two different invoices inside this PDF: pay these by hand' }; if (all.length) return { file, invoice: all[0] };
  return { file, problem: pdf ? 'no readable e-invoice inside this PDF: read the page itself. For a payment file, give its details under payments' : 'not a readable e-invoice' };
}
