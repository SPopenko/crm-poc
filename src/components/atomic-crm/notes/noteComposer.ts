import { createContext, useContext } from "react";

export interface NoteComposerRequest {
  /** The note type to preselect (a noteTypes value) */
  type: string;
  /** Changes on every request, so asking twice for the same type re-focuses */
  nonce: number;
}

export interface NoteComposerContextValue {
  request: NoteComposerRequest | null;
  openComposer: (type: string) => void;
  /** Called by the composer once it applied the request */
  clearRequest: () => void;
}

export const NoteComposerContext =
  createContext<NoteComposerContextValue | null>(null);

/** null outside a NoteComposerProvider */
export const useNoteComposer = (): NoteComposerContextValue | null =>
  useContext(NoteComposerContext);
