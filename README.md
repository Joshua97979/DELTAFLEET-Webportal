# DELTAFLEET-Webportal

Das **DELTAFLEET-Webportal** ist eine webbasierte Organisations- und Planungsplattform für die Community/Organisation *Delta Fleet* (gehostet über Firebase Hosting in der EU-Region `europe-west1`). Das Portal bündelt verschiedene Spezial-Tools unter einer gemeinsamen Authentifizierung und Echtzeit-Datenbank.

## Overview

Die Plattform nutzt **Firebase Authentication** und die **Firebase Realtime Database**, um Daten über alle verbundenen Clients hinweg live zu synchronisieren. Über ein zentrales Navigationsmenü im Header können Benutzer nahtlos zwischen den verschiedenen Modulen des Webportals wechseln.

### Enthaltene Module & Tools (Übersicht)

* **Startseite & Login (`index.html`)** – Zentrales Login-Gate mit Discord-Server-Widget, Onboarding für neue Benutzer und Deep-Link-Redirect-Management.

* **Events & Kalender** – Zentrale Event-Übersicht, Kalenderplanung, Discord-Integration und Flotten-Verknüpfung.

* **Benutzerverwaltung** – Selbstverwaltung des eigenen Profils sowie administrative Verwaltung von Benutzerkonten, UIDs und Gruppenrechten (`Admin`, `Fleet`, `Recon`, `User`).

* **Flottenplaner** – Echtzeit-Kollaborationstool zur Planung von Flottenverbänden, Schiffen, Besatzungszuweisungen, Rollen und Wünschen.

* **Recon-Bericht** – Live-Aufklärungs- und Sichtungstracker zur Erfassung von Schiffen, Piloten, Organisationen und Bedrohungsstatus an Einsatzorten.

## Key Features

### Portal-weite Basis-Funktionen & Infrastruktur

* **Zentrale Startseite & Authentifizierung (`index.html`, `app.js`):**

  * Einheitlicher Login über Firebase Auth inklusive eingebautem Discord-Server-Widget.

  * **Redirect-Routing (`?redirect=<url>`):** Nicht angemeldete Besucher auf Unterseiten werden automatisch zur Startseite geleitet und nach erfolgreichem Login wieder zu ihrem ursprünglichen Ziel zurückgeführt.

  * **Erstanmeldungs-Onboarding:** Erkennt fehlende Anzeigenamen (`displayName`) und fordert neue Mitglieder über ein Pflicht-Modal zur Vergabe eines Namens auf.

* **Serverseitige Sicherheit & Validierung (`database.rules.json`):**

  * Granulare Firebase Realtime Database Rules schützen sämtliche Knoten vor unbefugtem Zugriff und Privilege Escalation.

  * Strikte Typ-, Längen- und Zeichenvalidierung (Regex-Schutz gegen HTML/XSS-Tags `<` und `>`) sowie strikte Pfad-Whitelists (`$other: false`) für alle Module.

* **Live-Präsenzanzeige:** Modulspezifischer Echtzeit-Zähler im Header mit Tooltip, der alle aktuell auf der jeweiligen Unterseite aktiven Benutzer anzeigt (`onDisconnect`-Bereinigung).

* **Rechtliches & Lokale Entwicklung:**

  * **Impressum & Datenschutz (`Impressum_und_Datenschutz.html`):** Integrierte Informationsseite zu Anbieterkennzeichnung, EU-Hosting und temporärer Präsenzerfassung.

  * **Lokaler Entwicklungs-Login (`local-auth.js`):** Hilfsskript für lokale Tests über das `file://`-Protokoll, das über die `firebase.json` (`ignore`) vom Live-Deployment ausgeschlossen bleibt.

### Modul 1: Events & Kalender (`/Events_und_Kalender/`)

* **Dual-Ansicht (Liste & Kalender):** Kombinierte Darstellung aus chronologischer Event-Liste und interaktivem Monatskalender – inklusive flexiblem Seiten-Toggle (Beide / Nur Liste / Nur Kalender).

