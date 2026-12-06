import { useCallback, useMemo, useState, type ReactNode } from "react";

import { NoteComposerContext, type NoteComposerRequest } from "./noteComposer";

/**
 * Lets a page (the candidate profile quick actions) open the inline note
 * composer prefilled with a note type. NoteCreate listens to it.
 */
export const NoteComposerProvider = ({ children }: { children: ReactNode }) => {
  const [request, setRequest] = useState<NoteComposerRequest | null>(null);
  const openComposer = useCallback(
    (type: string) =>
      setRequest((previous) => ({ type, nonce: (previous?.nonce ?? 0) + 1 })),
    [],
  );
  const clearRequest = useCallback(() => setRequest(null), []);
  const value = useMemo(
    () => ({ request, openComposer, clearRequest }),
    [request, openComposer, clearRequest],
  );
  return (
    <NoteComposerContext.Provider value={value}>
      {children}
    </NoteComposerContext.Provider>
  );
};
