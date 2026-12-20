# ZONE ZERO

Eigenes Team-Shooter-Spiel im Browser (Prototyp). Team-Deathmatch 5 gegen 5 auf der Karte „Hafen 04“, Bots füllen leere Plätze, Mehrspieler per Raumcode direkt zwischen den Browsern (PeerJS).

**Spielen:** https://jensemann1.github.io/zonezero/

## Steuerung (PC)
- WASD bewegen, Shift sprinten, Leertaste springen
- Maus zielen, Linksklick schießen, Rechtsklick Visier, R nachladen
- Tab Punktestand, Esc Pause, Ausrüstung und Einladungslink
- Controller: linker Stick laufen, rechter Stick zielen, RT schießen, LT Visier, A springen, X nachladen

## Technik
- `index.html`, `game.js`: das ganze Spiel (Three.js r128, PeerJS 1.5.5)
- `vendor/`: lokale Kopien der Bibliotheken als Ersatz, falls das CDN nicht lädt
- Lokal testen mit eigenem PeerJS-Server: `?peerhost=127.0.0.1&peerport=9000`

## Quellen und Lizenzen
- Karte **Bad Freienwalde**: Kartendaten © OpenStreetMap-Mitwirkende, verfügbar unter der Open Database License (ODbL), https://www.openstreetmap.org/copyright. Die umgewandelten Kartendaten in `maps/badfreienwalde.js` stehen ebenfalls unter der ODbL.
- Gelände Bad Freienwalde (Höhenraster `hg` in `maps/badfreienwalde.js`): © GeoBasis-DE/LGB (2026), Datenlizenz Deutschland – Namensnennung – 2.0 (https://www.govdata.de/dl-de/by-2-0), Daten geändert (auf 2-m-Raster umgerechnet). Erzeugt mit `tools/terrain.py`.
- Luftbild Bad Freienwalde (`tex/bf_luftbild.jpg`, aus DOP20): © GeoBasis-DE/LGB (2026), Datenlizenz Deutschland – Namensnennung – 2.0, Daten geändert (auf Spielkoordinaten umgerechnet, 35 cm, Hauskanten grau abgedeckt).
- Karte **Berlin Alexanderplatz** (`maps/alexanderplatz.js`, erzeugt mit `tools/build_map.py tools/alexanderplatz.json` und `tools/terrain.py`): Kartendaten © OpenStreetMap-Mitwirkende (ODbL); Gebäudegrundrisse und -höhen aus Geoportal Berlin / 3D-Gebäudemodelle LoD2 und Gelände aus Geoportal Berlin / DGM1, beide unter Datenlizenz Deutschland – Zero – 2.0 (https://www.govdata.de/dl-de/zero-2-0).
- Soldaten-Figur und Animationen (`models/soldier.glb`): aus den three.js-Beispielen, ursprünglich von mixamo.com.
- Three.js-Erweiterungen in `vendor/fx/` (MIT-Lizenz, three.js-Autoren).
- Waffengeräusche (`snd/vk7_*`, `wespe_*`, `lanze_*`, `keiler_*`, `bollwerk_*`, `spatz_*`): echte Aufnahmen aus „The Free Firearm Sound Library“ von Ben Jaszczak, Brian Nelson, Kevin Heras und Matthew Nanney, CC0 (über github.com/blkpanfa/sidekick-sounds); gekürzt und nach MP3 gewandelt.
- Schritte, Einschläge, Glas, Explosion (`snd/step_*`, `hit_*`, `glass_*`, `boom_*`): Kenney.nl „Impact Sounds“ und „Sci-Fi Sounds“, CC0.
- Tarnmuster der Uniformen (`tex/soldier_*.jpg`): eigenes Muster auf Basis der Figuren-Textur.
- Fototexturen (`tex/`), Himmel (`tex/sky.hdr`) und Modelle (`models/ph/`, u. a. Pistole „service_pistol“ von Mateusz Sadek): Poly Haven (polyhaven.com), CC0.
