export const KINEVALIS_CONFIG = {
  version: 'v1.0.0',
  releaseDate: 'Dicembre 2026',
  licenseLabel: 'Gratuita',
  webAppPath: '/app',
  webAppUrl: '/app',
  releasesBaseUrl: 'https://github.com/kinevalis/kinevalis/releases/tag/v1.0.0',
  android: {
    fileName: 'Kinevalis-v1.0.0-universal.apk',
    downloadUrl:
      'https://github.com/kinevalis/kinevalis/releases/download/v1.0.0/Kinevalis-v1.0.0-universal.apk',
    size: '28,4 MB',
    arch: 'arm64-v8a / universal',
    minOs: 'Android 8.0+',
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  },
  desktop: {
    windowsFileName: 'Kinevalis-Setup-1.0.0-x64.exe',
    windowsUrl:
      'https://github.com/kinevalis/kinevalis/releases/download/v1.0.0/Kinevalis-Setup-1.0.0-x64.exe',
    windowsMeta: 'Windows 10/11 · x64 · 64,2 MB',
    macosFileName: 'Kinevalis-1.0.0-universal.dmg',
    macosUrl:
      'https://github.com/kinevalis/kinevalis/releases/download/v1.0.0/Kinevalis-1.0.0-universal.dmg',
    macosMeta: 'macOS 12+ · Apple Silicon & Intel · 71,8 MB',
  },
  community: {
    telegramUrl: 'https://t.me/kinevalis_community',
    discordUrl: 'https://discord.gg/kinevalis',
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
      'Sì. Kinevalis v1.0.0 è distribuita gratuitamente sia per gli Operatori (preparatori atletici, chinesiologi, coach e professionisti della nutrizione) sia per i loro Clienti.',
      'Tutte le funzioni principali — antropometria ISAK, stima del dispendio energetico LARN/Fattoriale 24h, creazione schede con foto guida, diario alimentare non ansiogeno e Daily Wellness — sono accessibili senza abbonamenti bloccanti o limiti artificiali sul numero di misurazioni.',
    ],
    keywords: ['gratis', 'prezzo', 'costo', 'abbonamento', 'licenza', 'free'],
  },
  {
    id: 'codici-kvo-kvc',
    category: 'Codici e Sync',
    question: 'Qual è la differenza tra Codice Operatore (KVO) e Codice Cliente (KVC)?',
    answer: [
      'Il Codice Operatore (prefisso KVO, ad esempio KVO-8421) sblocca la console professionale dedicata al coach: consente di gestire l’anagrafica clienti, registrare pliche e circonferenze ISAK, calcolare i target energetici e compilare i programmi di allenamento.',
      'Il Codice Cliente (prefisso KVC, ad esempio KVC-3194) è generato dall’Operatore per ogni singolo assistito e apre esclusivamente l’area personale del cliente: diario alimentare qualitativo, schede allenamento con guida visiva e check-in Daily Wellness.',
    ],
    keywords: ['kvo', 'kvc', 'codice', 'operatore', 'cliente', 'ruolo', 'accesso'],
  },
  {
    id: 'sincronizzazione',
    category: 'Codici e Sync',
    question: "Come si collegano e sincronizzano il PC dell'Operatore e lo smartphone del Cliente?",
    answer: [
      'Quando l’Operatore crea una nuova scheda anagrafica dal proprio PC o tablet, Kinevalis genera automaticamente un codice univoco KVC associato a quel profilo.',
      'Il Cliente apre Kinevalis sul proprio smartphone (Android o iPhone), inserisce il codice KVC ricevuto e imposta il proprio PIN. Da quel momento le schede allenamento, le indicazioni alimentari e i log del Daily Wellness si sincronizzano in modo bidirezionale e automatico tra i dispositivi.',
    ],
    keywords: ['sync', 'sincronizzazione', 'pc', 'smartphone', 'collegamento', 'dispositivi'],
  },
  {
    id: 'privacy-pin',
    category: 'Privacy e Sicurezza',
    question: 'I dati e le misurazioni dei clienti sono protetti? Come funziona il PIN a 4 cifre?',
    answer: [
      'I dati antropometrici, le note anamnestiche e il diario alimentare vengono scambiati su canale cifrato e restano separati tra i singoli profili KVC: nessun cliente può accedere ai dati di altri utenti né ai calcoli tecnici interni riservati all’Operatore.',
      'Sul dispositivo del Cliente è inoltre integrato un blocco locale con PIN a 4 cifre che protegge l’apertura dell’app da sguardi indiscreti in palestra o su dispositivi condivisi. Il PIN può essere modificato o ripristinato in qualsiasi momento tramite verifica del codice KVC.',
    ],
    keywords: ['pin', 'privacy', 'sicurezza', 'protezione', 'dati', 'cifratura', '4 cifre'],
  },
  {
    id: 'avviso-apk',
    category: 'Installazione',
    question: "Perché durante l'installazione dell'APK Android compare un avviso di sicurezza?",
    answer: [
      'Android mostra automaticamente un messaggio informativo ogni volta che si installa un file .apk scaricato direttamente dal web (GitHub Releases) invece che tramite Google Play Store. Non indica un problema con l’app, ma è una misura standard del sistema operativo.',
      'Per proseguire in sicurezza verifica sempre di scaricare Kinevalis.apk esclusivamente da questa pagina ufficiale o dal repository GitHub Releases di Kinevalis, confrontando se desideri l’impronta SHA-256 pubblicata nella sezione Download.',
    ],
    keywords: ['apk', 'android', 'avviso', 'sicurezza', 'play protect', 'fonte sconosciuta', 'installazione'],
  },
  {
    id: 'aggiornamenti',
    category: 'Installazione',
    question: "Come si aggiorna l'app quando esce una nuova versione?",
    answer: [
      'Su iPhone / iPad (iOS) e su Web App Desktop gli aggiornamenti vengono applicati automaticamente all’apertura successiva dell’app, senza dover scaricare o reinstallare nulla.',
      'Su Android, quando è disponibile una nuova release, Kinevalis mostra una notifica discreta all’interno dell’app con il collegamento diretto al nuovo file APK: ti basterà scaricarlo e installarlo sopra la versione esistente senza perdere alcun dato o impostazione locale.',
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
