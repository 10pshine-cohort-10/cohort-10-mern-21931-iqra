import { useEffect, useRef } from 'react';
import { CloseIcon, PlusIcon, TrashIcon } from './DashboardIcons';

export function DashboardModals({
  activeModal,
  closeModal,
  modalError,
  isSubmittingModal,
  allNotebooks,
  targetNotebookId,
  setTargetNotebookId,
  noteTitle,
  setNoteTitle,
  noteContent,
  setNoteContent,
  handleSaveNoteModal,
  checklistItems,
  setChecklistItems,
  handleSaveChecklistModal,
  newNotebookName,
  setNewNotebookName,
  COVER_THEMES,
  newNotebookTheme,
  setNewNotebookTheme,
  handleSaveNewNotebookModal,
}) {
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!activeModal) {
      previousFocusRef.current?.focus();
      previousFocusRef.current = null;
      return undefined;
    }

    if (!previousFocusRef.current) {
      previousFocusRef.current = document.activeElement;
    }

    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const getFocusableElements = () =>
      Array.from(
        dialog.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        )
      );

    getFocusableElements()[0]?.focus();

    function trapFocus(event) {
      if (event.key !== 'Tab') return;

      const focusable = getFocusableElements();

      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    dialog.addEventListener('keydown', trapFocus);

    return () => {
      dialog.removeEventListener('keydown', trapFocus);
    };
  }, [activeModal]);

  return (
    <>      {activeModal === 'note' && (
        <div
          className="scrapbook-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            className="scrapbook-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="note-modal-title"
          >
            <div className="scrapbook-modal-header">
              <h2 id="note-modal-title" className="scrapbook-modal-title">
                New Note
              </h2>
              <button
                type="button"
                className="utility-icon-btn"
                onClick={closeModal}
                aria-label="Close modal"
                disabled={isSubmittingModal}
              >
                <CloseIcon width={18} height={18} />
              </button>
            </div>

            {modalError && (
              <div className="scrapbook-alert" role="alert">
                {modalError}
              </div>
            )}

            <form className="scrapbook-form-stack" onSubmit={handleSaveNoteModal}>
              <div className="scrapbook-field">
                <label className="scrapbook-field-label" htmlFor="note-notebook">
                  Notebook
                </label>
                <select
                  id="note-notebook"
                  className="scrapbook-select"
                  value={targetNotebookId}
                  onChange={(event) => setTargetNotebookId(event.target.value)}
                  disabled={isSubmittingModal}
                >
                  {allNotebooks.map((nb) => (
                    <option key={nb.id} value={nb.id}>
                      {nb.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="scrapbook-field">
                <label className="scrapbook-field-label" htmlFor="note-title">
                  Title
                </label>
                <input
                  id="note-title"
                  className="scrapbook-input"
                  value={noteTitle}
                  onChange={(event) => setNoteTitle(event.target.value)}
                  placeholder="Give your page a title"
                  maxLength={200}
                  required
                  disabled={isSubmittingModal}
                />
              </div>

              <div className="scrapbook-field">
                <label className="scrapbook-field-label" htmlFor="note-content">
                  Content (optional)
                </label>
                <textarea
                  id="note-content"
                  className="scrapbook-textarea"
                  value={noteContent}
                  onChange={(event) => setNoteContent(event.target.value)}
                  placeholder="Write your thoughts here…"
                  rows={5}
                  disabled={isSubmittingModal}
                />
              </div>

              <div className="scrapbook-modal-footer">
                <button
                  type="button"
                  className="scrapbook-back-btn"
                  onClick={closeModal}
                  disabled={isSubmittingModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="scrapbook-pill-btn scrapbook-pill-btn-pink"
                  disabled={isSubmittingModal}
                >
                  {isSubmittingModal ? 'Saving…' : 'Save Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'checklist' && (
        <div
          className="scrapbook-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            className="scrapbook-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="checklist-modal-title"
          >
            <div className="scrapbook-modal-header">
              <h2 id="checklist-modal-title" className="scrapbook-modal-title">
                New Checklist
              </h2>
              <button
                type="button"
                className="utility-icon-btn"
                onClick={closeModal}
                aria-label="Close modal"
                disabled={isSubmittingModal}
              >
                <CloseIcon width={18} height={18} />
              </button>
            </div>

            {modalError && (
              <div className="scrapbook-alert" role="alert">
                {modalError}
              </div>
            )}

            <form
              className="scrapbook-form-stack"
              onSubmit={handleSaveChecklistModal}
            >
              <div className="scrapbook-field">
                <label
                  className="scrapbook-field-label"
                  htmlFor="checklist-notebook"
                >
                  Notebook
                </label>
                <select
                  id="checklist-notebook"
                  className="scrapbook-select"
                  value={targetNotebookId}
                  onChange={(event) => setTargetNotebookId(event.target.value)}
                  disabled={isSubmittingModal}
                >
                  {allNotebooks.map((nb) => (
                    <option key={nb.id} value={nb.id}>
                      {nb.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="scrapbook-field">
                <label className="scrapbook-field-label" htmlFor="checklist-title">
                  Checklist Title
                </label>
                <input
                  id="checklist-title"
                  className="scrapbook-input"
                  value={noteTitle}
                  onChange={(event) => setNoteTitle(event.target.value)}
                  placeholder="Today’s tasks"
                  maxLength={200}
                  required
                  disabled={isSubmittingModal}
                />
              </div>

              <div className="scrapbook-field">
                <span className="scrapbook-field-label">Items</span>
                <div className="checklist-items-editor">
                  {checklistItems.map((item, idx) => (
                    <div className="checklist-item-row" key={item.id}>
                      <input
                        type="checkbox"
                        className="checklist-checkbox"
                        disabled={isSubmittingModal}
                        checked={item.done}
                        onChange={(event) =>
                          setChecklistItems((prev) =>
                            prev.map((row) =>
                              row.id === item.id
                                ? { ...row, done: event.target.checked }
                                : row
                            )
                          )
                        }
                        aria-label={`Mark item ${idx + 1} complete`}
                      />
                      <input
                        type="text"
                        className="scrapbook-input"
                        value={item.text}
                        onChange={(event) =>
                          setChecklistItems((prev) =>
                            prev.map((row) =>
                              row.id === item.id
                                ? { ...row, text: event.target.value }
                                : row
                            )
                          )
                        }
                        placeholder={`Task ${idx + 1}`}
                        disabled={isSubmittingModal}
                      />
                      {checklistItems.length > 1 && (
                        <button
                          type="button"
                          className="notebook-icon-btn notebook-icon-btn-danger"
                          disabled={isSubmittingModal}
                          aria-label={`Remove task ${idx + 1}`}
                          onClick={() =>
                            setChecklistItems((prev) =>
                              prev.filter((row) => row.id !== item.id)
                            )
                          }
                        >
                          <TrashIcon />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="scrapbook-back-btn"
                  onClick={() =>
                    setChecklistItems((prev) => [
                      ...prev,
                      { id: Date.now() + prev.length, text: '', done: false },
                    ])
                  }
                  disabled={isSubmittingModal}
                >
                  <PlusIcon width={15} height={15} />
                  <span>Add Item</span>
                </button>
              </div>

              <div className="scrapbook-modal-footer">
                <button
                  type="button"
                  className="scrapbook-back-btn"
                  onClick={closeModal}
                  disabled={isSubmittingModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="scrapbook-pill-btn scrapbook-pill-btn-peach"
                  disabled={isSubmittingModal}
                >
                  {isSubmittingModal ? 'Saving…' : 'Save Checklist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'notebook' && (
        <div
          className="scrapbook-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            className="scrapbook-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notebook-modal-title"
          >
            <div className="scrapbook-modal-header">
              <h2 id="notebook-modal-title" className="scrapbook-modal-title">
                New Notebook
              </h2>
              <button
                type="button"
                className="utility-icon-btn"
                onClick={closeModal}
                aria-label="Close modal"
              >
                <CloseIcon width={18} height={18} />
              </button>
            </div>

            {modalError && (
              <div className="scrapbook-alert" role="alert">
                {modalError}
              </div>
            )}

            <form
              className="scrapbook-form-stack"
              onSubmit={handleSaveNewNotebookModal}
            >
              <div className="scrapbook-field">
                <label
                  className="scrapbook-field-label"
                  htmlFor="new-notebook-name"
                >
                  Notebook Name
                </label>
                <input
                  id="new-notebook-name"
                  className="scrapbook-input"
                  value={newNotebookName}
                  onChange={(event) => setNewNotebookName(event.target.value)}
                  placeholder="e.g. Reading Journal"
                  maxLength={32}
                  required
                />
              </div>

              <div className="scrapbook-field">
                <span className="scrapbook-field-label">Cover Style</span>
                <div className="theme-picker-grid">
                  {Object.entries(COVER_THEMES).map(([themeKey, themeCfg]) => (
                    <button
                      key={themeKey}
                      type="button"
                      className={`theme-choice-btn ${
                        newNotebookTheme === themeKey ? 'is-selected' : ''
                      }`}
                      aria-pressed={newNotebookTheme === themeKey}
                      onClick={() => setNewNotebookTheme(themeKey)}
                    >
                      <img
                        src={themeCfg.cover}
                        alt=""
                        className="theme-choice-thumb"
                      />
                      <span>
                        {themeKey.charAt(0).toUpperCase() + themeKey.slice(1)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="scrapbook-modal-footer">
                <button
                  type="button"
                  className="scrapbook-back-btn"
                  onClick={closeModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="scrapbook-pill-btn scrapbook-pill-btn-pink"
                >
                  Create Notebook
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
