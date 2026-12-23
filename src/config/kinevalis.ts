export const KINEVALIS_CONFIG = {
  version: 'v1.0.0',
  releaseDate: 'Dicembre 2026',
  licenseLabel: 'Gratuita',
  webAppPath: '/app',
  webAppUrl: '/app',
  releasesBaseUrl: 'https://github.com/kinevalis/Kinevalis/releases/tag/v1.0.0',
  android: {
    fileName: 'Kinevalis-v1.0.0-universal.apk',
    downloadUrl:
      'https://github.com/kinevalis/Kinevalis/releases/download/v1.0.0/Kinevalis-v1.0.0-universal.apk',
    size: '950 KB',
    arch: 'arm64-v8a / universal',
    minOs: 'Android 8.0+',
    sha256: '222537fae17c306eea82eee73b2fe78ba53099b87de83b02d2363015ee832c54',
  },
  desktop: {
    windowsUrl: '/app',
    windowsMeta: 'Windows 10/11 · Web App (Chrome / Microsoft Edge)',
    windowsDescription:
      'Su Windows 10/11 Kinevalis funziona subito da browser ed è installabile sul desktop in un clic tramite l’icona Installa nella barra degli indirizzi di Chrome o Microsoft Edge.',
    macosFileName: 'Kinevalis-1.0.0-universal.dmg',
    macosUrl:
      'https://github.com/kinevalis/Kinevalis/releases/download/v1.0.0/Kinevalis-1.0.0-universal.dmg',
    macosMeta: 'macOS 12+ · Apple Silicon & Intel · 71,8 MB',
  },
  community: {
    githubIssuesUrl: 'https://github.com/kinevalis/kinevalis/issues',
  },
} as const;

export type FaqCategory = 'Tutte' | 'Generale' | 'Codici e Sync' | 'Privacy e Sicurezza' | 'Installazione';

export interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'Tutte'>;
  question: string;
  answer: string[];
  keywords: string[];
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'gratuita',
    category: 'Generale',
    question: 'Kinevalis è davvero gratuita?',
    answer: [
      'Sì. Kinevalis v1.0.0 è disponibile gratuitamente sia per gli Operatori (preparatori atletici, chinesiologi, coach e professionisti della nutrizione) sia per i loro Clienti.',
      'Tutti gli strumenti metodologici — valutazioni antropometriche e plicometriche standardizzate ISAK, stima del dispendio energetico su standard LARN con metodo fattoriale 24h, programmazione dell’allenamento con foto guida, diario alimentare sereno e Daily Wellness — sono accessibili senza abbonamenti bloccanti o limiti artificiali.',
    ],
    keywords: ['gratis', 'prezzo', 'costo', 'abbonamento', 'licenza', 'free'],
  },
  {
    id: 'codici-kvo-kvc',
    category: 'Codici e Sync',
    question: 'Qual è la differenza tra Codice Operatore (KVO) e Codice Cliente (KVC)?',
    answer: [
      'Il Codice Operatore (prefisso KVO, ad esempio KVO-8421) identifica la console riservata al professionista: permette di gestire l’anagrafica assistiti, registrare pliche e circonferenze secondo protocollo ISAK, calcolare i fabbisogni energetici LARN/24h e strutturare le schede di allenamento.',
      'Il Codice Cliente (prefisso KVC, ad esempio KVC-3194) è generato in modo univoco dall’Operatore per ogni singolo assistito e dà accesso esclusivamente all’area personale del cliente: diario alimentare qualitativo, schede allenamento con guida visiva e check-in Daily Wellness.',
    ],
    keywords: ['kvo', 'kvc', 'codice', 'operatore', 'cliente', 'ruolo', 'accesso'],
  },
  {
    id: 'sincronizzazione',
    category: 'Codici e Sync',
    question: "Come si collegano e sincronizzano il PC dell'Operatore e lo smartphone del Cliente?",
    answer: [
      'Quando l’Operatore crea una scheda anagrafica dal proprio computer o tablet, Kinevalis genera automaticamente un codice profilo univoco KVC associato a quel percorso.',
      'Il Cliente apre Kinevalis sul proprio smartphone (Android o iPhone), inserisce il codice KVC ricevuto e, se lo desidera, imposta un PIN locale. Da quel momento schede di allenamento, indicazioni nutrizionali, pesate e log Daily Wellness si sincronizzano in tempo reale tramite cloud tra i due dispositivi.',
    ],
    keywords: ['sync', 'sincronizzazione', 'cloud', 'pc', 'smartphone', 'collegamento', 'dispositivi'],
  },
  {
    id: 'privacy-pin',
    category: 'Privacy e Sicurezza',
    question: 'Come vengono protetti i dati e come funziona il PIN opzionale a 4 cifre?',
    answer: [
      'I dati antropometrici, le note anamnestiche e il diario alimentare vengono sincronizzati su infrastruttura cloud protetta e restano rigorosamente isolati tra i singoli profili KVC: nessun cliente può visualizzare i dati di altri utenti né i calcoli tecnici riservati all’Operatore.',
      'Sul dispositivo del Cliente è inoltre disponibile un blocco locale opzionale con PIN a 4 cifre che protegge l’accesso all’app da sguardi indiscreti in palestra o su dispositivi condivisi. Il PIN può essere attivato, modificato o ripristinato in qualsiasi momento mediante verifica del codice KVC.',
    ],
    keywords: ['pin', 'privacy', 'sicurezza', 'protezione', 'dati', 'cloud', '4 cifre'],
  },
  {
    id: 'avviso-apk',
    category: 'Installazione',
    question: "Perché durante l'installazione dell'APK Android compare un avviso di sicurezza?",
    answer: [
      'Android mostra automaticamente una notifica informativa standard ogni volta che si installa un file .apk scaricato direttamente dal web anziché dal Google Play Store. Non segnala un’anomalia dell’app, ma una verifica di routine del sistema operativo.',
      'Per la massima sicurezza, scarica Kinevalis.apk esclusivamente da questa pagina ufficiale e confronta, se lo desideri, l’impronta crittografica SHA-256 pubblicata nella sezione Download — oppure utilizza la Web App installabile (PWA) consigliata.',
    ],
    keywords: ['apk', 'android', 'avviso', 'sicurezza', 'play protect', 'fonte sconosciuta', 'installazione'],
  },
  {
    id: 'aggiornamenti',
    category: 'Installazione',
    question: "Come si aggiorna l'app quando esce una nuova versione?",
    answer: [
      'Sulla Web App installata (iPhone / iPad, Android PWA e Desktop) gli aggiornamenti vengono applicati automaticamente all’apertura successiva dell’applicazione, mantenendo intatti tutti i dati sincronizzati in cloud.',
      'Per chi sceglie il pacchetto APK standalone su Android, la nuova versione può essere installata direttamente sopra quella esistente senza perdere impostazioni locali né cronologia.',
    ],
    keywords: ['aggiornamento', 'update', 'versione', 'nuova', 'ios', 'android', 'pwa'],
  },
];

export const MUSCLE_GROUPS = [
  'Quadricipiti',
  'Femorali',
  'Glutei',
  'Dorsali',
  'Pettorali',
  'Deltoidi',
  'Bicipiti',
  'Tricipiti',
  'Core e Addome',
  'Polpacci',
  'Full Body / Mobilità',
] as const;

export const EQUIPMENT_OPTIONS = [
  'Bilanciere',
  'Manubri',
  'Kettlebell',
  'Cavi / Ercolina',
  'Macchina isotonica',
  'Corpo libero',
  'Elastici / Bande',
  'Sbarra / Parallele',
  'Panca / Rack',
] as const;
