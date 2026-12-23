# Autenticazione a Codici Univoci (KVO / KVC), Isolamento Multi-Operatore e PIN Privacy Opzionale

Aggiornamento dell'architettura di accesso, registrazione e sessione persistente di Kinevalis su Firebase Firestore e cache `localStorage`, sostituendo il vecchio PIN condiviso Operatore con profili personali protetti da codici ad alta entropia (`KVO-XXXXXX` e `KVC-XXXXXX`), isolamento rigoroso dei clienti per singolo Operatore e PIN opzionale a 4 cifre lato Cliente.

---

## Decisioni Confermate e Verifica Utente

> [!IMPORTANT]
> Le scelte emerse nella fase di chiarimento sono integrate integralmente nel piano seguente e governano tutti i flussi di collegamento e migrazione.

- **Collegamento Cliente auto-registrato ↔ Operatore (Confermato)**: Doppio percorso supportato — campo opzionale **Codice Operatore (`KVO-XXXXXX`)** sia in fase di auto-registrazione Cliente (e nel modale profilo) sia funzione **Collega cliente esistente (`KVC-XXXXXX`)** a disposizione dell'Operatore per associare un cliente già registrato in autonomia.
- **Migrazione codici `KV-XXXX` esistenti (Confermato)**: Tutti i profili Cliente preesistenti con formato `KV-XXXX` vengono aggiornati automaticamente e in modo trasparente al nuovo formato ad alta sicurezza `KVC-XXXXXX`, sincronizzando l'aggiornamento su Firestore e preservando intatti ID, storico valutazioni, schede allenamento e diario alimentare.
- **Sblocco PIN Cliente alla riapertura (Predefinito consigliato)**: Quando un Cliente attiva il PIN opzionale a 4 cifre, lo stato di sblocco vive nella sessione corrente del browser (`sessionStorage`), così da rimanere sbloccato durante la navigazione ma richiedere sempre il PIN rapido `"Bentornato, [Nome]"` a ogni nuova chiusura e riapertura dell'app.

---

## 1. Panoramica e Concetto Chiave

- **Cosa offre**: Ogni professionista e ogni atleta dispone di un'identità personale con codice univoco non indovinabile generato crittograficamente (`KVO-XXXXXX` per Operatori, `KVC-XXXXXX` per Clienti). La schermata di scelta ruolo appare solo al primo avvio o dopo un logout esplicito (`Esci` con conferma); a ogni riapertura successiva l'app apre direttamente la Home del profilo attivo (o la schermata rapida di sblocco PIN se il Cliente ha scelto di attivarlo).
- **Pubblico e Contesto**:
  - *Operatore su PC / Tablet*: gestisce in modo esclusivo la propria lista clienti con sincronizzazione real-time `onSnapshot`, può accedere da più dispositivi con il proprio `KVO-XXXXXX` e collegare clienti auto-registrati via `KVC-XXXXXX`.
  - *Cliente su Smartphone*: effettua il primo accesso inserendo solo il proprio `KVC-XXXXXX` (o aprendo il link di invito), decide liberamente se proteggere l'app con un PIN personale a 4 cifre oppure entrare direttamente, e ritrova codice e impostazioni PIN toccando il proprio `ClientAvatar`.
- **Valore Principale**: Elimina qualsiasi credenziale condivisa tra operatori, isola i dati tra professionisti diversi sullo stesso database Firestore, tutela la privacy lato cliente senza introdurre attrito obbligatorio e preserva al 100% la retrocompatibilità con i dati locali già salvati.

---

## 2. Esperienza Utente e Design Visivo

### Flussi Utente Principali

1. **Accesso Operatore (Primo Avvio / Nuovo Dispositivo)**:
   - *Operatore già registrato*: inserisce esclusivamente il proprio codice `KVO-XXXXXX` → verifica su Firestore (con fallback su cache locale offline) → accesso immediato alla Home Operatore con caricamento esclusivo dei propri clienti.
   - *Nuovo Operatore (`"Primo accesso? Crea profilo Operatore"`)*: inserisce **Nome**, **Cognome** e opzionalmente **Qualifica / Studio** → creazione profilo su Firestore con generazione di `KVO-XXXXXX` univoco → schermata dedicata con codice in evidenza, pulsante **Copia codice** e avviso chiaro di conservarlo per accedere da altri dispositivi → ingresso in Home Operatore (con assegnazione automatica di eventuali clienti locali preesistenti privi di `operatorId`).
   - *Gestione Profilo Operatore e Collegamento Clienti*: all'interno della Vista Operatore, un pannello compatto nel selettore/header sostituisce il vecchio controllo PIN Operatore mostrando nome, studio/qualifica e codice `KVO-XXXXXX` con pulsante **Copia codice**, affiancato all'azione **Collega cliente tramite codice `KVC-XXXXXX`** per importare clienti auto-registrati.