* **Automatischer Bot-Sync:** Client-gesteuerter Master-Worker-Mechanismus, der Event-Daten über eine externe API (`deltafleet-bot.space`) abruft und mit der Firebase Realtime Database synchronisiert.

* **Suche & Filter:** Echtzeit-Suche nach Titel/Beschreibung, Filterung nach Event-Art (*Intern* vs. *Public*), Ausblenden vergangener Termine sowie Sortieroptionen nach Datum und Uhrzeit.

* **Event-Detailansicht & Discord-Integration:**

  * Darstellung von Event-Beschreibungen inklusive Discord-Markdown-Formatierung und Direktlink zum Discord-Thread.

  * Asynchrones Laden und Caching (`localStorage`) der angemeldeten Discord-Teilnehmer inklusive Avataren.

  * **Deep-Linking:** Teilen einzelner Events über URL-Parameter (`?event=<id>`).

* **Flottenaufstellungs-Verknüpfung:** Rollenbasierte Möglichkeit für `Admin`- und `Fleet`-Mitglieder, direkt aus einem Event heraus neue Flottenaufstellungen im *Flottenplaner* zu generieren oder bestehende Setups 1:1 zu verknüpfen.

### Modul 2: Benutzerverwaltung (`/Benutzerverwaltung/`)

* **Rollenbasierte Ansicht (Self-Service vs. Admin-Modus):**

  * **Standard-Benutzer:** Sehen ausschließlich ihre eigene Benutzerkarte, können ihren Anzeigenamen anpassen und ihr Passwort über eine Re-Authentifizierung (`reauthenticateWithCredential`) sicher ändern.

  * **Administratoren (`Admin`):** Erhalten Vollzugriff auf alle registrierten Benutzer in Echtzeit inklusive Erstellungs- und letztem Anmeldedatum.

* **Gruppen- & Berechtigungsverwaltung:** Zuweisung von Systemgruppen (`User` als Basisrolle sowie `Admin`, `Fleet` und `Recon`) per Checkbox-Matrix.

* **Benutzer-Anlage über Sekundär-Instanz:** Admins können neue Konten (E-Mail, Passwort, Anzeigename, Gruppen) anlegen, ohne dabei ihre eigene aktive Admin-Sitzung abzumelden (Realisierung über eine isolierte `secondaryAuthApp`-Instanz).

* **UID-Migration & Löschfunktion:**

  * Administratoren können Datenbank-UIDs direkt editieren und Einträge atomar migrieren (inkl. Duplikats- und Validierungsprüfung).

  * Löschen von Benutzerdatensätzen aus der Realtime Database mit explizitem Sicherheitshinweis zur Bereinigung in Firebase Authentication.

* **Change-Tracking & Batch-Speicherung:** Ungespeicherte Änderungen an Benutzerkarten werden visuell durch einen Stern-Indikator (`*`) markiert und gesammelt über einen dynamisch eingeblendeten Speicher-Button geschrieben.

### Modul 3: Flottenplaner (`/FleetPlanner/`)

* **Echtzeit-Flotten- & Setup-Verwaltung:**

  * Erstellen, Umbenennen, Wechseln, Zurücksetzen und Löschen mehrerer Flottenaufstellungen (`setups`) mit Echtzeit-Synchronisation für alle verbundenen Clients.

  * **Deep-Linking & Kollisionsschutz:** Direkter Aufruf bestimmter Setups per URL-Parameter (`?seetup=<id>`) inklusive Sicherheitsabfrage (*Switch-Setup-Modal*), falls bereits andere Mitglieder aktiv an einer anderen Aufstellung arbeiten.

  * **Event-Verknüpfungsanzeige:** Visueller Indikator in der Aufstellungsübersicht, wenn ein Setup mit einem Kalender-Event verknüpft ist.

