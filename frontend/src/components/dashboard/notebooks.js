import coverNotes from '../../assets/dashboard/nb-notes.png';
import coverPlanner from '../../assets/dashboard/nb-planner.png';
import coverPersonal from '../../assets/dashboard/nb-personal.png';
import coverMagical from '../../assets/dashboard/nb-magical.png';
import {
  NOTEBOOK_THEME_PALETTES,
  STARTER_NOTEBOOK_DEFINITIONS,
  buildChecklistHtml,
  getContentPreview,
  getDashboardGreeting,
  getFirstName,
  getMatchingNotes,
  getReadableText,
  hasVisitedDashboard,
  loadWorkspaceState,
  markDashboardVisited,
  mergeFetchedNotes,
  markNoteDeleted,
  mergeNotebooks,
  resolveNoteNotebookId,
  saveWorkspaceState,
} from './notebookHelpers';

export const COVER_THEMES = {
  sage: { cover: coverNotes, ...NOTEBOOK_THEME_PALETTES.sage },
  butter: { cover: coverPlanner, ...NOTEBOOK_THEME_PALETTES.butter },
  peach: { cover: coverPersonal, ...NOTEBOOK_THEME_PALETTES.peach },
  lavender: { cover: coverMagical, ...NOTEBOOK_THEME_PALETTES.lavender },
};

export const STARTER_NOTEBOOKS = STARTER_NOTEBOOK_DEFINITIONS.map((item) => ({
  ...item,
  ...COVER_THEMES[item.theme],
}));

export function getAllNotebooks(customNotebooks) {
  return mergeNotebooks(STARTER_NOTEBOOKS, customNotebooks, COVER_THEMES);
}

export {
  buildChecklistHtml,
  getContentPreview,
  getDashboardGreeting,
  getFirstName,
  getMatchingNotes,
  getReadableText,
  hasVisitedDashboard,
  loadWorkspaceState,
  markDashboardVisited,
  mergeFetchedNotes,
  markNoteDeleted,
  resolveNoteNotebookId,
  saveWorkspaceState,
};