2. **Accesso Cliente (Primo Avvio / Nuovo Dispositivo)**:
   - *Cliente creato dall'Operatore*: l'Operatore visualizza nel pannello profilo del cliente il codice `KVC-XXXXXX` con pulsanti **Copia codice** e **Copia link accesso** (senza alcun campo PIN lato Operatore, poiché il PIN è privato del Cliente). Su Smartphone il Cliente inserisce solo il proprio `KVC-XXXXXX` (o apre il link) senza mai visualizzare elenchi di altri profili.
   - *Cliente auto-registrato (`"Primo accesso? Crea il tuo profilo"`)*: compila i dati essenziali (Nome, Cognome, Data di nascita, Sesso, Altezza, Foto opzionale) e può inserire opzionalmente il **Codice Operatore (`KVO-XXXXXX`)** del proprio professionista → visualizza il proprio nuovo `KVC-XXXXXX` con pulsante **Copia codice** → prosegue allo step opzionale del PIN privacy.

3. **Scelta PIN Privacy Opzionale e Riapertura App**:
   - Subito dopo il primo ingresso con `KVC-XXXXXX` (o dopo la creazione profilo), appare la schermata minimale `"Proteggi la tua privacy con un PIN a 4 cifre"` con due opzioni paritarie:
     - **Imposta PIN a 4 cifre**: inserimento e conferma del PIN numerico (salvato esclusivamente come hash crittografico salato).
     - **Salta (entra senza PIN)**: ingresso diretto in Home Cliente senza blocchi futuri.
   - *Riapertura successiva*:
     - Operatore autenticato → Home Operatore diretta.
     - Cliente senza PIN → Home Cliente diretta (con controllo obbligatorio del questionario Daily Wellness giornaliero).
     - Cliente con PIN attivo → schermata compatta `"Bentornato, [Nome]"` con `ClientAvatar` e campo PIN a 4 cifre con sblocco automatico alla quarta cifra, più link discreto `"PIN dimenticato? Sblocca con Codice Cliente"` per reimpostare o disattivare il PIN inserendo il proprio `KVC-XXXXXX`.
   - *Gestione dal Profilo Cliente*: toccando `ClientAvatar` nell'header della Vista Cliente, il modale mostra foto profilo, il codice `KVC-XXXXXX` con pulsante **Copia**, una sezione compatta per **attivare, cambiare o disattivare il PIN a 4 cifre**, e il collegamento/visualizzazione dell'Operatore tramite `KVO-XXXXXX`.

### Identità Visiva e Coerenza

- **Direzione Estetica**: Mantenimento rigoroso del design minimalista *Anti-AI Slop* già presente in Kinevalis — nessuna decorazione superflua, massima leggibilità clinica e contrasto netto.
- **Palette e Token**: Dark `#000000` / `#111113` con bordi `1px` `#222225`, Light `#F5F5F7` / `#FFFFFF` con bordi `1px` `#E5E5EA`, accenti semantici invariati (Blu Cobalto per Valutazione/Cliente, Arancione per Allenamento, Verde Smeraldo per Nutrizione/conferme copia).
- **Tipografia e Ritmo**: Wordmark `KINEVALIS` invariato, `tabular-nums` e spaziatura monospace/tracking leggibile per tutti i codici `KVO-XXXXXX` e `KVC-XXXXXX`, pulsanti a piena larghezza con altezze coerenti e feedback tattili/visivi immediati (stati di caricamento inline, conferma "Copiato" con spunta verde, errori inline chiari senza pop-up browser).

---

## 3. Decisioni di Prodotto e Compromessi