* **Intuitives Drag & Drop (Besatzung & Schiffe):**

  * Zuweisen von Besatzungsmitgliedern aus dem Crew-Pool auf Schiffe, Verschieben zwischen Schiffen oder Zurücklegen (`Strg + Klick` oder Drag-back) via HTML5 Drag-and-Drop API und atomaren Firebase-Updates.

  * Verschieben ganzer Schiffe zwischen verschiedenen Flottenverbänden.

* **Besatzungs-Pool, Wünsche & Rollen:**

  * Automatische Synchronisation aller registrierten Portal-Benutzer in den Crew-Pool sowie Möglichkeit zum Hinzufügen manueller Gäste.

  * Live-Filterung der Besatzungsliste, Eingabefelder für individuelle Schiffswünsche im Pool sowie spezifische Rollenzuweisungen (inkl. **Flotten-Leader**-Markierung per Kronen-Badge) direkt auf den Schiffen.

* **Schiffs-Autocomplete & JSON-Portabilität:**

  * Tastatur- und mausgestützte Autocomplete-Combobox beim Hinzufügen von Schiffen (gespeist aus der zentralen Schiffsliste `reconBericht/lists/ships`).

  * **JSON Export & Import:** Herunterladen kompletter Aufstellungen als `.json`-Datei sowie Import bestehender Setups (inkl. Abwärtskompatibilität für ältere Array-Strukturen).

* **Rollenbasierter Restricted Mode:** Benutzer ohne `Admin`- oder `Fleet`-Rechte wechseln automatisch in einen geschützten Modus, in dem Strukturänderungen gesperrt sind, aber eigene Wünsche und Rollen weiterhin gepflegt werden können.

### Modul 4: Recon-Bericht (`/ReconBericht/`)

* **Live-Sichtungserfassung & Dual-Ansicht:**

  * Echtzeit-Tracking von Einsatzorten (*Locations*) und einzelnen Schiffssichtungen (*Sightings*) über Firebase.

  * Umschaltbar zwischen **gruppierter Kartenansicht** (Sichtungen gebündelt nach Location) und **flacher Listenansicht** (chronologische Einzelansicht aller Kontakte) sowie individuell per Drag-Handle skalierbarer Kartenbreite (`ResizeObserver` + CSS Container Queries).

* **Taktische Status-Übersicht (Mini-Map):**

  * Kompakte, ein-/ausblendbare Farbmatrix am oberen Bildschirmrand, die alle Sichtungen nach Location und Status-Farbcode (`Friendly`, `Neutral`, `Hostile`, `Active`, `Inactive`, `Gone`, `Unbekannt`) visualisiert.

  * **Quick-Jump & Live-Tooltip:** Hover-Vorschau mit allen Kontaktdetails sowie Klick-Navigation, die direkt zur entsprechenden Karte scrollt und diese visuell hervorhebt (`highlight-pulse`).

* **RSI Citizen- & Organisations-Lookup:**

  * Automatische Abfrage der Hauptorganisation (*Main Org*) eines Piloten direkt von den *Roberts Space Industries (RSI)* Citizen-Profilen (inkl. Debouncing) sowie Direktlink-Button (`@`) zum öffentlichen RSI-Profil.

* **Änderungshistorie & Live-Timer:**

  * Sekundengenaue Anzeige der verstrichenen Zeit seit der Sichtung (`HH:MM:SS` in den ersten 24 Stunden, danach Datum/Uhrzeit).

  * Klickbarer Zeitstempel öffnet das **Änderungsverlauf-Modal**, das jede Feldänderung (Alter Wert $\rightarrow$ Neuer Wert, Zeitstempel, bearbeitender Benutzer) lückenlos protokolliert.

