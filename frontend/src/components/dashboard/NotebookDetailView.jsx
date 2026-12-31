import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { DashboardSidebar } from './DashboardSidebar';
import { DashboardUtilityControls } from './DashboardHeader';
import { NotebookNotesList } from './NotebookNotesList';
import { NotebookBookPage } from './NotebookBookPage';
import { NotebookThemeArt } from './NotebookDecor';
import { NotebookMagic } from './NotebookMagic';
import { NoteRichToolbar } from './NoteRichToolbar';
import { PlusIcon } from './DashboardIcons';
import { getAuthSessionVersion } from '../../api/apiClient';
import { runDeleteOnce } from './noteDeletion';
import {
  collectDirtyNotebookDrafts,
  getOwnedAccountValue,
} from './notebookHelpers';
import {
  draftMatchesPayload,
  getLogicalSaveKey,
  isSaveSessionCurrent,
  removeCreatedDraftMapping,
  shareSavePromise,
  shouldIgnoreCloseEscape,
} from './notebookSave';
import {
  NOTEBOOK_BOOK_THEMES,
  NOTEBOOK_TAB_COLORS,
  NOTE_MOODS,
  formatSavedLabel,
  getSpreadIndexForNote,
  loadNoteMetaMap,
  saveNoteMetaMap,
} from './notebooks';
import { serializeTipTapHtml, validateNoteDraft } from './noteRichText';
import paperTexture from '../../assets/dashboard/plate-body-M.jpg';
import bookStyles from './NotebookBook.module.css';
import styles from './NotebookDetailView.module.css';

const BOOK_DOUBLE = { w: 1100, h: 700 };
const BOOK_SINGLE = { w: 640, h: 700 };
const COMPACT_BREAKPOINT = 900;
const RING_COUNT = 15;
const TAB_COUNT = 7;
const EASE = 'cubic-bezier(0.3, 0.7, 0.2, 1)';
const BLANK_CHECKLIST_HTML = '<ul><li>☐ </li></ul>';

const rectOf = (el) => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};
const rightHalf = (r, single) =>
  single
    ? r
    : { left: r.left + r.width / 2, top: r.top, width: r.width / 2, height: r.height };
const place = (el, r) =>
  Object.assign(el.style, {
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
  });
const xf = (a, base) =>
  `translate(${a.left - base.left}px, ${a.top - base.top}px) scale(${a.width / base.width}, ${a.height / base.height})`;

function GhostPage({ look, onNew, label }) {
  return (
    <div
      className={`${bookStyles.paper} ${
        look === 'left' ? bookStyles.pl : bookStyles.pr
      } ${bookStyles.ghost}`}
      data-rule="lines"
    >
      <button type="button" className={bookStyles.ghostBtn} onClick={onNew}>
        <svg
          viewBox="0 0 24 24"
          width="26"
          height="26"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span>{label}</span>
      </button>
    </div>
  );
}

/**
 * Full-screen open spiral notebook layer matching Claude's NotebookView.jsx & Book.jsx.
 *  - open: cover flies from the clicked shelf card (780ms) -> lands -> swings open (1.1s) with left-half clip-path reveal + sparkle burst
 *  - pages: 2 real editable TipTap pages side by side on desktop (1 on mobile), turning leaf animation (800ms) between spreads
 *  - close: left half folds away -> cover shuts (1.1s) -> flies back to shelf card (720ms)
 *  - per-page mood, pinned, favorite & Polaroid photo persist per-user in localStorage (zero DB schema changes).
 */
