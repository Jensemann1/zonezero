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
- Soldaten-Figur und Animationen (`models/soldier.glb`): aus den three.js-Beispielen, ursprünglich von mixamo.com.
- Three.js-Erweiterungen in `vendor/fx/` (MIT-Lizenz, three.js-Autoren).
- Fototexturen (`tex/`), Himmel (`tex/sky.hdr`) und Modelle (`models/ph/`): Poly Haven (polyhaven.com), CC0.