* **Drag & Drop, Hotkeys & Listen-Manager:**

  * Verschieben von Sichtungen zwischen Locations per Drag & Drop (oder Umbenennen im Flat-Modus mit automatischer Location-Zusammenführung).

  * Tastatur-Shortcuts (`Strg + S` für neue Location/Sichtung, `Strg + Q` zum schnellen Durchspringen der Eingabefelder) sowie Autocomplete-Comboboxen für Schiffe, Planeten und Status.

  * **Listen-Manager & JSON-I/O:** Pflege eigener Planeten-, Schiffs- und farbcodierter Status-Listen (inkl. Admin-Reset auf Standardwerte) sowie JSON-Export und -Import inklusive Listen-Merge.

* **Rollenbasierter Restricted Mode:** Benutzer ohne `Recon`- oder `Admin`-Berechtigung erhalten Lesezugriff auf alle Live-Daten, Status-Übersichten und Historien, während schreibende Aktionen gesperrt sind.

## Technology & Project Structure

### Tech-Stack

* **Frontend:** Vanilla HTML5, CSS3 (Custom Dark-Theme UI, Flexbox/Grid, CSS Container Queries, HTML5 Drag & Drop API, Material Icons Outlined), Vanilla JavaScript (ES6+)

* **Backend / BaaS:** Firebase Hosting, Firebase Authentication (inkl. Multi-App-Instanzierung), Firebase Realtime Database (`v9.22.1 compat`) mit deklarativen Security Rules

* **Externe Schnittstellen:** DeltaFleet Bot API (Events), Discord Profile API / CDN & Server-Widget, Roberts Space Industries (RSI) Citizen Profile Lookup (via CORS-Proxy)

### Projektstruktur

```text
DELTAFLEET-Webportal/
├── .firebase
│   └── hosting.cHVibGlj.cache
├── README.md                        # Projektdokumentation
├── database.rules.json              # Firebase Realtime Database Security & Validation Rules
├── .gitignore
├── deploy.bat
├── .firebaserc
├── firebase.json
└── public/
    ├── favicon.ico
    ├── index.html                       # Zentrale Startseite, Login-Gate & Discord-Widget
    ├── styles.css                       # Globales Basis-Styling für Startseite & Login
    ├── app.js                           # Auth-Flow, Redirect-Handling & DisplayName-Onboarding
    ├── Impressum_und_Datenschutz.html   # Rechtliche Hinweise & Datenschutzerklärung
    ├── local-auth.js                    # Lokaler Dev-Login für file:// (nicht im Live-Deploy)
    ├── Events_und_Kalender/             # Modul: Events & Kalender
    │   ├── favicon.ico
    │   ├── index.html                   # UI-Struktur, Modals & Header-Navigation
    │   ├── styles.css                   # Dark-Mode Styling, Kalender-Grid & Responsive Layouts
    │   └── app.js                       # Firebase-Sync, Kalender-Logik, Discord-Loader & Fleet-Links
    ├── Benutzerverwaltung/              # Modul: Benutzerverwaltung
    │   ├── favicon.ico
    │   ├── index.html                   # Benutzerlisten-Container & Modals (Add/Delete/Passwort)
    │   ├── styles.css                   # 7-Spalten-Kartenlayout, Validierungs- & Modal-Styles
    │   └── app.js                       # Rollenlogik, Batch-Updates, Secondary-Auth & Präsenz
    ├── FleetPlanner/                    # Modul: Flottenplaner
    │   ├── favicon.ico
    │   ├── index.html                   # Crew-Pool, Flotten-Workspace & Setup-/Switch-Modals
    │   ├── styles.css                   # Drag-&-Drop-Zonen, Autocomplete-Combobox & Restricted-Mode
    │   └── app.js                       # Echtzeit-State, Drag-&-Drop-Updates, JSON-I/O & URL-Sync
    └── ReconBericht/                    # Modul: Recon-Bericht
        ├── favicon.ico
        ├── index.html                   # Location-/Sichtungs-Board, Status-Übersicht & Modals
        ├── styles.css                   # Resizable Cards, Container Queries, Status-Matrix & Dark-UI
        └── app.js                       # Live-Sichtungen, RSI-Orga-Fetcher, Historie & Listen-Manager
```