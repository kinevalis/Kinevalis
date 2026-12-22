# Piano di Integrazione — Kinevalis App (`/app`) + Sito Ufficiale (`/`)

Questo piano descrive passo dopo passo l'integrazione completa dell'applicazione **Kinevalis** (48 componenti `.tsx` + 20 moduli `.ts` caricati + 2 file di tipi ricostruiti) all'interno del sito ufficiale sotto il percorso dedicato **`/app`**, preservando integralmente tutte le pagine del sito (`/`, Download, FAQ, Community, `?admin=1`) e tutte le formule, la sincronizzazione Firestore e il design Anti-AI Slop dell'app.

---

## Architettura Generale

```mermaid
flowchart TD
    URL[URL Browser / Vercel Rewrite] --> ROOT[src/App.tsx — Router History API]
    ROOT -->|"path / o sezioni"| SITE[Sito Ufficiale: Navbar + Home + Download + FAQ + Community + Footer]
    ROOT -->|"?admin=1"| ADMIN[AdminFeedbackView — Gestione Feedback]
    ROOT -->|"/app o /app/*"| KAPP[src/kinevalis-app/App.tsx — Full-Screen App]

    SITE -->|community_feedback| FB[(src/lib/firebase.ts — Progetto 'kinevalis')]
    ADMIN -->|community_feedback onSnapshot| FB
    KAPP -->|operators, clients, shared_catalog| FB

    KAPP --> BANNER[PwaInstallBanner — Solo mobile browser, nascosto in standalone]
    KAPP --> ACCESS[AccessScreen — Link discreto 'Torna al sito' solo in gateway]
    KAPP --> OP[OperatorShell — Antropometria / Allenamento / Nutrizione]
    KAPP --> CL[ClientShell — PIN / Diario / Schede / Daily Wellness]
```

---

## 1. Dipendenze da Installare

Unica installazione npm (`install_applet_package`):
- **`recharts`**: richiesto dai grafici in `ClientSkinfoldsProgressSection.tsx`, `HistoryChartsTab.tsx`, `NutritionWellnessAnalysisSubTab.tsx` e `TrainingHistorySubTab.tsx`.
- **`vite-plugin-pwa`**: genera e registra il Service Worker offline (modalità `autoUpdate`) integrato con `public/manifest.json` e fallback SPA verso `/index.html`.

*(Tutte le altre dipendenze usate dai 70 file — `react`, `react-dom`, `lucide-react`, `firebase/app`, `firebase/firestore` — sono già presenti in `package.json`.)*

---

## 2. Ricostruzione di `src/kinevalis-app/` e Verifica degli Import (File per File)

Tutti i file dell'app verranno posizionati in **`src/kinevalis-app/`** mantenendo esattamente la gerarchia originale, così ogni import relativo tra `App.tsx`, `components/`, `components/nutrition/`, `components/training/`, `components/ui/`, `types/`, `utils/`, `data/` e `services/` rimane coerente e privo di errori di risoluzione.

### Struttura completa delle cartelle in `src/kinevalis-app/`

