# N10 · Controlekaart Revit 2027 Autodesk Assistant – Tuinoverkapping Twente

**Doel:** Na de Revit-export snel controleren of aantallen, lengtes en onderdelen in het Revit 2027-model overeenkomen met `zaaglijst.csv` (onderdeel van Revit 2027, €0 extra kosten).

## Stap 1 — Zichtbaarheid checken
1. Open het nieuwste `.rvt`-model in Revit 2027 (bijv. `rev8c` of `rev9`).
2. Kijk rechtsboven in de Revit-balk of het **Autodesk Assistant**-icoon aanwezig is.
3. Let op: Autodesk Assistant werkt officieel in het **Engels**.

## Stap 2 — Kant-en-klare controleprompts (kopieer & plak)
1. **Schroefpalen (WSF):**
   `Count all screw pile foundation elements in this model and list their family name, count, and coordinates so I can compare with zaaglijst.csv.`
2. **Dakbalken met lengte in mm:**
   `Create a schedule/list of all roof beams (dakbalken) grouped by type and material, showing exact length in mm and total count.`
3. **Kolommen, HSB-wanden en bekleding:**
   `List all structural columns, timber frame wall studs, and wall cladding boards with their material name, width, length in mm, and quantity.`
4. **Verlichting (EMhub Ø61 mm) & stopcontacten:**
   `List all lighting fixtures (ceiling spots, wall lamps) and electrical sockets in the model with their family type, count, and mounting height.`
5. **Dynamo-script voor directe CSV-vergelijking (sinds nov 2026 ondersteund):**
   `Generate a Dynamo Python script that exports all Structural Framing, Columns, Walls, and Lighting Fixtures with Type, Material, Length_mm, and Count to a CSV file.`

## Stap 3 — Fallback zonder Autodesk Assistant
Is Autodesk Assistant (nog) niet zichtbaar in jouw Revit 2027-installatie? Draai dan het meegeleverde Python/pyRevit-controlescript:
- Bestand op de box: `/workspace/tuinoverkapping/revit/n10_revit_model_check.py`
- Werkt zowel als pyRevit-script in Revit als standalone op de box om `zaaglijst-clean.csv` (en een geëxporteerde model-CSV) direct na te kijken op aantallen, lengtes, EMhub Ø61 mm spots en ontbrekende bladverwijzingen.
