import { useRecordContext, useTranslate } from "ra-core";
import {
  Linkedin,
  Mail,
  MessageCircle,
  NotebookPen,
  Phone,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { useNoteComposer } from "../notes/noteComposer";
import { DEFAULT_NOTE_TYPE } from "../notes/noteTypes";
import type { Contact } from "../types";
import { getQuickActionUrls, type QuickActionType } from "./candidateProfile";

interface QuickActionDefinition {
  type: QuickActionType;
  label: string;
  icon: LucideIcon;
  missing: string;
}

const QUICK_ACTIONS: QuickActionDefinition[] = [
  { type: "call", label: "Call", icon: Phone, missing: "No phone number" },
  {
    type: "whatsapp",
    label: "WhatsApp",
    icon: MessageCircle,
    missing: "No phone number",
  },
  { type: "email", label: "Email", icon: Mail, missing: "No email address" },
  {
    type: "linkedin",
    label: "LinkedIn",
    icon: Linkedin,
    missing: "No LinkedIn profile",
  },
];

/**
 * Call / WhatsApp / Email / LinkedIn (flows.md §10): each opens its link and
 * the note composer prefilled with that note type, so logging is one click
 * away. Disabled with a tooltip when the data is missing.
 */
export const QuickActions = () => {
  const translate = useTranslate();
  const record = useRecordContext<Contact>();
  const composer = useNoteComposer();
  if (!record) return null;
  const urls = getQuickActionUrls(record);

  const handleAction = (type: QuickActionType, url: string) => {
    // http(s) links open in a new tab; tel: and mailto: hand over to the OS
    window.open(url, url.startsWith("http") ? "_blank" : "_self", "noopener");
    composer?.openComposer(type);
  };

  return (
    <TooltipProvider>
      <div
        className="mt-4 flex flex-wrap gap-2"
        role="group"
        aria-label={translate("resources.contacts.quick_actions.label", {
          _: "Quick actions",
        })}
      >
        {QUICK_ACTIONS.map(({ type, label, icon: Icon, missing }) => {
          const url = urls[type];
          const text = translate(`resources.contacts.quick_actions.${type}`, {
            _: label,
          });
          if (!url) {
            return (
              <Tooltip key={type}>
                <TooltipTrigger render={<span tabIndex={0} />}>
                  <Button variant="outline" size="sm" disabled>
                    <Icon />
                    {text}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {translate(
                    `resources.contacts.quick_actions.missing_${type}`,
                    { _: missing },
                  )}
                </TooltipContent>
              </Tooltip>
            );
          }
          return (
            <a
              key={type}
              href={url}
              className={buttonVariants({ variant: "outline", size: "sm" })}
              onClick={(event) => {
                event.preventDefault();
                handleAction(type, url);
              }}
            >
              <Icon />
              {text}
            </a>
          );
        })}
        {composer && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => composer.openComposer(DEFAULT_NOTE_TYPE)}
          >
            <NotebookPen />
            {translate("resources.contacts.quick_actions.log_activity", {
              _: "Log activity",
            })}
          </Button>
        )}
      </div>
    </TooltipProvider>
  );
};
