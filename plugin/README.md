# BillHaven for Claude

Euro bank payments in the SEPA area. Ask Claude to make a payment QR code for a bill, check a code or an account number before you pay, turn a folder of e-invoices into one payment file for your bank, or see from your bank file which invoices were paid.

You need Node.js 20 or newer. The server runs on your computer and makes no network calls. It cannot move money: you pay or approve in your own bank.

## Try it

- "Make a payment QR code for this invoice."
- "Is this account number typed correctly?"
- "Make one payment file for my bank from all invoices in this folder."
- "Here is my bank file and my list of open invoices. Who paid?"
- "Is this bank file complete, and will Xero take it?"

## Tools

| Tool | What it does |
| --- | --- |
| `create_payment_qr` | Payment QR code (EPC069-12, GiroCode) as an image, plus two links (not for an open amount) |
| `check_payment` | Checks an IBAN, an RF reference or the text of a scanned code |
| `create_reference` | RF reference with check digits |
| `match_payments` | Open invoices next to a bank file: paid, check or not found |
| `check_bank_file` | Finds missing days, double bookings and balances that do not add up. Says if your accounting program takes the file and can write files that fit, never over an existing one |
| `read_bank_statement` | Totals and bookings from a CAMT, MT940 or CSV file |
| `make_payment_file` | E-invoices to one SEPA file (pain.001). Writes one new `.xml` file and never replaces an existing one |

## Privacy Policy

- **Collected by us:** nothing. The server sends nothing to Haven Digital Ltd or anyone else.
- **Use and storage:** it reads only the files whose path you or Claude give it, and keeps nothing after the answer. `make_payment_file` and `check_bank_file` save the files you asked for, on your computer.
- **Shared with others:** the answer of a tool goes to Claude, like the rest of your conversation. `match_payments` returns only the matches; `check_bank_file` returns account numbers, dates and amounts; `read_bank_statement` returns names and account numbers. The two links from `create_payment_qr` hold the payment details behind the `#`, a part that browsers do not send to a server.
- **How long:** we hold no data, so there is nothing to delete on our side.
- **Contact:** mike@havendigital.co.uk. Full text: https://billhaven.app/privacy/

## Licence

MIT, Haven Digital Ltd. Problems or ideas: open an issue in the repository. Never post a real bank file.
