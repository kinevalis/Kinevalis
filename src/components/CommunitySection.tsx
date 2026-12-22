import { useState, type FormEvent } from 'react';
import { Check, MessageSquare, Trash2, Bug } from 'lucide-react';
import { EQUIPMENT_OPTIONS, MUSCLE_GROUPS } from '../config/kinevalis';
import {
  createFeedbackSubmission,
  FEEDBACK_ROLES,
  readLocalFeedback,
  type CommunityFeedbackItem,
  type FeedbackRole,
} from '../services/feedbackStore';

interface CommunitySectionProps {
  onOpenFeedbackModal: () => void;
}

const FEEDBACK_PROCESS_STEPS = [
  {
    index: '01.',
    title: 'Registrazione diretta su cloud',
    description:
      'Ogni segnalazione tecnica o proposta di nuovo esercizio viene salvata istantaneamente nel registro ufficiale della piattaforma.',
  },
  {
    index: '02.',
    title: 'Analisi tecnica e metodologica',
    description:
      'Le richieste vengono esaminate verificando coerenza con i protocolli ISAK e LARN, usabilità quotidiana e stabilità su tutti i dispositivi.',
  },
  {
    index: '03.',
    title: 'Integrazione negli aggiornamenti',
    description:
      'Le correzioni e i nuovi esercizi approvati vengono distribuiti in modo trasparente nelle versioni successive di Kinevalis.',
  },
] as const;

