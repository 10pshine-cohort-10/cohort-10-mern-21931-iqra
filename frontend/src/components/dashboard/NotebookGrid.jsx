import flowerIconImg from '../../assets/dashboard/flowericon.png';

export function NotebookGrid({
  notebooks,
  openingNotebookId,
  sectionRef,
  onOpenNotebook,
  onResetFilters,
}) {
  return (
    <section
      ref={sectionRef}
      className="notebooks-section"
      aria-labelledby="my-notebooks-heading"
    >
      <div className="section-title-bar">
        <img
          src={flowerIconImg}
          alt=""
          className="section-title-flower"
          aria-hidden="true"
        />
        <h2 id="my-notebooks-heading" className="section-title-heading">
          My Notebooks
        </h2>
        <i className="section-title-rule" aria-hidden="true" />
      </div>

      {notebooks.length === 0 ? (
        <div className="notebook-empty-card">
          <p className="notebook-empty-copy">
            No notebooks match your current search or filter.
          </p>
          <button
            type="button"
            className="scrapbook-back-btn"
            onClick={onResetFilters}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="notebooks-grid">
          {notebooks.map((notebook) => {
            const isOpening = openingNotebookId === notebook.id;
            const isDimmed = Boolean(openingNotebookId && !isOpening);

            return (
              <button
                key={notebook.id}
                type="button"
                className={`notebook-card-btn ${isOpening ? 'is-opening' : ''} ${
                  isDimmed ? 'is-dimmed' : ''
                }`}
                onClick={() => onOpenNotebook(notebook.id)}
                aria-label={`Open ${notebook.name} notebook`}
                aria-busy={isOpening}
              >
                <div
                  className="notebook-cover-stage"
                  data-theme={notebook.theme}
                  style={{ '--nb-surface': notebook.surface }}
                >
                  <div className="notebook-inner-pages" aria-hidden="true">
                    <div className="notebook-inner-page-sheet" />
                  </div>
                  <div className="notebook-cover-flap">
                    <div className="notebook-cover-face notebook-cover-front">
                      <img src={notebook.cover} alt="" className="notebook-cover-img" draggable="false" />
                      {!notebook.isStarter && (
                        <div className="notebook-label-overlay notebook-label-custom">
                          <span className="notebook-label-name">{notebook.name}</span>
                        </div>
                      )}
                    </div>
                    <div className="notebook-cover-face notebook-cover-back" aria-hidden="true" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
