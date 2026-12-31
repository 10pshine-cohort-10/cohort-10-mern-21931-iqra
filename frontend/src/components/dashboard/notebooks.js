import coverNotes from '../../assets/dashboard/nb-notes.png';
import coverPlanner from '../../assets/dashboard/nb-planner.png';
import coverPersonal from '../../assets/dashboard/nb-personal.png';
import coverMagical from '../../assets/dashboard/nb-magical.png';
import {
  DEFAULT_SEARCH_STATE,
  NOTEBOOK_BOOK_THEMES,
  NOTEBOOK_TAB_COLORS,
  NOTEBOOK_THEME_PALETTES,
  NOTE_MOODS,
  STARTER_NOTEBOOK_DEFINITIONS,
  buildChecklistHtml,
  formatFullNoteDate,
  formatSavedLabel,
  formatShortNoteDate,
  getContentPreview,
  getDashboardGreeting,
  getDashboardTagline,
  getFirstName,
  getMatchingNotes,
  getNoteDateGroupLabel,
  getReadableText,
  getSearchViewState,
  getSpreadIndexForNote,
  groupAndFilterNotebookNotes,
  hasVisitedDashboard,
  loadNoteMetaMap,
  loadWorkspaceState,
  markDashboardVisited,
  readPolaroidImageFile,
  resetDashboardSearch,
  resolveNoteNotebookId,
  saveNoteMetaMap,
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

export function getAllNotebooks() {
  return STARTER_NOTEBOOKS;
}

export {
  DEFAULT_SEARCH_STATE,
  NOTEBOOK_BOOK_THEMES,
  NOTEBOOK_TAB_COLORS,
  NOTE_MOODS,
  buildChecklistHtml,
  formatFullNoteDate,
  formatSavedLabel,
  formatShortNoteDate,
  getContentPreview,
  getDashboardGreeting,
  getDashboardTagline,
  getFirstName,
  getMatchingNotes,
  getNoteDateGroupLabel,
  getReadableText,
  getSearchViewState,
  getSpreadIndexForNote,
  groupAndFilterNotebookNotes,
  hasVisitedDashboard,
  loadNoteMetaMap,
  loadWorkspaceState,
  markDashboardVisited,
  readPolaroidImageFile,
  resetDashboardSearch,
  resolveNoteNotebookId,
  saveNoteMetaMap,
  saveWorkspaceState,
};
