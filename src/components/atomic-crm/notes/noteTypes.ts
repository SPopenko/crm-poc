import {
  ClipboardCheck,
  Linkedin,
  Mail,
  MessageCircle,
  Phone,
  StickyNote,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { LabeledValue } from "../types";

export const DEFAULT_NOTE_TYPE = "note";

const NOTE_TYPE_ICONS: Record<string, LucideIcon> = {
  note: StickyNote,
  call: Phone,
  whatsapp: MessageCircle,
  email: Mail,
  meeting: Users,
  linkedin: Linkedin,
  test: ClipboardCheck,
};

/** The icon of a note type; custom types from settings get the note icon */
export const getNoteTypeIcon = (
  type: string | null | undefined,
): LucideIcon => {
  const key = type ?? DEFAULT_NOTE_TYPE;
  // Own keys only: "function Object() { [native code] }" and the like are not icons
  return Object.hasOwn(NOTE_TYPE_ICONS, key)
    ? NOTE_TYPE_ICONS[key]
    : StickyNote;
};

/** The label of a note type from settings, falling back to the raw value */
export const getNoteTypeLabel = (
  type: string | null | undefined,
  noteTypes: LabeledValue[],
): string => {
  const value = type || DEFAULT_NOTE_TYPE;
  return noteTypes.find((noteType) => noteType.value === value)?.label ?? value;
};
