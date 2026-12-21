# Bad Freienwalde – amtliche 3D-Daten (Probestück)

Gebiet: 1,6 × 1,6 km = 2,56 km², Mitte Marktplatz (UTM 33N: 434600 / 5849100, EPSG:25833).
Quelle: Landesvermessung Brandenburg (LGB), kostenlos, auch kommerziell.
**Pflicht-Hinweis im Spiel (Abspann/Info):** `© GeoBasis-DE/LGB (2026), dl-de/by-2-0, Daten geändert`

## Koordinaten
- Ursprung (0,0,0) = Mitte des Gebiets, Höhe 0 = 0 m NHN (Gelände liegt hier zwischen 0,6 und 88,5 m).
- glTF-Dateien: x = Ost, y = oben, z = Süd. 1 Einheit = 1 m.
- Die bisherige Browser-Karte (maps/badfreienwalde.js) nutzt einen anderen Ursprung (LAT0 52.78725 / LON0 14.0320 plus Verschiebung): beim Zusammenführen umrechnen.

## Dateien
| Datei | Inhalt | für |
|---|---|---|
| `gebaeude_lod2.glb` | 2.161 Gebäude mit echter Höhe und Dachform (LoD2), 42.000 Dreiecke, ein Knoten je Gebäude und Material `Wand`/`Dach`. UVs im Weltmaßstab (1 UV = 3 m), also für kachelnde Fassaden-/Dachmaterialien | beide |
| `gelaende_unreal_2017.png` | 16-Bit-Höhenkarte 2017 × 2017 für Unreal Landscape | Unreal |
| `gelaende_dgm1.tif` | Originalgelände 1 m (GeoTIFF, float32, 1601 × 1601) | Werkzeuge |
| `gelaende_1601.png` | 16-Bit-Höhenkarte 1601 × 1601 (0 = Min, 65535 = Max, siehe info.json) | Browser |
| `gelaende_mesh_5m.glb` | Gelände als Mesh (5-m-Raster) mit Luftbild 4096 | Browser / Vorschau |
| `badfreienwalde_gesamt.glb` | Gelände + Gebäude zusammen (Vorschau) | Vorschau |
| `luftbild_20cm_8000.jpg` / `_4096` / `_2048` | Luftbild DOP20 (Flug Aug. 2022), Norden oben, deckt genau das Gebiet ab | beide |
| `info.json` | alle Maße, Höhen, Unreal-Importwerte | beide |
| `tools/prep.py` | Skript, das alles aus den LGB-Kacheln erzeugt (andere Orte in Brandenburg: Mitte ändern) | |

## Unreal-Import
1. Landscape → Import from File → `gelaende_unreal_2017.png`.
2. Scale X/Y = **79,365**, Scale Z = **17,17**, Location = **(-80000, -80000, 4450)** cm.
3. `gebaeude_lod2.glb` per Interchange importieren (Location 0,0,0). Danach prüfen, ob die Häuser auf dem Luftbild-Grundriss stehen; falls gespiegelt/gedreht, einmal um Z drehen bzw. Y spiegeln (glTF ist rechtshändig, UE linkshändig).
4. Luftbild nur als Fern-Boden / Makro-Variation verwenden: Schatten vom Flugtag sind eingebrannt. Nah am Spieler Megascans-Materialien.

## Browser
`gelaende_mesh_5m.glb` + `gebaeude_lod2.glb` laden (GLTFLoader, liegt in vendor/fx). Materialien haben metallic 0.
Für Kollision: Gebäude-Grundrisse aus dem Mesh (Wände) oder weiter aus OSM.

## Grenzen
- Keine Fassadenfotos, keine Fenster/Türen: kommen aus eigenem Material-Baukasten bzw. Jens' Fotoscans.
- Bäume/Autos sind nur im Luftbild, nicht als 3D.
- Kirchturm/Schornstein sind vereinfacht (LoD2).