| Cartella | File | Origine & Verifica Import |
|---|---|---|
| `src/kinevalis-app/` | `App.tsx` | Importa `./components/...`, `./services/cloudSyncService`, `./types/anthropometry`, `./types/training`, `./utils/...`. Accetta prop opzionale `onReturnToSite?: () => void` passata esclusivamente ad `AccessScreen`. |
| `src/kinevalis-app/services/` | `firebase.ts` | **Bridge condiviso**: riesporta `app` e `db` direttamente da `../../lib/firebase` (progetto `kinevalis`), evitando doppie inizializzazioni Firebase e condividendo il singolo client Firestore tra sito (`community_feedback`) e app (`operators`, `clients`, `shared_catalog`). |
| `src/kinevalis-app/services/` | `cloudSyncService.ts` | Dal file allegato. Importa `./firebase`, `../types/*`, `../utils/*`. Tutti gli import verificati. |
| `src/kinevalis-app/types/` | `anthropometry.ts` | Dal file allegato (`./training`, `./nutrition`). |
| `src/kinevalis-app/types/` | `nutrition.ts`, `training.ts` | **Nota trasparente**: durante l'upload su Windows i due file di tipi omonimi di `utils/nutrition.ts` e `utils/training.ts` non erano inclusi. Verranno ricostruiti con fedeltà al 100% direttamente dalle interfacce e dai tipi esatti importati dai 48 `.tsx` e dai 20 `.ts` allegati, validati con `tsc --noEmit`. |
| `src/kinevalis-app/data/` | `foodsDatabase.ts`, `exercisesDatabase.ts` | Dai file allegati. Importano `../types/nutrition` e `../types/training`. |
| `src/kinevalis-app/utils/` | `anthropometryProtocol.ts`, `authCodes.ts`, `avatarImage.ts`, `birthDate.ts`, `calculations.ts`, `clientWeight.ts`, `empiricalTdee.ts`, `energyManagement.ts`, `exerciseImages.ts`, `exercisePhotoDb.ts`, `exerciseVisuals.ts`, `numericInput.ts`, `nutrition.ts`, `properName.ts`, `scroll.ts`, `storage.ts`, `training.ts` (17 file) | Tutti presenti negli allegati. Importano esclusivamente `../types/*`, `../data/exercisesDatabase` e `./*` interni. Nessun percorso rotto. |
| `src/kinevalis-app/components/` | 21 file (`AccessScreen`, `AnthropometryModule`, `BackupModal`, `ClientPinLockScreen`, `ClientProfilePanel`, `ClientSelectorBar`, `ClientShell`, `ClientSkinfoldsProgressSection`, `ClientWeeklyWeightCard`, `CustomDatePicker`, `DailyWellnessAccordion`, `DailyWellnessGateModal`, `FitCheckQuestions`, `HistoryChartsTab`, `HomeDashboardTab`, `LogoutConfirmModal`, `NewMeasurementTab`, `OnboardingScreen`, `OperatorProfileModal`, `OperatorShell`, `PreTestModal`) | Tutti presenti negli allegati. Importano `./ui/*`, `./nutrition/NutritionModule`, `./training/TrainingModule`, `../types/*`, `../utils/*`. Aggiunta prop `onReturnToSite` su `AccessScreen` per mostrare il link discreto `"← Torna al sito"` **solo** nella schermata iniziale di scelta ruolo (`view === 'gateway'`). |
| `src/kinevalis-app/components/nutrition/` | 8 file (`ClientEnergyExpenditureSection`, `CustomFoodModal`, `EmpiricalTdeeCard`, `NutritionDiarySubTab`, `NutritionGuidePlanSubTab`, `NutritionModule`, `NutritionTargetsSubTab`, `NutritionWellnessAnalysisSubTab`) | Tutti presenti negli allegati. Importano `../../types/*`, `../../utils/*`, `../../data/foodsDatabase`, `../CustomDatePicker`, `../ui/*`. Tutti i percorsi relativi `../../` risultano perfettamente allineati. |
| `src/kinevalis-app/components/training/` | 12 file (`EditWorkoutSessionModal`, `ExerciseFallbackTile`, `ExerciseGuideModal`, `ExercisePickerModal`, `ExerciseThumbnail`, `LiveSessionSubTab`, `RestTimerBar`, `RoutineEditorModal`, `RoutinesSubTab`, `TrainingHistorySubTab`, `TrainingModule`, `WorkoutCalendarCard`) | Tutti presenti negli allegati. Importano `../../types/*`, `../../utils/*`, `../CustomDatePicker`, `../ui/*`. Tutti i percorsi relativi `../../` verificati. |
| `src/kinevalis-app/components/ui/` | 6 file (`AccordionCard`, `BirthDateSelector`, `ClientAvatar`, `KinevalisLogo`, `SegmentedControl`, `SyncStatusDot`) | Tutti presenti negli allegati. Importano `../../types/*` e `../../utils/*`. |
| `src/kinevalis-app/components/pwa/` | `PwaInstallBanner.tsx` (nuovo) | Banner discreto e richiudibile visibile dentro `/app` solo su browser mobile fuori dalla modalità `standalone`: istruzioni iPhone Safari (*"Tocca Condividi → Aggiungi alla schermata Home"*) e pulsante diretto *"Installa App"* su Android/Chrome tramite `beforeinstallprompt` (stato di chiusura salvato in `localStorage`). |

**Pulizia allegati temporanei**: dopo aver copiato tutti i file dentro `src/kinevalis-app/`, rimuoveremo i file temporanei di upload da `public/assets/aistudio/` così non appesantiscono la build di produzione né la cache del Service Worker.

---

## 3. Istanza Firebase Condivisa (`src/lib/firebase.ts`)

- Aggiorniamo `src/lib/firebase.ts` con `getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)` e `initializeFirestore(app, { experimentalAutoDetectLongPolling: true })` (con fallback a `getFirestore(app)`), esportando `app`, `db`, `auth`, `googleProvider` e le utility esistenti.
- In questo modo il sito (`community_feedback`) e l'app (`operators`, `clients`, `shared_catalog`) operano in tempo reale sullo stesso database Firestore del progetto `kinevalis`.

---

## 4. Separazione Netta tra Sito (`/`) e Applicazione (`/app`)

### `src/App.tsx`
- Introduzione di un router leggero basato su History API (`window.location.pathname` + `popstate`):
  - **`pathname === '/app'` o `pathname.startsWith('/app/')`**:
    - Nasconde completamente `Navbar`, sezioni vetrina, modali del sito e `Footer`.
    - Monta esclusivamente `<KinevalisApp onReturnToSite={navigateToSite} />` a schermo intero (`min-h-[100dvh]`) con `<PwaInstallBanner />`.
    - Supporta anche query string di invito cliente (es. `/app?code=KVC-XXXXXX` o `/app?client=...`) già gestite dall'app originale.
  - **`?admin=1` (su `/`)**: mantiene invariata `AdminFeedbackView` con password `"0000"` e realtime Firestore.
  - **`/` (default)**: mostra esclusivamente il Sito Ufficiale (Navbar, Hero, Download, FAQ, Community, Footer).
