import { useEffect, useRef } from "react";
import { useInput, useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useConfigurationContext } from "../root/ConfigurationContext";
import { useNoteComposer } from "./noteComposer";
import { DEFAULT_NOTE_TYPE, getNoteTypeIcon } from "./noteTypes";

/** Type chips of the note composer (Note, Call, WhatsApp, ...), from settings noteTypes */
export const NoteTypeInput = () => {
  const translate = useTranslate();
  const { noteTypes } = useConfigurationContext();
  const { field } = useInput({
    source: "type",
    defaultValue: DEFAULT_NOTE_TYPE,
  });
  const selected = field.value || DEFAULT_NOTE_TYPE;
  const composer = useNoteComposer();
  const containerRef = useRef<HTMLDivElement>(null);
  const request = composer?.request;
  const clearRequest = composer?.clearRequest;
  const onChange = field.onChange;
  // A quick action (NoteComposerProvider) selects the type, then focuses the text
  useEffect(() => {
    if (!request) return;
    clearRequest?.();
    // after the form settled its defaults, which would overwrite an immediate change
    setTimeout(() => onChange(request.type), 0);
    const form = containerRef.current?.closest("form");
    form?.scrollIntoView?.({ behavior: "smooth", block: "center" });
    form?.querySelector("textarea")?.focus();
  }, [request, clearRequest, onChange]);
  return (
    <div
      ref={containerRef}
      role="radiogroup"
      aria-label={translate("resources.notes.fields.note_type", {
        _: "Note type",
      })}
      className="flex flex-wrap gap-1"
    >
      {noteTypes.map((noteType) => {
        const Icon = getNoteTypeIcon(noteType.value);
        const isSelected = selected === noteType.value;
        return (
          <Button
            key={noteType.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            variant={isSelected ? "default" : "outline"}
            size="sm"
            className={cn("h-7 rounded-full px-3 text-xs")}
            onClick={() => field.onChange(noteType.value)}
          >
            <Icon className="size-3.5" />
            {noteType.label}
          </Button>
        );
      })}
    </div>
  );
};
