import { buildMailtoHref } from "@/lib/urls";
import { useGetOne } from "ra-core";
import { Link } from "react-router";
import { Mail, Phone } from "lucide-react";

import { Avatar } from "../contacts/Avatar";
import type { ApplicationSummary, Contact } from "../types";
import { candidateName } from "./dialogs/candidateName";
import { useApplicationTranslate } from "./useApplicationTranslate";

const QuickAction = ({
  href,
  label,
  icon,
}: {
  href?: string;
  label: string;
  icon: React.ReactNode;
}) =>
  href ? (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel="noreferrer"
      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted"
    >
      {icon}
      {label}
    </a>
  ) : null;

/** Candidate, civilian job · ID, "Vacancy at Unit" and Call · Email */
export const ApplicationPanelHeader = ({
  application,
}: {
  application: ApplicationSummary;
}) => {
  const t = useApplicationTranslate();
  const { data: contact } = useGetOne<Contact>("contacts", {
    id: application.contact_id,
  });
  const phone = contact?.phone_jsonb?.[0]?.number;
  const email = contact?.email_jsonb?.[0]?.email;
  const civilianLine = [application.civilian_job, contact?.candidate_code]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="space-y-2">
      {/* clear of the close button of the sheet */}
      <div className="flex items-center gap-3 pr-8">
        <Avatar
          record={
            {
              first_name: application.first_name,
              last_name: application.last_name,
              avatar: application.avatar ?? undefined,
            } as Contact
          }
        />
        <div className="min-w-0">
          <Link
            to={`/contacts/${application.contact_id}/show`}
            className="text-lg font-semibold hover:underline"
          >
            {candidateName(application)}
          </Link>
          {civilianLine ? (
            <div className="text-sm text-muted-foreground">{civilianLine}</div>
          ) : null}
          <div className="text-sm">
            {t("candidate_at_job", {
              job: application.job_title,
              company: application.company_name ?? "",
            })}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <QuickAction
          href={phone ? `tel:${phone}` : undefined}
          label={t("call")}
          icon={<Phone className="h-3 w-3" />}
        />
        <QuickAction
          href={email ? buildMailtoHref(email) : undefined}
          label={t("email")}
          icon={<Mail className="h-3 w-3" />}
        />
      </div>
    </div>
  );
};