- Tutti i pulsanti `Apri Web App` / `Apri Kinevalis App` usano `navigateToApp()` (`history.pushState({}, '', '/app')` con aggiornamento immediato dello stato, senza ricaricamenti o 404).

---

## 5. Configurazione PWA Completa (iOS Safari, Android, Desktop)

### Icone ufficiali Kinevalis (`public/`)
Generate con precisione vettoriale dalla geometria ufficiale di `KinevalisMark` su sfondo `#000000`:
- `public/icon.svg` — icona vettoriale ufficiale
- `public/apple-touch-icon.png` — `180×180` PNG opaca per schermata Home iPhone/iPad
- `public/pwa-192x192.png` — `192×192` PNG (`purpose: "any"`)
- `public/pwa-512x512.png` — `512×512` PNG (`purpose: "any"`)
- `public/pwa-maskable-512x512.png` — `512×512` PNG con margine di sicurezza 15% (`purpose: "maskable"`)

### `public/manifest.json`
```json
{
  "name": "Kinevalis",
  "short_name": "Kinevalis",
  "description": "Coaching sportivo, antropometria ISAK, nutrizione LARN/Fattoriale 24h e allenamento.",
  "start_url": "/app",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait-primary",
  "background_color": "#000000",
  "theme_color": "#000000",
  "icons": [
    { "src": "/pwa-192x192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/pwa-512x512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/pwa-maskable-512x512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

### `vite.config.ts` (Service Worker offline)
- Configurazione `VitePWA({ registerType: 'autoUpdate', manifest: false, workbox: { globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'], navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//] } })` così usa direttamente `public/manifest.json`, precachea l'app per il funzionamento offline e gestisce correttamente la navigazione diretta su `/app`.
- Aggiunta di `recharts` in `optimizeDeps.include` per evitare discovery tardiva con HMR disabilitato.

### `index.html` & `src/index.css`
- **`index.html`**:
  - `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />`
  - `<meta name="theme-color" content="#000000" />`
  - `<meta name="apple-mobile-web-app-capable" content="yes" />`
  - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`
  - `<meta name="apple-mobile-web-app-title" content="Kinevalis" />`
  - `<link rel="manifest" href="/manifest.json" />`
  - `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`
  - `<link rel="icon" type="image/svg+xml" href="/icon.svg" />`
- **`src/index.css`**:
  - Utility safe-area per notch / Dynamic Island e barra inferiore iPhone: `.pb-safe` (`padding-bottom: env(safe-area-inset-bottom)`), `.pt-safe` (`padding-top: env(safe-area-inset-top)`), supporto `min-h-[100dvh]`.
  - Keyframe `.animate-set-pop` usata da `LiveSessionSubTab.tsx` al completamento di una serie.

---

## 6. Routing Vercel (`vercel.json`) e Aggiornamento Sito

### `vercel.json` (nuovo, nella root del progetto)
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```
Garantisce che aprendo o ricaricando `tuosito.vercel.app/app` o qualsiasi sotto-percorso `/app/*` su Vercel non si verifichi mai un errore 404.

### Aggiornamento CTA e Sezione Download del Sito
- **`src/components/Navbar.tsx`** e **`src/components/Footer.tsx`**: il pulsante `Apri Web App` naviga direttamente a `/app` (al posto della modale informativa).
- **`src/components/HeroSection.tsx`**: aggiunta prop `onOpenApp` — il CTA primario naviga a `/app` (o apre subito l'app) mantenendo la possibilità di consultare la sezione Download e le FAQ.
- **`src/components/DownloadSection.tsx`**:
  - Tutte e 3 le schede piattaforma (**iPhone / iPad**, **Android**, **PC Windows / macOS**) mostrano come CTA primaria **`Apri Kinevalis App`** (navigazione diretta a `/app`) accompagnata da una guida visiva numerata in 3 passaggi per l'installazione a schermo intero (Safari su iOS, Chrome su Android, Chrome/Edge su Windows/macOS) e pulsante *Copia link `/app`*.
  - Nella scheda **Android**, come confermato, resta presente un **link secondario discreto** per scaricare il pacchetto `.apk` da GitHub Releases (con SHA-256).
- **`src/config/kinevalis.ts`**: `webAppPath: '/app'` (con URL dinamico `window.location.origin + '/app'` per la copia link).

---

## 7. Piano di Verifica Finale

1. Installazione dipendenze (`recharts`, `vite-plugin-pwa`) e generazione icone PNG reali (verifica dimensioni pixel 180 / 192 / 512).
2. Controllo statico e build co-eseguiti (`lint_applet` -> `tsc --noEmit` + `compile_applet` -> `vite build`) per verificare zero errori TypeScript, zero import rotti e corretta generazione del Service Worker + `dist/manifest.json`.
3. Verifica del routing SPA tra `/`, `/app`, `"← Torna al sito"`, `?admin=1` e condivisione istanza Firebase `kinevalis`.
