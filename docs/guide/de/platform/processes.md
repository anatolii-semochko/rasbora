---
title: "Prozesse"
description: "Die Prozesse - starten, stoppen, ihre Panels, Gruppen und Einstellungen."
order: 3
---

![Die Seite „Prozesse“](screen:processes)

Jeder Prozess mit Art, Zustand und Warnungen. Die Registerkarten: **Alle**,
**Steuerbar** (von Personen gestartet und gestoppt), **Dauerhaft** (laufen
immer - die des Systems), **Dashboard** (die Zusammenfassungen der Prozesse)
und **Einstellungen**.

- **Die Zeile** - aufklappen für das Panel des Prozesses (Szene, Steuerung und
  Werte); starten, stoppen, simulieren.
- **Einstellungen** - die Einstellungen jeder Art, gegen ihr Schema geprüft;
  eine zwischenzeitliche Änderung eines anderen wird abgelehnt, nicht
  überschrieben.
- **Gruppen** - Prozessgruppen und Registerkartengruppen.

![Ein aufgeklappter Prozess - sein Panel](screen:processes-expanded)

## Wie oft die Prozesse arbeiten: der Takt

Jeder Prozess kommt einmal pro Takt an die Reihe. Der Takt dauert eine Sekunde,
wenn in der `.env` des Servers nichts anderes steht:

```
ORCHESTRATOR_TICK_INTERVAL_MS=1000
```

- **500 bis 5000** ms, ein Wert für das ganze System; liegt er außerhalb, gilt die
  nächste Grenze. Starten Sie danach den Orchestrator und die API neu.
- **Kürzer** (500) - Alarme und Befehle kommen schneller, der Computer arbeitet
  dafür mehr (in der Demo etwa ein Sechstel; auf einem Raspberry Pi 4 ist der Prozessor zu 40 %
  statt 28 % ausgelastet, kein Takt fällt aus). Alle 60 Takte schreibt der Orchestrator die Zeile
  "tick load" ins Protokoll: Der Mittelwert soll deutlich unter dem Takt liegen,
  `skippedTicks` nahe null.
- **Länger** (2000 - 5000) - langsame Prozesse, alte Geräte, sehr viele Geräte, ein
  schwacher Computer. Auch Alarme kommen dann später, und die „Takte“ in den
  Heartbeat-Schwellen werden länger.
- Wegen eines langsamen Prozesses müssen Sie nicht alles verlangsamen: Eine
  Prozessart kann ihren eigenen Schritt haben.
- Ein Regelkreis, der Millisekunden braucht, gehört in einen Knoten, eine SPS oder
  einen eigenen Dienst.

## Das Einstellungsfenster eines Prozesses

Die erste Schaltfläche in der Zeile eines Prozesses (**Prozesseinstellungen**)
öffnet seine Einstellungen - ein Fenster für alles, was ihn betrifft, zusammen
gespeichert:

- **Registerkarten** - die Registerkarten dieser Seite, auf denen der Prozess
  erscheint;
- **Meldungs-Verteilergruppen** - die Gruppen, an die seine Warnungen und Fehler
  gehen (wer sie hört, wie sie signalisieren - die Registerkarte Einstellungen
  unten);
- **Handelt als** (nur der Verwalter der Personen) - eine Person, für die der
  Prozess arbeitet: Was er "als diese Person" tut, bekommt ihre Rechte und ihren
  Namen in den Protokollen (z. B. ein Wartungsprozess, der die Arbeit eines
  Technikers erledigt); **Niemand** - der Prozess handelt selbst;
- **sein eigener Block** - was die Prozessart hinzufügt: die Arbeitseinstellungen
  eines Moduls (Gruppen und Einheiten des Energiefelds, Wärmepumpen, Speicher
  und Räume einer Heizung, Ort und Vorhersage des Wetters), jeweils gegen das
  Schema der Art geprüft (siehe die Seite des Moduls); bei einer kleinen Art ihr
  Eigenes (z. B. welches Feld des Meldetableaus welche Meldung zeigt).

Ein Aquarium hat seine Einstellungen in seinem eigenen **Service**-Fenster im
Dashboard (die Karte des Aquariums -> Service).

![Die Einstellungen der Prozesse](screen:processes-settings)

Hier liegen auch die Systemeinstellungen: Meldungsstufen (Signaltöne,
Wiederholungen), Meldungsgruppen und Signalzeiten, Heartbeat-Schwellen,
Datenprotokollierung.

## Der Ressourcenmonitor

Der Prozess **Resource Monitor** beobachtet den Computer, auf dem Rasbora läuft: Prozessor, Speicher, Festplatte, Temperatur. Sein Panel öffnen Sie auf dem Dashboard (**System**) oder hier in der Zeile des Prozesses.

![Der Ressourcenmonitor: der Computer und sein Kontrollknoten](screen:resource-monitor)

- **Die Anzeige** - der Wert in diesem Moment. Der schmale Ring zeigt die Zonen: grün - alles in Ordnung, gelb - Warnung, rot - Fehler.
- **Das Diagramm** - der bisherige Tag, dieselben Grenzen als gestrichelte Linien. Zeigen Sie auf die Linie, um den genauen Wert zu sehen.
- **Der Kontrollknoten** - sitzt eine Kontrollplatine im Schaltschrank, kommen ihre Werte dazu: Temperatur und Luftfeuchte im Schrank, die 5-V-Versorgung, der Lüfter. Ihre Grenzen legen Sie im Prozess **Control Node** fest.

Die Grenzen des Computers stehen in den Einstellungen des Prozesses, Reiter **Konfiguration**. Dort legen Sie auch fest, wie lange ein Wert über der Grenze bleiben muss, bis eine Meldung kommt: Eine kurze Spitze ist noch kein Problem.

![Die Grenzen in den Einstellungen des Prozesses](screen:resource-monitor-settings)