- **Generazione codici senza bias statistico**:
  - *Approccio scelto*: Utilizzo di `crypto.getRandomValues` su un alfabeto di esattamente 32 caratteri non ambigui (`23456789ABCDEFGHJKLMNPQRSTUVWXYZ`, escludendo `0/O`, `1/I` e `L` confondibile), generando 6 caratteri casuali (oltre 1 miliardo di combinazioni possibili per prefisso) con controllo di unicità su Firestore (`limit(1)`).
  - *Perché*: 32 divide esattamente 256 (zero bias di distribuzione), elimina errori di trascrizione a voce o via messaggio e rende i codici praticamente impossibili da indovinare per tentativi.
  - *Alternative scartate*: Codici a 4 cifre numeriche (`KV-XXXX`, solo 10.000 combinazioni) o `Math.random()` non crittografico.

- **PIN Cliente come scelta privacy opzionale e cifrata con hash**:
  - *Approccio scelto*: Il PIN a 4 cifre è gestito solo dal Cliente e archiviato esclusivamente come impronta `SHA-256` con salt casuale per singolo profilo (mai in chiaro, nemmeno in `localStorage` o Firestore).
  - *Perché*: Riduce l'attrito per chi usa uno smartphone personale protetto da FaceID/impronta, offrendo al contempo un livello reale di privacy su dispositivi condivisi senza mai esporre il PIN in chiaro né all'Operatore né nel database.

- **Isolamento Multi-Operatore tramite query filtrata `operatorId`**:
  - *Approccio scelto*: Collezione dedicata `operators/{operatorId}` e campo `operatorId` indicizzato su ogni documento `clients/{clientId}`, con listener `onSnapshot` filtrato per `where('operatorId', '==', activeOperatorId)`.
  - *Perché*: Garantisce che più professionisti possano utilizzare la stessa istanza Kinevalis vedendo esclusivamente i propri clienti, mantenendo intatta la sincronizzazione in tempo reale e il merge per sezione già collaudato.

---

## 4. Architettura Tecnica e Strategia Dati *(Riferimento Tecnico)*

### Diagramma Architetturale e Flusso di Sessione

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       Avvio App (Boot Sincrono)                         │
│             Lettura kinevalis_active_session (localStorage)             │
└──────────────┬───────────────────────────┬──────────────────────────────┘
               │                           │
    Nessuna sessione                Sessione attiva
               │                           │
               ▼                           ├──────────────────────────────┐
┌──────────────────────────────┐           │                              │
│        AccessScreen          │   role === 'operator'           role === 'client'
│  ┌────────────┬────────────┐ │           │                              │
│  │ Operatore  │  Cliente   │ │           ▼                              ▼
│  │ KVO-XXXXXX │ KVC-XXXXXX │ │ ┌─────────────────────┐     ┌─────────────────────────┐
│  │ o Regist.  │ o Regist.  │ │ │   OperatorShell     │     │   Verifica PIN Cliente  │
│  └─────┬──────┴─────┬──────┘ │ │ • onSnapshot solo   │     │ • Se PIN assente -> Home│
│        │            │        │ │   where operatorId  │     │ • Se PIN attivo ->      │
│        │            ▼        │ │ • Profilo & KVO     │     │   "Bentornato, [Nome]"  │
│        │   ┌──────────────┐  │ │ • Collega via KVC   │     │   + Recovery via KVC    │
│        │   │ Scelta PIN   │  │ └──────────┬──────────┘     └────────────┬────────────┘
│        │   │ opzionale 4  │  │            │                             │
│        │   │ cifre / Salta│  │            │                             ▼
│        │   └──────┬───────┘  │            │                ┌─────────────────────────┐
└────────┼──────────┼──────────┘            │                │      ClientShell        │
         │          │                       │                │ • onSnapshot su singolo │
         ▼          ▼                       ▼                │   clients/{clientId}    │
