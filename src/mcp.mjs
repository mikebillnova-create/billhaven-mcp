#!/usr/bin/env node
// Local MCP server over stdio. Makes no network calls. It reads bank and invoice files only when a tool is called with their path. Only make_payment_file and check_bank_file (when asked) write: new files, never over an existing one.
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { checkBankFiles, checkFor, checkIban, isAccount, unique, cleanIban, createPayment, csvTable, decode, EXT as BANK, makeCsv, makeRf, match, parseAmount, parseEpc, parts, prettyIban, prettyRf, PROGRAMS, qrPng, randomRf, readBankFile, splitByAccount, statementRows, validRf } from './index.mjs';
import { list, path, readInvoice } from './invoices.mjs';
import { abroadMessage, isQrIban, parseLandQr } from './landqr.mjs';
import { andereNaam, keur, verlies, pain001, schoon, totaal, werkdag } from './sepa.mjs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'], MODERN = '2026-07-28', VERSIONS = [MODERN, ...LEGACY];
const INFO = { name: 'billhaven', title: 'BillHaven', version }, CAPS = { tools: {} }, KEY = 'io.modelcontextprotocol/';
const INSTRUCTIONS = 'Euro bank payments in the SEPA area. Copy IBAN, name and amount from the bill itself and never guess an account number. These tools do not move money: the person pays in their own bank. To see which invoices were paid, use match_payments, which returns only the matches and keeps the rest of the bank statement out of the conversation. To pay many invoices at once, use make_payment_file: it reads the e-invoices itself, so no account number is retyped. Before a bank file goes into an accounting program, use check_bank_file: it finds missing and double bookings and returns no names.';

const euro = (cent) => (cent / 100).toFixed(2);
const text = (data, extra = []) => ({ content: [...extra, { type: 'text', text: JSON.stringify(data, null, 1) }], structuredContent: data });
const str = (description, more = {}) => ({ type: 'string', description, ...more });
/** What check_bank_file says about a finding. */
const FOUND = {
  cut: 'the file stops halfway: bookings can be missing. Download it from the bank again', unread: 'bookings with a date but no amount that can be read', twice: 'the same statement is in here twice: import it once',
  balance: 'the bookings do not add up to the closing balance: one is missing or there is one too many', gap: 'a piece is missing: the balance jumps without a booking. Download the days in between as well', nodate: 'bookings without a date: left out of the files this tool writes',
  column: 'the balance column does not follow the bookings, so a missing booking cannot be seen: compare the last balance with the bank', overlap: 'these files overlap: the same days are in more than one file. Import each day once. Are they two different accounts? Then check each file on its own',
  accounts: 'more than one account or currency in here: many programs put everything on one account', double: 'bookings that are exactly the same. That can be right, for example two equal card payments: ask the person',
  nodesc: 'bookings without a description', chars: 'bookings with broken characters: the file was saved with the wrong character set', pending: 'rows that are not booked or were refused: left out of the totals', reversal: 'corrections by the bank that cancel an earlier booking' };
const WHYNOT = {
  format: 'does not take this format', erp15: 'reads MT940 from version 16. Version 15 needs the CSV', one: 'puts one file on one account: make a file per account', ccy: 'does not take a file with another currency than the euro', rabo: 'takes only CAMT.053 from Rabobank',
  columns: 'takes CSV, but only with columns it knows, and this tool cannot tell if it knows these. The file from save_in has the columns it asks for', only053: 'names only CAMT.053, and this is another kind of CAMT file: download CAMT.053 at the bank', no054: 'names CAMT.052 and CAMT.053, and this is another kind of CAMT file: download CAMT.053 at the bank', mt942: 'names MT940, and this is an interim report (MT942) without an opening and closing balance: download MT940 or CAMT.053 at the bank', nlmaybe: 'takes MT940 only from Dutch banks, and this file does not say from which country the bank is', nlbank: 'takes MT940 only from Dutch banks: download CAMT.053 at the bank',
  empty: 'skips bookings without a name or a description. The CSV fills those in', oldmanager: 'stopped on empty details until version 26.4.13: update it first', rows: 'takes a limited number of rows at a time: the CSV is split', long: 'advises one month or one quarter at a time' };
