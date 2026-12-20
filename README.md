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
