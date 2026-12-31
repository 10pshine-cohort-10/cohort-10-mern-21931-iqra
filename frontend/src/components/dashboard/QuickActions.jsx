import { ChecklistIcon, NotePageIcon, SparkleIcon } from './DashboardIcons';

export function QuickActions({ onOpenNote, onOpenChecklist }) {
  return (
    <section className="quick-actions-section" aria-labelledby="quick-actions-heading">
      <div className="section-title-bar section-title-bar-compact section-title-quick fx">
        <SparkleIcon className="section-title-sparkle" />
        <h2 id="quick-actions-heading" className="section-title-heading">
          Quick Actions
        </h2>
        <i className="section-title-rule" aria-hidden="true" />
      </div>

      <div className="quick-actions-grid fx">
        <button
          type="button"
          className="quick-action-card quick-action-pink"
          onClick={onOpenNote}
        >
          <NotePageIcon width={26} height={26} />
          <span>New Note</span>
        </button>

        <button
          type="button"
          className="quick-action-card quick-action-sage"
          onClick={onOpenChecklist}
        >
          <ChecklistIcon width={26} height={26} />
          <span>New Checklist</span>
        </button>
      </div>
    </section>
  );
}
