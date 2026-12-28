# Wachtlijst somatiek en PG (demo)

Een klikbare demo van een wachtlijst voor de ouderenzorg, als vervanging van een Excel-bestand.

Bekijk de demo: https://jamievanriel.github.io/wachtlijst-demo/

**Alle cliënten, nummers en organisaties zijn verzonnen. Vul in de demo geen echte gegevens in.**

- De lijst staat op volgorde van uiterste plaatsingsdatum.
- De elf locaties staan als kolommen in de lijst, met de eerste voorkeur donker.
- Klik op een cliënt voor alle velden en de belnotities.
- "Naar Excel" slaat op wat je op dat moment in beeld hebt.
- Aanpassingen blijven in het tabblad. Er is geen server en de pagina verstuurt niets.

De classificaties en termijnen komen uit het [Voorschrift Zorgtoewijzing 2026](https://www.zn.nl/app/uploads/2025/12/Voorschrift-Zorgtoewijzing-2026.pdf), tabel 9.

Lokaal bekijken: `python3 -m http.server` in deze map en dan http://localhost:8000 openen.

Lettertype: Atkinson Hyperlegible Next, SIL Open Font License (`lettertype/OFL.txt`).
