// Zoals facturen echt geschreven zijn. Klanttest 29-12: "t.n.v. X, onder vermelding van Y" kwam in zijn geheel als naam in de betaalcode.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as B from '../src/core.mjs';
const NL = 'NL91 ABNA 0417 1643 00', DE = 'DE89 3704 0044 0532 0130 00';
const G = [
  [`FACTUUR 2026-118\nTotaal te betalen € 484,00\nIBAN ${NL}\nt.n.v. Jansen Schilderwerken, onder vermelding van 2026-118.`, 'Jansen Schilderwerken', '2026-118', 48400],
  [`Totaal € 484,00\n${NL} t.n.v. Jansen Schilderwerken o.v.v. factuurnummer 2026-118`, 'Jansen Schilderwerken', '2026-118', 48400],
  [`Factuurnummer: 2026-118 Factuurdatum: 29-12-2026\nTotaal incl. btw € 1.484,00\nGelieve het bedrag van € 1.484,00 voor 12-01-2027 over te maken op ${NL} ten name van Jansen Schilderwerken B.V. onder vermelding van het factuurnummer 2026-118.`, 'Jansen Schilderwerken B.V.', '2026-118', 148400, '2027-01-12'],
  [`Factuurnummer Factuurdatum Vervaldatum\nF2026-0118 29-12-2026 12-01-2027\nTotaal € 50,00\nRekeninghouder: P. de Vries\nIBAN: ${NL}`, 'P. de Vries', 'F2026-0118', 5000],
  [`Te betalen: € 89,95\nBetalingskenmerk: 1234 5678 9012 3456\nUw kenmerk: klant 77\nT.n.v. Waterbedrijf Zuid N.V.\n${NL}`, 'Waterbedrijf Zuid N.V.', '1234 5678 9012 3456', 8995],
  [`Factuur 29-12-2026\nTotaal € 10,00\n${NL} ten name van\nStichting De Hoeve te Someren`, 'Stichting De Hoeve', '', 1000],
  [`Uw kenmerk: 4711\nFactuur nr. 88\nTotaal € 10,00\nt.n.v. Bakkerij 't Hoekje | ${NL} | KvK 12345678`, "Bakkerij 't Hoekje", '88', 1000],
  [`Rechnungsnummer: RE-2026-118 Rechnungsdatum: 29.12.2026\nGesamtbetrag 1.049,90 €\nBitte überweisen Sie den Betrag bis zum 12.01.2027 auf das Konto ${DE}, Kontoinhaber: Max Mustermann GmbH, Verwendungszweck: RE-2026-118.`, 'Max Mustermann GmbH', 'RE-2026-118', 104990, '2027-01-12'],
  [`Rechnung Nr. 2026/77\nZu zahlen 120,00 €\nKontoinhaberin: Malermeisterin Vogt · Sparkasse Hannover · IBAN ${DE}`, 'Malermeisterin Vogt', '2026/77', 12000],
  [`Rechnung vom 29.12.2026\nRechnungs-Nr.: 4-118\nGesamt 20,00 €\nEmpfänger: Tierheim Kassel e.V.\nIBAN ${DE} BIC COBADEFFXXX`, 'Tierheim Kassel e.V.', '4-118', 2000],
  [`Zahlungsempfänger Stadtwerke Köln unter Angabe der Rechnungsnummer 88 12 34\nZahlbetrag 33,10 €\n${DE}`, 'Stadtwerke Köln', '88 12 34', 3310],
  [`INVOICE INV-2026-118\nTotal due €1,250.00\nAccount name: Priya Online Shop Ltd. IBAN ${NL}`, 'Priya Online Shop Ltd.', 'INV-2026-118', 125000],
  [`Invoice #1042\nYour reference: PO 9\nAmount due 28.50\nPayable to: Bakery Sun, Inc\nIBAN ${NL}`, 'Bakery Sun, Inc', '1042', 2850],
  [`Invoice number Date Due date\n1043 29/12/2026 12/01/2027\nTotal 28.50\nBeneficiary: Müller & Söhne - Berlin\n${DE}`, 'Müller & Söhne', '1043', 2850],
  [`Invoice 12/01/2027\nTotal 28.50\nPlease transfer to ${NL} in favour of Studio Ana quoting invoice number 7.`, 'Studio Ana', '', 2850],
  [`Betreff: Miete\nGesamt 700,00 €\nKontoinhaber: Anna-Lena Groß\n${DE}\nVerwendungszweck: Miete Januar`, 'Anna-Lena Groß', '', 70000],
];
test('factuurlezer: naam stopt waar de zin verder gaat, kenmerk is nooit een datum of bedrag', () => {
  for (const [tekst, name, ref, cent, due] of G) { const r = B.readText(tekst); assert.deepEqual([r.name, r.ref, r.cent], [name, ref, cent], tekst); assert.equal(B.checkIban(r.iban), 'ok', tekst); if (due) assert.equal(r.due, due, tekst); }
});
