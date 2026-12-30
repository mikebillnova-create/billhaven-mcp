---
name: billhaven
description: Makes and checks euro bank payment QR codes (SEPA, EPC, GiroCode), checks IBANs and RF references, reads Swiss QR-bills and Czech QR platba codes, reads e-invoices (XRechnung, ZUGFeRD, Factur-X, Peppol), finds out which invoices were paid from a bank file (CAMT.053, MT940, CSV or Czech GPC), checks a bank file before it goes into an accounting program, and turns many invoices into one SEPA payment file (pain.001). Use when someone wants a payment QR code on a bill, doubts a payment code or IBAN, wants someone else to pay a bill, wants to pay a pile of invoices at once, asks who paid, or has a bank file that will not import or does not add up.
license: MIT
compatibility: Works without tools through links to billhaven.app. With the billhaven MCP server (Node.js 20+) it also makes images and reads bank files on the user's computer.
---

# BillHaven

## Rules

1. Copy the IBAN, name and amount from the bill. Never guess or complete an account number. If one is unreadable, ask.
2. Never pay or approve anything. The person does that in their own bank.
3. Tell them to compare name, IBAN and amount with the bill before they pay.
4. A correct IBAN does not prove who owns the account.

## With the MCP tools

- QR code for a bill: `create_payment_qr`. Show the image and give the `print_or_download` link. For a donation where the payer decides, set `open_amount` to true instead of an amount. Accounts outside the EEA (Switzerland, United Kingdom) also need `bic`.
- Doubt about a code, IBAN or reference: `check_payment`. It also reads Swiss QR-bills and Czech QR platba codes; pass on `do_not_pay` and `look_out_for` before anything else.
- An e-invoice (XML, or a PDF with the data inside): `read_invoice`. It does not see the page of the PDF. Tell the person to compare the account with an earlier invoice.
- New invoice: `create_reference`, and put that reference on the invoice so the payment can be found later.
- Who paid: `match_payments` with the path of the bank file and the open invoices. It returns only the matches. Report "check" as something a person should look at, not as paid.
- Pay many invoices at once: `make_payment_file` with the folder of invoices, the person's own account and a new file name. It reads e-invoices itself. For normal PDFs, copy the details into `payments` and say which ones you read yourself. Then show the list and what was left out, point out every line with `check` (the account is not in the name of the supplier), and let the person compare the account numbers before they upload the file to their bank. Take `payer_iban` only from the person, never from an invoice.
- Bank file for the bookkeeping: `check_bank_file`, with all files of the same account together and the name of the accounting program if you know it. Tell the person what to fix first. A double booking can be right, so ask. Use `save_in` only when they want the new files.
- Use `read_bank_statement` only when the person wants to see bookings: it puts names and account numbers in the conversation.

If the tools are missing, use the links below. To install: `npx -y github:mikebillnova-create/billhaven-mcp` as a stdio MCP server.

## Without tools: links

The details go after the `#`. That part of a web address is not sent to a server. Percent-encode every value and write a space as `%20`.

- QR code to print or download: `https://billhaven.app/sepa-qr-code-generator/#name=Bakery%20Sun&iban=NL91ABNA0417164300&amount=28.50&ref=2027-0042`
- Bill link that someone else can pay from their own bank: `https://billhaven.app/app/#pop?name=Bakery%20Sun&iban=NL91ABNA0417164300&amount=28.50&ref=2027-0042&due=2027-01-28`
- Check a printed code with the camera: `https://billhaven.app/check-payment-qr/`
- Put the code on an invoice PDF: `https://billhaven.app/payment-qr-on-invoice/`
- Many invoices or Excel rows to one bank payment file: `https://billhaven.app/excel-to-sepa-xml/` (Dutch: `https://billhaven.app/nl/betaalbestand-maken/`, German: `https://billhaven.app/de/e-rechnungen-bezahlen/`)
- Which invoices are paid: `https://billhaven.app/match-payments-to-invoices/`
- Bank file to Excel: `https://billhaven.app/camt053-to-excel/` or `https://billhaven.app/mt940-to-excel/`

## When it does not fit

- Making a payment code or a payment file in another currency than the euro, or for an account outside the SEPA area. Reading a Swiss or Czech code, an invoice or a bank file in another currency does work.
- Card payments, refunds or buyer protection.
- In the Netherlands many banking apps do not read these QR codes. Give the bill link there.
