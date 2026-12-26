export async function runDeleteOnce(inFlightRef, action, { confirmed = true } = {}) {
  if (!confirmed || inFlightRef.current) return false;

  inFlightRef.current = true;
  try {
    await action();
    return true;
  } finally {
    inFlightRef.current = false;
  }
}

export function removeDeletedNote(notes, noteId) {
  return notes.filter((note) => String(note.id) !== String(noteId));
}