export function NotebookDetailView({
  userId,
  authSessionVersion,
  revalidatedAuthSessionVersion,
  user,
  avatarInitial,
  allNotes,
  notebook,
  notes,
  isLoadingNotes,
  fromRect = null,
  initialCreateMode = null,
  focusNoteId = null,
  openMenu,
  setOpenMenu,
  onLogout,
  isLoggingOut,
  onNavigate,
  onOpenProfile,
  onBack,
  onClosed,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
}) {
  const theme = NOTEBOOK_BOOK_THEMES[notebook.id] || NOTEBOOK_BOOK_THEMES.notes;
  const [compact, setCompact] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < COMPACT_BREAKPOINT
  );
  const single = compact;
  const unit = single ? 1 : 2;

  const [draftNotes, setDraftNotes] = useState([]);
  const [draftEdits, setDraftEdits] = useState({});
  const draftEditsRef = useRef({});
  const createdDraftNoteIdsRef = useRef(new Map());
  const logicalSaveKeysRef = useRef(new Map());
  const savePromisesRef = useRef(new Map());
  const [createdDraftNoteIds, setCreatedDraftNoteIds] = useState(() => new Map());
  const [persistedBaselines, setPersistedBaselines] = useState({});
  const persistedBaselineVersionRef = useRef(0);
  const boundAuthSessionVersionRef = useRef(authSessionVersion);
  const isMountedRef = useRef(false);

  useLayoutEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (revalidatedAuthSessionVersion !== null &&
        revalidatedAuthSessionVersion !== undefined) {
      boundAuthSessionVersionRef.current = revalidatedAuthSessionVersion;
    }
  }, [userId, revalidatedAuthSessionVersion]);

  const assertSaveSession = useCallback(() => {
    if (!isSaveSessionCurrent(
      isMountedRef.current,
      boundAuthSessionVersionRef.current,
      getAuthSessionVersion()
    )) {
      throw new Error('Your account session changed. Reopen the notebook to save these edits.');
    }
  }, []);
  const [noteMetaRecord, setNoteMetaRecord] = useState(() => ({
    ownerId: userId,
    map: loadNoteMetaMap(userId),
  }));
  const noteMetaMap = getOwnedAccountValue(
    { ownerId: noteMetaRecord.ownerId, value: noteMetaRecord.map },
    userId,
    loadNoteMetaMap(userId)
  );

  const setNoteMetaMap = useCallback((updater) => {
    setNoteMetaRecord((current) => {
      const currentMap = current.ownerId === userId
        ? current.map
        : loadNoteMetaMap(userId);
      const nextMap = typeof updater === 'function' ? updater(currentMap) : updater;
      return { ownerId: userId, map: nextMap };
    });
  }, [userId]);

  useEffect(() => {
    if (noteMetaRecord.ownerId === userId) {
      saveNoteMetaMap(userId, noteMetaRecord.map);
    }
  }, [userId, noteMetaRecord]);

  // Merge per-user metadata (mood, pinned, fav, photo) onto backend notes.
  // Sorted oldest -> newest (matching Claude's useNotes.js) so a notebook reads like a diary and new pages stay at the end.
  const visibleNotes = useMemo(() => {
    const sortedSaved = [...notes].sort((a, b) => {
      const ta = new Date(a.createdAt || a.updatedAt || 0).getTime() || 0;
      const tb = new Date(b.createdAt || b.updatedAt || 0).getTime() || 0;
      return ta - tb;
    });
    const pendingCreatedIds = new Set(
      [...createdDraftNoteIds.values()].map(String)
    );
    const base = [
      ...sortedSaved.filter((item) => !pendingCreatedIds.has(String(item.id))),
      ...draftNotes,
    ];
    return base.map((item) => {
      const meta = noteMetaMap[String(item.id)] || {};
      return {
        ...item,
        mood: meta.mood ?? item.mood ?? 'calm',
        pinned: meta.pinned !== undefined ? meta.pinned : Boolean(item.pinned),
        fav: meta.fav !== undefined ? meta.fav : Boolean(item.fav),
        photo: meta.photo !== undefined ? meta.photo : item.photo || null,
      };
    });
  }, [notes, draftNotes, noteMetaMap, createdDraftNoteIds]);

  const maxSpread = Math.max(0, Math.ceil(visibleNotes.length / unit) - 1);
  const [spread, setSpread] = useState(() =>
    focusNoteId
      ? getSpreadIndexForNote(visibleNotes, focusNoteId, unit)
      : Math.max(0, Math.ceil(visibleNotes.length / unit) - 1)
  );
  const currentSpread = Math.min(spread, maxSpread);
  const leftNote = visibleNotes[unit * currentSpread] || null;
  const rightNote = single ? null : visibleNotes[2 * currentSpread + 1] || null;

  const [bgVisible, setBgVisible] = useState(false);
  const [uiVisible, setUiVisible] = useState(false);
  const [shown, setShown] = useState(false);
  const [leftHidden, setLeftHidden] = useState(true);
  const [opened, setOpened] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [flying, setFlying] = useState(() => (fromRect ? 'in' : null));
  const [leaf, setLeaf] = useState(null);
  const [scale, setScale] = useState(0.72);
  const [listOpen, setListOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 1400
  );
  const [activeEditor, setActiveEditor] = useState(null);
  const [activeId, setActiveId] = useState(focusNoteId || null);
  const [focusId, setFocusId] = useState(null);
  const [freshId, setFreshId] = useState(null);
  const [savedAt, setSavedAt] = useState(() => Date.now());
  const [dirtyMap, setDirtyMap] = useState({});
  const [, setClockTick] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingNoteId, setDeletingNoteId] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const stageRef = useRef(null);
  const bookRef = useRef(null);
  const flyerRef = useRef(null);
  const magicRef = useRef(null);
  const busyRef = useRef(false);
  const leafKeyRef = useRef(0);
  const createdInitialRef = useRef(false);
  const prevSingleRef = useRef(single);
  const deleteInFlightRef = useRef(false);
  const deleteTriggerRef = useRef(null);
  const deleteCancelRef = useRef(null);

  const dims = single ? BOOK_SINGLE : BOOK_DOUBLE;
  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const burst = useCallback((count) => {
    const r = bookRef.current?.getBoundingClientRect();
    if (r) {
      magicRef.current?.burst(r.left + r.width / 2, r.top + r.height / 2, count);
    }
  }, []);

  useEffect(() => {
    const onResize = () => setCompact(window.innerWidth < COMPACT_BREAKPOINT);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (prevSingleRef.current === single) return;
    setSpread((sp) => (single ? sp * 2 : Math.floor(sp / 2)));
    prevSingleRef.current = single;
    setActiveEditor(null);
  }, [single]);

  useEffect(() => {
    const interval = window.setInterval(() => setClockTick((n) => n + 1), 15000);
    return () => window.clearInterval(interval);
  }, []);

  // Scale fixed 1100x700 (or 640x700) open book to fit stage cleanly
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;

    const fit = () => {
      const next = Math.max(
        0.25,
        Math.min(
          (el.clientWidth - 28) / (dims.w + (single ? 8 : 28)),
          (el.clientHeight - 10) / dims.h,
          1.25
        )
      );
      setScale(next);
    };

    fit();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(fit);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [listOpen, dims.w, dims.h, single]);

  // Exact Claude opening sequence timings (NotebookView.jsx lines 128-150)
  useEffect(() => {
    const timers = [];
    const at = (ms, fn) => timers.push(window.setTimeout(fn, ms));
    const reduced = prefersReducedMotion();
    let anim;

    const raf = window.requestAnimationFrame(() => {
      setBgVisible(true);
      if (reduced) {
        setUiVisible(true);
        setFlying(null);
        setShown(true);
        setLeftHidden(false);
        setLeaf(null);
        setOpened(true);
        return;
      }

      at(120, () => setUiVisible(true));
      const flip = () => {
        setFlying(null);
        setShown(true);
        setLeaf({ kind: 'cover', run: 'open', key: ++leafKeyRef.current });
        at(520, () => setLeftHidden(false));
        at(560, () => burst(40));
        at(1150, () => {
          setLeaf(null);
          setOpened(true);
        });
      };

      if (fromRect && flyerRef.current && bookRef.current) {
        const base = rightHalf(rectOf(bookRef.current), single);
        place(flyerRef.current, base);
        anim = flyerRef.current.animate(
          [{ transform: xf(fromRect, base) }, { transform: 'none' }],
          { duration: 780, easing: EASE, fill: 'both' }
        );
        anim.onfinish = flip;
        at(1500, () => {
          if (!anim || anim.playState !== 'finished') flip();
        });
      } else {
        at(350, flip);
      }
    });

    return () => {
      window.cancelAnimationFrame(raf);
      timers.forEach((id) => window.clearTimeout(id));
      if (anim) {
        anim.onfinish = null;
        anim.cancel();
      }
    };
  }, [notebook.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [closePrompt, setClosePrompt] = useState(false);
  const [closeError, setCloseError] = useState('');
  const [isResolvingClose, setIsResolvingClose] = useState(false);
  const closeActionRef = useRef('close');
  const pendingSpreadRef = useRef(null);

  const finishClose = useCallback((action = 'close') => {
    if (action === 'profile') {
      onOpenProfile?.();
      return;
    }
    if (leaving) return;
    setLeaving(true);
  }, [leaving, onOpenProfile]);

  const startClose = useCallback((action = 'close') => {
    if (leaving) return;
    closeActionRef.current = action;
    if (Object.values(dirtyMap).some(Boolean)) {
      setCloseError('');
      setClosePrompt(true);
      return;
    }
    finishClose(action);
  }, [dirtyMap, finishClose, leaving]);

  // Exact Claude closing sequence timings (NotebookView.jsx lines 153-179)
  useEffect(() => {
    if (!leaving) return undefined;
    const timers = [];
    const at = (ms, fn) => timers.push(window.setTimeout(fn, ms));
    const finish = () => {
      if (typeof onClosed === 'function') onClosed();
      else onBack?.();
    };

    const raf = window.requestAnimationFrame(() => {
      if (prefersReducedMotion()) {
        setBgVisible(false);
        setUiVisible(false);
        at(40, finish);
        return;
      }

      busyRef.current = true;
      setActiveEditor(null);
      setDeleteTarget(null);
      setLeftHidden(true);
      setLeaf({ kind: 'cover', run: 'close', key: ++leafKeyRef.current });

      at(1080, () => setShown(false));
      at(1160, () => {
        const dest = document.querySelector(`[data-nb="${notebook.id}"]`);
        const targetRect = dest ? rectOf(dest) : fromRect;
        setLeaf(null);
        if (!targetRect || !bookRef.current) {
          setBgVisible(false);
          setUiVisible(false);
          at(450, finish);
          return;
        }
        setFlying('out');
        window.requestAnimationFrame(() => {
          if (!flyerRef.current || !bookRef.current) return;
          const base = rightHalf(rectOf(bookRef.current), single);
          place(flyerRef.current, base);
          flyerRef.current.animate(
            [{ transform: 'none' }, { transform: xf(targetRect, base) }],
            { duration: 720, easing: EASE, fill: 'both' }
          );
        });
        at(560, () => {
          setBgVisible(false);
          setUiVisible(false);
        });
        at(1150, finish);
      });
    });

    return () => {
      window.cancelAnimationFrame(raf);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [leaving]); // eslint-disable-line react-hooks/exhaustive-deps

  // Exact Claude page turn timings (340ms swap, 820ms unlock).
  // Do NOT clamp `target` against stale `maxSpread` so adding a new page always flips onto its new spread!
  const goSpread = useCallback(
    (target, after) => {
      if (busyRef.current || target < 0 || target === currentSpread) {
        after?.();
        return;
      }
      if (Object.values(dirtyMap).some(Boolean)) {
        pendingSpreadRef.current = target;
        setCloseError('Save or cancel the unsaved page before changing pages.');
        setClosePrompt(true);
        return;
      }
      if (prefersReducedMotion()) {
        setSpread(target);
        setActiveEditor(null);
        after?.();
        return;
      }
      busyRef.current = true;
      const fwd = target > currentSpread;
      setLeaf({
        kind: single || fwd ? 'turnF' : 'turnB',
        run: single && !fwd ? 'back' : 'go',
        key: ++leafKeyRef.current,
      });
      window.setTimeout(() => {
        setSpread(target);
        setActiveEditor(null);
      }, 340);
      window.setTimeout(() => {
        setLeaf(null);
        busyRef.current = false;
        after?.();
      }, 820);
    },
    [currentSpread, single, dirtyMap]
  );

  const addDraftPage = useCallback(
    (kind = 'note') => {
      if (busyRef.current) return;
      const draftId = `draft-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const nowIso = new Date().toISOString();
      const draft = {
        id: draftId,
        notebookId: notebook.id,
        title: kind === 'checklist' ? 'Checklist' : '',
        content: kind === 'checklist' ? BLANK_CHECKLIST_HTML : '',
        mood: 'calm',
        pinned: false,
        fav: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        isDraft: true,
      };
      const nextIndex = visibleNotes.length;
      const targetSpread = Math.floor(nextIndex / unit);

      setDraftNotes((prev) => [...prev, draft]);
      setActiveId(draftId);
      setFocusId(draftId);
      window.setTimeout(() => setFocusId(null), 1400);

      if (targetSpread !== currentSpread) {
        goSpread(targetSpread, () => burst(22));
      } else {
        setFreshId(draftId);
        window.setTimeout(() => setFreshId(null), 1000);
        burst(18);
      }
    },
    [notebook.id, visibleNotes.length, unit, currentSpread, goSpread, burst]
  );

  // Only create a new page automatically when Dashboard Quick Actions explicitly launched with initialCreateMode.
  useEffect(() => {
    if (!opened || createdInitialRef.current || !initialCreateMode) return;
    createdInitialRef.current = true;
    addDraftPage(initialCreateMode);
  }, [opened, initialCreateMode, addDraftPage]);

  const jumpToNote = (noteId, focus = false) => {
    const idx = visibleNotes.findIndex((n) => String(n.id) === String(noteId));
    if (idx < 0) return;
    setActiveId(noteId);
    if (compact) setListOpen(false);
    goSpread(Math.floor(idx / unit), () => {
      if (focus) {
        setFocusId(noteId);
        window.setTimeout(() => setFocusId(null), 1400);
      }
    });
  };

  const handleToggleMeta = useCallback(
    (noteId, key, explicitValue) => {
      const keyStr = String(noteId);
      const currentNote = visibleNotes.find((item) => String(item.id) === keyStr);
      const currentVal = currentNote ? currentNote[key] : undefined;
      const nextVal = explicitValue !== undefined ? explicitValue : !currentVal;

      setNoteMetaMap((prev) => ({
        ...prev,
        [keyStr]: {
          ...(prev[keyStr] || {}),
          [key]: nextVal,
        },
      }));
      setSavedAt(Date.now());
    },
    [visibleNotes, setNoteMetaMap]
  );

  const performSavePage = useCallback(
    async (pageNote, payload, { deferLocalCommit = false } = {}) => {
      try {
      assertSaveSession();
      if (pageNote.isDraft) {
        const oldKey = String(pageNote.id);
        const existingCreatedId = createdDraftNoteIdsRef.current.get(oldKey);
        let created;
        if (existingCreatedId) {
          const updated = await onUpdateNote(
            existingCreatedId,
            payload,
            {
              expectedAuthSessionVersion: boundAuthSessionVersionRef.current,
              expectedOwnerId: userId,
            }
          );
          if (updated === false) throw new Error('Unable to save this page. Please retry.');
          created = updated && typeof updated === 'object'
            ? updated
            : { id: existingCreatedId };
        } else {
          created = await onCreateNote(
            notebook.id,
            payload,
            {
              expectedAuthSessionVersion: boundAuthSessionVersionRef.current,
              expectedOwnerId: userId,
            }
          );
        }
        if (!created?.id) throw new Error('Unable to confirm the saved page. Please retry.');
        const newKey = created?.id !== undefined ? String(created.id) : null;
        logicalSaveKeysRef.current.set(oldKey, oldKey);
        logicalSaveKeysRef.current.set(newKey, oldKey);
        if (deferLocalCommit) {
          createdDraftNoteIdsRef.current.set(oldKey, created.id);
          setCreatedDraftNoteIds(new Map(createdDraftNoteIdsRef.current));
          return created;
        }
        if (newKey) {
          setPersistedBaselines((prev) => {
            const next = { ...prev };
            delete next[oldKey];
            delete next[newKey];
            return next;
          });
          setNoteMetaMap((prev) => {
            const migrated = {
              mood: pageNote.mood || 'calm',
              pinned: Boolean(pageNote.pinned),
              fav: Boolean(pageNote.fav),
              ...(prev[oldKey] || {}),
            };
            const next = { ...prev, [newKey]: migrated };
            delete next[oldKey];
            return next;
          });
          setActiveId(created.id);
          createdDraftNoteIdsRef.current.delete(oldKey);
          setCreatedDraftNoteIds(new Map(createdDraftNoteIdsRef.current));
          const latestDraft = draftEditsRef.current[oldKey];
          const hasLaterEdits = Boolean(latestDraft) && (
            latestDraft.title.trim() !== payload.title.trim() ||
            serializeTipTapHtml(latestDraft.html) !== payload.content
          );
          const nextDrafts = { ...draftEditsRef.current };
          delete nextDrafts[oldKey];
          if (latestDraft) nextDrafts[newKey] = latestDraft;
          draftEditsRef.current = nextDrafts;
          setDraftEdits(nextDrafts);
          setDirtyMap((prev) => {
            const next = { ...prev };
            delete next[oldKey];
            if (latestDraft) next[newKey] = hasLaterEdits;
            else delete next[newKey];
            return next;
          });
        }
        setDraftNotes((prev) => prev.filter((item) => item.id !== pageNote.id));
        setSavedAt(Date.now());
        burst(14);
        return created;
      }

      assertSaveSession();
      const updated = await onUpdateNote(pageNote.id, payload, {
        expectedAuthSessionVersion: boundAuthSessionVersionRef.current,
        expectedOwnerId: userId,
      });
      setPersistedBaselines((prev) => {
        const next = { ...prev };
        delete next[String(pageNote.id)];
        if (updated?.id !== undefined) delete next[String(updated.id)];
        return next;
      });
      setSavedAt(Date.now());
      return updated && typeof updated === 'object' ? updated : pageNote;
      } catch (error) {
        if (error instanceof Error) throw error;
        throw new Error('Unable to save this page right now.', { cause: error });
      }
    },
    [notebook.id, onCreateNote, onUpdateNote, burst, setNoteMetaMap, assertSaveSession, userId]
  );

  const handleSavePage = useCallback((pageNote, payload, options = {}) => {
    const logicalDraftId = getLogicalSaveKey(
      logicalSaveKeysRef.current,
      pageNote.id
    );
    const payloadKey = JSON.stringify({
      title: payload.title,
      content: serializeTipTapHtml(payload.content),
    });
    return shareSavePromise(savePromisesRef.current, logicalDraftId, payloadKey, (saved) => {
      const savedId = saved?.id;
      const nextPageNote =
        pageNote.isDraft && savedId !== undefined
          ? { ...pageNote, id: savedId, isDraft: false }
          : pageNote;
      return performSavePage(nextPageNote, payload, options);
    });
  }, [performSavePage]);

  const handleDiscardDraft = useCallback((draftId) => {
    setDraftNotes((prev) => prev.filter((item) => item.id !== draftId));
    const nextCreatedDraftIds = removeCreatedDraftMapping(
      createdDraftNoteIdsRef.current,
      draftId
    );
    createdDraftNoteIdsRef.current = nextCreatedDraftIds;
    setCreatedDraftNoteIds(nextCreatedDraftIds);
    setDirtyMap((prev) => {
      const next = { ...prev };
      delete next[draftId];
      return next;
    });
    const nextDrafts = { ...draftEditsRef.current };
    delete nextDrafts[draftId];
    draftEditsRef.current = nextDrafts;
    setDraftEdits(nextDrafts);
  }, []);

  const handleDraftChange = useCallback((noteId, draft) => {
    const next = { ...draftEditsRef.current };
    if (draft) next[String(noteId)] = draft;
    else delete next[String(noteId)];
    draftEditsRef.current = next;
    setDraftEdits(next);
  }, []);

  const getDraftForNote = useCallback(
    (noteId) => draftEditsRef.current[String(noteId)],
    []
  );

  const consumePersistedBaseline = useCallback((noteId, version) => {
    setPersistedBaselines((prev) => {
      const key = String(noteId);
      if (prev[key]?.version !== version) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const handleDirtyChange = useCallback((noteId, isDirty) => {
    setDirtyMap((prev) =>
      Boolean(prev[noteId]) === isDirty ? prev : { ...prev, [noteId]: isDirty }
    );
  }, []);

  const resolveUnsavedChanges = async (choice) => {
    if (isResolvingClose) return;
    if (choice === 'stay') {
      pendingSpreadRef.current = null;
      setClosePrompt(false);
      setCloseError('');
      return;
    }

    setIsResolvingClose(true);
    setCloseError('');
    try {
      if (choice === 'save') {
        const dirtyEntries = collectDirtyNotebookDrafts(
          notes,
          draftNotes,
          draftEditsRef.current,
          dirtyMap
        );
        if (dirtyEntries.some((entry) => !entry.note || !entry.draft)) {
          throw new Error('A changed page is no longer available. Keep editing and retry.');
        }

        const preparedEntries = dirtyEntries.map((entry) => {
          const validation = validateNoteDraft({
            title: entry.draft.title,
            content: entry.draft.html,
          });
          if (!validation.ok) throw new Error(validation.error);
          return { ...entry, payload: validation.payload };
        });

        const successfulWrites = new Map();
        for (const entry of preparedEntries) {
          const saved = await handleSavePage(entry.note, entry.payload, {
            deferLocalCommit: true,
          });
          successfulWrites.set(entry.id, saved);
          const baseline = {
            title: typeof saved?.title === 'string' ? saved.title : entry.payload.title,
            content: typeof saved?.content === 'string'
              ? serializeTipTapHtml(saved.content)
              : entry.payload.content,
            version: ++persistedBaselineVersionRef.current,
            deferDraftCleanup: true,
          };
          setPersistedBaselines((prev) => {
            const next = { ...prev, [entry.id]: baseline };
            if (saved?.id !== undefined) next[String(saved.id)] = baseline;
            return next;
          });
        }

        const changedDuringSave = preparedEntries.some((entry) => {
          const saved = successfulWrites.get(entry.id);
          const current = draftEditsRef.current[entry.id] ||
            (saved?.id !== undefined && draftEditsRef.current[String(saved.id)]);
          return Boolean(current) && !draftMatchesPayload(current, entry.payload);
        });
        if (changedDuringSave) {
          throw new Error('New edits were made while saving. Save again before continuing.');
        }

        const savedIds = new Set(preparedEntries.map((entry) => entry.id));
        for (const saved of successfulWrites.values()) {
          if (saved?.id !== undefined) savedIds.add(String(saved.id));
        }
        const completedDraftIds = new Set([
          ...savedIds,
          ...createdDraftNoteIdsRef.current.keys(),
        ]);
        for (const [oldKey, createdId] of createdDraftNoteIdsRef.current) {
          const draftNote = draftNotes.find((item) => String(item.id) === oldKey);
          if (draftNote) {
            const newKey = String(createdId);
            setNoteMetaMap((prev) => {
              const next = { ...prev };
              next[newKey] = {
                mood: draftNote.mood || 'calm',
                pinned: Boolean(draftNote.pinned),
                fav: Boolean(draftNote.fav),
                ...(prev[oldKey] || {}),
              };
              delete next[oldKey];
              return next;
            });
          }
        }
        createdDraftNoteIdsRef.current.clear();
        setCreatedDraftNoteIds(new Map());

        setDraftNotes((prev) =>
          prev.filter((item) => !completedDraftIds.has(String(item.id)))
        );
        const nextDraftEdits = { ...draftEditsRef.current };
        completedDraftIds.forEach((id) => delete nextDraftEdits[id]);
        draftEditsRef.current = nextDraftEdits;
        setDraftEdits(nextDraftEdits);
        setDirtyMap((prev) => {
          const next = { ...prev };
          completedDraftIds.forEach((id) => delete next[id]);
          return next;
        });
        setPersistedBaselines((prev) => {
          const next = { ...prev };
          completedDraftIds.forEach((id) => delete next[id]);
          return next;
        });
      } else {
        const createdDraftKeys = new Set(createdDraftNoteIdsRef.current.keys());
        if (createdDraftKeys.size > 0) {
          setDraftNotes((prev) =>
            prev.filter((item) => !createdDraftKeys.has(String(item.id)))
          );
          createdDraftNoteIdsRef.current.clear();
          setCreatedDraftNoteIds(new Map());
        }
        draftEditsRef.current = {};
        setDraftEdits({});
        setDirtyMap({});
      }

      setClosePrompt(false);
      const pendingSpread = pendingSpreadRef.current;
      pendingSpreadRef.current = null;
      if (pendingSpread !== null) {
        setSpread(pendingSpread);
        setActiveEditor(null);
      } else {
        finishClose(closeActionRef.current);
      }
    } catch (error) {
      setCloseError(error?.message || 'Unable to save your changes right now.');
    } finally {
      setIsResolvingClose(false);
    }
  };

  const requestDelete = useCallback((note, liveTitle, triggerEl) => {
    if (deleteInFlightRef.current) return;
    deleteTriggerRef.current = triggerEl || document.activeElement;
    setDeleteError('');
    setDeleteTarget({
      ...note,
      displayTitle: (liveTitle ?? note.title) || 'Untitled page',
    });
  }, []);

  const closeDeleteDialog = useCallback(() => {
    if (deleteInFlightRef.current) return;
    setDeleteTarget(null);
    setDeleteError('');
    const trigger = deleteTriggerRef.current;
    deleteTriggerRef.current = null;
    if (trigger && typeof trigger.focus === 'function') {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  useEffect(() => {
    if (deleteTarget) {
      window.requestAnimationFrame(() => deleteCancelRef.current?.focus());
    }
  }, [deleteTarget]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.isDraft) {
      handleDiscardDraft(deleteTarget.id);
      setDeleteTarget(null);
      burst(14);
      return;
    }

    setDeleteError('');
    setDeletingNoteId(deleteTarget.id);
    try {
      const deleted = await runDeleteOnce(deleteInFlightRef, () =>
        onDeleteNote(deleteTarget.id)
      );

      if (deleted) {
        const deletedId = deleteTarget.id;
        setDirtyMap((prev) => {
          const next = { ...prev };
          delete next[deletedId];
          return next;
        });
        setNoteMetaMap((prev) => {
          const next = { ...prev };
          delete next[String(deletedId)];
          return next;
        });
        setActiveEditor(null);
        setDeleteTarget(null);
        burst(16);
      }
    } catch (error) {
      setDeleteError(error?.message || 'Unable to delete note right now.');
    } finally {
      setDeletingNoteId(null);
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || leaving) return;
      if (shouldIgnoreCloseEscape(isResolvingClose)) return;
      if (closePrompt) {
        setClosePrompt(false);
        setCloseError('');
        pendingSpreadRef.current = null;
        return;
      }
      if (deleteTarget) closeDeleteDialog();
      else startClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    closePrompt,
    deleteTarget,
    leaving,
    isResolvingClose,
    closeDeleteDialog,
    startClose,
  ]);

  const liveEditor = activeEditor && !activeEditor.isDestroyed ? activeEditor : null;
  const activeNote =
    visibleNotes.find((n) => String(n.id) === String(activeId)) || rightNote || leftNote;
  const anyDirty = Object.values(dirtyMap).some(Boolean);
  const totalNotes = visibleNotes.length;
  const showList = listOpen && (compact ? totalNotes >= 1 : totalNotes >= 2);
  const pageLabel = single
    ? `Page ${currentSpread + 1} of ${Math.max(1, totalNotes)}`
    : `Pages ${2 * currentSpread + 1}–${2 * currentSpread + 2} of ${Math.max(
        2,
        totalNotes + (totalNotes % 2)
      )}`;

  const cssVars = {
    '--accent': theme.accent,
    '--soft': theme.soft,
    '--ink': theme.ink,
    '--page': theme.page,
    '--line': theme.line,
    '--gutter': theme.gutter,
    '--font': theme.font,
    '--fs': single
      ? notebook.id === 'personal'
        ? '27px'
        : '22px'
      : notebook.id === 'personal'
        ? '23px'
        : '18px',
    '--edge': theme.edge,
    '--leatherA': theme.leather[0],
    '--leatherB': theme.leather[1],
    '--paper': `url(${paperTexture})`,
  };

  const renderSlot = (note, look, pageNumber, polaroid) =>
    note ? (
      <NotebookBookPage
        key={note.id}
        note={note}
        draft={draftEdits[String(note.id)]}
        persistedBaseline={persistedBaselines[String(note.id)]}
        getDraftForNote={getDraftForNote}
        onBaselineConsumed={consumePersistedBaseline}
        notebookId={notebook.id}
        theme={theme}
        look={look}
        pageNumber={pageNumber}
        showPolaroid={polaroid}
        focusOn={String(focusId) === String(note.id)}
        fresh={String(freshId) === String(note.id)}
        deletingNoteId={deletingNoteId}
        onFocusEditor={(ed, id) => {
          setActiveEditor(ed);
          setActiveId(id);
        }}
        onSavePage={handleSavePage}
        onToggleMeta={handleToggleMeta}
        onDiscardDraft={handleDiscardDraft}
        onDirtyChange={handleDirtyChange}
        onDraftChange={handleDraftChange}
        onAskDelete={requestDelete}
      />
    ) : (
      <GhostPage
        key={`ghost-${look}`}
        look={look}
        onNew={() => addDraftPage('note')}
        label={look === 'left' ? 'Start the first page' : 'Begin a new page'}
      />
    );

  return (
    <div
      className={styles.root}
      data-bg={bgVisible ? '1' : '0'}
      data-ui={uiVisible ? '1' : '0'}
      data-compact={compact ? '1' : '0'}
      style={cssVars}
    >
      <div className={styles.veil} />

      {!compact && (
        <DashboardSidebar
          isDrawerOpen={false}
          setIsDrawerOpen={() => {}}
          onNavigate={onNavigate}
          activeNav="notebooks"
          selectedNotebook={notebook}
          selectSidebarDestination={(dest) => {
            if (dest === 'home' || dest === 'notebooks') startClose();
            else if (dest === 'profile') startClose('profile');
          }}
        />
      )}

      {showList && (
        <NotebookNotesList
          notebookName={notebook.name}
          notes={visibleNotes}
          visibleNoteIds={[leftNote?.id, rightNote?.id].filter(Boolean)}
          overlay={compact}
          onClose={() => setListOpen(false)}
          onJumpToNote={(id) => jumpToNote(id)}
          onEditNote={(n) => jumpToNote(n.id, true)}
          onRequestDelete={requestDelete}
          onCreateNewNote={() => addDraftPage('note')}
          deletingNoteId={deletingNoteId}
        />
      )}

      <section className={styles.content} aria-label={`${notebook.name} notebook`}>
        <header className={`${styles.top} ${styles.fade}`}>
          <div className={styles.crumbs}>
            <button type="button" className={styles.back} onClick={startClose}>
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M19 12H5m6-6-6 6 6 6" />
              </svg>
              <span>Back to Notebooks</span>
            </button>
            <p>
              My Notebooks <i>/</i> {notebook.name} <i>/</i>{' '}
              <b>{activeNote?.title || 'Untitled page'}</b>
            </p>
          </div>

          <div className={styles.tools}>
            {totalNotes >= 1 && (
              <button
                type="button"
                className={styles.round}
                aria-label={listOpen ? 'Hide pages list' : 'Show pages list'}
                aria-pressed={listOpen}
                onClick={() => setListOpen((prev) => !prev)}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
                  <path d="M9.5 5v14" />
                </svg>
              </button>
            )}

            <label className={styles.mood}>
              <span>Mood:</span>
              <select
                value={activeNote?.mood || 'calm'}
                disabled={!activeNote}
                aria-label="Mood"
                onChange={(event) => {
                  if (activeNote) {
                    handleToggleMeta(activeNote.id, 'mood', event.target.value);
                  }
                }}
              >
                {NOTE_MOODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.emoji} {m.label}
                  </option>
                ))}
              </select>
            </label>

            <span
              className={`${styles.saved} ${anyDirty ? styles.unsavedTag : ''}`}
              role="status"
            >
              {isLoadingNotes
                ? 'Syncing…'
                : anyDirty
                  ? 'Unsaved changes'
                  : `${formatSavedLabel(savedAt)} ✓`}
            </span>

            <button
              type="button"
              className={styles.newPage}
              onClick={() => addDraftPage('note')}
            >
              <PlusIcon width={16} height={16} />
              <span>New Page</span>
            </button>

            <DashboardUtilityControls
              extraClass={`${styles.utilityWrap} ${styles.hideSm}`}
              avatarInitial={avatarInitial}
              user={user}
              notes={allNotes}
              isLoadingNotes={isLoadingNotes}
              openMenu={openMenu}
              setOpenMenu={setOpenMenu}
              onOpenNewNote={() => addDraftPage('note')}
              onOpenProfile={() => startClose('profile')}
              onLogout={onLogout}
              isLoggingOut={isLoggingOut}
            />
          </div>
        </header>

        <div className={`${styles.tool} ${styles.fade}`}>
          <NoteRichToolbar editor={liveEditor} />
        </div>

        <div ref={stageRef} className={styles.stage}>
          <div
            ref={bookRef}
            className={styles.fit}
            style={{ width: dims.w * scale, height: dims.h * scale }}
          >
            <div className={styles.scaler} style={{ transform: `scale(${scale})` }}>
              <div
                className={bookStyles.book}
                data-single={single ? '1' : '0'}
                style={{ width: dims.w, height: dims.h }}
              >
                <div
                  className={bookStyles.spread}
                  data-shown={shown ? '1' : '0'}
                  data-left={leftHidden && !single ? '0' : '1'}
                >
                  <div className={bookStyles.leather} />
                  <div className={bookStyles.tabs} aria-hidden="true">
                    {Array.from({ length: TAB_COUNT }, (_, i) => (
                      <i
                        key={i}
                        style={{
                          background: NOTEBOOK_TAB_COLORS[i % NOTEBOOK_TAB_COLORS.length],
                        }}
                      />
                    ))}
                  </div>
                  <div className={bookStyles.pages}>
                    {single ? (
                      renderSlot(leftNote, 'right', currentSpread + 1, true)
                    ) : (
                      <>
                        {renderSlot(leftNote, 'left', 2 * currentSpread + 1, true)}
                        {renderSlot(rightNote, 'right', 2 * currentSpread + 2, false)}
                      </>
                    )}
                  </div>
                  <div className={bookStyles.rings} aria-hidden="true">
                    {Array.from({ length: RING_COUNT }, (_, i) => (
                      <i key={i} />
                    ))}
                  </div>
                </div>

                {leaf && (
                  <div
                    key={leaf.key}
                    className={`${bookStyles.leaf} ${bookStyles[leaf.kind]}`}
                    data-run={leaf.run}
                  >
                    <div className={`${bookStyles.face} ${bookStyles.front}`}>
                      {leaf.kind === 'cover' ? (
                        <img src={notebook.cover} alt="" draggable="false" />
                      ) : (
                        <div className={bookStyles.blank} data-rule={theme.rule} />
                      )}
                    </div>
                    <div className={`${bookStyles.face} ${bookStyles.back}`}>
                      {leaf.kind === 'cover' ? (
                        <div className={bookStyles.inside}>
                          <NotebookThemeArt
                            decor={theme.decor}
                            className={bookStyles.insideArt}
                          />
                        </div>
                      ) : (
                        <div className={bookStyles.blank} data-rule={theme.rule} />
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <footer className={`${styles.pager} ${styles.fade}`}>
          <button
            type="button"
            disabled={currentSpread <= 0}
            aria-label="Previous pages"
            onClick={() => goSpread(Math.max(0, currentSpread - 1))}
          >
            ‹
          </button>
          <span>{pageLabel}</span>
          <button
            type="button"
            disabled={currentSpread >= maxSpread}
            aria-label="Next pages"
            onClick={() => goSpread(Math.min(maxSpread, currentSpread + 1))}
          >
            ›
          </button>
        </footer>
      </section>

      {deleteTarget &&
        createPortal(
          <div
            className={styles.scrim}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeDeleteDialog();
            }}
          >
            <div
              className={styles.dialog}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="dlg-delete-title"
              aria-describedby="dlg-delete-desc"
            >
              <svg
                className={styles.dlgIcon}
                viewBox="0 0 24 24"
                width="30"
                height="30"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
              </svg>
              <h2 id="dlg-delete-title">Do you want to delete this page?</h2>
              <p id="dlg-delete-desc">
                “{deleteTarget.displayTitle}” will be removed from {notebook.name}. This
                can’t be undone.
              </p>
              {deleteError && (
                <p className={styles.dlgErr} role="alert">
                  {deleteError}
                </p>
              )}
              <div className={styles.dlgBtns}>
                <button
                  ref={deleteCancelRef}
                  type="button"
                  className={styles.keep}
                  disabled={Boolean(deletingNoteId)}
                  onClick={closeDeleteDialog}
                >
                  Keep it
                </button>
                <button
                  type="button"
                  className={styles.del}
                  disabled={Boolean(deletingNoteId)}
                  onClick={confirmDelete}
                >
                  {deletingNoteId ? 'Deleting…' : 'Yes, delete'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {closePrompt &&
        createPortal(
          <div
            className={styles.scrim}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isResolvingClose) {
                setClosePrompt(false);
                setCloseError('');
                pendingSpreadRef.current = null;
              }
            }}
          >
            <div
              className={styles.dialog}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="dlg-unsaved-title"
              aria-describedby="dlg-unsaved-desc"
            >
              <h2 id="dlg-unsaved-title">You have unsaved changes</h2>
              <p id="dlg-unsaved-desc">
                Save your page edits before leaving this notebook or changing pages.
              </p>
              {closeError && (
                <p className={styles.dlgErr} role="alert">{closeError}</p>
              )}
              <div className={styles.dlgBtns}>
                <button
                  type="button"
                  className={styles.keep}
                  disabled={isResolvingClose}
                  onClick={() => resolveUnsavedChanges('stay')}
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  className={styles.keep}
                  disabled={isResolvingClose}
                  onClick={() => resolveUnsavedChanges('discard')}
                >
                  Discard changes
                </button>
                <button
                  type="button"
                  className={styles.del}
                  disabled={isResolvingClose}
                  onClick={() => resolveUnsavedChanges('save')}
                >
                  {isResolvingClose ? 'Saving…' : 'Save and continue'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {flying && (
        <div ref={flyerRef} className={styles.flyer}>
          <img src={notebook.cover} alt="" draggable="false" />
        </div>
      )}

      <NotebookMagic
        ref={magicRef}
        petals={0}
        tone={notebook.id === 'magical' ? 'violet' : 'rose'}
      />
    </div>
  );
}
