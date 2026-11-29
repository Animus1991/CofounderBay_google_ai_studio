import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bot, Check, ChevronRight, Copy, Maximize2, MessageSquare, Send, Square, SquarePen, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { SendEmailModal } from './SendEmailModal';
import { useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import CoverImage from './ui/CoverImage';
import { Both } from '../lib/both';
import { bothText, labelOf } from '../lib/labels';
import { useLanguage, useT } from '../lib/language';
import { appendAssistant, clearAssistant, keys, readAssistant, readAssistantFeedback, updateAssistantTurn, writeAssistant, writeAssistantFeedback, type AssistantFeedbackReason, type AssistantTurn } from '../lib/localLists';
import { useStored } from '../lib/useStored';
import { AIService, MOCK_AGENTS } from '../services/aiService';
import { ASSISTANT_PAGES, assistantContextBlock, pageContext, runAssistant, SLASH_COMMANDS, type AssistantFollowUp, type AssistantLink, type AssistantProposal, type AssistantResult } from '../services/assistantOps';
import { respond, type EngineOrigin } from '../ai/engine';
import { filterSlash, startersFor } from '../lib/assistantStarters';
import { viewerFromAuth } from '../lib/viewer';
import { directoryPeople } from '../lib/peopleSource';
import { useAuth } from '../App';
import { useToast } from '../context/ToastContext';
import { recordAiAction } from '../lib/aiLedger';
import { onPageControlsChange, readPageControls } from '../lib/pageControls';
import { useUIStore } from '../stores/useUIStore';
import { onAssistantRequest } from '../lib/assistantBus';

type Bubble = AssistantTurn & {
  links?: AssistantLink[];
  followUps?: AssistantFollowUp[];
  /** In-memory only — never written into the persisted transcript. */
  proposal?: AssistantProposal;
  resolved?: 'confirmed' | 'cancelled' | 'undone';
  /** Epoch ms until which the inline Undo button shows under a confirmed card. */
  undoUntil?: number;
  /** How the reply was produced: the studio router, the model choosing an action, the model answering, or neither. */
  origin?: EngineOrigin;
  /** Proposals that came from one turn share this id, so they can be confirmed together. */
  batchId?: string;
};

const newId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

/**
 * The studio assistant.
 *
 * `floating` is the panel that opens from the corner button on every page;
 * `page` renders the same conversation inline on the full-page AI Studio
 * (`/assistant`). Both read and write one persisted transcript, so a
 * conversation started in the corner continues on the page and back.
 */
export default function ChatWidget({ variant = 'floating' }: { variant?: 'floating' | 'page' }) {
  const isPage = variant === 'page';
  const navigate = useNavigate();
  const location = useLocation();
  const onMessagesPage = /^\/messages(?:\/|$)/.test(location.pathname);
  const { profile, user, isDemoMode } = useAuth();
  const { mode } = useLanguage();
  const t = useT();
  const toast = useToast();
  const ledger = (msg: Bubble, status: 'applied' | 'undone' | 'cancelled' | 'failed') => {
    if (!msg.proposal) return;
    recordAiAction({
      tool: msg.tool || 'unknown',
      summary: mode === 'el' ? msg.proposal.summary.el : msg.proposal.summary.en,
      status,
      reversal: msg.proposal.reversal,
      source: msg.origin === 'model-tool' ? 'model' : 'router',
      path: typeof window !== 'undefined' ? window.location.pathname : null,
    });
  };
  const [isOpen, setIsOpen] = useState(isPage);
  const [tab, setTab] = useState<'studio' | 'agents'>('studio');
  const [agentId, setAgentId] = useState<string | null>(null);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  /** The model's answer while it is being written (streaming); null otherwise. */
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [stopped, setStopped] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pageOpen, setPageOpen] = useState(false);
  const storedTurns = useStored(readAssistant, [keys.assistant]);
  const [turns, setTurns] = useState<Bubble[]>(() => readAssistant());
  const [agentTurns, setAgentTurns] = useState<Bubble[]>([]);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);
  const [pinnedContext, setPinnedContext] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const runRef = useRef<(raw: string) => Promise<void>>(async () => undefined);
  const stopRef = useRef(false);
  const polishingRef = useRef<string | null>(null);
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const turnsRef = useRef<Bubble[]>(turns);
  const undoingRef = useRef<Set<string>>(new Set());

  useEffect(() => { turnsRef.current = turns; }, [turns]);

  // The persisted transcript is the source of truth across tabs, accounts and
  // the two variants. In-memory proposal / undo fields ride along by matching
  // turn ids — which is why every turn is written with the id it shows under.
  useEffect(() => {
    setTurns((prev) => {
      const overlay = new Map(prev.map((bubble) => [bubble.id, bubble]));
      return storedTurns.map((turn) => {
        const extra = overlay.get(turn.id);
        if (!extra) return turn;
        return {
          ...turn,
          proposal: extra.proposal,
          resolved: extra.resolved,
          undoUntil: extra.undoUntil,
          origin: extra.origin ?? turn.origin,
          interpretedAs: extra.interpretedAs ?? turn.interpretedAs,
          links: extra.links ?? turn.links,
          followUps: extra.followUps ?? turn.followUps,
          batchId: extra.batchId,
        };
      });
    });
  }, [storedTurns]);

  const visibleTurns = tab === 'studio' ? turns : agentTurns;
  const agent = MOCK_AGENTS.find((item) => item.id === agentId);
  const page = useMemo(() => pageContext(location.pathname), [location.pathname]);
  const pageControls = useSyncExternalStore(onPageControlsChange, readPageControls);
  const pageStarters = useMemo(() => startersFor(location.pathname, profile?.role ?? profile?.roles?.[0]), [location.pathname, profile]);
  const feedback = useStored(readAssistantFeedback, [keys.assistantFeedback]);
  const feedbackMap = useMemo(() => new Map(feedback.map((item) => [item.turnId, item])), [feedback]);
  const visible = isPage || isOpen;

  // Close the floating assistant with Escape when no command/mention popup is open.
  useEffect(() => {
    if (isPage || !isOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !emailDraft) {
        setIsOpen(false);
        setPageOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPage, isOpen, emailDraft]);

  const rate = (turnId: string, value: 'up' | 'down' | null, reason?: AssistantFeedbackReason) => {
    writeAssistantFeedback(turnId, value, reason);
    if (value && user && !isDemoMode) {
      void import('../firebase').then(async ({ db }) => {
        const { collection, addDoc } = await import('firebase/firestore');
        await addDoc(collection(db, 'aiUsage'), { userId: user.uid, kind: 'feedback', value, ...(reason ? { reason } : {}), at: new Date().toISOString() });
      }).catch(() => undefined);
    }
  };
  const slashHits = filterSlash(
    [
      { cmd: '/new', en: 'Start a new conversation', el: 'Ξεκίνα νέα συνομιλία' },
      { cmd: '/clear', en: 'Start a new conversation', el: 'Ξεκίνα νέα συνομιλία' },
      { cmd: '/compact', en: 'Keep the last few turns', el: 'Κράτα τις τελευταίες στροφές' },
      ...SLASH_COMMANDS,
    ],
    inputText,
  );
  const atQuery = inputText.startsWith('@') && !inputText.includes(' ') ? inputText.slice(1).toLowerCase() : null;
  const atHits = atQuery === null
    ? []
    : directoryPeople().filter((person) => !atQuery || person.fullName.toLowerCase().includes(atQuery)).slice(0, 6);

  useEffect(() => onAssistantRequest((detail) => {
    setIsOpen(true);
    if (detail.agentId) {
      setTab('agents');
      setAgentId(detail.agentId);
      setAgentTurns([]);
    } else {
      setTab('studio');
      setAgentId(null);
    }
    if (detail.context?.trim()) setPinnedContext(detail.context.trim());
    if (detail.prompt?.trim()) setQueuedPrompt(detail.prompt.trim());
    else window.setTimeout(() => inputRef.current?.focus(), 50);
  }), []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [visibleTurns, isTyping, isOpen, streamingText]);

  const speak = (result: AssistantResult): string => (mode === 'el' ? result.el : result.en);

  /** Appends a turn to the shared transcript *under the id the bubble uses*, so its proposal and undo stay attached. */
  const pushStudio = (bubble: Bubble) => {
    appendAssistant({ id: bubble.id, at: bubble.at, role: bubble.role, text: bubble.text, href: bubble.href, tool: bubble.tool, sources: bubble.sources, links: bubble.links, followUps: bubble.followUps, origin: bubble.origin, interpretedAs: bubble.interpretedAs });
    setTurns((prev) => [...prev, bubble].slice(-80));
  };

  const resetStudio = () => {
    stopRef.current = true;
    abortRef.current?.abort();
    setIsTyping(false);
    setStopped(false);
    setPageOpen(false);
    clearAssistant();
    setTurns([]);
    setInputText('');
    setPinnedContext(null);
  };

  const stop = () => {
    stopRef.current = true;
    abortRef.current?.abort();
    setIsTyping(false);
    setStopped(true);
  };

  const pinPerson = (name: string) => {
    setPinnedContext(name);
    setInputText('');
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      toast.info(t('Copy this reply from the bubble', 'Αντίγραψε την απάντηση από τη φούσκα'));
    }
  };

  /** The Gemini "polish" step: rewords a router result without changing a fact. */
  const polishReply = async (replyId: string, payload: string, result: AssistantResult) => {
    if (AIService.coolingDown) return;
    polishingRef.current = replyId;
    setIsTyping(true);
    try {
      const polished = await Promise.race([
        AIService.chat(
          `The founder said: ${payload}\nYou already ran the tool "${result.tool}". Restate this result in ${mode === 'el' ? 'Greek' : 'English'} only. Do not invent people, scores, or amounts that are not in the result.\nResult:\n${mode === 'el' ? result.el : result.en}`,
          `On page ${page.en} (${page.href}).\n${assistantContextBlock(viewerFromAuth(profile))}`,
        ),
        new Promise<{ text: string }>((_, reject) => { window.setTimeout(() => reject(new Error('timeout')), 4500); }),
      ]);
      if (stopRef.current || polishingRef.current !== replyId) return;
      if (polished.text?.trim()) {
        const text = polished.text.trim();
        setTurns((prev) => prev.map((item) => (item.id === replyId ? { ...item, text } : item)));
        updateAssistantTurn(replyId, { text });
      }
    } catch {
      /* the deterministic answer stays */
    } finally {
      if (polishingRef.current === replyId) {
        polishingRef.current = null;
        setIsTyping(false);
      }
    }
  };

  const cancelProposal = (msg: Bubble) => {
    const text = t('Cancelled — nothing changed.', 'Ακυρώθηκε — τίποτα δεν άλλαξε.');
    setTurns((prev) => prev.map((item) => (item.id === msg.id
      ? { ...item, text, resolved: 'cancelled' as const }
      : item)));
    updateAssistantTurn(msg.id, { text });
    ledger(msg, 'cancelled');
  };

  const undoProposal = async (id: string) => {
    const msg = turnsRef.current.find((item) => item.id === id);
    if (!msg?.proposal?.undo || msg.resolved !== 'confirmed' || undoingRef.current.has(id)) return;
    // Mark undone synchronously — a second click from the toast or the inline
    // button before the async undo settles must not run the write twice.
    undoingRef.current.add(id);
    setIsTyping(true);
    setTurns((prev) => prev.map((item) => (item.id === id ? { ...item, resolved: 'undone' as const, undoUntil: 0 } : item)));
    try {
      await msg.proposal.undo();
    } catch {
      undoingRef.current.delete(id);
      setTurns((prev) => prev.map((item) => (item.id === id ? { ...item, resolved: 'confirmed' as const } : item)));
      toast.error(t('That did not go through', 'Δεν ολοκληρώθηκε'), t('Nothing changed.', 'Τίποτα δεν άλλαξε.'));
      setIsTyping(false);
      return;
    }
    setIsTyping(false);
    ledger(msg, 'undone');
    const undoneText = `${(mode === 'el' ? msg.proposal.summary.el : msg.proposal.summary.en).replace(/[;?]\s*$/, '')} — ${t('undone, nothing from this change remains.', 'αναιρέθηκε, δεν έμεινε τίποτα από αυτή την αλλαγή.')}`;
    setTurns((prev) => prev.map((item) => (item.id === id ? { ...item, text: undoneText } : item)));
    updateAssistantTurn(id, { text: undoneText });
    pushStudio({ id: newId('a-undone'), role: 'assistant', text: t('Undone.', 'Αναιρέθηκε.'), at: new Date().toISOString() });
  };

  const confirmProposal = async (msg: Bubble, options: { quiet?: boolean } = {}): Promise<boolean> => {
    const proposal = msg.proposal;
    if (!proposal || msg.resolved) return false;
    setIsTyping(true);
    let final: AssistantResult;
    try {
      final = await proposal.apply();
    } catch {
      const text = t('That did not go through — nothing changed.', 'Δεν ολοκληρώθηκε — τίποτα δεν άλλαξε.');
      setTurns((prev) => prev.map((item) => (item.id === msg.id ? { ...item, text, resolved: 'cancelled' as const } : item)));
      updateAssistantTurn(msg.id, { text });
      toast.error(t('That did not go through', 'Δεν ολοκληρώθηκε'), t('Nothing changed.', 'Τίποτα δεν άλλαξε.'));
      setIsTyping(false);
      ledger(msg, 'failed');
      return false;
    }
    setIsTyping(false);
    ledger(msg, 'applied');
    const text = speak(final);
    setTurns((prev) => prev.map((item) => (item.id === msg.id
      ? {
          ...item,
          text,
          href: final.href,
          links: final.links,
          followUps: final.followUps,
          sources: final.sources,
          resolved: 'confirmed' as const,
          undoUntil: proposal.undo ? Date.now() + 60_000 : 0,
        }
      : item)));
    updateAssistantTurn(msg.id, { text, href: final.href, links: final.links, followUps: final.followUps, sources: final.sources, tool: final.tool });
    if (options.quiet) return true;
    if (proposal.undo) {
      toast.toast({
        type: 'success',
        title: t('Done', 'Έγινε'),
        description: mode === 'el' ? proposal.summary.el : proposal.summary.en,
        duration: 8000,
        action: { label: t('Undo', 'Αναίρεση'), run: () => { void undoProposal(msg.id); } },
      });
      window.setTimeout(() => setTurns((prev) => prev.map((item) => (item.id === msg.id ? { ...item, undoUntil: 0 } : item))), 60_000);
    }
    // Batch steps are worded already and must not be restated against the whole multi-change message.
    if (msg.batchId) return true;
    const index = turnsRef.current.findIndex((item) => item.id === msg.id);
    const userSaid = turnsRef.current.slice(0, index).reverse().find((item) => item.role === 'user')?.text ?? '';
    void polishReply(msg.id, userSaid, final);
    return true;
  };

  /** The pending proposals of one message, in the order they were proposed. */
  const pendingInBatch = (batchId: string) => turnsRef.current.filter((item) => item.batchId === batchId && item.proposal && !item.resolved);

  /** Applies every pending proposal of one message, in order, with one toast and one Undo for all. */
  const confirmAll = async (batchId: string) => {
    const pending = pendingInBatch(batchId);
    const applied: Bubble[] = [];
    for (const item of pending) {
      const fresh = turnsRef.current.find((turn) => turn.id === item.id) ?? item;
      if (await confirmProposal(fresh, { quiet: true })) applied.push(fresh);
      else break;
    }
    if (applied.length === 0) return;
    const reversible = applied.filter((item) => item.proposal?.undo);
    toast.toast({
      type: applied.length === pending.length ? 'success' : 'warning',
      title: applied.length === pending.length
        ? t(`${applied.length} changes made`, `${applied.length} αλλαγές έγιναν`)
        : t(`${applied.length} of ${pending.length} changes made — the rest did not go through`, `${applied.length} από ${pending.length} αλλαγές έγιναν — οι υπόλοιπες όχι`),
      duration: 8000,
      action: reversible.length
        ? { label: t('Undo all', 'Αναίρεση όλων'), run: () => { void (async () => { for (const item of [...reversible].reverse()) await undoProposal(item.id); })(); } }
        : undefined,
    });
  };

  const cancelAll = (batchId: string) => {
    for (const item of pendingInBatch(batchId)) cancelProposal(item);
  };

  const run = async (raw: string) => {
    const text = raw.trim();
    // A pending polish never blocks a new request — the deterministic reply simply stays.
    if (text && polishingRef.current) {
      polishingRef.current = null;
      setIsTyping(false);
    } else if (!text || isTyping) return;
    setInputText('');
    setStopped(false);
    setPageOpen(false);
    if (/^\/(clear|new)\b/i.test(text)) {
      resetStudio();
      return;
    }
    if (/^\/compact\b/i.test(text)) {
      const next = turnsRef.current.slice(-8);
      writeAssistant(next);
      setTurns(next);
      return;
    }
    const payload = pinnedContext ? `${pinnedContext}: ${text}` : text;
    stopRef.current = false;

    if (tab === 'agents' && agent) {
      const userBubble: Bubble = { id: newId('u'), role: 'user', text: payload, at: new Date().toISOString() };
      setAgentTurns((prev) => [...prev, userBubble]);
      setIsTyping(true);
      const viewer = viewerFromAuth(profile);
      const isDirectOp = text.startsWith('/') || /^(?:set|update|change|write|fill|open|show|ορισε|όρισε|αλλαξε|άλλαξε|γραψε|γράψε|συμπληρωσε|συμπλήρωσε|ανοιξε|άνοιξε)\b/i.test(text);
      const directResult = isDirectOp ? runAssistant(payload, viewer, { propose: false }) : null;
      try {
        const opSummary = directResult ? `\nExecuted studio action (${directResult.tool}): ${speak(directResult)}` : '';
        const context = `${agent.role}. On ${page.en}. ${assistantContextBlock(viewer)}${opSummary}`;
        const response = await AIService.chat(payload, context);
        if (stopRef.current) {
          setAgentTurns((prev) => [...prev, { id: newId('stop'), role: 'assistant', text: t('Stopped', 'Διακόπηκε'), at: new Date().toISOString() }]);
          return;
        }
        setAgentTurns((prev) => [
          ...prev,
          {
            id: newId('a'),
            role: 'assistant',
            text: response.text?.trim() || (directResult ? speak(directResult) : '…'),
            href: directResult?.href,
            links: directResult?.links,
            followUps: directResult?.followUps,
            tool: directResult?.tool,
            origin: 'model-answer',
            at: new Date().toISOString(),
          },
        ]);
      } catch {
        if (stopRef.current) {
          setAgentTurns((prev) => [...prev, { id: newId('stop'), role: 'assistant', text: t('Stopped', 'Διακόπηκε'), at: new Date().toISOString() }]);
          return;
        }
        const fallback = directResult ?? runAssistant(payload, viewer);
        const note = fallback.fallback
          ? t('The specialist model is not reachable right now. Here is what the studio data says:\n', 'Το μοντέλο του ειδικού δεν είναι διαθέσιμο τώρα. Αυτό λένε τα δεδομένα του studio:\n')
          : '';
        setAgentTurns((prev) => [...prev, { id: newId('a'), role: 'assistant', text: `${note}${speak(fallback)}`, href: fallback.href, links: fallback.links, followUps: fallback.followUps, tool: fallback.tool, origin: 'router', at: new Date().toISOString() }]);
      } finally {
        setIsTyping(false);
      }
      return;
    }

    // A new message cancels every pending proposal — only the newest is actionable.
    const cancelledText = t('Cancelled — nothing changed.', 'Ακυρώθηκε — τίποτα δεν άλλαξε.');
    for (const item of turnsRef.current) {
      if (item.role === 'assistant' && item.proposal && !item.resolved) updateAssistantTurn(item.id, { text: cancelledText });
    }
    setTurns((prev) => prev.map((item) => (item.role === 'assistant' && item.proposal && !item.resolved
      ? { ...item, text: cancelledText, resolved: 'cancelled' as const }
      : item)));

    const history = turnsRef.current.slice(-6).map((item) => ({ role: item.role, text: item.text }));
    const userBubble: Bubble = { id: newId('u'), role: 'user', text: payload, at: new Date().toISOString() };
    pushStudio(userBubble);
    if (user && !isDemoMode) {
      void import('../firebase').then(async ({ db }) => {
        const { collection, addDoc } = await import('firebase/firestore');
        await addDoc(collection(db, 'aiUsage'), { userId: user.uid, kind: 'chat', at: new Date().toISOString() });
      }).catch(() => undefined);
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsTyping(true);
    let result: Awaited<ReturnType<typeof respond>>;
    try {
      result = await respond(payload, viewerFromAuth(profile), {
        lang: mode,
        page,
        history,
        suggestions: pageStarters,
        signal: controller.signal,
        // The model's answer appears as it is written.
        onText: (soFar) => { if (!stopRef.current) setStreamingText(soFar); },
      });
    } finally {
      setIsTyping(false);
      setStreamingText(null);
      if (abortRef.current === controller) abortRef.current = null;
    }
    if (stopRef.current) return;
    if (result.batch?.length) {
      // Several changes from one turn: one numbered card each, plus Confirm all.
      const batchId = newId('batch');
      const at = new Date().toISOString();
      const count = result.batch.length;
      pushStudio({ id: newId('a'), role: 'assistant', text: speak(result), tool: 'batch', origin: result.origin, batchId, at });
      result.batch.forEach((item, index) => {
        pushStudio({
          id: newId('a'),
          role: 'assistant',
          text: `${t('Step', 'Βήμα')} ${index + 1}/${count} · ${speak(item)}`,
          href: item.href,
          links: item.links,
          tool: item.tool,
          sources: item.sources,
          proposal: item.proposal,
          origin: item.origin,
          interpretedAs: item.interpretedAs?.label,
          batchId,
          at,
        });
      });
      return;
    }
    const replyId = newId('a');
    pushStudio({
      id: replyId,
      role: 'assistant',
      text: speak(result),
      href: result.href,
      links: result.links,
      followUps: result.followUps,
      tool: result.tool,
      sources: result.sources,
      proposal: result.proposal,
      origin: result.origin,
      interpretedAs: result.interpretedAs?.label,
      at: new Date().toISOString(),
    });
    if (result.tool === 'navigate' && result.href) navigate(result.href);
    // A proposal is a question — it stays verbatim until confirmed, no polish.
    // Model answers are already worded; only router results get the polish.
    if (result.proposal || result.origin !== 'router' || result.draft) return;
    void polishReply(replyId, payload, result);
  };

  runRef.current = run;

  useEffect(() => {
    if (!visible || !queuedPrompt) return;
    const text = queuedPrompt;
    setQueuedPrompt(null);
    void runRef.current(text);
  }, [visible, queuedPrompt]);

  const follow = (link: AssistantLink) => {
    navigate(link.href);
    if (!isPage) {
      setIsOpen(false);
      setPageOpen(false);
    }
  };

  const originBadge = (msg: Bubble) => {
    if (msg.origin === 'model-tool' && msg.interpretedAs) {
      return (
        <span className="studio-label" title={t('The AI model chose this studio action from your words', 'Το μοντέλο AI επέλεξε αυτή την ενέργεια από τα λόγια σου')}>
          {t('Understood as', 'Κατανοήθηκε ως')}: {bothText(msg.interpretedAs.en, msg.interpretedAs.el)}
        </span>
      );
    }
    if (msg.origin === 'model-answer') {
      return <span className="studio-label" title={t('Written by the AI model from your studio data — check facts that matter', 'Γραμμένο από το μοντέλο AI με βάση τα δεδομένα σου — έλεγξε ό,τι έχει σημασία')}>{t('AI answer', 'Απάντηση AI')}</span>;
    }
    if (msg.origin === 'unmatched') {
      return <span className="studio-label">{t('Not matched', 'Χωρίς αντιστοίχιση')}</span>;
    }
    return null;
  };

  const panel = (
    <>
      {emailDraft !== null && <SendEmailModal open onClose={() => setEmailDraft(null)} draft={emailDraft} />}
      <div className={cn('px-4 py-2.5 bg-stone-900 text-white flex items-center justify-between gap-2 shrink-0', isPage && 'rounded-t-lg')}>
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-sm font-semibold tracking-tight truncate">
            {agent ? bothText(agent.name, agent.nameEl ?? agent.name) : <Both en="Assistant" el="Βοηθός" />}
          </h3>
          {agent && (
            <span className="text-xs text-white/60 truncate hidden sm:inline">
              · {bothText(agent.role, agent.roleEl ?? agent.role)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button type="button" onClick={resetStudio} className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors" aria-label={t('New conversation', 'Νέα συνομιλία')} title={t('New conversation', 'Νέα συνομιλία')}>
            <SquarePen className="w-3.5 h-3.5" />
          </button>
          {!isPage && (
            <>
              <button
                type="button"
                onClick={() => { setIsOpen(false); setPageOpen(false); navigate('/assistant'); }}
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                aria-label={t('Open the full-page AI Studio', 'Άνοιγμα του AI Studio σε πλήρη σελίδα')}
                title={t('Open the full-page AI Studio', 'Άνοιγμα του AI Studio σε πλήρη σελίδα')}
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => { setIsOpen(false); setPageOpen(false); }} className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors" aria-label={t('Close', 'Κλείσιμο')}>
                <X className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {!agent && (
        <div className="px-3 pt-2.5 pb-1 bg-white shrink-0">
          <div className="p-0.5 rounded-lg bg-stone-100/85 flex gap-0.5" role="tablist" aria-label={t('Assistant mode', 'Λειτουργία βοηθού')}>
            {(['studio', 'agents'] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={tab === item}
                onClick={() => setTab(item)}
                className={cn(
                  'flex-1 py-1.5 rounded-md text-xs font-medium transition-all',
                  tab === item ? 'bg-white text-stone-900 font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-stone-500 hover:text-stone-800',
                )}
              >
                {item === 'studio' ? <Both en="Assistant" el="Βοηθός" /> : <Both en="Specialists" el="Ειδικοί" />}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-hidden flex flex-col bg-white">
        {tab === 'agents' && !agent ? (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            <p className="px-1 text-xs text-stone-500">
              <Both
                en="Deep advice using your studio context. Read-only — switch to Assistant for changes."
                el="Σε βάθος συμβουλές με βάση το στούντιό σου. Μόνο ανάγνωση — για αλλαγές επίλεξε Βοηθός."
              />
            </p>
            {MOCK_AGENTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { setAgentId(item.id); setAgentTurns([]); }}
                className="w-full p-3 bg-white rounded-xl shadow-[0_1px_2px_rgba(28,25,23,0.04)] hover:bg-stone-50 text-left flex items-start gap-3 transition-colors"
              >
                <CoverImage
                  src={item.avatar}
                  alt=""
                  className="w-9 h-9 rounded-lg shrink-0"
                  fallback={<span className="flex h-full w-full items-center justify-center bg-stone-900 text-base text-white">{item.icon}</span>}
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-stone-900">{bothText(item.name, item.nameEl ?? item.name)}</p>
                  <p className="text-xs text-stone-500 line-clamp-2">{bothText(item.description, item.descriptionEl ?? item.description)}</p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <>
            {agent && (
              <div className="p-3 bg-stone-50/70 flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => { setAgentId(null); setAgentTurns([]); }} className="p-1 hover:bg-stone-100 rounded-md" aria-label={t('Back', 'Πίσω')}>
                  <ChevronRight className="w-4 h-4 rotate-180" />
                </button>
                <span className="text-xs font-medium text-stone-900">{bothText(agent.name, agent.nameEl ?? agent.name)}</span>
              </div>
            )}
            <div ref={scrollRef} className={cn('flex-1 overflow-y-auto space-y-4', isPage ? 'p-4 sm:p-6' : 'px-3.5 py-3.5')} aria-live="polite">
              {visibleTurns.length === 0 && (
                <p className="text-xs text-stone-400 leading-relaxed px-0.5">
                  <Both
                    en={`On ${page.en}. Ask anything, or type / for shortcuts and @ for a person.`}
                    el={`Στο ${page.el}. Ρώτα ό,τι θέλεις, ή πάτα / για συντομεύσεις και @ για άτομο.`}
                  />
                </p>
              )}
              {visibleTurns.map((msg, index) => {
                const lastAssistant = msg.role === 'assistant' && visibleTurns.slice(index + 1).every((item) => item.role !== 'assistant');
                const currentFeedback = msg.role === 'assistant' ? feedbackMap.get(msg.id) : undefined;
                const isUp = currentFeedback?.value === 'up';
                const isDown = currentFeedback?.value === 'down';
                const DOWN_REASONS: { id: AssistantFeedbackReason; en: string; el: string }[] = [
                  { id: 'wrong_result', en: 'Wrong result', el: 'Λάθος αποτέλεσμα' },
                  { id: 'not_done', en: 'Action not done', el: 'Δεν έγινε η ενέργεια' },
                  { id: 'unclear', en: 'Unclear answer', el: 'Ασαφής απάντηση' },
                ];
                return (
                  <div key={msg.id} data-turn-role={msg.role} className={cn('flex flex-col gap-2', isPage ? 'max-w-[min(92%,44rem)]' : 'max-w-[92%]', msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start')}>
                    <div className={cn(
                      'px-3.5 py-2.5 leading-relaxed whitespace-pre-wrap break-words',
                      isPage ? 'text-sm' : 'text-xs',
                      msg.role === 'user'
                        ? 'bg-stone-900 text-white rounded-2xl rounded-br-sm'
                        : 'bg-stone-100/75 text-stone-800 rounded-2xl rounded-bl-sm',
                    )}>
                      {msg.text}
                    </div>
                    {msg.role === 'assistant' && (
                      <div className="flex flex-wrap items-center gap-1.5 px-0.5">
                        {originBadge(msg)}
                        {msg.tool === 'investor-email' && /^Subject:/i.test(msg.text) && (
                          <button type="button" data-testid="assistant-email-send" onClick={() => setEmailDraft(msg.text)} className="text-xs font-semibold text-stone-900 hover:underline inline-flex items-center gap-1 mr-1">
                            <Send className="w-3 h-3" />{t('Send…', 'Αποστολή…')}
                          </button>
                        )}
                        <button type="button" onClick={() => copyText(msg.id, msg.text)} className="inline-flex items-center p-1 rounded-md text-stone-400 hover:text-stone-800 hover:bg-stone-100 transition-colors" aria-label={t('Copy', 'Αντιγραφή')}>
                          {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => rate(msg.id, isUp ? null : 'up')}
                          aria-pressed={isUp}
                          className={cn(
                            'inline-flex items-center p-1 rounded-md transition-colors',
                            isUp ? 'text-emerald-600 bg-emerald-50' : 'text-stone-400 hover:text-stone-800 hover:bg-stone-100',
                          )}
                          aria-label={t('Helpful answer', 'Χρήσιμη απάντηση')}
                        >
                          <ThumbsUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => rate(msg.id, isDown ? null : 'down')}
                          aria-pressed={isDown}
                          className={cn(
                            'inline-flex items-center p-1 rounded-md transition-colors',
                            isDown ? 'text-amber-600 bg-amber-50' : 'text-stone-400 hover:text-stone-800 hover:bg-stone-100',
                          )}
                          aria-label={t('Unhelpful answer', 'Μη χρήσιμη απάντηση')}
                        >
                          <ThumbsDown className="w-3 h-3" />
                        </button>
                        {msg.sources && msg.sources.length > 0 && (
                          <details className="group">
                            <summary className="cursor-pointer list-none text-xs text-stone-400 hover:text-stone-700 transition-colors pl-1">
                              {t(`Sources (${msg.sources.length})`, `Πηγές (${msg.sources.length})`)}
                            </summary>
                            <ul className="mt-1.5 flex flex-col gap-1 pl-1">
                              {msg.sources.map((source, sourceIndex) => (
                                <li key={`${source.kind}-${sourceIndex}`}>
                                  {source.href ? (
                                    <button
                                      type="button"
                                      onClick={() => { navigate(source.href!); if (!isPage) setIsOpen(false); }}
                                      className="text-xs font-medium text-stone-600 hover:text-stone-900 hover:underline"
                                    >
                                      {bothText(source.en, source.el)}
                                    </button>
                                  ) : (
                                    <span className="text-xs text-stone-500">{bothText(source.en, source.el)}</span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                        {isDown && (
                          <div className="w-full flex flex-wrap items-center gap-1 pt-0.5" role="group" aria-label={t('Why was this unhelpful?', 'Γιατί δεν βοήθησε;')}>
                            {DOWN_REASONS.map((r) => {
                              const active = currentFeedback?.reason === r.id;
                              return (
                                <button
                                  key={r.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => rate(msg.id, 'down', active ? undefined : r.id)}
                                  className={cn(
                                    'text-xs px-2 py-0.5 rounded-md transition-colors',
                                    active
                                      ? 'bg-stone-900 text-white'
                                      : 'bg-stone-100/80 text-stone-600 hover:bg-stone-200/70',
                                  )}
                                >
                                  {t(r.en, r.el)}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                    {msg.links && msg.links.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 px-0.5">
                        {msg.links.slice(0, 4).map((link) => (
                          <button
                            key={link.href}
                            type="button"
                            onClick={() => follow(link)}
                            className="px-2.5 py-1 bg-stone-100/85 hover:bg-stone-200/75 rounded-lg text-xs font-medium text-stone-700 hover:text-stone-900 transition-colors"
                          >
                            {bothText(link.en, link.el)}
                          </button>
                        ))}
                      </div>
                    )}
                    {msg.proposal && !msg.resolved && (
                      // The bubble above already states the change; the card adds only how reversible it is and the two choices.
                      <div className="w-full bg-stone-50/90 rounded-lg p-3 space-y-2" role="group" aria-label={bothText(msg.proposal.summary.en, msg.proposal.summary.el)}>
                        <p className="text-xs text-stone-500">
                          {msg.proposal.reversal === 'full'
                            ? t('Reversible — Undo available', 'Αναστρέψιμο — διαθέσιμη Αναίρεση')
                            : msg.proposal.reversal === 'partial'
                              ? t('Partly reversible', 'Μερικώς αναστρέψιμο')
                              : t('Not reversible', 'Μη αναστρέψιμο')}
                          {msg.proposal.reversalNote ? ` — ${bothText(msg.proposal.reversalNote.en, msg.proposal.reversalNote.el)}` : ''}
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            data-testid="assistant-proposal-confirm"
                            onClick={() => { void confirmProposal(msg); }}
                            className="min-h-8 px-3 bg-stone-900 text-white rounded-lg text-xs font-medium hover:bg-stone-800"
                          >
                            {t('Confirm', 'Επιβεβαίωση')}
                          </button>
                          <button
                            type="button"
                            data-testid="assistant-proposal-cancel"
                            onClick={() => cancelProposal(msg)}
                            className="min-h-8 px-3 bg-white text-stone-700 rounded-lg text-xs font-medium hover:bg-stone-100"
                          >
                            {t('Cancel', 'Ακύρωση')}
                          </button>
                        </div>
                      </div>
                    )}
                    {msg.resolved === 'confirmed' && msg.proposal?.undo && msg.undoUntil ? (
                      <button
                        type="button"
                        data-testid="assistant-proposal-undo"
                        onClick={() => { void undoProposal(msg.id); }}
                        className="text-xs font-medium text-stone-500 hover:text-stone-900 hover:underline"
                      >
                        {t('Undo', 'Αναίρεση')}
                      </button>
                    ) : null}
                    {msg.batchId && visibleTurns.slice(index + 1).every((item) => item.batchId !== msg.batchId) && (() => {
                      const pending = visibleTurns.filter((item) => item.batchId === msg.batchId && item.proposal && !item.resolved).length;
                      if (pending < 2) return null;
                      const batchId = msg.batchId;
                      return (
                        <div className="flex gap-2" role="group" aria-label={t('All changes from this message', 'Όλες οι αλλαγές από αυτό το μήνυμα')}>
                          <button type="button" data-testid="confirm-all" onClick={() => { void confirmAll(batchId); }} className="min-h-8 px-3 bg-stone-900 text-white rounded-lg text-xs font-medium hover:bg-stone-800">
                            {t(`Confirm all (${pending})`, `Επιβεβαίωση όλων (${pending})`)}
                          </button>
                          <button type="button" onClick={() => cancelAll(batchId)} className="min-h-8 px-3 bg-stone-100/80 text-stone-700 rounded-lg text-xs font-medium hover:bg-stone-200/70">
                            {t('Cancel all', 'Ακύρωση όλων')}
                          </button>
                        </div>
                      );
                    })()}
                    {lastAssistant && msg.followUps && msg.followUps.length > 0 && (
                      <div className="flex flex-col items-start gap-1" aria-label={bothText('Ask next', 'Ρώτα μετά')}>
                        {msg.followUps.map((prompt) => (
                          <button
                            key={prompt.en}
                            type="button"
                            onClick={() => run(mode === 'el' ? prompt.el : prompt.en)}
                            className="text-xs font-medium text-stone-900 hover:underline text-left"
                          >
                            {bothText(prompt.en, prompt.el)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              {isTyping && streamingText && (
                <div data-testid="streaming-answer" className={cn('flex flex-col gap-1.5 mr-auto items-start', isPage ? 'max-w-[min(92%,44rem)]' : 'max-w-[92%]')}>
                  <div className={cn('px-3.5 py-2.5 rounded-2xl rounded-bl-sm leading-relaxed whitespace-pre-wrap break-words bg-stone-100/75 text-stone-800', isPage ? 'text-sm' : 'text-xs')}>
                    {streamingText}
                    <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-stone-400 align-middle" aria-hidden="true" />
                  </div>
                </div>
              )}
              {isTyping && !streamingText && (
                <div className="flex items-center gap-2 text-stone-400 px-0.5" role="status">
                  <div className="w-6 h-6 rounded-full bg-stone-100 flex items-center justify-center">
                    <Bot className="w-3 h-3" />
                  </div>
                  <p className="text-xs font-medium">
                    <Both en="Studio is answering…" el="Ο βοηθός απαντά…" />
                  </p>
                  <div className="flex gap-1" aria-hidden="true">
                    <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1 }} className="w-1 h-1 bg-stone-400 rounded-full" />
                    <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1 h-1 bg-stone-400 rounded-full" />
                    <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1 h-1 bg-stone-400 rounded-full" />
                  </div>
                </div>
              )}
              {stopped && !isTyping && (
                <p className="studio-label">{t('Stopped', 'Διακόπηκε')}</p>
              )}
            </div>
            <div className="px-3 pb-3 pt-2 bg-white shrink-0">
              {/* Single compact context + page quick-actions row */}
              {(!agent || pageControls.length > 0) && (
                <div className="mb-2">
                  <div className="scroll-fade-x flex items-center gap-1.5 overflow-x-auto pb-0.5 pr-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {!agent && (
                      <button
                        type="button"
                        onClick={() => setPageOpen((open) => !open)}
                        className="shrink-0 whitespace-nowrap px-2.5 py-1 bg-stone-100/85 rounded-lg text-xs font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-200/75 transition-colors"
                        aria-expanded={pageOpen}
                        aria-label={t('Page this chat is on', 'Σελίδα αυτής της συνομιλίας')}
                      >
                        {bothText(page.en, page.el)}
                      </button>
                    )}
                    {!agent && pinnedContext && (
                      <button type="button" onClick={() => setPinnedContext(null)} className="shrink-0 whitespace-nowrap px-2.5 py-1 bg-stone-900 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1" aria-label={t(`Remove pinned context ${pinnedContext}`, `Αφαίρεση καρφιτσωμένου ${pinnedContext}`)}>
                        {pinnedContext}
                        <X className="w-3 h-3" />
                      </button>
                    )}
                    {!agent && pinnedContext && (() => {
                      const pinnedPerson = directoryPeople().find((p) => p.fullName.toLowerCase() === pinnedContext.toLowerCase());
                      return pinnedPerson ? (
                        <button
                          type="button"
                          onClick={() => useUIStore.getState().setMatchBreakdownModalOpen(true, pinnedPerson.id)}
                          className="shrink-0 whitespace-nowrap px-2.5 py-1 bg-stone-100/85 rounded-lg text-xs font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-200/75 transition-colors"
                          title={t(`See how your score with ${pinnedPerson.fullName} is built`, `Δες πώς προκύπτει το σκορ σου με ${pinnedPerson.fullName}`)}
                        >
                          {t('Score breakdown', 'Ανάλυση σκορ')}
                        </button>
                      ) : null;
                    })()}
                    {pageControls.map((control) => (
                      <button
                        key={control.id}
                        type="button"
                        onClick={() => control.run()}
                        className="shrink-0 whitespace-nowrap rounded-lg bg-stone-100/65 px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-200/75 hover:text-stone-900 inline-flex items-center transition-colors"
                      >
                        {bothText(control.en, control.el)}
                      </button>
                    ))}
                  </div>
                  {!agent && pageOpen && (
                    <div className="mt-1.5 max-h-36 overflow-y-auto rounded-xl bg-white shadow-lg ring-1 ring-stone-900/5">
                      {ASSISTANT_PAGES.map((item) => (
                        <button
                          key={item.href}
                          type="button"
                          onClick={() => { navigate(item.href); setPageOpen(false); }}
                          className={cn(
                            'w-full px-3 py-2 text-left text-xs hover:bg-stone-50',
                            item.href === page.href ? 'font-medium text-stone-900' : 'text-stone-600',
                          )}
                        >
                          {bothText(item.en, item.el)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {slashHits.length > 0 && (
                <div className="mb-2 max-h-36 overflow-y-auto rounded-xl bg-white shadow-lg ring-1 ring-stone-900/5">
                  {slashHits.map((item) => (
                    <button
                      key={item.cmd}
                      type="button"
                      onClick={() => {
                        setInputText('');
                        void run(item.cmd);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-stone-50 flex items-baseline gap-2"
                    >
                      <span className="text-xs font-mono font-medium text-stone-900">{item.cmd}</span>
                      <span className="text-xs text-stone-400 truncate">{bothText(item.en, item.el)}</span>
                    </button>
                  ))}
                </div>
              )}
              {atHits.length > 0 && (
                <div className="mb-2 max-h-36 overflow-y-auto rounded-xl bg-white shadow-lg ring-1 ring-stone-900/5">
                  {atHits.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => pinPerson(person.fullName)}
                      className="w-full px-3 py-2 text-left hover:bg-stone-50 flex items-baseline gap-2"
                    >
                      <span className="text-xs font-medium text-stone-900">{person.fullName}</span>
                      <span className="text-xs text-stone-400 truncate">{labelOf(person.role)}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-1.5 bg-stone-100/80 focus-within:bg-stone-50 focus-within:ring-1 focus-within:ring-stone-300 rounded-xl px-2.5 py-1.5 transition-all">
                <input
                  ref={inputRef}
                  type="text"
                  data-assistant-input
                  data-testid="assistant-input"
                  aria-label={t('Message the assistant', 'Μήνυμα στον βοηθό')}
                  placeholder={isTyping
                    ? bothText('Studio is answering…', 'Ο βοηθός απαντά…')
                    : bothText('Ask, or type / or @ …', 'Ρώτα, ή πληκτρολόγησε / ή @ …')}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onClick={() => { if (isTyping) stop(); }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && (slashHits.length || atHits.length)) { e.preventDefault(); setInputText(''); return; }
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (isTyping) { stop(); return; }
                      const onlyPerson = atHits[0];
                      if (atHits.length === 1 && onlyPerson) { pinPerson(onlyPerson.fullName); return; }
                      void run(inputText);
                    }
                  }}
                  className="flex-1 min-h-7 bg-transparent border-none text-xs sm:text-sm focus:ring-0 focus:outline-none px-1"
                />
                {isTyping ? (
                  <button
                    type="button"
                    onClick={stop}
                    className="w-7 h-7 shrink-0 bg-stone-900 text-white rounded-lg flex items-center justify-center"
                    aria-label={bothText('Stop', 'Διακοπή')}
                  >
                    <Square className="w-3 h-3 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="assistant-send"
                    onClick={() => { void run(inputText); }}
                    disabled={!inputText.trim()}
                    className="w-7 h-7 shrink-0 bg-stone-900 text-white rounded-lg flex items-center justify-center disabled:opacity-40 transition-opacity"
                    aria-label={t('Send', 'Αποστολή')}
                  >
                    <Send className="w-3 h-3" />
                  </button>
                )}
              </div>
              {!agent && visibleTurns.length === 0 && (
                <div className="mt-2 scroll-fade-x flex items-center gap-1.5 overflow-x-auto pb-0.5 pr-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {pageStarters.map((prompt) => (
                    <button
                      key={prompt.en}
                      type="button"
                      onClick={() => { void run(mode === 'el' ? prompt.el : prompt.en); }}
                      className="shrink-0 whitespace-nowrap min-h-8 px-2.5 py-1 bg-stone-100/75 hover:bg-stone-200/70 rounded-lg text-xs font-medium text-stone-700 hover:text-stone-900 transition-colors"
                    >
                      {bothText(prompt.en, prompt.el)}
                    </button>
                  ))}
                </div>
              )}
              {agent && visibleTurns.length === 0 && (
                <div className="mt-2 scroll-fade-x flex items-center gap-1.5 overflow-x-auto pb-0.5 pr-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {(mode === 'el' && agent.suggestedPromptsEl ? agent.suggestedPromptsEl : agent.suggestedPrompts ?? []).slice(0, 3).map((prompt) => (
                    <button key={prompt} type="button" onClick={() => { void run(prompt); }} className="shrink-0 whitespace-nowrap min-h-8 px-2.5 py-1 bg-stone-100/75 hover:bg-stone-200/70 rounded-lg text-xs font-medium text-stone-700 hover:text-stone-900 transition-colors">
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );

  if (isPage) {
    return (
      <section
        aria-label={t('AI Studio conversation', 'Συνομιλία AI Studio')}
        className="flex h-full min-h-[32rem] flex-col overflow-hidden rounded-xl bg-white shadow-[0_1px_3px_rgba(28,25,23,0.04)]"
      >
        {panel}
      </section>
    );
  }

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => { setIsOpen(false); setPageOpen(false); }}
            aria-hidden="true"
            data-chat-backdrop="true"
            className="fixed inset-0 z-[54] bg-stone-950/25 backdrop-blur-[1.5px]"
          />
        )}
      </AnimatePresence>

      <div className="fixed bottom-[calc(var(--bottom-nav-offset,0px)+0.625rem)] right-3 left-3 sm:left-auto sm:bottom-[calc(var(--bottom-nav-offset,0px)+1.25rem)] sm:right-5 z-[55] flex flex-col items-stretch sm:items-end gap-2.5 pointer-events-none">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.97 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              role="dialog"
              data-chat-panel="true"
              aria-label={t('Studio assistant', 'Βοηθός studio')}
              className="pointer-events-auto w-full sm:w-[390px] h-[min(580px,76dvh)] bg-white rounded-2xl shadow-2xl ring-1 ring-stone-900/5 flex flex-col overflow-hidden"
            >
              {panel}
            </motion.div>
          )}
        </AnimatePresence>

        {!isOpen && !onMessagesPage && (
          <div data-chat-fab="true" className="flex items-center gap-2.5 pointer-events-auto self-end">
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setIsOpen(true)}
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-full sm:rounded-xl shadow-md border border-white/15 bg-stone-900/90 backdrop-blur-sm text-white hover:bg-stone-900 flex items-center justify-center transition-colors"
              aria-label={bothText('Open studio assistant', 'Άνοιγμα βοηθού')}
              aria-expanded={false}
            >
              <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5" />
            </motion.button>
          </div>
        )}
      </div>
    </>
  );
}
