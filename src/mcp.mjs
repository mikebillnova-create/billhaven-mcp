#!/usr/bin/env node
// Local MCP server over stdio. Makes no network calls. It reads bank and invoice files only when a tool is called with their path. Only make_payment_file writes: one new .xml file, never over an existing one.
import { readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { extname, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { checkIban, cleanIban, createPayment, csvRows, decode, makeRf, match, parseAmount, parseEpc, prettyIban, prettyRf, qrPng, randomRf, readBankFile, statementRows, validRf } from './index.mjs';
import { list, path, readInvoice } from './invoices.mjs';
import { andereNaam, keur, verlies, pain001, schoon, totaal, werkdag } from './sepa.mjs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'], MODERN = '2026-07-28', VERSIONS = [MODERN, ...LEGACY];
const INFO = { name: 'billhaven', title: 'BillHaven', version }, CAPS = { tools: {} }, KEY = 'io.modelcontextprotocol/';
const INSTRUCTIONS = 'Euro bank payments in the SEPA area. Copy IBAN, name and amount from the bill itself and never guess an account number. These tools do not move money: the person pays in their own bank. To see which invoices were paid, use match_payments, which returns only the matches and keeps the rest of the bank statement out of the conversation. To pay many invoices at once, use make_payment_file: it reads the e-invoices itself, so no account number is retyped.';

const euro = (cent) => (cent / 100).toFixed(2);
const text = (data, extra = []) => ({ content: [...extra, { type: 'text', text: JSON.stringify(data, null, 1) }], structuredContent: data });
const str = (description, more = {}) => ({ type: 'string', description, ...more });
const EXT = ['.xml', '.zip', '.csv', '.txt', '.sta', '.swi', '.940', '.mt940', '.053', '.c53', '.tab'];
/** Only bank files: a tool argument may come from text the model read somewhere, so it must not open just any file. */
function bankFile(path) {
  const p = realpathSync(resolve(String(path ?? '').replace(/^~(?=\/)/, homedir())));
  if (!EXT.includes(extname(p).toLowerCase())) throw new Error(`Not a bank file. Allowed: ${EXT.join(' ')}`);
  if (statSync(p).size > 5e7) throw new Error('File is larger than 50 MB');
  return new Uint8Array(readFileSync(p));
}
const link = (path, b) => `https://billhaven.app${path}` + new URLSearchParams({ name: b.name, iban: b.iban, ...(b.cent && { amount: euro(b.cent) }), ...(b.reference && { ref: b.reference }) }).toString().replace(/\+/g, '%20');

const TOOLS = [
  { name: 'create_payment_qr', title: 'Create a payment QR code',
    description: 'Makes a SEPA payment QR code (EPC069-12, in Germany and Austria known as GiroCode) for an invoice, bill or donation in euro. Returns the image, the text inside the code and, when there is an amount, two links that open the same details in the browser. Checks the IBAN first.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['name', 'iban'], properties: { name: str('Who receives the money, as on the bill'), iban: str('Account number of the receiver, copied from the bill'), amount: str('Amount in euro, for example "28.50"'), open_amount: { type: 'boolean', description: 'Set to true instead of giving an amount when the payer decides how much, as with a donation. Never for a bill' }, reference: str('Invoice number or payment reference, up to 140 characters'), bic: str('BIC of the bank. Only needed for accounts outside the EEA, such as Switzerland and the United Kingdom') } },
    run(a) {
      if (!a.amount && a.open_amount !== true) throw new Error('Amount is missing. Copy it from the bill, or set open_amount to true for a donation where the payer decides');
      const b = createPayment({ ...a, amount: a.amount || null });
      return text({ name: b.name, iban: prettyIban(b.iban), ...(b.bic && { bic: b.bic }), amount: b.cent ? euro(b.cent) : null, currency: 'EUR', reference: b.reference, qr_text: b.payload, ...(b.cent && { print_or_download: link('/sepa-qr-code-generator/#', b), share_as_bill_link: link('/app/#pop?', b) }), note: (b.cent ? '' : 'No amount in the code: the payer types it in, and not every banking app allows that. ') + 'Compare name, IBAN and amount with the bill before anyone pays. Many Dutch banking apps do not read this code; share the bill link there.' }, [{ type: 'image', data: qrPng(b.payload).toString('base64'), mimeType: 'image/png' }]);
    } },
  { name: 'check_payment', title: 'Check an IBAN, reference or QR text',
    description: 'Checks payment details before someone pays: IBAN length and check digits, RF reference check digits, or the full text of a scanned payment QR code. It cannot see who owns an account.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { iban: str('IBAN to check'), reference: str('RF creditor reference (ISO 11649) to check'), qr_text: str('Text read from a QR code, starting with BCD') } },
    run({ iban, reference, qr_text: qr }) {
      if (!iban && !reference && !qr) throw new Error('Give an iban, a reference or a qr_text');
      const out = {}, look = (i) => ({ iban: prettyIban(i), result: checkIban(i), country: cleanIban(i).slice(0, 2) });
      if (iban) out.iban = look(iban);
      if (reference) out.reference = { reference, valid_rf: validRf(reference) };
      if (qr) { const e = parseEpc(qr); out.qr = e ? { is_payment_code: true, name: e.name, ...look(e.iban), ...(e.bic && { bic: e.bic }), amount: e.cent === null ? null : euro(e.cent), reference: e.ref } : { is_payment_code: false, note: /^https?:/i.test(qr.trim()) ? 'This code opens a website. It is not a bank payment.' : 'Not a SEPA payment code.' }; }
      return text(out);
    } },
  { name: 'create_reference', title: 'Create a payment reference',
    description: 'Makes an RF creditor reference (ISO 11649) with check digits, from an invoice number or at random. A payer who mistypes it is noticed at once, so payments can be matched safely.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { invoice_number: str('Letters and digits of the invoice number, up to 21. Leave out for a random reference') } },
    run({ invoice_number: n }) {
      const k = String(n ?? '').replace(/[^0-9a-z]/gi, ''); if (k.length > 21) throw new Error('At most 21 letters and digits');
      const r = k ? makeRf(k) : randomRf(); return text({ reference: r, printed: prettyRf(r) });
    } },
  { name: 'match_payments', title: 'See which invoices were paid',
    description: 'Compares open invoices with a bank statement on this computer (CAMT.052/053/054, MT940 or CSV, also zipped) and says per invoice: paid, check or not found. Returns only the matches, not the statement. "paid" needs both the reference and the exact amount.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['file', 'invoices'], properties: { file: str('Path of the bank file on this computer'), invoices: { type: 'array', minItems: 1, maxItems: 1000, items: { type: 'object', additionalProperties: false, required: ['reference', 'amount'], properties: { reference: str('Invoice number or RF reference the customer had to mention'), amount: str('Amount in euro, for example "28.50"') } } } } },
    run({ file, invoices }) {
      if (!Array.isArray(invoices) || !invoices.length || invoices.length > 1000) throw new Error('Give 1 to 1000 invoices');
      const open = invoices.map((v, id) => { const cent = parseAmount(typeof v.amount === 'number' ? v.amount.toFixed(2) : v.amount); if (!cent) throw new Error(`Invoice ${v.reference}: amount is not readable`); return { id, ref: v.reference, cent }; });
      const { format, count, credits } = readBankFile(bankFile(file)), hits = new Map(match(open, credits).map((m) => [m.id, m]));
      const SAY = { paid: 'reference and amount match', check: 'reference found, amount is different', maybe: 'no reference, but one payment has the same amount' };
      const result = open.map((o) => { const m = hits.get(o.id); return { reference: o.ref, amount: euro(o.cent), status: !m ? 'not_found' : m.status === 'paid' ? 'paid' : 'check', ...(m && { received: euro(m.got), ...(m.date && { date: m.date }), why: SAY[m.status] }) }; });
      return text({ file_format: format, bookings_read: count, incoming_payments: credits.length, paid: result.filter((r) => r.status === 'paid').length, check: result.filter((r) => r.status === 'check').length, not_found: result.filter((r) => r.status === 'not_found').length, invoices: result });
    } },
  { name: 'make_payment_file', title: 'Pay many invoices with one bank file',
    description: 'Reads e-invoices on this computer (XRechnung, Peppol UBL, CII, and PDFs with ZUGFeRD or Factur-X inside) and writes one SEPA credit transfer file (pain.001) that the person uploads to their bank. Direct debits, credit notes, paid invoices, other currencies and duplicates stay out and are reported. For normal PDFs or a list, give the details under payments. It does not pay anything.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['payer_name', 'payer_iban', 'save_as'], properties: {
      payer_name: str('Holder of the account that pays'), payer_iban: str('Account that pays, given by the person. Never take it from an invoice'), save_as: str('Path of the new .xml file. An existing file is never replaced'),
      invoices: { type: 'array', maxItems: 500, items: { type: 'string' }, description: 'Paths of .xml or .pdf invoices, or of a folder that holds them' },
      payments: { type: 'array', maxItems: 500, description: 'Payments that are not in an e-invoice, copied exactly from the bill', items: { type: 'object', additionalProperties: false, required: ['name', 'iban', 'amount'], properties: { name: str('Account holder who receives the money'), iban: str('Account number of the receiver'), amount: str('Amount in euro, for example "28.50"'), reference: str('Invoice number or payment reference'), bic: str('Only for accounts outside the EEA') } } },
      date: str('Day to pay, YYYY-MM-DD. Default: the next working day'), format: str('"09" is the current version, "03" the older one for banks that still ask for it', { enum: ['09', '03'], default: '09' }) } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run({ payer_name: name, payer_iban: iban, save_as: save, invoices = [], payments = [], date, format = '09' }) {
      const to = path(save), today = new Date().toISOString().slice(0, 10), WHY = { incasso: 'direct debit: the supplier collects the money', credit: 'credit note', nul: 'nothing left to pay', valuta: 'not in euro', anders: 'paid by card or another service' }, out = [];
      if (!/\.xml$/i.test(to)) throw new Error('save_as must end in .xml');
      if (!schoon(name)) throw new Error('payer_name is missing'); if (checkIban(iban) !== 'ok') throw new Error('payer_iban is not a valid IBAN');
      if (date && (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date || date < today)) throw new Error('date must be today or later, as YYYY-MM-DD');
      const rows = payments.map((p, i) => ({ from: `payments[${i}]`, name: p.name, iban: cleanIban(p.iban), bic: cleanIban(p.bic ?? ''), cent: parseAmount(typeof p.amount === 'number' ? p.amount.toFixed(2) : p.amount) || 0, ref: p.reference ?? '' }));
      for (const f of list(invoices, out).map(readInvoice)) { if (f.problem) out.push({ from: f.file, why: f.problem }); else if (f.invoice.soort !== 'betaal') out.push({ from: f.file, supplier: f.invoice.seller, invoice: f.invoice.nr, why: WHY[f.invoice.soort] }); else rows.push({ from: f.file, ...f.invoice }); }
      const NOK = { naam: 'name is missing', iban: 'IBAN is not valid', eigen: 'this is the account that pays: probably an invoice the person sent', bic: 'BIC needed: account outside the EEA', bedrag: 'amount is missing or not readable' };
      const good = []; keur(rows, iban).forEach((k, i) => { const why = k.mis.length ? k.mis.map((m) => NOK[m]).join('; ') : k.dubbel >= 0 ? `same payment as ${rows[k.dubbel].from}` : ''; if (why) out.push({ from: rows[i].from, name: rows[i].name, why }); else good.push(rows[i]); });
      if (!good.length) return { ...text({ file: null, payments: 0, left_out: out }), isError: true }; if (good.length > 500) throw new Error('At most 500 payments in one file');
      const day = date ?? werkdag(today), xml = pain001({ van: { name, iban }, rijen: good, dag: day, versie: format });
      try { writeFileSync(to, xml, { flag: 'wx', mode: 0o600 }); } catch (e) { throw new Error(e.code === 'EEXIST' ? 'save_as already exists. Choose another name' : `Cannot write save_as (${e.code})`); }
      return text({ file: to, format: `pain.001.001.${format}`, pay_on: day, payments: good.length, total: euro(totaal(good)), currency: 'EUR', list: good.map((r) => ({ from: r.from, name: schoon(r.name), iban: prettyIban(r.iban), amount: euro(r.cent), reference: schoon(r.ref, 140), ...(r.due && { due: r.due }), ...(andereNaam(r.seller ?? '', r.name) && { supplier: r.seller }), ...(((c) => c.length && { check: c.join('; ') })([andereNaam(r.seller ?? '', r.name) && 'the account is not in the name of this supplier', r.meer && 'this invoice names more than one account', (verlies(r.ref) || verlies(r.name)) && 'banks do not accept some letters: name or reference is shortened'].filter(Boolean))) })), left_out: out, note: 'Nothing has been paid. Show this list to the person and let them compare the account numbers with the invoices, above all for a new supplier and where the list says check. They upload the file to their online bank (batch payment or file upload) and approve it there.' });
    } },
  { name: 'read_bank_statement', title: 'Read a bank statement',
    description: 'Reads a bank file on this computer (CAMT.052/053/054, MT940 or CSV, also zipped) and returns totals and bookings with date, amount, name, IBAN, description and reference. This puts names and account numbers in the conversation; use match_payments when you only need to know who paid.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['file'], properties: { file: str('Path of the bank file on this computer'), direction: str('Which bookings to return', { enum: ['all', 'in', 'out'], default: 'all' }), offset: { type: 'integer', minimum: 0, default: 0, description: 'Skip this many bookings' }, limit: { type: 'integer', minimum: 0, maximum: 500, default: 50, description: 'How many bookings to return; 0 for totals only' } } },
    run({ file, direction = 'all', offset = 0, limit = 50 }) {
      const bytes = bankFile(file), from = Math.max(0, Math.trunc(offset) || 0), many = Math.min(500, Math.max(0, Math.trunc(limit) || 0)); let s;
      try { s = statementRows(bytes); } catch { s = { format: 'csv', accounts: [], rows: csvRows(decode(bytes)).map((r) => ({ ...r, ccy: 'EUR', status: '' })) }; }
      const booked = s.rows.filter((r) => r.status !== 'pending'), sum = {}; for (const r of booked) { const t = (sum[r.ccy] ??= { in: 0, out: 0 }); t[r.cent > 0 ? 'in' : 'out'] += r.cent; }
      const rows = s.rows.filter((r) => direction === 'all' || (direction === 'in') === r.cent > 0);
      return text({ file_format: s.format, accounts: s.accounts, bookings: s.rows.length, totals: Object.fromEntries(Object.entries(sum).map(([c, t]) => [c, { in: euro(t.in), out: euro(t.out) }])), selected: rows.length, offset: from,
        rows: rows.slice(from, from + many).map(({ cent, ccy, ...r }) => ({ amount: euro(cent), currency: ccy, ...Object.fromEntries(Object.entries(r).filter(([k, v]) => v && k !== 'account')) })) });
    } },
];
const LIST = TOOLS.map(({ run, ...t }) => ({ annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }, ...t }));
const SAY = { columns: 'No column with amounts recognised. Ask for the CAMT.053 or MT940 file from the same bank.', format: 'This is not a CAMT or MT940 file.', too_long: 'Name and reference together are too long for a QR code.' };

