# Proefbestanden Tsjechië (29-12-2026)

Alles is verzonnen testmateriaal uit openbare MIT-repo's; geen echt bankafschrift. Bedragen in CZK tenzij anders.
Sommen nagerekend met eigen script (/tmp/bh-cz-r15/script/gpc_check.py, CSV met de csv-module), niet met code uit de repo's.
"bij" = credit + storno debet, "af" = debet + storno credit. "Sluit" = eind - begin == bij - af.

Herkomst: ww = https://github.com/webwingscz/bank-statements/tree/HEAD/tests/fixtures (MIT, webwingscz-LICENSE.txt);
st = https://github.com/stancl/gpc-parser/blob/HEAD/tests/etc/sample.gpc (MIT, stancl-LICENSE.txt);
mi = https://github.com/radekhulan/myinvoice/tree/HEAD/api/tests/Fixtures/BankIgnoreTransfer (MIT, myinvoice-LICENSE.txt);
jl = https://github.com/janlemon/czech-bank-statements/blob/HEAD/test/real-layouts.test.ts (MIT, janlemon-LICENSE.txt;
de twee CSV's heb ik uit de tekststrings in dat testbestand overgenomen).

## GPC
| Bestand (herkomst) | Bank / dialect | Codering | 074 | Boekingen | Begin | Eind | Bij | Af | Sluit |
|---|---|---|---|---|---|---|---|---|---|
| webwingscz-fio-single-debit.gpc (ww) | Fio (munt: USD, code 00840) | ASCII | 1 | 1 | 0,00 | -24,20 | 0,00 | 24,20 | ja |
| webwingscz-cp1250-diacritics.gpc (ww) | niet genoemd | Windows-1250 | 1 | 1 | 0,00 | 1,00 | 1,00 | 0,00 | ja |
| webwingscz-cs-reversals.gpc (ww) | Česká spořitelna (3/4) | ASCII | 1 | 2 | 0,00 | 0,00 | 100,00 | 100,00 | ja |
| webwingscz-csob-credit-with-details.gpc (ww) | ČSOB | UTF-8 (niet 1250!) | 1 | 2 (+076, 078, 079) | 1000,00 | 1500,00 | 500,00 | 500,00 | NEE, verschil 500,00 |
| webwingscz-multi-statement-with-uhl1.gpc (ww) blok 1 | niet genoemd | ASCII | 2 | 1 | 0,00 | 10,00 | 10,00 | 0,00 | ja |
| idem blok 2 | | | | 1 | 0,00 | 5,00 | 0,00 | 5,00 | NEE, verschil 10,00 |
| stancl-sample.gpc (st) | niet genoemd | Windows-1250 | 1 | 5 | 1111111111,11 | 111111111,11 | 0,00 | 615,00 | NEE, kop is onzin |
| myinvoice-ignore-transfer.gpc (mi) | niet genoemd | ASCII | 1 | 6 | 10000,00 | 8788,00 | 101,00 | 1313,00 | ja |

Kopomzetten (MD / D) kloppen met de regels bij: fio (24,20/0), cp1250 (0/1), cs-reversals (100/100), multi (0/10 en 5/0),
myinvoice (1313/101). Niet bij: ČSOB-fixture (kop 0,00/500,00, regels +500 en storno credit 500), stancl.
De drie "NEE"-gevallen zijn fouten in de testdata zelf: jouw lezer hoort daar te waarschuwen.

Toetspunten: cs-reversals code 3 is +100 (storno debet), code 4 is -100. Met de standaardtabel zou dit fout gaan.
myinvoice heeft spaties in plaats van nullen in KS-veld/SS/valuta. multi begint met UHL1-regel van 58 tekens.
csob-fixture is UTF-8: tel tekens, niet bytes (regel van 132 bytes). cp1250: naam "Žitá obědová příloha".
Rekeningnummers in deze bestanden halen meestal mod 11 niet: niet bruikbaar om husselen te toetsen.

## CSV
| Bestand | Bank | Codering, scheiding | Kolommen | Boekingen | Begin | Eind | Bij | Af |
|---|---|---|---|---|---|---|---|---|
| janlemon-fio.csv (jl) | Fio (internetbankieren) | UTF-8, `;`, 4 voorloopregels + lege | 19 | 2 | 1000,00 (voorloopregel) | 3000,00 (zelf berekend, staat er niet) | 5000,00 | 3000,00 |
| janlemon-raiffeisen.csv (jl) | Raiffeisenbank | UTF-8, `;` | 22 | 2 | niet in bestand | niet in bestand | 20000,00 | 1000,00 |
| webwingscz-statement_1234567_CZK_2026-06-01_2026-06-30.csv (ww) | **Wise, geen Tsjechische bank** | UTF-8, `,` | 23 | 4 (nieuwste eerst) | 1000,00 | 28805,04 | 50000,00 | 22194,96 |

Wise: begin = eerste lopend saldo 51000,00 min 50000,00; kosten 22,16 staan als eigen regel en zitten in "Af".
De codering van de twee jl-bestanden is die van het testbestand, niet bewezen die van de bank.
