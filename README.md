# Bonner Cabo

Kartenspiel mit eigenen Bonner Motiven, gegen einen Bot (Jupp) oder online mit 2 bis 4 Leuten.

- `public/index.html`: das fertige Spiel, das Vercel ausliefert. Nicht direkt bearbeiten.
- `quelle/vorlage.html`: Oberfläche und Bot-Spiel
- `quelle/karten.html`: die gezeichneten Karten
- `quelle/bau.py`: baut beides zu `public/index.html` zusammen (`cd quelle && python3 bau.py`)
- `supabase/functions/cabo`: Räume und Regeln für den Online-Modus (Edge Function, ohne JWT-Prüfung, eigene Spieler-Tokens)
- `supabase/migrations`: Tabelle `cabo_rooms`, aus dem Browser nicht lesbar