┌─────────────────────────────────────────────────────────────────────────┐
│         Servizio Cloud Sync + Cache Locale Istantanea (Offline)         │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌───────────────┐  │
│  │ Firestore: operators │  │ Firestore: clients   │  │ shared_catalog│  │
│  │ {id, operatorCode,   │  │ {id, operatorId?,    │  │  /exercises   │  │
│  │  firstName, lastName,│  │  inviteCode (KVC),   │  │ (esercizi +   │  │
│  │  qualification?}     │  │  pinHash?, pinSalt?, │  │  foto 240px)  │  │
│  └──────────────────────┘  │  pinPromptCompleted} │  └───────────────┘  │
│                            └──────────────────────┘                     │
└─────────────────────────────────────────────────────────────────────────┘
```

### Modello Dati e Persistenza

- **Profilo Operatore (`operators/{operatorId}` + cache locale)**: contiene `id`, `operatorCode` (`KVO-XXXXXX`), `firstName`, `lastName`, `qualification` (opzionale), `createdAt` e `updatedAt`.
- **Profilo Cliente (`clients/{clientId}` + cache locale)**: esteso in modo retrocompatibile con `operatorId?: string`, `inviteCode` aggiornato al formato `KVC-XXXXXX`, `pinHash?: string`, `pinSalt?: string` e `pinPromptCompleted?: boolean`. Eventuali vecchi campi `pin` in chiaro vengono rimossi automaticamente in fase di migrazione/aggiornamento.
- **Sessione Persistente (`kinevalis_active_session`)**: salva `{ role: 'operator', operatorId }` oppure `{ role: 'client', clientId }`. La conferma di sblocco PIN del Cliente per la sessione attiva del browser viene mantenuta separatamente in `sessionStorage`, mentre `Esci` (previa conferma nel modale) pulisce entrambi gli stati e riporta alla schermata di accesso.
- **Migrazione Automatica Senza Perdita Dati**:
  - Al primo avvio, tutti i profili Cliente locali con vecchio `KV-XXXX` ricevono un nuovo `KVC-XXXXXX` univoco (preservando `id` e dati storici) e vengono sincronizzati su Firestore.
  - Alla creazione del primo profilo Operatore sul dispositivo, tutti i clienti locali privi di `operatorId` vengono automaticamente associati al suo `operatorId` e caricati su Firestore.

### Mappatura Componenti Interattivi e Gestori Stato

- **Accesso e Registrazione**: gestisce la validazione live dei prefissi `KVO-` e `KVC-`, i lookup Firestore mirati a singolo documento (`limit(1)`) con fallback offline sulla cache locale, la schermata di riepilogo codice appena generato con copia negli appunti, lo step opzionale di impostazione PIN Cliente e la schermata dedicata di sblocco `"Bentornato, [Nome]"` con flusso di recupero tramite `KVC-XXXXXX`.
- **Pannello Profilo Operatore e Collegamento Clienti**: nel menu Operatore espone il codice personale `KVO-XXXXXX` copiabile, i dati dello studio/qualifica e un modulo compatto per collegare un cliente auto-registrato inserendone il `KVC-XXXXXX` (aggiornando `operatorId` su Firestore con merge immediato).
- **Modale Profilo Cliente (`ClientAvatar`)**: oltre a caricamento/rimozione foto e copia del `KVC-XXXXXX`, integra controlli completi per attivare, modificare o disattivare il PIN a 4 cifre (con verifica del PIN attuale o del `KVC-XXXXXX`) e per associare un Operatore tramite `KVO-XXXXXX` se non ancora collegato.
- **Scheda Cliente lato Operatore e Onboarding**: mostrano il `KVC-XXXXXX` con **Copia codice** e **Copia link accesso** (`?code=KVC-XXXXXX`), eliminando qualsiasi campo PIN Cliente dalla Vista Operatore.

### Garanzie di Sicurezza Integrate

- **Codici non enumerabili e query mirate**: generazione tramite Web Crypto API (`crypto.getRandomValues`) senza bias e interrogazioni Firestore rigorosamente limitate (`limit(1)`) sul codice esatto, evitando l'esposizione di elenchi di utenti nella schermata di accesso o in Vista Cliente.
- **Nessun PIN salvato in chiaro**: il PIN opzionale del Cliente viene trasformato con hash `SHA-256` salato per singolo profilo (`pinSalt` casuale generato via Web Crypto) prima di essere salvato in cache o su Firestore, e confrontato sempre tramite hash.
- **Separazione dei dati per Operatore**: il listener in tempo reale dell'Operatore filtra sempre per `operatorId`, impedendo la visualizzazione o la modifica accidentale di clienti appartenenti ad altri professionisti, mentre il merge intelligente per sezione continua a prevenire sovrascritture concorrenti tra PC e Smartphone.
