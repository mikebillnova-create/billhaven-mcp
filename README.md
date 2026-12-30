# billhaven

Euro bank payments for code and for AI assistants. Make a payment QR code, check one before you pay, turn a folder of e-invoices into one bank payment file, and see which invoices were paid.

- **Library** for Node.js, two small dependencies.
- **MCP server** for Claude, Cursor, VS Code and other apps that speak the Model Context Protocol.
- **No network calls.** Everything runs on your computer. It cannot move money.
- **Free** for every person and every agent, without limits, at least until 1,000 people use it. If that ever changes, you will read it here first.

The same code runs on [billhaven.app](https://billhaven.app/), where people without a terminal can do this in the browser.

Listed on [Glama](https://glama.ai/mcp/servers/mikebillnova-create/billhaven-mcp) and in the [MCP registry](https://registry.modelcontextprotocol.io/v0/servers?search=billhaven&version=latest).

## Use it in an AI app

You need Node.js 20 or newer.

Claude Code:

```sh
claude mcp add billhaven -- npx -y github:mikebillnova-create/billhaven-mcp
```

Claude Desktop, Cursor and most other apps, in the MCP settings file:

```json
{ "mcpServers": { "billhaven": { "command": "npx", "args": ["-y", "github:mikebillnova-create/billhaven-mcp"] } } }
```

VS Code uses the key `servers` instead of `mcpServers`, in `.vscode/mcp.json`.

Claude Desktop can also open `billhaven.mcpb` from the [latest release](https://github.com/mikebillnova-create/billhaven-mcp/releases/latest).

Then ask, for example:

- "Make a payment QR code for this invoice."
- "Is this IBAN typed correctly?"
- "Here is my bank file and my list of open invoices. Who paid?"
- "Make one payment file for my bank from all invoices in this folder."
- "Is this bank file complete, and will Xero take it?"

| Tool | What it does |
| --- | --- |
| `create_payment_qr` | Checks the IBAN, then returns the QR code as an image, the text inside it and two links with the details filled in (no links for an open amount) |
| `check_payment` | Checks an IBAN, an RF reference or the text of a scanned QR code: European (EPC, GiroCode), Swiss QR-bill or Czech QR platba. For the last two it also says what to type when you pay from another country |
| `read_invoice` | Reads XRechnung, ZUGFeRD 2, Factur-X and Peppol invoices: do you have to pay, how much, to which account, by when |
| `create_reference` | Makes an RF reference (ISO 11649) with check digits |
| `match_payments` | Compares open invoices with a bank file: paid, check or not found |
| `check_bank_file` | Finds what is wrong with a bank file before it goes into your books: missing days, double bookings, balances that do not add up. Says if your accounting program takes it and can write files that fit |
| `read_bank_statement` | Returns totals and bookings from a bank file |
| `make_payment_file` | Reads e-invoices (XRechnung, Peppol UBL, CII, ZUGFeRD and Factur-X) and writes one SEPA file (pain.001) that you upload to your bank |

### What the assistant gets to see

`match_payments` returns only the invoices you asked about. The rest of the statement stays out of the conversation. `check_bank_file` returns account numbers, dates and amounts, but no names and no descriptions. `read_bank_statement` does return names and account numbers, and your AI app sends those to its model like anything else in the chat. All three refuse files without a bank file extension (`.xml`, `.sta`, `.940`, `.csv`, `.txt`, `.zip` and a few others) and files that are not a bank file. A spreadsheet export with an amount column does look like a bank file, so only give it paths you mean.

### Paying many invoices at once

`make_payment_file` reads the account numbers from the e-invoices itself, so the model does not retype them. It writes one new `.xml` file and never replaces an existing one. Direct debits, credit notes, invoices that are already paid, other currencies, duplicates and invoices you sent yourself (they would pay your own account) stay out, with the reason. The list also says so when the account is in another name than the supplier, or when an invoice names more than one account. A normal PDF has no invoice data inside: let the assistant read it, and compare what it filled in with the PDF.

The file does not pay anything. You upload it to your online bank and approve it there. Compare the account number of a new supplier with a source you trust first: an invoice can be forged, and this tool cannot see that.

### Checking a bank file before bookkeeping

`check_bank_file` takes one or more files (CAMT, MT940, CSV or Czech GPC, also zipped) and answers what an accounting program often does not tell you:

- Do the bookings add up to the closing balance? If not, by how much?
- Is a piece missing between two statements?
- Is a statement in there twice, or are two bookings exactly the same?
- Do two files overlap, so that days would go in twice?
- Is a CAMT or MT940 file cut off, or are letters broken? For a CSV we cannot see that it is cut off.

Name your program and it also says if that program takes the file: Odoo, ERPNext, Manager, Moneybird, SnelStart, QuickBooks Online, Xero or Lexware Office. With `save_in` it writes a CSV in the columns of that program, or one file per account. We took the rules from the help pages of those programs, and for ERPNext from its source code, on 29 December 2026; if you name a program, the answer links to the page. For a CSV from your bank it says that it cannot tell if the program knows those columns. It writes nothing from files that overlap, are in there twice or are cut off. We have not imported these files into any of these programs yet, so try one small file first.

A CSV without a balance column cannot prove that nothing is missing. The answer says so. The answer does hold account numbers and the names of the files you gave.

Only `make_payment_file` and `check_bank_file` write files, and only when you give a place to save. An existing file is never replaced.

## Use it in code

```sh
npm install github:mikebillnova-create/billhaven-mcp
```

```js
import { createPayment, qrSvg, checkIban, readBankFile, match, parseAmount } from 'billhaven';
import { readFileSync } from 'node:fs';

const p = createPayment({ name: 'Bakery Sun', iban: 'NL91 ABNA 0417 1643 00', amount: '28.50', reference: '2027-0042' });
p.payload;          // the text inside the QR code
qrSvg(p.payload);   // the QR code as SVG; qrPng() gives PNG bytes

checkIban('NL91ABNA0417164301'); // 'checksum': there is a typing mistake in it

const { credits } = readBankFile(readFileSync('statement.xml')); // the file from your bank
match([{ id: 1, ref: '2027-0042', cent: parseAmount('28.50') }], credits);
// [{ id: 1, status: 'paid', got: 2850, ... }]
```

For a donation, pass `amount: null`: the code then has no amount and the payer types it in. Leaving `amount` out is an error, so a gap in your data does not turn into an open amount. For an account outside the EEA, such as Switzerland or the United Kingdom, pass `bic` as well: the standard asks for it there.

Amounts are whole cents. `billhaven/core` has the payment, IBAN, reference and bank file functions, uses no Node.js functions and has no dependencies, so it also runs in a browser.

## What it reads

| Format | Notes |
| --- | --- |
| CAMT.052, CAMT.053, CAMT.054 | XML, also as a zip |
| MT940 | `.sta`, `.940`, `.swi`, `.txt` |
| GPC, also called ABO (Czech banks) | `.gpc`, `.abo`, `.txt` |
| CSV | Finds the columns by their names, in English, Dutch, German and Czech |

Checked by hand against public sample files (not in this repository) in the formats of ABN AMRO, ASN, Commerzbank, Deutsche Bank, DKB, ING, KBC, Knab, N26, Rabobank, SNS, Sparkasse, Triodos and Volksbank. Banks change their files. If yours reads wrong, open an issue with a file in which you changed the names and numbers. Never post a real statement.

## Good to know

- The payment file is `pain.001.001.09`, or `.03` for banks that still ask for it. We checked files with up to 500 payments against the ISO 20022 schemas of both versions; those schemas are not in this repository. Belgian structured references and RF references go into their own field.
- The QR code follows EPC069-12, called GiroCode in Germany and Austria. Many Dutch banking apps do not read it. Send a bill link there.
- A code without an amount is allowed by the standard, but not every banking app accepts it. Test it before you print posters.
- "paid" needs both the reference and the exact amount. The date and amount columns of a CSV are not searched for an invoice number, and a piece of a date, a time or an amount in the description does not count as one: 12-2026 is not found in 05.12.2026. A longer number that starts with yours, such as 2027-0042-2, does count as 2027-0042, so give invoices numbers of the same length. A payment with the same amount but no reference is reported as "check".
- A correct IBAN says nothing about who owns the account. Compare the name with the bill.
- Bookings that are still pending, reversed bookings, and bookings in another currency than the euro, do not count as a payment.

## Privacy Policy

- **Collected by us:** nothing. The server sends nothing to Haven Digital Ltd or anyone else.
- **Use and storage:** it reads only the files whose path you or your assistant give it, and keeps nothing after the answer. `make_payment_file` and `check_bank_file` save the files you asked for, on your computer.
- **Shared with others:** the answer of a tool goes to your AI app and its model, like the rest of your conversation. `match_payments` returns only the matches; `check_bank_file` returns account numbers, dates and amounts; `read_bank_statement` returns names and account numbers. The two links from `create_payment_qr` hold the payment details behind the `#`, a part that browsers do not send to a server.
- **How long:** we hold no data, so there is nothing to delete on our side.
- **Contact:** mike@havendigital.co.uk. Full text: https://billhaven.app/privacy/

## Licence

MIT. Made by [Haven Digital Ltd](https://havendigital.co.uk), the company behind [BillHaven](https://billhaven.app/).
