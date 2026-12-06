import { useState } from "react";
import { useCreate, useGetIdentity, useGetList, useNotify } from "ra-core";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { ApplicationSummary, ContactNote } from "../types";
import { useApplicationTranslate } from "./useApplicationTranslate";

/**
 * Notes about this application: a composer whose notes carry the
 * application_id (so the candidate profile shows them "Re: Job"), and the
 * notes already linked to it, newest first.
 */
export const ApplicationNotes = ({
  application,
}: {
  application: ApplicationSummary;
}) => {
  const t = useApplicationTranslate();
  const notify = useNotify();
  const { identity } = useGetIdentity();
  const { noteTypes } = useConfigurationContext();
  const [text, setText] = useState("");
  const [create, { isPending }] = useCreate();
  const { data: notes, refetch } = useGetList<ContactNote>("contact_notes", {
    filter: { application_id: application.id },
    pagination: { page: 1, perPage: 100 },
    sort: { field: "date", order: "DESC" },
  });
  const typeLabel = (value?: string) =>
    noteTypes.find((type) => type.value === value)?.label ?? value;

  const handleAdd = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    create(
      "contact_notes",
      {
        data: {
          contact_id: application.contact_id,
          application_id: application.id,
          text: trimmed,
          type: "note",
          date: new Date().toISOString(),
          sales_id: identity?.id ?? null,
        },
      },
      {
        onSuccess: () => {
          setText("");
          notify(t("note_added"), { type: "success" });
          void refetch();
        },
        onError: (error: unknown) =>
          notify(
            error instanceof Error
              ? error.message
              : "ra.notification.http_error",
            { type: "error" },
          ),
      },
    );
  };

  return (
    <section aria-labelledby="application-notes-title" className="space-y-2">
      <h3 id="application-notes-title" className="font-medium">
        {t("notes_title")}
      </h3>
      <Textarea
        aria-label={t("note_placeholder")}
        placeholder={t("note_placeholder")}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          disabled={!text.trim() || isPending}
          onClick={handleAdd}
        >
          {t("add_note")}
        </Button>
      </div>
      {!notes?.length ? (
        <p className="text-muted-foreground">{t("no_notes")}</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((note) => (
            <li key={note.id} className="rounded-md bg-muted p-2">
              <div className="text-xs text-muted-foreground">
                {[typeLabel(note.type), new Date(note.date).toLocaleString()]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
              <p className="whitespace-pre-line">{note.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