export function CommunitySection({ onOpenFeedbackModal }: CommunitySectionProps) {
  const [exerciseName, setExerciseName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState<string>(MUSCLE_GROUPS[0]);
  const [equipment, setEquipment] = useState<string>(EQUIPMENT_OPTIONS[0]);
  const [role, setRole] = useState<FeedbackRole>('Operatore');
  const [contact, setContact] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [proposals, setProposals] = useState<CommunityFeedbackItem[]>(() =>
    readLocalFeedback()
      .filter((item) => item.category === 'Nuovo Esercizio')
      .slice(0, 6)
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = exerciseName.trim();

    if (cleanedName.length < 3) {
      setFormError('Inserisci un nome esercizio di almeno 3 caratteri.');
      setSubmittedNotice(null);
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const { item } = await createFeedbackSubmission({
        category: 'Nuovo Esercizio',
        role,
        title: cleanedName,
        description:
          notes.trim() ||
          `Proposta nuovo esercizio per il catalogo: ${cleanedName} (${muscleGroup}, ${equipment}).`,
        contact: contact.trim(),
        exerciseName: cleanedName,
        muscleGroup,
        equipment,
      });

      setProposals((prev) => [item, ...prev.filter((p) => p.id !== item.id)].slice(0, 6));
      setExerciseName('');
      setNotes('');
      setContact('');
      setSubmittedNotice(`Proposta “${cleanedName}” inviata e registrata nel catalogo Community.`);
    } catch {
      setFormError('Impossibile registrare la proposta in questo momento. Riprova.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDismissLocalProposal = (id: string) => {
    setProposals((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <section
      id="community"
      className="py-10 sm:py-20 border-t border-neutral-200/90 dark:border-[#202024]"
    >
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12">
        <div className="max-w-2xl mb-7 sm:mb-10">
          <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-2">
            Community · Miglioramento continuo
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111113] dark:text-white">
            Contribuisci all’evoluzione di Kinevalis.
          </h2>
          <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 mt-2.5 leading-relaxed">
            La piattaforma cresce insieme all’esperienza pratica di professionisti e assistiti.
            Invia una segnalazione tecnica, proponi miglioramenti funzionali o suggerisci nuovi
            esercizi da integrare nel catalogo ufficiale.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Column: Integrated Feedback & Transparent Workflow (No Telegram / Discord) */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Report Bug / Suggest Feature Action Card */}
            <button
              type="button"
              onClick={onOpenFeedbackModal}
              className="group text-left rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-6 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors duration-150 flex flex-col justify-between gap-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <div>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className="inline-flex items-center gap-2 text-xs font-mono text-[#1D4ED8] dark:text-[#60A5FA]">
                    <Bug className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Segnalazioni e Proposte</span>
                  </span>
                  <MessageSquare
                    className="w-4 h-4 shrink-0 text-neutral-400 group-hover:text-[#111113] dark:group-hover:text-white transition-colors"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-lg font-semibold text-[#111113] dark:text-white">
                  Segnala un problema o proponi una funzionalità
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                  Hai riscontrato un’anomalia su Android, iOS o Desktop oppure vuoi suggerire un
                  perfezionamento per il tuo flusso di lavoro? Compila il modulo integrato per
                  inviare una segnalazione strutturata.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                <span>Apri modulo segnalazione</span>
                <span aria-hidden="true">→</span>
              </span>
            </button>

            {/* Transparent Processing Workflow Panel */}
            <div className="rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-6 flex-1 flex flex-col justify-between">
              <div>
                <p className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                  Canale diretto · Senza account esterni
                </p>
                <h3 className="text-base font-semibold text-[#111113] dark:text-white pb-4 border-b border-neutral-200 dark:border-[#222226]">
                  Come vengono gestiti i tuoi feedback
                </h3>
                <ol className="divide-y divide-neutral-200/80 dark:divide-[#222226] mt-1">
                  {FEEDBACK_PROCESS_STEPS.map((step) => (
                    <li key={step.index} className="py-3.5 last:pb-0">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono tabular-nums text-xs font-medium text-[#047857] dark:text-[#34D399] shrink-0">
                          {step.index}
                        </span>
                        <div>
                          <h4 className="text-sm font-medium text-[#111113] dark:text-white">
                            {step.title}
                          </h4>
                          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 leading-relaxed">
                            {step.description}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>

          {/* Right Column: Integrated "Proponi un nuovo esercizio per il catalogo" Form (Firestore community_feedback) */}
          <div className="lg:col-span-7 rounded-xl border border-neutral-200 dark:border-[#242428] bg-white dark:bg-[#111113] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="pb-5 border-b border-neutral-200 dark:border-[#222226]">
                <p className="font-mono tabular-nums text-xs text-[#047857] dark:text-[#34D399] mb-1">
                  Catalogo esercizi Kinevalis
                </p>
                <h3 className="text-xl font-semibold text-[#111113] dark:text-white">
                  Proponi un nuovo esercizio per il catalogo
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">
                  Manca una variante tecnica che utilizzi nelle tue programmazioni? Segnalala qui
                  per includerla nei prossimi aggiornamenti del catalogo con foto guida.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="exercise-name"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    Nome esercizio *
                  </label>
                  <input
                    id="exercise-name"
                    type="text"
                    required
                    value={exerciseName}
                    onChange={(e) => {
                      setExerciseName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Es. Bulgarian Split Squat con manubri"
                    className="w-full h-11 px-3.5 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="muscle-group"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Gruppo muscolare *
                    </label>
                    <select
                      id="muscle-group"
                      value={muscleGroup}
                      onChange={(e) => setMuscleGroup(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors"
                    >
                      {MUSCLE_GROUPS.map((group) => (
                        <option key={group} value={group}>
                          {group}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="equipment-select"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Attrezzo *
                    </label>
                    <select
                      id="equipment-select"
                      value={equipment}
                      onChange={(e) => setEquipment(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors"
                    >
                      {EQUIPMENT_OPTIONS.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="exercise-role"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Il tuo ruolo
                    </label>
                    <select
                      id="exercise-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as FeedbackRole)}
                      className="w-full h-11 px-3.5 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors"
                    >
                      {FEEDBACK_ROLES.map((itemRole) => (
                        <option key={itemRole} value={itemRole}>
                          {itemRole}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="exercise-contact"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      Codice KVO/KVC o contatto (opzionale)
                    </label>
                    <input
                      id="exercise-contact"
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="Es. KVO-8421 o email"
                      className="w-full h-11 px-3.5 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="exercise-notes"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                  >
                    Note esecutive (opzionale)
                  </label>
                  <input
                    id="exercise-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Es. Focus su inclinazione del busto e controllo eccentrico"
                    className="w-full h-11 px-3.5 rounded-lg border border-neutral-200 dark:border-[#26262B] bg-[#F5F5F7] dark:bg-[#08080A] text-sm text-[#111113] dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition-colors"
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                    {formError}
                  </p>
                )}

                {submittedNotice && (
                  <p
                    role="status"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#047857] dark:text-[#34D399]"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{submittedNotice}</span>
                  </p>
                )}

                <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg text-sm font-medium bg-[#111113] dark:bg-white text-white dark:text-[#000000] hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-60 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  >
                    <span>{submitting ? 'Invio in corso...' : 'Invia proposta'}</span>
                  </button>
                  <span className="font-mono tabular-nums text-xs text-neutral-500 dark:text-neutral-400">
                    {proposals.length}{' '}
                    {proposals.length === 1 ? 'proposta recente' : 'proposte recenti'}
                  </span>
                </div>
              </form>
            </div>

            {/* Saved Local Submissions List */}
            {proposals.length > 0 && (
              <div className="mt-6 pt-5 border-t border-neutral-200 dark:border-[#222226]">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2.5">
                  Le tue proposte recenti
                </p>
                <ul className="divide-y divide-neutral-200/80 dark:divide-[#222226]">
                  {proposals.map((item) => {
                    const displayDate = new Date(item.createdAt).toLocaleDateString('it-IT', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    });
                    return (
                      <li
                        key={item.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#111113] dark:text-white truncate">
                            {item.exerciseName || item.title}
                          </p>
                          <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                            {item.muscleGroup} · {item.equipment} · {displayDate}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDismissLocalProposal(item.id)}
                          aria-label={`Nascondi proposta ${item.exerciseName || item.title}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-red-600 dark:hover:text-red-400 transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
