import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getApiErrorMessage } from '../api/authApi';
import {
  createNote,
  deleteNote,
  getNotes,
  updateNote,
} from '../api/notesApi';
import { useAuth } from '../context/auth-context';
import {
  COVER_THEMES,
  buildChecklistHtml,
  getAllNotebooks,
  getDashboardGreeting,
  getFirstName,
  getMatchingNotes,
  hasVisitedDashboard,
  loadWorkspaceState,
  markDashboardVisited,
  mergeFetchedNotes,
  markNoteDeleted,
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
import {
  runUserScopedModalSubmission,
  syncUserScope,
} from '../components/dashboard/modalSubmission';
import './DashboardPage.css';

export function DashboardPage({ onNavigate }) {
  const { user, logout, sessionNotice } = useAuth();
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
  const setNotesError = useCallback((error) => {
    setNotesRequestState((current) => ({
      ownerId: userId,
      isLoading: current.ownerId === userId ? current.isLoading : Boolean(userId),
      error,
    }));
  }, [userId]);
  const setIsLoadingNotes = useCallback((isLoading) => {
    setNotesRequestState((current) => ({
      ownerId: userId,
      isLoading,
      error: current.ownerId === userId ? current.error : '',
    }));
  }, [userId]);
  const [logoutError, setLogoutError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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
  const [noteContent, setNoteContent] = useState('');
  const [checklistItems, setChecklistItems] = useState([
    { id: 1, text: '', done: false },
    { id: 2, text: '', done: false },
  ]);
  const [newNotebookName, setNewNotebookName] = useState('');
  const [newNotebookTheme, setNewNotebookTheme] = useState('sage');
  const [isSubmittingModal, setIsSubmittingModal] = useState(false);
  const [modalError, setModalError] = useState('');

  const notesRequestVersion = useRef(0);
  const currentUserIdRef = useRef(userId);
  const deletedNoteIdsRef = useRef({ ownerId: userId, ids: new Set() });
  const notebooksSectionRef = useRef(null);
  const openTimerRef = useRef(null);

  useLayoutEffect(() => {
    syncUserScope(currentUserIdRef, userId, () => {
      deletedNoteIdsRef.current = { ownerId: userId, ids: new Set() };
      setActiveModal(null);
      setIsSubmittingModal(false);
      setModalError('');
    });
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
      try {
        const allNotes = [];
        const limit = 100;
        let offset = 0;
        let total = Infinity;

        while (offset < total) {
          const data = await getNotes({ limit, offset });
          const pageNotes = Array.isArray(data?.notes) ? data.notes : [];

          allNotes.push(...pageNotes);

          total = Number(data?.pagination?.total ?? allNotes.length);
          offset += pageNotes.length;

          if (pageNotes.length === 0) break;
        }

        if (
          !isCurrent ||
          currentUserIdRef.current !== userId ||
          requestVersion !== notesRequestVersion.current
        ) {
          return;
        }

        setNotes((current) => {
          const deletedNoteIds =
            deletedNoteIdsRef.current.ownerId === userId
              ? deletedNoteIdsRef.current.ids
              : new Set();
          return mergeFetchedNotes(current, allNotes, deletedNoteIds);
        });

        setNotesRequestState({
          ownerId: userId,
          isLoading: false,
          error: '',
        });
      } catch (error) {
        if (
          isCurrent &&
          currentUserIdRef.current === userId &&
          requestVersion === notesRequestVersion.current
        ) {
          setNotesRequestState({
            ownerId: userId,
            isLoading: false,
            error: getApiErrorMessage(
              error,
              'Unable to load your notes right now.'
            ),
          });
        }
      }
    }

    loadAllNotes();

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

  const allNotebooks = useMemo(
    () => getAllNotebooks(workspaceState.customNotebooks),
    [workspaceState.customNotebooks]
  );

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

  function openNoteComposer(preferredNotebookId) {
    setTargetNotebookId(preferredNotebookId || selectedNotebookId || 'notes');
    setNoteTitle('');
    setNoteContent('');
    setModalError('');
    setActiveModal('note');
  }

  function openChecklistComposer(preferredNotebookId) {
    setTargetNotebookId(preferredNotebookId || selectedNotebookId || 'planner');
    setNoteTitle('');
    setChecklistItems([
      { id: Date.now(), text: '', done: false },
      { id: Date.now() + 1, text: '', done: false },
    ]);
    setModalError('');
    setActiveModal('checklist');
  }

  function openNewNotebookModal() {
    setNewNotebookName('');
    setNewNotebookTheme('sage');
    setModalError('');
    setActiveModal('notebook');
  }

  function closeModal() {
    if (isSubmittingModal) return;
    setActiveModal(null);
    setModalError('');
  }

  async function handleSaveNoteModal(event) {
    event.preventDefault();
    if (isSubmittingModal) return;

    const title = noteTitle.trim();
    if (!title) {
      setModalError('Please enter a title.');
      return;
    }
    if (title.length > 200) {
      setModalError('Title must be 200 characters or fewer.');
      return;
    }

    setIsSubmittingModal(true);
    setModalError('');

    const payload = { title };
    if (noteContent) {
      payload.content = noteContent;
    }

    const requestUserId = currentUserIdRef.current;

    try {
      await runUserScopedModalSubmission({
        userIdRef: currentUserIdRef,
        requestUserId,
        submit: () => createNote(payload),
        onSuccess: (data) => {
          setNotes((current) => [data.note, ...current]);
          setNotesError('');
          setIsLoadingNotes(false);
          setWorkspaceState((prev) => ({
            ...prev,
            noteNotebookMap: {
              ...prev.noteNotebookMap,
              [String(data.note.id)]: targetNotebookId || 'notes',
            },
          }));
          setActiveModal(null);
          setNoteTitle('');
          setNoteContent('');
        },
        onFailure: (error) =>
          setModalError(
            getApiErrorMessage(error, 'Unable to create your note right now.')
          ),
        onSettled: () => setIsSubmittingModal(false),
      });
    } catch (error) {
      if (currentUserIdRef.current !== requestUserId) return;
      setModalError(
        getApiErrorMessage(error, 'Unable to create your note right now.')
      );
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

    const requestUserId = currentUserIdRef.current;

    try {
      await runUserScopedModalSubmission({
        userIdRef: currentUserIdRef,
        requestUserId,
        submit: () => createNote({ title, content: htmlContent }),
        onSuccess: (data) => {
          setNotes((current) => [data.note, ...current]);
          setNotesError('');
          setIsLoadingNotes(false);
          setWorkspaceState((prev) => ({
            ...prev,
            noteNotebookMap: {
              ...prev.noteNotebookMap,
              [String(data.note.id)]: targetNotebookId || 'planner',
            },
          }));
          setActiveModal(null);
          setNoteTitle('');
        },
        onFailure: (error) =>
          setModalError(
            getApiErrorMessage(error, 'Unable to save your checklist right now.')
          ),
        onSettled: () => setIsSubmittingModal(false),
      });
    } catch (error) {
      if (currentUserIdRef.current !== requestUserId) return;
      setModalError(
        getApiErrorMessage(error, 'Unable to save your checklist right now.')
      );
    }
  }

  function handleSaveNewNotebookModal(event) {
    event.preventDefault();
    const cleanedName = newNotebookName.trim();
    if (!cleanedName) {
      setModalError('Please enter a notebook name.');
      return;
    }
    if (cleanedName.length > 32) {
      setModalError('Notebook name must be 32 characters or fewer.');
      return;
    }

    const slugBase = cleanedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id = `${slugBase || 'notebook'}-${Date.now().toString(36)}`;

    setWorkspaceState((prev) => ({
      ...prev,
      customNotebooks: [
        ...prev.customNotebooks,
        {
          id,
          name: cleanedName,
          theme: newNotebookTheme,
          description: 'Custom notebook shelf for your notes and lists.',
        },
      ],
    }));
    setActiveModal(null);
    setSelectedNotebookId(id);
    setActiveNav('notebooks');
  }

  async function handleUpdateNote(noteId, updates) {
    const requestUserId = currentUserIdRef.current;

    try {
      const data = await updateNote(noteId, updates);

      if (currentUserIdRef.current !== requestUserId) return;

      setNotes((current) =>
        current.map((item) => (item.id === noteId ? data.note : item))
      );
    } catch (error) {
      if (currentUserIdRef.current !== requestUserId) return;

      throw new Error(
        getApiErrorMessage(error, 'Unable to save note changes right now.'),
        { cause: error }
      );
    }
  }

  async function handleDeleteNote(noteId) {
    const requestUserId = currentUserIdRef.current;

    try {
      await deleteNote(noteId);

      if (currentUserIdRef.current !== requestUserId) return;

      const normalizedNoteId = String(noteId);
      if (deletedNoteIdsRef.current.ownerId === requestUserId) {
        markNoteDeleted(deletedNoteIdsRef.current.ids, noteId);
      }
      setNotes((current) =>
        current.filter((item) => String(item.id) !== normalizedNoteId)
      );
    } catch (error) {
      if (currentUserIdRef.current !== requestUserId) return;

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
      setLogoutError(
        getApiErrorMessage(error, 'Unable to sign out right now. Please retry.')
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  function handleOpenNotebook(notebookId) {
    if (openingNotebookId) {
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobileViewport =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 680px)').matches;

    const animationDurationMs = prefersReducedMotion
      ? 60
      : isMobileViewport
        ? 360
        : 540;

    setOpeningNotebookId(notebookId);
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      setOpeningNotebookId(null);
      setSelectedNotebookId(notebookId);
      setActiveNav('notebooks');
    }, animationDurationMs);
  }

  function selectSidebarDestination(destination) {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
      setOpeningNotebookId(null);
    }
    setActiveNav(destination);
    setIsDrawerOpen(false);
    setOpenMenu(null);
    if (
      destination === 'home' ||
      destination === 'notebooks' ||
      destination === 'profile'
    ) {
      setSelectedNotebookId(null);
      if (destination === 'notebooks') {
        setSearchQuery('');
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

  return (
    <div className="dashboard-scrapbook">
      <DashboardSidebar
        isDrawerOpen={isDrawerOpen}
        setIsDrawerOpen={setIsDrawerOpen}
        onNavigate={onNavigate}
        activeNav={activeNav}
        selectedNotebook={selectedNotebook}
        selectSidebarDestination={selectSidebarDestination}
      />

      <main className="dashboard-main">
        <div className="dashboard-plate-stage">
          <DashboardHeader
            greetingText={greetingText}
            avatarInitial={avatarInitial}
            user={user}
            notes={notes}
            isLoadingNotes={isLoadingNotes}
            openMenu={openMenu}
            setOpenMenu={setOpenMenu}
            onOpenNewNote={openNoteComposer}
            onOpenProfile={() => selectSidebarDestination('profile')}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
            isDrawerOpen={isDrawerOpen}
            setIsDrawerOpen={setIsDrawerOpen}
          />

          <div className="dashboard-content-container">

          {(logoutError || sessionNotice) && (
            <div className="scrapbook-alert" role="alert">
              {logoutError || sessionNotice}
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
          ) : selectedNotebook ? (
            <NotebookDetailView
              notebook={selectedNotebook}
              notes={notesByNotebook.get(selectedNotebook.id) || []}
              isLoadingNotes={isLoadingNotes}
              onBack={() => {
                setSelectedNotebookId(null);
                setActiveNav('home');
              }}
              onOpenNewNote={openNoteComposer}
              onOpenNewChecklist={openChecklistComposer}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
            />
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
                onCreateNotebook={openNewNotebookModal}
                normalizedQuery={normalizedQuery}
                matchingNotes={matchingNotes}
                notesError={notesError}
                isLoadingNotes={isLoadingNotes}
                onSelectNote={(notebookId) => {
                  setSelectedNotebookId(notebookId);
                  setActiveNav('notebooks');
                }}
              />

              {!normalizedQuery && (
                <NotebookGrid
                  notebooks={visibleNotebooks}
                  openingNotebookId={openingNotebookId}
                  sectionRef={notebooksSectionRef}
                  onOpenNotebook={handleOpenNotebook}
                  onResetFilters={() => {
                    setSearchQuery('');
                    setNotebookFilter('all');
                    setNotebookSort('default');
                  }}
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
        noteContent={noteContent}
        setNoteContent={setNoteContent}
        handleSaveNoteModal={handleSaveNoteModal}
        checklistItems={checklistItems}
        setChecklistItems={setChecklistItems}
        handleSaveChecklistModal={handleSaveChecklistModal}
        newNotebookName={newNotebookName}
        setNewNotebookName={setNewNotebookName}
        COVER_THEMES={COVER_THEMES}
        newNotebookTheme={newNotebookTheme}
        setNewNotebookTheme={setNewNotebookTheme}
        handleSaveNewNotebookModal={handleSaveNewNotebookModal}
      />
    </div>
  );
}
