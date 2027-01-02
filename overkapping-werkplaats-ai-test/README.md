# Werkplaats-app AI-test · tekeningen uit de Revit-vrije generator

De tekeningen en de zaaglijst van 4000 × 3000 komen uit de Revit-vrije tekeninggenerator
(`/workspace/tuinoverkapping/werktekeningen/`, bron van de gegevens: `src/model_loader.py`, dezelfde Part_IDs en maten als de IFC en de Z-bladen).
Er worden geen Revit-exports meer geladen.

## Bestanden in `werktekeningen/`

| Bestand | Inhoud |
|---|---|
| `manifest.json` / `manifest.js` | `manifest.js` zet `window.WT_MANIFEST`: lijst bladen (code, naam, png, pdf, breedte, hoogte), bundel-PDF, ronde, en `markeringen`: per blad per Part_ID de vakjes [x, y, b, h] in procenten van het blad die oplichten als je een zaagregel of onderdeel aantikt. |
| `data-4000x3000.js` | `window.WT_DATA.zaaglijst`: de gegroepeerde zaaglijst uit `model_loader.py` in het regelformaat van de app. `app.js` gebruikt deze lijst voor 4000 × 3000. |
| `png/<CODE>.png` | elk blad op 220 dpi |
| `pdf/<CODE>.pdf` | vector-PDF per blad |
| `pdf/Tuinoverkapping-Twente-Werktekeningen-4000x3000-rN.pdf` | bundel van alle bladen (download onder Extra) |
| `overkapping-4000x3000.ifc` | IFC van dezelfde ronde, ter controle |

## Nieuwe generatorronde in de app zetten

1. Laat de generator de nieuwe ronde maken, bijvoorbeeld `werktekeningen/out/r2/` met `sheets/<CODE>.pdf`.
2. Draai:

   ```
   python3 sync-werktekeningen.py --bron /workspace/tuinoverkapping/werktekeningen/out/r2 \
       --app /workspace/tuinoverkapping/overkapping-werkplaats-ai-test --ronde r2
   ```

   Het script rendert de bladen op 220 dpi, kopieert de PDF's, maakt de zaaglijst opnieuw uit `model_loader.py`
   en berekent de markeringen opnieuw uit de tekst van de bladen (labels en tabelregels met Part_IDs of codes zoals R01, S01, D01).
3. Verhoog de versie `?v=` in `index.html`, `sw.js` (ook de cachenaam) en `VERSIE` in `app.js`, en publiceer alleen de map `overkapping-werkplaats-ai-test`.

De koppeling stap → bladen staat in `app.js` bij `STEPS`; de koppeling zaagregel → blad staat in `bladenVanRij()`.
Die hoeven alleen te veranderen als een ronde bladcodes wijzigt of toevoegt. Nieuwe codes krijgen hun naam in `BLADNAMEN` in `sync-werktekeningen.py`.
Als de generator later zelf posities van onderdelen per blad levert, kunnen die in `markeringen` van het manifest worden gezet; de app tekent ze zonder codewijziging.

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