const EXT = ['.zip', ...BANK];
/** Only bank files: a tool argument may come from text the model read somewhere, so it must not open just any file. */
function bankFile(path) {
  const p = realpathSync(resolve(String(path ?? '').replace(/^~(?=\/)/, homedir())));
  if (!EXT.includes(extname(p).toLowerCase())) throw new Error(`Not a bank file. Allowed: ${EXT.join(' ')}`);
  if (statSync(p).size > 5e7) throw new Error('File is larger than 50 MB');
  return new Uint8Array(readFileSync(p));
}
const link = (path, b) => `https://billhaven.app${path}` + new URLSearchParams({ name: b.name, iban: b.iban, ...(b.cent && { amount: euro(b.cent) }), ...(b.reference && { ref: b.reference }) }).toString().replace(/\+/g, '%20');

const PAY = new Set(['betaal', 'valuta']), WHY = { incasso: 'direct debit: the supplier collects the money', credit: 'credit note', nul: 'nothing left to pay', valuta: 'not in euro', anders: 'paid in cash, by card or through another service, not by transfer' };
const PARTNERS = 'the invoice says it is settled between partners (code 97): ask before you pay';
const STOP = { twice: 'one field is in the code twice, with two values', debit: 'a direct debit mandate, not a payment', iban: 'the account number is not valid', account: 'the check digits inside the Czech account number do not match', amount: 'the amount is not readable', zero: 'the amount is 0.00: paid already or collected another way', ccy: 'the currency does not exist', shape: 'it does not follow the Swiss rules', country: 'a Swiss QR-bill needs an account in Switzerland or Liechtenstein', pair: 'the account number and the type of reference do not match', ref: 'the check digit of the reference does not match' };
const LOOK = { abroad: 'Czech code with an account in another country', bank: 'bank number not in our copy of the official list', bic: 'the BIC in the code does not belong to this bank; the BIC given here is from the official list', ccy: 'the Czech rules allow only CZK in this code: check the currency on the bill', repeat: 'a standing order, not a single payment', alt: 'the code names other accounts too', symbol: 'a payment number in the code (VS, SS, KS or RF) is not a valid number: copy it from the bill', old: 'old address format, not allowed on new bills since 22 November 2025', euro: 'euro bills with a QR-IBAN are being phased out by the end of November 2027' };
const QRIBAN = 'QR-IBAN: made for payments within Switzerland and Liechtenstein. From another country, ask the company first for a normal IBAN with an RF reference.';
const landQr = (p) => ({ is_payment_code: true, kind: p.kind === 'ch' ? 'Swiss QR-bill' : 'Czech QR platba', do_not_pay: p.stop.length > 0, ...(p.stop.length && { why: p.stop.map((k) => STOP[k]) }), ...(p.warn.length && { look_out_for: p.warn.map((k) => LOOK[k]) }), name: p.name || null, ...(p.address && { address: p.address }), iban: prettyIban(p.iban), ...(p.account && { czech_account: p.account }), bank: p.bank || null, bic: p.bic || null, amount: p.cent === null ? null : euro(p.cent), currency: p.ccy, ...(p.ref && { reference: p.ref }), ...(p.nr && { invoice: p.nr }), ...(p.vs && { variable_symbol: p.vs }), ...(p.ss && { specific_symbol: p.ss }), ...(p.ks && { constant_symbol: p.ks }), ...(p.msg && { message: p.msg }), ...(p.other.length && { other_accounts: p.other.map(prettyIban) }), ...(p.due && { due: p.due }), ...(!p.stop.length && !p.qrIban && { message_when_paying_from_abroad: abroadMessage(p) }), ...(p.qrIban && { note: QRIBAN }) });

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
    description: 'Checks payment details before someone pays: IBAN length and check digits, RF reference check digits, or the full text of a scanned payment QR code: the European code (EPC, GiroCode), a Swiss QR-bill or a Czech QR platba. For a Swiss or Czech code it also gives the BIC, and the message to type when you pay with a bank in another country. It cannot see who owns an account.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { iban: str('IBAN to check'), reference: str('RF creditor reference (ISO 11649) to check'), qr_text: str('Text read from a QR code, with its line breaks. Starts with BCD (Europe), SPC (Switzerland, Liechtenstein) or SPD (Czech Republic)') } },
    run({ iban, reference, qr_text: qr }) {
      if (!iban && !reference && !qr) throw new Error('Give an iban, a reference or a qr_text');
      const out = {}, look = (i) => ({ iban: prettyIban(i), result: checkIban(i), country: cleanIban(i).slice(0, 2), ...(isQrIban(i) && { note: QRIBAN }) });
      if (iban) out.iban = look(iban);
      if (reference) out.reference = { reference, valid_rf: validRf(reference) };
      const land = qr && parseLandQr(qr); if (land) out.qr = landQr(land);
      else if (qr) { const e = parseEpc(qr); out.qr = e ? { is_payment_code: true, name: e.name, ...look(e.iban), ...(e.bic && { bic: e.bic }), amount: e.cent === null ? null : euro(e.cent), reference: e.ref } : { is_payment_code: false, note: /^https?:/i.test(qr.trim()) ? 'This code opens a website. It is not a bank payment.' : 'Not a SEPA payment code.' }; }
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
    description: 'Compares open invoices with a bank statement on this computer (CAMT.052/053/054, MT940, CSV or Czech GPC/ABO, also zipped) and says per invoice: paid, check or not found. Returns only the matches, not the statement. "paid" needs both the reference and the exact amount.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['file', 'invoices'], properties: { file: str('Path of the bank file on this computer'), invoices: { type: 'array', minItems: 1, maxItems: 1000, items: { type: 'object', additionalProperties: false, required: ['reference', 'amount'], properties: { reference: str('Invoice number or RF reference the customer had to mention'), amount: str('Amount in euro, for example "28.50"') } } } } },
    run({ file, invoices }) {
      if (!Array.isArray(invoices) || !invoices.length || invoices.length > 1000) throw new Error('Give 1 to 1000 invoices');
      const open = invoices.map((v, id) => { const cent = parseAmount(typeof v.amount === 'number' ? v.amount.toFixed(2) : v.amount); if (!cent) throw new Error(`Invoice ${v.reference}: amount is not readable`); return { id, ref: v.reference, cent }; });
      const { format, count, credits } = readBankFile(bankFile(file)), hits = new Map(match(open, credits).map((m) => [m.id, m]));
      const SAY = { paid: 'reference and amount match', check: 'reference found, amount is different', shared: 'one payment names more than one invoice and the money is not exactly what they come to together: ask the customer what it is for', maybe: 'no reference, but one payment has the same amount' };
      const result = open.map((o) => { const m = hits.get(o.id); return { reference: o.ref, amount: euro(o.cent), status: !m ? 'not_found' : m.status === 'paid' ? 'paid' : 'check', ...(m && { received: euro(m.got), ...(m.date && { date: m.date }), why: SAY[m.shared ? 'shared' : m.status] }) }; });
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
      const to = path(save), today = new Date().toISOString().slice(0, 10), out = [];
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
      return text({ file: to, format: `pain.001.001.${format}`, pay_on: day, payments: good.length, total: euro(totaal(good)), currency: 'EUR', list: good.map((r) => ({ from: r.from, name: schoon(r.name), iban: prettyIban(r.iban), amount: euro(r.cent), reference: schoon(r.ref, 140), ...(r.due && { due: r.due }), ...(andereNaam(r.seller ?? '', r.name) && { supplier: r.seller }), ...(((c) => c.length && { check: c.join('; ') })([andereNaam(r.seller ?? '', r.name) && 'the account is not in the name of this supplier', r.meer && 'this invoice names more than one account', r.code === '97' && PARTNERS, (verlies(r.ref) || verlies(r.name)) && 'banks do not accept some letters: name or reference is shortened'].filter(Boolean))) })), left_out: out, note: 'Nothing has been paid. Show this list to the person and let them compare the account numbers with the invoices, above all for a new supplier and where the list says check. They upload the file to their online bank (batch payment or file upload) and approve it there.' });
    } },
  { name: 'check_bank_file', title: 'Check a bank file before bookkeeping',
    description: 'Checks bank files on this computer (CAMT.052/053/054, MT940, CSV or Czech GPC/ABO, also zipped) before they go into an accounting program. Do the balances add up, is a piece missing, is a booking or a whole statement in there twice, is the file cut off? With program it also says if Odoo, ERPNext, Manager, Moneybird, SnelStart, QuickBooks, Xero or Lexware takes the file, and with save_in it writes files that fit. Returns account numbers, counts, totals, dates, amounts and the file names you gave, but no names or descriptions from the file.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['files'], properties: { files: { type: 'array', minItems: 1, maxItems: 60, items: { type: 'string' }, description: 'Paths of the bank files. Give files of the same account together, so that missing days between them are found' },
      program: str('Accounting program the file is for', { enum: Object.keys(PROGRAMS) }), save_in: str('Existing folder for the new files. Only together with program. Existing files are never replaced') } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run({ files, program, save_in: folder }) {
      if (!Array.isArray(files) || !files.length || files.length > 60) throw new Error('Give 1 to 60 bank files'); if (program !== undefined && !Object.hasOwn(PROGRAMS, program)) throw new Error(`program must be one of: ${Object.keys(PROGRAMS).join(', ')}`); if (folder !== undefined && !program) throw new Error('save_in needs program');
      const input = files.flatMap((f) => { const l = parts(bankFile(f)), n = basename(String(f)); if (!l.length) throw new Error(`${n}: no bank file in this zip`); return l.map((b, i) => [l.length > 1 ? `${n} #${i + 1}` : n, b]); });
      let r; try { r = checkBankFiles(input); } catch (e) { throw e.file && e.message === 'columns' ? new Error(`${e.file}: ${SAY.columns}`) : e; }
      // A column called Account can hold a name, and a file can hold a sentence meant for the model: only what looks like an account number goes back.
      const all = new Map([...new Set(r.accounts.map((a) => a.account))].map((a, i) => [a, i + 1])), acct = (a) => (isAccount(a) ? (/^[A-Z]{2}\d{2}/.test(a) ? prettyIban(a) : a) : !a ? 'not in the file' : `account ${all.get(a)}`), day = (b) => [b.date, b.value].find((d) => /^\d{4}-\d\d-\d\d$/.test(d)) || 'no valid date';
      const spot = (b) => ({ ...(input.length > 1 && { file: b.file }), booking: b.nr, ...(b.line && { line: b.line }), date: day(b), amount: euro(b.cent), currency: b.ccy }), some = (x) => (x === null ? null : euro(x));
      const problems = r.findings.map((f) => ({ problem: FOUND[f.code], level: { bad: 'fix first', look: 'check', info: 'good to know' }[f.level], count: f.n, ...(f.files && { files: f.files }), ...(f.lines && { file: f.file, lines: f.lines.slice(0, 10) }),
        ...(f.code === 'balance' && { statements: f.statements.slice(0, 10).map((s) => ({ account: acct(s.account), from: s.from, to: s.to, opening: some(s.open), closing: some(s.close), difference: euro(s.diff) })) }), ...(f.code === 'twice' && { statements: f.statements.slice(0, 10).map((s) => ({ account: acct(s.account), from: s.from, to: s.to, times: s.again })) }), ...(f.gaps?.length && { [f.code === 'gap' ? 'gaps' : 'days_in_both']: f.gaps.slice(0, 10).map((g) => (f.code === 'overlap' ? { account: acct(g.account), from: g.to, to: g.from } : { account: acct(g.account), from: g.from, to: g.to, amount: euro(g.cent) })) }), ...(f.rows.length && f.code !== 'gap' && { examples: f.rows.slice(0, 5).map(spot) }) }));
      const out = { file_format: r.versions.join(', ') || r.formats.join(', '), bookings: r.count, from: r.from, to: r.to, verdict: r.findings.some((f) => f.level === 'bad') ? 'fix first' : !r.count ? 'no bookings in this file' : r.accounts.every((a) => a.balance === 'ok') ? 'balances add up' : r.findings.some((f) => f.code === 'column') ? 'the balance column does not follow the bookings, so a missing booking cannot be seen' : r.accounts.some((a) => a.balance === 'ok') ? 'balances add up where the file has them; some accounts have none' : 'no balances in this file, so a missing booking cannot be seen',
        ...(r.accounts.length > 100 && { number_of_accounts: r.accounts.length }), accounts: r.accounts.slice(0, 100).map((a) => ({ account: acct(a.account), currency: a.ccy, bookings: a.count, in: euro(a.in), out: euro(a.out), opening: some(a.open), closing: some(a.close), balance: { ok: 'adds up', off: 'does not add up', none: 'not in the file' }[a.balance] })), problems };
      if (!program) return text(out);
      const p = PROGRAMS[program], fit = checkFor(r, program); out.program = { name: p.name, takes_this_file: fit.ok === null ? 'cannot tell' : fit.ok, ...(fit.reasons.length ? { why: fit.reasons.map((c) => `${p.name} ${WHYNOT[c]}`) } : !fit.ok && { why: ['first solve the problems in the file'] }), can_write: fit.make === 'csv' ? 'CSV in its own columns' : fit.make === 'split' ? 'one file per account' : fit.ok ? 'nothing needed: use the file from the bank' : 'nothing yet: see why', rules_read_on: '2026-12-29', source: p.src };
      if (folder === undefined) return text(out);
      if (!fit.make) throw new Error(`There is nothing to write for ${p.name}: ${fit.ok ? 'it takes this file as it is' : ['cut', 'twice', 'overlap'].some((c) => r.findings.some((f) => f.code === c)) ? 'first solve the points marked fix first, otherwise bookings go in twice or are missing' : fit.reasons.map((c) => WHYNOT[c]).join('; ') || 'first solve the problems in the file'}`);
      const dir = resolve(String(folder).replace(/^~(?=\/)/, homedir())); if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new Error('save_in is not an existing folder');
      const make = fit.make === 'csv' ? makeCsv(r, program) : unique(input.flatMap(([, b]) => splitByAccount(b))), there = make.find((x) => existsSync(join(dir, x.name)));
      if (!make.length) throw new Error('There is no booking to write'); if (there) throw new Error(`${there.name} already exists in that folder. Choose another folder`);
      if (make.some((x) => basename(x.name) !== x.name)) throw new Error('A file name from this bank file is not safe to write'); // names come from the file: never outside save_in
      const saved = []; for (const x of make) try { writeFileSync(join(dir, x.name), x.text, { flag: 'wx', mode: 0o600 }); saved.push(x.name); } catch (e) { throw new Error(`Cannot write ${x.name} (${e.code})${saved.length ? `. Already written: ${saved.join(', ')}` : ''}`); }
      const out0 = r.findings.reduce((n, f) => n + (f.code === 'unread' ? f.n : 0), 0) + r.rows.filter((x) => !x.isFee).length - make.reduce((n, x) => n + (x.rows || 0), 0) + r.rows.filter((x) => x.isFee && x.cent).length;
      return text({ ...out, written: make.map((x) => ({ file: join(dir, x.name), ...(x.rows && { rows: x.rows }), ...(fit.make === 'split' && { fits: !fit.not.includes(x.account === 'bank' ? '' : x.account) }) })), ...(fit.make === 'csv' && { left_out: out0, ...(out0 > 0 && { left_out_why: 'no date, not booked yet, an amount of 0.00 or an amount that cannot be read' }), ...(['xero', 'quickbooks'].includes(program) && { dates: 'day/month/year: choose that in the program when it asks' }) }) });
    } },
  { name: 'read_invoice', title: 'Read an e-invoice',
    description: 'Reads e-invoices on this computer (XRechnung, ZUGFeRD from version 2, Factur-X, Peppol BIS; XML or a PDF with the XML inside) and says for each one whether the person has to pay it, how much, to which account and by when. It reads the data in the file, not the page of a PDF: compare the account with an earlier invoice from the same company. It is not an official validation.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['files'], properties: { files: { type: 'array', minItems: 1, maxItems: 500, items: { type: 'string' }, description: 'Paths of invoice files (.xml, .pdf) or folders with them' } } },
    run({ files }) {
      if (!Array.isArray(files) || !files.length) throw new Error('Give at least one file'); const skipped = [];
      const found = list(files, skipped); if (found.length > 500) throw new Error(`${found.length} files. At most 500 at a time`);
      const all = found.map(readInvoice).map(({ file, problem, invoice: f }) => (problem ? { file, problem } : { file, pay: PAY.has(f.soort), ...(!PAY.has(f.soort) && { why_not: WHY[f.soort] }), supplier: f.seller, ...(f.name !== f.seller && { account_holder: f.name }), invoice: f.nr, date: f.date, amount: f.cent === null ? null : euro(f.cent), currency: f.ccy, iban: f.iban ? (/^[A-Z]{2}\d{2}/.test(f.iban) ? prettyIban(f.iban) : f.iban) : null, ...(f.iban && { iban_check: checkIban(f.iban) }), ...(f.bic && { bic: f.bic }), reference: f.ref, due: f.due, ...((f.meer || f.soort === 'valuta' || f.code === '97') && { look_out_for: [f.code === '97' && PARTNERS, f.soort === 'valuta' && 'not in euro: pay it at the bank as a foreign payment, not with a SEPA payment', f.meer && 'the invoice names more than one account'].filter(Boolean) }) }));
      return text({ invoices: all, ...(skipped.length && { skipped }) });
    } },
  { name: 'read_bank_statement', title: 'Read a bank statement',
    description: 'Reads a bank file on this computer (CAMT.052/053/054, MT940, CSV or Czech GPC/ABO, also zipped) and returns totals and bookings with date, amount, name, IBAN, description and reference. This puts names and account numbers in the conversation; use match_payments when you only need to know who paid.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['file'], properties: { file: str('Path of the bank file on this computer'), direction: str('Which bookings to return', { enum: ['all', 'in', 'out'], default: 'all' }), offset: { type: 'integer', minimum: 0, default: 0, description: 'Skip this many bookings' }, limit: { type: 'integer', minimum: 0, maximum: 500, default: 50, description: 'How many bookings to return; 0 for totals only' } } },
    run({ file, direction = 'all', offset = 0, limit = 50 }) {
      const bytes = bankFile(file), from = Math.max(0, Math.trunc(offset) || 0), many = Math.min(500, Math.max(0, Math.trunc(limit) || 0)); let s;
      const loose = parts(bytes); if (!loose.length) throw new Error('No bank file in this zip');
      const each = loose.map((b) => { try { return statementRows(b); } catch { const rows = csvTable(decode(b)).rows.filter((r) => r.cent).map((r) => ({ ...r, text: r.text || r.all })); return { format: 'csv', accounts: rows.map((r) => r.account).filter(Boolean), rows }; } });
      s = { format: [...new Set(each.map((e) => e.format))].join(' + '), accounts: [...new Set(each.flatMap((e) => e.accounts))], rows: each.flatMap((e) => e.rows) };
      const booked = s.rows.filter((r) => r.status !== 'pending'), sum = {}; for (const r of booked) { const t = (sum[r.ccy] ??= { in: 0, out: 0 }); t[r.cent > 0 ? 'in' : 'out'] += r.cent; }
      const rows = s.rows.filter((r) => direction === 'all' || (direction === 'in') === r.cent > 0);
      return text({ file_format: s.format, accounts: s.accounts, bookings: s.rows.length, totals: Object.fromEntries(Object.entries(sum).map(([c, t]) => [c, { in: euro(t.in), out: euro(t.out) }])), selected: rows.length, offset: from,
        rows: rows.slice(from, from + many).map(({ cent, ccy, isFee, ...r }) => ({ amount: euro(cent), currency: ccy, ...(isFee && { bank_fee: true }), ...Object.fromEntries(Object.entries(r).filter(([k, v]) => v && !['account', 'all', 'nr', 'line', 'empty', 'fee'].includes(k)).map(([k, v]) => [k, k === 'balance' ? euro(v) : v])) })) });
    } },
];
const LIST = TOOLS.map(({ run, ...t }) => ({ annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }, ...t }));
const SAY = { rows: 'More than 1,000,000 rows. Split the file first.', columns: 'No column with amounts recognised. Ask for the CAMT.053 or MT940 file from the same bank.', format: 'This is not a CAMT, MT940 or GPC file.', too_long: 'Name and reference together are too long for a QR code.' };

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
  if (process.stdin.isTTY) { console.log(`billhaven ${version}: MCP server on stdio. Add it to your AI app with the command "npx -y github:mikebillnova-create/billhaven-mcp". See https://billhaven.app/for-ai-agents/`); process.exit(0); }
  createInterface({ input: process.stdin }).on('line', (line) => {
    if (!line.trim()) return;
    let a; try { const m = JSON.parse(line); a = Array.isArray(m) ? m.map(handle).filter(Boolean) : handle(m); } catch { a = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }; }
    if (a && (!Array.isArray(a) || a.length)) process.stdout.write(JSON.stringify(a) + '\n');
  });
}
