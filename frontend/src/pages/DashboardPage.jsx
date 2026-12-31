import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getApiErrorMessage } from '../api/authApi';
import apiClient, { getAuthSessionVersion } from '../api/apiClient';
import {
  createNote,
  deleteNote,
  getNotes,
  updateNote,
} from '../api/notesApi';
import { useAuth } from '../context/auth-context';
import {
  buildChecklistHtml,
  getAllNotebooks,
  getDashboardGreeting,
  getDashboardTagline,
  getFirstName,
  getMatchingNotes,
  hasVisitedDashboard,
  loadWorkspaceState,
  markDashboardVisited,
  resetDashboardSearch,
  resolveNoteNotebookId,
  saveWorkspaceState,
} from '../components/dashboard/notebooks';
import { NotebookDetailView } from '../components/dashboard/NotebookDetailView';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { DashboardSearch } from '../components/dashboard/DashboardSearch';
import { DashboardModals } from '../components/dashboard/DashboardModals';
import { NotebookGrid } from '../components/dashboard/NotebookGrid';
import { QuickActions } from '../components/dashboard/QuickActions';
import { removeDeletedNote } from '../components/dashboard/noteDeletion';
import {
  isCurrentOwner,
  markNoteDeleted,
  mergeFetchedNotes,
} from '../components/dashboard/notebookHelpers';
import plateTopL from '../assets/dashboard/plate-top-L.jpg';
import plateTopM from '../assets/dashboard/plate-top-M.jpg';
import plateTopR from '../assets/dashboard/plate-top-R.jpg';
import plateBodyL from '../assets/dashboard/plate-body-L.jpg';
import plateBodyM from '../assets/dashboard/plate-body-M.jpg';
import plateBodyR from '../assets/dashboard/plate-body-R.jpg';
import './DashboardPage.css';

const NoteEditorView = lazy(() => import('../components/dashboard/NoteEditorView'));
const HEADER_SCALE = 0.9;

/**
 * Request binding used to keep a note write attached to its original auth session.
 * @typedef {Object} NoteSaveRequestContext
 * @property {number} [expectedAuthSessionVersion]
 * @property {string | number} [expectedOwnerId]
 */

/**
 * Dashboard note shape returned by the notes API.
 * @typedef {Object} DashboardNote
 * @property {string | number} id
 * @property {string} title
 * @property {string | null} content
 * @property {string} [createdAt]
 * @property {string} [updatedAt]
 */

/** @typedef {{ title?: string, content?: string }} NoteSaveUpdates */

function useStretch(pageRef) {
  useLayoutEffect(() => {
    const el = pageRef.current;
    if (!el) return undefined;

    const apply = () => {
      const w = el.clientWidth;
      const h = window.innerHeight;
      const ss = Math.min(w / 1672, h / 941);
      const mainW = w - 305 * ss;
      const ux = mainW / 1367;
      const uy = h / (679 + 236 * HEADER_SCALE);
      const u = Math.min(ux, uy);
      const e = ux > uy ? Math.min(1, (mainW / u - 1367) / 400) : 0;
      const k = ux > uy ? 1 : Math.min(1.4, Math.max(1, (h - 236 * HEADER_SCALE * u) / (679 * u)));
      el.style.setProperty('--u', `${u}px`);
      el.style.setProperty('--e', String(e));
      el.style.setProperty('--k', String(k));
    };

    apply();
    window.addEventListener('resize', apply);
    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(apply);
      observer.observe(el);
    }
    return () => {
      window.removeEventListener('resize', apply);
      observer?.disconnect();
    };
  }, [pageRef]);
}

function DashboardPageContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const userId = user?.id;
  const firstName = getFirstName(user?.fullName);
  const avatarInitial = firstName.charAt(0).toUpperCase();

  const [visitRecord] = useState(() => ({
    ownerId: userId,
    isReturning: hasVisitedDashboard(userId),
  }));
  const isReturningVisitor =
    visitRecord.ownerId === userId
      ? visitRecord.isReturning
      : hasVisitedDashboard(userId);
  const greetingText = getDashboardGreeting(user?.fullName, isReturningVisitor);
  const greetingTagline = getDashboardTagline(isReturningVisitor);

  const [notesRecord, setNotesRecord] = useState(() => ({
    ownerId: userId,
    notes: [],
  }));
  const notes = useMemo(
    () => (notesRecord.ownerId === userId ? notesRecord.notes : []),
    [notesRecord, userId]
  );
  const setNotes = useCallback((updater) => {
    setNotesRecord((previous) => {
      const current = previous.ownerId === userId ? previous.notes : [];
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { ownerId: userId, notes: next };
    });
  }, [userId]);
  const [notesRequestState, setNotesRequestState] = useState(() => ({
    ownerId: userId,
    isLoading: Boolean(userId),
    error: '',
  }));
  const requestStateIsCurrent = notesRequestState.ownerId === userId;
  const isLoadingNotes = requestStateIsCurrent
    ? notesRequestState.isLoading
    : Boolean(userId);
  const notesError = requestStateIsCurrent ? notesRequestState.error : '';
  const [logoutError, setLogoutError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [revalidatedSession, setRevalidatedSession] = useState(null);

  const [workspaceRecord, setWorkspaceRecord] = useState(() => ({
    ownerId: userId,
    state: loadWorkspaceState(userId),
  }));
  const workspaceState =
    workspaceRecord.ownerId === userId
      ? workspaceRecord.state
      : loadWorkspaceState(userId);

  function setWorkspaceState(updater) {
    setWorkspaceRecord((prev) => {
      const current =
        prev.ownerId === userId ? prev.state : loadWorkspaceState(userId);
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { ownerId: userId, state: next };
    });
  }
  const [activeNav, setActiveNav] = useState('home'); // 'home' | 'notebooks' | 'profile'
  const [selectedNotebookId, setSelectedNotebookId] = useState(null);
  const [notebookFromRect, setNotebookFromRect] = useState(null);
  const [notebookCreateMode, setNotebookCreateMode] = useState(null);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [focusedNoteId, setFocusedNoteId] = useState(null);
  const [isCreatingNote, setIsCreatingNote] = useState(false);
  const [openingNotebookId, setOpeningNotebookId] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [notebookFilter, setNotebookFilter] = useState('all');
  const [notebookSort, setNotebookSort] = useState('default');
  const [openMenu, setOpenMenu] = useState(null); // 'profile' | 'notifications' | 'filter' | null

  // Modal state: 'note' | 'checklist' | 'notebook' | null
  const [activeModal, setActiveModal] = useState(null);
  const [targetNotebookId, setTargetNotebookId] = useState('notes');
  const [noteTitle, setNoteTitle] = useState('');
  const [checklistItems, setChecklistItems] = useState([
    { id: 1, text: '', done: false },
    { id: 2, text: '', done: false },
  ]);
  const currentUserIdRef = useRef(userId);
  const [modalSubmissionRecord, setModalSubmissionRecord] = useState({
    ownerId: userId,
    isSubmitting: false,
  });
  const isSubmittingModal =
    modalSubmissionRecord.ownerId === userId && modalSubmissionRecord.isSubmitting;
  const setIsSubmittingModal = (isSubmitting) => {
    if (!isCurrentOwner(currentUserIdRef.current, userId)) return;
    setModalSubmissionRecord({ ownerId: userId, isSubmitting });
  };
  const [modalError, setModalError] = useState('');

  const pageRef = useRef(null);
  const notesRequestVersion = useRef(0);
  const deletedNoteIdsRef = useRef({ ownerId: userId, ids: new Set() });
  const notebooksSectionRef = useRef(null);
  const openTimerRef = useRef(null);

  useStretch(pageRef);

  useLayoutEffect(() => {
    currentUserIdRef.current = userId;
    deletedNoteIdsRef.current = { ownerId: userId, ids: new Set() };
  }, [userId]);

  useEffect(() => {
    if (userId) {
      markDashboardVisited(userId);
    }
  }, [userId]);

  useEffect(() => {
    return () => {
      if (openTimerRef.current) {
        window.clearTimeout(openTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    saveWorkspaceState(userId, workspaceState);
  }, [userId, workspaceState]);

  useEffect(() => {
    let isCurrent = true;
    const requestVersion = ++notesRequestVersion.current;

    if (!userId) {
      return () => {
        isCurrent = false;
      };
    }

    async function loadAllNotes() {
      const pageSize = 100;
      const collected = [];
      let offset = 0;
      let total = Infinity;
      let observedDeletionCount =
        deletedNoteIdsRef.current.ownerId === userId
          ? deletedNoteIdsRef.current.ids.size
          : 0;

      while (offset < total) {
        const data = await getNotes({ limit: pageSize, offset });
        const currentDeletionCount =
          deletedNoteIdsRef.current.ownerId === userId
            ? deletedNoteIdsRef.current.ids.size
            : 0;

        if (currentDeletionCount !== observedDeletionCount) {
          collected.length = 0;
          offset = 0;
          total = Infinity;
          observedDeletionCount = currentDeletionCount;
          continue;
        }

        const batch = Array.isArray(data?.notes) ? data.notes : [];
        collected.push(...batch);
        total = Number(data?.pagination?.total ?? collected.length);
        offset += batch.length;

        if (batch.length === 0 || batch.length < pageSize) {
          break;
        }
      }

      return collected;
    }

    async function runLoad() {
      try {
        const allNotes = await loadAllNotes();

        if (
          !isCurrent ||
          currentUserIdRef.current !== userId ||
          requestVersion !== notesRequestVersion.current
        ) {
          return;
        }

        const deletedIds =
          deletedNoteIdsRef.current.ownerId === userId
            ? deletedNoteIdsRef.current.ids
            : new Set();

        setNotes((current) =>
          mergeFetchedNotes(current, allNotes, deletedIds)
        );
        setNotesRequestState({ ownerId: userId, isLoading: true, error: '' });
      } catch (error) {
        if (
          isCurrent &&
          currentUserIdRef.current === userId &&
          requestVersion === notesRequestVersion.current
        ) {
          setNotesRequestState({
            ownerId: userId,
            isLoading: true,
            error: getApiErrorMessage(error, 'Unable to load your notes right now.'),
          });
        }
      } finally {
        if (
          isCurrent &&
          currentUserIdRef.current === userId &&
          requestVersion === notesRequestVersion.current
        ) {
          setNotesRequestState((current) =>
            current.ownerId === userId
              ? { ...current, isLoading: false }
              : current
          );
        }
      }
    }

    runLoad();

    return () => {
      isCurrent = false;
    };
  }, [userId, setNotes]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setIsDrawerOpen(false);
        if (!isSubmittingModal) {
          setActiveModal(null);
        }
      }
    }

    function handlePointerDown(event) {
      if (!event.target.closest('[data-popover-container="true"]')) {
        setOpenMenu(null);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isSubmittingModal]);

  const allNotebooks = useMemo(() => getAllNotebooks(), []);

  const validNotebookIds = useMemo(
    () => new Set(allNotebooks.map((nb) => nb.id)),
    [allNotebooks]
  );

  const notesByNotebook = useMemo(() => {
    const grouped = new Map(allNotebooks.map((nb) => [nb.id, []]));
    for (const note of notes) {
      const nbId = resolveNoteNotebookId(
        note.id,
        workspaceState.noteNotebookMap,
        validNotebookIds
      );
      if (!grouped.has(nbId)) {
        grouped.set(nbId, []);
      }
      grouped.get(nbId).push(note);
    }
    return grouped;
  }, [allNotebooks, notes, workspaceState.noteNotebookMap, validNotebookIds]);

  const handleResetSearch = () => {
    resetDashboardSearch({
      setSearchQuery,
      setNotebookFilter,
      setNotebookSort,
    });
    setOpenMenu(null);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleNotebooks = useMemo(() => {
    const decorated = allNotebooks.map((nb) => ({
      ...nb,
      count: (notesByNotebook.get(nb.id) || []).length,
    }));

    const filtered = decorated.filter((nb) => {
      if (notebookFilter === 'with-entries' && nb.count === 0) return false;
      if (notebookFilter === 'empty' && nb.count > 0) return false;
      return true;
    });

    if (notebookSort === 'name') {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (notebookSort === 'count') {
      return [...filtered].sort((a, b) => b.count - a.count);
    }
    return filtered;
  }, [
    allNotebooks,
    notesByNotebook,
    notebookFilter,
    notebookSort,
  ]);

  const matchingNotes = useMemo(() => {
    if (!normalizedQuery || isLoadingNotes || notesError) {
      return [];
    }

    return getMatchingNotes(
      notes,
      normalizedQuery,
      allNotebooks,
      workspaceState.noteNotebookMap,
      validNotebookIds
    );
  }, [
    normalizedQuery,
    isLoadingNotes,
    notesError,
    notes,
    allNotebooks,
    workspaceState.noteNotebookMap,
    validNotebookIds,
  ]);

  const selectedNotebook = useMemo(
    () => allNotebooks.find((nb) => nb.id === selectedNotebookId) || null,
    [allNotebooks, selectedNotebookId]
  );

  const editingNote = useMemo(
    () =>
      editingNoteId === null
        ? null
        : notes.find((item) => String(item.id) === String(editingNoteId)) || null,
    [notes, editingNoteId]
  );

  function getShelfCardRect(notebookId) {
    if (typeof document === 'undefined') return null;
    const el = document.querySelector(`[data-nb="${notebookId}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  function openNoteComposer(preferredNotebookId) {
    const notebookId = preferredNotebookId || selectedNotebookId || 'notes';
    setTargetNotebookId(notebookId);
    setNotebookFromRect(selectedNotebookId ? null : getShelfCardRect(notebookId));
    setNotebookCreateMode('note');
    setSelectedNotebookId(notebookId);
    setFocusedNoteId(null);
    setActiveNav('notebooks');
    setEditingNoteId(null);
    setIsCreatingNote(false);
    setNoteTitle('');
    setModalError('');
    setActiveModal(null);
  }

  function openChecklistComposer(preferredNotebookId) {
    const notebookId = preferredNotebookId || selectedNotebookId || 'planner';
    setTargetNotebookId(notebookId);
    setNotebookFromRect(selectedNotebookId ? null : getShelfCardRect(notebookId));
    setNotebookCreateMode('checklist');
    setSelectedNotebookId(notebookId);
    setFocusedNoteId(null);
    setActiveNav('notebooks');
    setEditingNoteId(null);
    setIsCreatingNote(false);
    setNoteTitle('');
    setModalError('');
    setActiveModal(null);
  }

  function closeModal() {
    if (isSubmittingModal) return;
    setActiveModal(null);
    setModalError('');
  }

  async function handleSaveNoteModal(payload) {
    if (isSubmittingModal) {
      throw new Error('A note is already being saved.');
    }
    setIsSubmittingModal(true);
    setModalError('');

    try {
      const data = await createNote(payload, {
        expectedAuthSessionVersion: getAuthSessionVersion(),
        expectedOwnerId: userId,
      });
      if (!isCurrentOwner(currentUserIdRef.current, userId)) return;
      setNotes((current) => [data.note, ...current]);
      setWorkspaceState((prev) => ({
        ...prev,
        noteNotebookMap: {
          ...prev.noteNotebookMap,
          [String(data.note.id)]: targetNotebookId || 'notes',
        },
      }));
      setSelectedNotebookId(targetNotebookId || 'notes');
      setFocusedNoteId(data.note.id);
      setIsCreatingNote(false);
      setActiveModal(null);
      setNoteTitle('');
    } catch (error) {
      if (!isCurrentOwner(currentUserIdRef.current, userId)) return;
      throw new Error(
        getApiErrorMessage(error, 'Unable to create your note right now.'),
        { cause: error }
      );
    } finally {
      if (isCurrentOwner(currentUserIdRef.current, userId)) {
        setIsSubmittingModal(false);
      }
    }
  }

  async function handleSaveChecklistModal(event) {
    event.preventDefault();
    if (isSubmittingModal) return;

    const title = noteTitle.trim();
    if (!title) {
      setModalError('Please enter a checklist title.');
      return;
    }
    if (title.length > 200) {
      setModalError('Title must be 200 characters or fewer.');
      return;
    }

    const htmlContent = buildChecklistHtml(checklistItems);
    if (!htmlContent) {
      setModalError('Add at least one checklist item.');
      return;
    }

    setIsSubmittingModal(true);
    setModalError('');

    try {
      const data = await createNote(
        { title, content: htmlContent },
        {
          expectedAuthSessionVersion: getAuthSessionVersion(),
          expectedOwnerId: userId,
        }
      );
      if (!isCurrentOwner(currentUserIdRef.current, userId)) return;
      setNotes((current) => [data.note, ...current]);
      setWorkspaceState((prev) => ({
        ...prev,
        noteNotebookMap: {
          ...prev.noteNotebookMap,
          [String(data.note.id)]: targetNotebookId || 'planner',
        },
      }));
      setActiveModal(null);
      setNoteTitle('');
    } catch (error) {
      if (!isCurrentOwner(currentUserIdRef.current, userId)) return;
      setModalError(
        getApiErrorMessage(error, 'Unable to save your checklist right now.')
      );
    } finally {
      if (isCurrentOwner(currentUserIdRef.current, userId)) {
        setIsSubmittingModal(false);
      }
    }
  }

  /**
   * @param {string | number} noteId
   * @param {NoteSaveUpdates} updates
   * @param {NoteSaveRequestContext} [requestContext]
   * @returns {Promise<DashboardNote | false>}
   */
  async function handleUpdateNote(
    noteId,
    updates,
    requestContext = {}
  ) {
    const expectedAuthSessionVersion =
      requestContext.expectedAuthSessionVersion ?? getAuthSessionVersion();
    const expectedOwnerId = requestContext.expectedOwnerId ?? userId;
    try {
      const data = await updateNote(noteId, updates, {
        expectedAuthSessionVersion,
        expectedOwnerId,
      });
      if (!isCurrentOwner(currentUserIdRef.current, userId)) return false;
      setNotes((current) =>
        current.map((item) =>
          String(item.id) === String(noteId) ? data.note : item
        )
      );
      return data.note;
    } catch (error) {
      if (!isCurrentOwner(currentUserIdRef.current, userId)) return false;
      throw new Error(
        getApiErrorMessage(error, 'Unable to save note changes right now.'),
        { cause: error }
      );
    }
  }

  async function handleSaveEditedNote(noteId, updates) {
    const saved = await handleUpdateNote(noteId, updates);
    if (!saved || !isCurrentOwner(currentUserIdRef.current, userId)) return;
    setFocusedNoteId(noteId);
    setEditingNoteId(null);
  }

  async function handleDeleteNote(noteId) {
    try {
      await deleteNote(noteId);

      if (currentUserIdRef.current !== userId) return;

      const deletedNoteIds =
        deletedNoteIdsRef.current.ownerId === userId
          ? deletedNoteIdsRef.current.ids
          : new Set();

      markNoteDeleted(deletedNoteIds, noteId);
      deletedNoteIdsRef.current = { ownerId: userId, ids: deletedNoteIds };
      setNotes((current) => removeDeletedNote(current, noteId));
      if (String(editingNoteId) === String(noteId)) {
        setEditingNoteId(null);
      }
      setWorkspaceState((prev) => {
        const key = String(noteId);
        if (!Object.prototype.hasOwnProperty.call(prev.noteNotebookMap, key)) {
          return prev;
        }
        const nextMap = { ...prev.noteNotebookMap };
        delete nextMap[key];
        return { ...prev, noteNotebookMap: nextMap };
      });
    } catch (error) {
      if (!isCurrentOwner(currentUserIdRef.current, userId)) return;
      throw new Error(
        getApiErrorMessage(error, 'Unable to delete note right now.'),
        { cause: error }
      );
    }
  }

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setLogoutError('');
    setOpenMenu(null);
    setIsDrawerOpen(false);

    try {
      await logout();
      onNavigate('/', {
        notice: 'You have been signed out.',
        replace: true,
      });
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        'Unable to sign out right now. Please retry.'
      );
      setLogoutError(message);
      try {
        const response = await apiClient.get('/api/auth/me');
        const verifiedUser = response.data?.user;
        if (
          verifiedUser &&
          String(verifiedUser.id) === String(userId) &&
          isCurrentOwner(currentUserIdRef.current, userId)
        ) {
          setRevalidatedSession({
            ownerId: userId,
            version: getAuthSessionVersion(),
          });
        }
      } catch {
        // Keep notebook writes blocked when the current account cannot be verified.
      }
    } finally {
      setIsLoggingOut(false);
    }
  }

  /**
   * @param {string} notebookId
   * @param {Pick<DashboardNote, 'title' | 'content'>} payload
   * @param {NoteSaveRequestContext} [requestContext]
   * @returns {Promise<DashboardNote | undefined>}
   */
  async function handleCreateNotebookPage(
    notebookId,
    payload,
    requestContext = {}
  ) {
    const expectedAuthSessionVersion =
      requestContext.expectedAuthSessionVersion ?? getAuthSessionVersion();
    const expectedOwnerId = requestContext.expectedOwnerId ?? userId;
    try {
      const data = await createNote(payload, {
        expectedAuthSessionVersion,
        expectedOwnerId,
      });
      if (!isCurrentOwner(currentUserIdRef.current, userId)) return undefined;
      setNotes((current) => [data.note, ...current]);
      setWorkspaceState((prev) => ({
        ...prev,
        noteNotebookMap: {
          ...prev.noteNotebookMap,
          [String(data.note.id)]: notebookId || 'notes',
        },
      }));
      return data.note;
    } catch (error) {
      if (!isCurrentOwner(currentUserIdRef.current, userId)) return undefined;
      throw new Error(
        getApiErrorMessage(error, 'Unable to create your note right now.'),
        { cause: error }
      );
    }
  }

  function handleOpenNotebook(notebookId, cardRect = null) {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    const sourceRect = cardRect
      ? {
          left: cardRect.left,
          top: cardRect.top,
          width: cardRect.width,
          height: cardRect.height,
        }
      : getShelfCardRect(notebookId);

    setOpeningNotebookId(null);
    setNotebookFromRect(sourceRect);
    setNotebookCreateMode(null);
    setFocusedNoteId(null);
    setSelectedNotebookId(notebookId);
    setActiveNav('notebooks');
  }

  function selectSidebarDestination(destination) {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
      setOpeningNotebookId(null);
    }
    setActiveNav(destination);
    setEditingNoteId(null);
    setFocusedNoteId(null);
    setIsCreatingNote(false);
    setIsDrawerOpen(false);
    setOpenMenu(null);
    if (destination === 'home' || destination === 'notebooks') {
      setSelectedNotebookId(null);
      if (destination === 'notebooks') {
        requestAnimationFrame(() => {
          notebooksSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
        });
      }
    }
  }

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      })
    : 'Active member';

  const isDetailOrProfile = activeNav === 'profile';
  const isSearchingHome = !isDetailOrProfile && !selectedNotebook && Boolean(normalizedQuery);
  const stageClass = isDetailOrProfile
    ? 'is-detail-view'
    : isSearchingHome
      ? 'is-home-searching'
      : 'is-home-desktop';

  return (
    <div
      ref={pageRef}
      className="dashboard-scrapbook"
      style={{ '--f': HEADER_SCALE }}
    >
      <DashboardSidebar
        isDrawerOpen={isDrawerOpen}
        setIsDrawerOpen={setIsDrawerOpen}
        onNavigate={onNavigate}
        activeNav={activeNav}
        selectedNotebook={selectedNotebook}
        selectSidebarDestination={selectSidebarDestination}
      />

      <main className={`dashboard-main ${stageClass}`}>
        <div className={`dashboard-plate-stage ${stageClass}`}>
          {!isDetailOrProfile && (
            <div className="plate-layers" aria-hidden="true">
              <img className="plate-slice pTop pL" src={plateTopL} alt="" draggable="false" />
              <img className="plate-slice pTop pM" src={plateTopM} alt="" draggable="false" />
              <img className="plate-slice pTop pR" src={plateTopR} alt="" draggable="false" />
              {!normalizedQuery && (
                <>
                  <img className="plate-slice pBody pL" src={plateBodyL} alt="" draggable="false" />
                  <img className="plate-slice pBody pM" src={plateBodyM} alt="" draggable="false" />
                  <img className="plate-slice pBody pR" src={plateBodyR} alt="" draggable="false" />
                </>
              )}
            </div>
          )}

          <DashboardHeader
            greetingText={greetingText}
            greetingTagline={greetingTagline}
            avatarInitial={avatarInitial}
            user={user}
            notes={notes}
            isLoadingNotes={isLoadingNotes}
            openMenu={openMenu}
            setOpenMenu={setOpenMenu}
            onOpenNewNote={openNoteComposer}
            onOpenProfile={() => {
              setActiveNav('profile');
              setEditingNoteId(null);
              setIsCreatingNote(false);
              setSelectedNotebookId(null);
            }}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
            isDrawerOpen={isDrawerOpen}
            setIsDrawerOpen={setIsDrawerOpen}
            showBanner={!isDetailOrProfile}
          />

          <div className="dashboard-content-container">

          {logoutError && (
            <div className="scrapbook-alert" role="alert">
              {logoutError}
            </div>
          )}

          {notesError && (
            <div className="scrapbook-alert" role="alert">
              {notesError}
            </div>
          )}

          {activeNav === 'profile' && !selectedNotebook ? (
            <section className="profile-section-card" aria-labelledby="profile-heading">
              <div className="profile-identity-row">
                <div className="profile-large-avatar" aria-hidden="true">
                  {avatarInitial}
                </div>
                <div>
                  <h2 id="profile-heading" className="notebook-hero-title">
                    {user?.fullName}
                  </h2>
                  <p className="notebook-hero-desc">{user?.email}</p>
                </div>
              </div>

              <div className="profile-stats-grid">
                <div className="profile-stat-box">
                  <p className="profile-stat-label">Synced Notes</p>
                  <p className="profile-stat-value">
                    {isLoadingNotes ? 'Loading…' : notes.length}
                  </p>
                </div>
                <div className="profile-stat-box">
                  <p className="profile-stat-label">Notebooks</p>
                  <p className="profile-stat-value">{allNotebooks.length}</p>
                </div>
                <div className="profile-stat-box">
                  <p className="profile-stat-label">Member Since</p>
                  <p className="profile-stat-value">{memberSince}</p>
                </div>
              </div>

              <div className="notebook-detail-actions">
                <button
                  type="button"
                  className="scrapbook-back-btn"
                  onClick={() => selectSidebarDestination('home')}
                >
                  Back to Home
                </button>
                <button
                  type="button"
                  className="scrapbook-pill-btn scrapbook-pill-btn-pink"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                >
                  {isLoggingOut ? 'Logging out…' : 'Log Out'}
                </button>
              </div>
            </section>
          ) : isCreatingNote && selectedNotebook ? (
            <Suspense fallback={<div className="note-editor-loading" role="status">Loading editor…</div>}>
              <NoteEditorView
                key={`new-${selectedNotebook.id}`}
                notebook={selectedNotebook}
                notebooks={allNotebooks}
                note={{ id: null, title: '', content: '' }}
                isNewNote
                onNotebookChange={(notebookId) => {
                  setTargetNotebookId(notebookId);
                  setSelectedNotebookId(notebookId);
                }}
                onCancel={() => setIsCreatingNote(false)}
                onSave={handleSaveNoteModal}
              />
            </Suspense>
          ) : selectedNotebook && editingNote ? (
            <Suspense fallback={<div className="note-editor-loading" role="status">Loading editor…</div>}>
              <NoteEditorView
                key={editingNote.id}
                notebook={selectedNotebook}
                note={editingNote}
                onCancel={() => setEditingNoteId(null)}
                onSave={handleSaveEditedNote}
              />
            </Suspense>
          ) : (
            <>
              <DashboardSearch
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                openMenu={openMenu}
                setOpenMenu={setOpenMenu}
                notebookFilter={notebookFilter}
                setNotebookFilter={setNotebookFilter}
                notebookSort={notebookSort}
                setNotebookSort={setNotebookSort}
                onCreateNote={() => openNoteComposer(selectedNotebookId || 'notes')}
                normalizedQuery={normalizedQuery}
                matchingNotes={matchingNotes}
                notesError={notesError}
                isLoadingNotes={isLoadingNotes}
                onResetSearch={handleResetSearch}
                onSelectNote={(notebookId, noteId = null) => {
                  setNotebookFromRect(getShelfCardRect(notebookId));
                  setNotebookCreateMode(null);
                  setSelectedNotebookId(notebookId);
                  setFocusedNoteId(noteId);
                  setActiveNav('notebooks');
                }}
              />

              {!normalizedQuery && (
                <NotebookGrid
                  notebooks={visibleNotebooks}
                  openingNotebookId={openingNotebookId}
                  sectionRef={notebooksSectionRef}
                  onOpenNotebook={handleOpenNotebook}
                  onResetFilters={handleResetSearch}
                />
              )}
              <QuickActions
                onOpenNote={() => openNoteComposer('notes')}
                onOpenChecklist={() => openChecklistComposer('planner')}
              />
            </>
          )}
          </div>
        </div>
      </main>

      {selectedNotebook && !isCreatingNote && !editingNote && (
        <NotebookDetailView
          key={`${userId}-${selectedNotebook.id}`}
          userId={userId}
          authSessionVersion={getAuthSessionVersion()}
          revalidatedAuthSessionVersion={
            revalidatedSession &&
            String(revalidatedSession.ownerId) === String(userId)
              ? revalidatedSession.version
              : null
          }
          user={user}
          avatarInitial={avatarInitial}
          allNotes={notes}
          notebook={selectedNotebook}
          notes={notesByNotebook.get(selectedNotebook.id) || []}
          fromRect={notebookFromRect}
          initialCreateMode={notebookCreateMode}
          focusNoteId={focusedNoteId}
          isLoadingNotes={isLoadingNotes}
          openMenu={openMenu}
          setOpenMenu={setOpenMenu}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
          onNavigate={onNavigate}
          onOpenProfile={() => {
            setSelectedNotebookId(null);
            setNotebookFromRect(null);
            setNotebookCreateMode(null);
            setFocusedNoteId(null);
            setOpenMenu(null);
            setActiveNav('profile');
          }}
          onClosed={() => {
            setEditingNoteId(null);
            setFocusedNoteId(null);
            setNotebookFromRect(null);
            setNotebookCreateMode(null);
            setSelectedNotebookId(null);
            setActiveNav('home');
          }}
          onCreateNote={handleCreateNotebookPage}
          onUpdateNote={handleUpdateNote}
          onDeleteNote={handleDeleteNote}
        />
      )}

      <DashboardModals
        activeModal={activeModal}
        closeModal={closeModal}
        modalError={modalError}
        isSubmittingModal={isSubmittingModal}
        allNotebooks={allNotebooks}
        targetNotebookId={targetNotebookId}
        setTargetNotebookId={setTargetNotebookId}
        noteTitle={noteTitle}
        setNoteTitle={setNoteTitle}
        checklistItems={checklistItems}
        setChecklistItems={setChecklistItems}
        handleSaveChecklistModal={handleSaveChecklistModal}
      />
    </div>
  );
}

export function DashboardPage({ onNavigate }) {
  const { user } = useAuth();
  return <DashboardPageContent key={user?.id ?? 'guest'} onNavigate={onNavigate} />;
}
