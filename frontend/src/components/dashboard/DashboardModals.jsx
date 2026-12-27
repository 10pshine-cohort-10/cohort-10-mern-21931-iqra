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
  checklistItems,
  setChecklistItems,
  handleSaveChecklistModal,
}) {
  return (
    <>
      {activeModal === 'checklist' && (
        <div
          className="scrapbook-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div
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

    </>
  );
}
