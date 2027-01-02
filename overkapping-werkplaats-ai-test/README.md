# Werkplaats-app AI-test · tekeningen uit de tekeninggenerator

De tekeningen en de zaaglijst van 4000 × 3000 komen uit de opgeslagen uitvoer van de tekeninggenerator (/workspace/tuinoverkapping/werktekeningen/out/rN/). Huidige ronde: r2, met 27 bladen (W-01–W-09, D-01–D-05, E-01–E-04, M-01 en Z-01–Z-08).

## Bestanden in werktekeningen/

| Bestand | Inhoud |
|---|---|
| manifest.json / manifest.js | window.WT_MANIFEST: bladen (code, naam, png, pdf, breedte, hoogte), bundel-PDF, ronde, resolutie en IFC. markeringen bevat per blad per Part_ID de vakjes [x, y, b, h] in procenten van het blad, die oplichten bij het aantikken van een onderdeel. Elk blad heeft ook kader, uitsnede, delen (hoofdtekening en tabel apart) en notities. Tikken op de uitsnede opent het volledige blad. |
| data-4000x3000.js | window.WT_DATA.zaaglijst: de gegroepeerde zaaglijst uit het IFC-bestand van de gekozen ronde, in het regelformaat van de app. |
| png/<CODE>.png | het PNG-blad van de generator (r2: 200 dpi) |
| pdf/<CODE>.pdf | vector-PDF per blad |
| pdf/Tuinoverkapping-Twente-Werktekeningen-4000x3000-rN.pdf | bundel van alle bladen (download onder Extra) |
| overkapping-4000x3000.ifc | IFC van dezelfde ronde |
| rapport.json | controlerapport van de generator; samenvatting in manifest.rapport, getoond onder Extra → Zaaglijst- en tekeningcontrole → Model & tekeningen controle |

Het manifest bevat verder controle (vergelijking van de zaaglijst met IFC en Z-bladen) en tekeningverschillen (verschillen tussen de onderdelentabellen op de aanzichten en de zaaglijst).

## Nieuwe generatorronde in de app zetten

1. Laat de generator de nieuwe ronde maken, bijvoorbeeld werktekeningen/out/r2/ met sheets/<CODE>.pdf, png/<CODE>.png, overkapping-4000x3000.ifc en rapport-r2.json.
2. Draai:

```
python3 sync-werktekeningen.py --bron /workspace/tuinoverkapping/werktekeningen/out/r2 \
    --app /workspace/tuinoverkapping/overkapping-werkplaats-ai-test --ronde r2 \
    --versie aitest20270102w3
```

   Het script neemt de PNG's over (of rendert ze uit de PDF als ze ontbreken), kopieert de PDF's, het IFC-bestand en het rapport, verwijdert bladen en bundels van een vorige ronde, maakt de zaaglijst opnieuw uit het opgeslagen IFC-bestand en berekent markeringen en uitsnedes opnieuw.
   De zaaglijst wordt gecontroleerd tegen IFC en alle Z-bladen. Bij een afwijking stopt het script. Afrondingen naar hele millimeters op Z-bladen en verschillen op aanzichten worden apart gemeld.
3. Gebruik voor elke publicatie een nieuwe waarde bij --versie; die werkt ?v=, VERSIE in app.js en de offline-cache in sw.js bij. Publiceer alleen de map overkapping-werkplaats-ai-test.

De koppeling stap → bladen staat in app.js bij STEPS; de koppeling zaagregel → blad staat in bladenVanRij(). Nieuwe bladcodes krijgen hun naam in BLADNAMEN in sync-werktekeningen.py; Z-bladen krijgen hun naam automatisch. Als de generator zelf posities van onderdelen per blad levert, kunnen die in markeringen van het manifest worden gezet.

## Stap → bladen (ronde 2)

| Stap | Bladen |
|---|---|
| 1 Besteld, 2 Geleverd | inkoopoverzicht uit dezelfde zaaglijst |
| 3 Zagen & labelen | per zaagregel: Fundering W-02/D-04, HSB W-03 (opstand D-03), kolommen W-01, dak W-08/D-01, plafond W-08/D-03, Douglas W-04/D-05, boei D-01, zetwerk D-02/D-01 |
| 4 HSB-wanden | W-03, D-03, D-05 |
| 5 Dak | W-08, D-01, D-02, D-03 |
| 6 Verborgen elektra | E-02, E-01, E-03 |
| 7 Bekleding | W-04, D-05, D-03, D-01, D-02 |
| 8 Schuifpuien | W-05, W-06, W-07, D-01, D-04 |
| 9 Afwerking | E-04, E-03, E-01 |
| 10 Schroefpalen | W-02, D-04 |
| 11 Plaatsen | W-01, W-09, W-02 |
| 12 Oplevering | W-01, W-09 |