/** One JSON-RPC message -> answer, or null for a notification. Speaks the 2026-07-28 revision (no handshake) and the older ones (initialize). */
export function handle(m) {
  if (m?.id === undefined || m.id === null) return null;
  const ok = (result) => ({ jsonrpc: '2.0', id: m.id, result }), fail = (code, message, data) => ({ jsonrpc: '2.0', id: m.id, error: { code, message, ...(data && { data }) } });
  if (m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fail(-32600, 'Invalid Request');
  const asked = m.params?._meta?.[KEY + 'protocolVersion'], modern = asked === MODERN;
  if (asked && !VERSIONS.includes(asked)) return fail(-32022, 'Unsupported protocol version', { supported: VERSIONS, requested: String(asked) });
  const done = (r) => ok(modern ? { resultType: 'complete', ...r, _meta: { [KEY + 'serverInfo']: INFO } } : r), cache = modern ? { ttlMs: 3600000, cacheScope: 'public' } : {};
  switch (m.method) {
    case 'initialize': return ok({ protocolVersion: LEGACY.includes(m.params?.protocolVersion) ? m.params.protocolVersion : LEGACY[0], capabilities: CAPS, serverInfo: INFO, instructions: INSTRUCTIONS });
    case 'server/discover': return ok({ resultType: 'complete', supportedVersions: VERSIONS, capabilities: CAPS, instructions: INSTRUCTIONS, ttlMs: 3600000, cacheScope: 'public', _meta: { [KEY + 'serverInfo']: INFO } });
    case 'ping': return ok({});
    case 'tools/list': return done({ tools: LIST, ...cache });
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === m.params?.name);
      if (!tool) return fail(-32602, `Unknown tool: ${m.params?.name}`);
      try { return done(tool.run(m.params.arguments ?? {})); } catch (e) { return done({ content: [{ type: 'text', text: SAY[e.message] || (e.code === 'ENOENT' ? 'File not found' : e.message) }], isError: true }); }
    }
    default: return fail(-32601, `Method not found: ${m.method}`);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.stdin.isTTY) { console.log(`billhaven ${version}: MCP server on stdio. Add it to your AI app with the command "npx -y billhaven". See https://billhaven.app/for-ai-agents/`); process.exit(0); }
  createInterface({ input: process.stdin }).on('line', (line) => {
    if (!line.trim()) return;
    let a; try { const m = JSON.parse(line); a = Array.isArray(m) ? m.map(handle).filter(Boolean) : handle(m); } catch { a = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }; }
    if (a && (!Array.isArray(a) || a.length)) process.stdout.write(JSON.stringify(a) + '\n');
  });
}
