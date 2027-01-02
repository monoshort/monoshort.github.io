# Werkplaats-app AI-test · tekeningen uit de tekeninggenerator

De tekeningen en de zaaglijst van 4000 × 3000 komen uit de opgeslagen uitvoer van de tekeninggenerator (/workspace/tuinoverkapping/werktekeningen/out/rN/). Huidige ronde: r5, met 30 bladen (W-01–W-09, D-01–D-05, E-01–E-04, M-01 en Z-01–Z-11).

## Bestanden in werktekeningen/

| Bestand | Inhoud |
|---|---|
| manifest.json / manifest.js | window.WT_MANIFEST: bladen (code, naam, png, pdf, breedte, hoogte), bundel-PDF, ronde, resolutie en IFC. overlays verwijst per blad naar de geometrie van de onderdelen. Elk blad heeft ook kader, uitsnede, delen (hoofdtekening en tabel apart) en notities. Tikken op de uitsnede opent het volledige blad. |
| data-4000x3000.js | window.WT_DATA.zaaglijst: de gegroepeerde onderdelen- en zaaglijst uit onderdelenregister.json van de gekozen ronde, in het regelformaat van de app. |
| onderdelenregister.json | het onderdelenregister van dezelfde generatorronde; bron voor Part_ID, groep, naam, materiaal, maten, artikelnummer en status |
| overlays/CODE.json | geometrie per Part_ID op dat blad, overgenomen uit out/rN/overlays/ |
| png/<CODE>.png | het PNG-blad van de generator (r5: 200 dpi) |
| pdf/<CODE>.pdf | vector-PDF per blad |
| pdf/Tuinoverkapping-Twente-Werktekeningen-4000x3000-rN.pdf | bundel van alle bladen (download onder Extra) |
| overkapping-4000x3000.ifc | IFC van dezelfde ronde |
| rapport.json | controlerapport van de generator; samenvatting in manifest.rapport, getoond onder Extra → Zaaglijst- en tekeningcontrole → Model & tekeningen controle |

Het manifest bevat verder controle (vergelijking van de zaaglijst met het onderdelenregister, IFC, de CSV en de Z-bladen) en tekeningverschillen (verschillen tussen de onderdelentabellen op de aanzichten en de zaaglijst).

## Onderdelen markeren in de tekening

De app markeert het onderdeel zelf met een oranje vlak en omtrek, nooit een tekstlabel. Bij Zagen & labelen zijn dat precies alle Part_IDs van de gekozen zaagregel; bij een andere stap de onderdelen van die stap, of het aangetikte onderdeel.

De generator levert per blad out/rN/overlays/CODE.json in de vorm {"Part_ID": [[x, y], [x, y], [x, y], ...]}. De coördinaten zijn pixels van het volledige blad bij 200 dpi (A4 liggend: 2339 × 1654), met de oorsprong linksboven. Een Part_ID heeft één polygoon of, als het onderdeel in meerdere aanzichten staat, een lijst polygonen: [[[x, y], ...], [[x, y], ...]].

Draai na het toevoegen van overlays het synchronisatiescript opnieuw met een nieuwe --versie. De app haalt dan werktekeningen/overlays/CODE.json op en tekent de polygonen over elke uitsnede en over het volledige blad. Ontbreekt het bestand of het onderdeel, dan wordt niets gemarkeerd.

## Nieuwe generatorronde in de app zetten

1. Laat de generator de nieuwe ronde maken, bijvoorbeeld werktekeningen/out/r5/ met sheets/<CODE>.pdf, png/<CODE>.png, overkapping-4000x3000.ifc en rapport-r5.json en onderdelenregister.json.
2. Draai:

```
python3 sync-werktekeningen.py --bron /workspace/tuinoverkapping/werktekeningen/out/r2 \
    --app /workspace/tuinoverkapping/overkapping-werkplaats-ai-test --ronde r5 \
    --versie aitest20270102w4
```

   Het script neemt de PNG's over (of rendert ze uit de PDF als ze ontbreken), kopieert de PDF's, het onderdelenregister, de beschikbare overlays, het IFC-bestand en het rapport, verwijdert bladen, overlays en bundels van een vorige ronde, maakt de zaaglijst opnieuw uit onderdelenregister.json en berekent de uitsnedes opnieuw. Fase, leverancier en zaaghoeken staan niet in het register; deze aanvullende gegevens komen uit zaaglijst-rN.csv van dezelfde ronde.
   De zaaglijst wordt gecontroleerd tegen het onderdelenregister, IFC, de CSV en alle Z-bladen. Bij een afwijking stopt het script.
3. Gebruik voor elke publicatie een nieuwe waarde bij --versie; die werkt ?v=, VERSIE in app.js en de offline-cache in sw.js bij. Publiceer alleen de map overkapping-werkplaats-ai-test.

De koppeling stap → bladen staat in app.js bij STEPS; de koppeling zaagregel → blad staat in bladenVanRij(). Nieuwe bladcodes krijgen hun naam in BLADNAMEN in sync-werktekeningen.py; Z-bladen krijgen hun naam automatisch.

## Stap → bladen (ronde 5)

| Stap | Bladen |
|---|---|
| 1 Besteld, 2 Geleverd | inkoopoverzicht per leverancier uit dezelfde onderdelenlijst |
| 3 Zagen & labelen | per zaagregel: Fundering W-02/D-04, HSB-achterwand W-03, HSB-linkerwand W-06 (opstand achter D-03), kolommen W-01, dak W-08/D-01, plafond W-08/D-03, Douglas W-04/D-05, boei D-01, zetwerk D-02/D-01 |
| 4 HSB-wanden: achterwand en linkerwand | W-03, W-06, D-03, D-05 |
| 5 Dak | W-08, D-01, D-02, D-03 |
| 6 Verborgen elektra | E-02, E-01, E-03 |
| 7 Bekleding | W-04, W-06, D-05, D-03, D-01, D-02 |
| 8 Schuifpuien: voor 4-spoor, rechts 3-spoor | W-05, W-07, D-01, D-04 |
| 9 Afwerking | E-04, E-03, E-01 |
| 10 Schroefpalen (12 stuks) | W-02, D-04 |
| 11 Plaatsen | W-01, W-09, W-02 |
| 12 Oplevering | W-01, W-09 |
