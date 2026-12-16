import {
  RecordRepresentation,
  useLocaleState,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { CalendarCheck, CalendarClock, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { ReferenceField } from "@/components/admin/reference-field";
import { TextField } from "@/components/admin/text-field";
import { Badge } from "@/components/ui/badge";

import { CompanyAvatar } from "../companies/CompanyAvatar";
import { formatLocalizedDate } from "../misc/RelativeDate";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Contact } from "../types";
import { Avatar } from "./Avatar";
import { getAge, getAvailability, isClientContact } from "./candidateProfile";
import { contactGender, translateContactGenderLabel } from "./contactModel";

/**
 * Profile header: avatar, name, pronouns, "Title at Company", location and,
 * for candidates, the expected salary, availability, skills and status chips.
 */
export const CandidateHeader = () => {
  const record = useRecordContext<Contact>();
  const translate = useTranslate();
  if (!record) return null;
  const isHiringManager = isClientContact(record);
  const pronouns = contactGender.find(
    (option) => option.value === record.gender,
  );

  return (
    <div className="flex gap-2">
      <Avatar />
      <div className="ml-2 flex-1 space-y-1">
        <div className="flex items-baseline gap-2">
          <h5 className="text-xl font-semibold">
            <RecordRepresentation />
          </h5>
          {!isHiringManager && record.candidate_code && (
            <span className="font-mono text-sm text-muted-foreground">
              {record.candidate_code}
            </span>
          )}
          {pronouns && (
            <span className="text-sm text-muted-foreground">
              ({translateContactGenderLabel(pronouns, translate)})
            </span>
          )}
        </div>
        {isHiringManager ? (
          <div className="inline-flex flex-wrap gap-x-1 text-sm text-muted-foreground">
            <PositionLine record={record} />
          </div>
        ) : (
          <CandidateSummaryLine record={record} />
        )}
        {(isHiringManager ? record.location : record.city) && (
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-3.5" />
            {isHiringManager ? record.location : record.city}
          </div>
        )}
        {!isHiringManager && <CandidateChips record={record} />}
      </div>
      {record.company_id != null && (
        <div>
          <ReferenceField
            source="company_id"
            reference="companies"
            link="show"
            className="no-underline"
          >
            <CompanyAvatar />
          </ReferenceField>
        </div>
      )}
    </div>
  );
};

/** "Civilian job · citizen of X · 32 years": the parts that are known */
const CandidateSummaryLine = ({ record }: { record: Contact }) => {
  const translate = useTranslate();
  const age = getAge(record.date_of_birth);
  const parts = [
    record.civilian_job,
    record.citizenship
      ? translate("resources.contacts.profile.citizen_of", {
          _: "citizen of %{country}",
          country: record.citizenship,
        })
      : null,
    age != null
      ? translate("resources.contacts.profile.age", {
          _: "%{smart_count} year |||| %{smart_count} years",
          smart_count: age,
        })
      : null,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return (
    <div className="text-sm text-muted-foreground">{parts.join(" · ")}</div>
  );
};

/** "Title at Company": the client for a hiring manager, else current_company */
export const PositionLine = ({ record }: { record: Contact }) => {
  const translate = useTranslate();
  if (record.company_id != null) {
    return (
      <>
        {record.title &&
          translate("resources.contacts.position_at", { title: record.title })}
        <ReferenceField source="company_id" reference="companies" link="show">
          <TextField source="name" />
        </ReferenceField>
      </>
    );
  }
  if (record.title && record.current_company) {
    return (
      <>
        {translate("resources.contacts.position_at_company", {
          title: record.title,
          company: record.current_company,
        })}
      </>
    );
  }
  return <>{record.title || record.current_company}</>;
};

const CandidateChips = ({ record }: { record: Contact }) => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  const { candidateStatuses } = useConfigurationContext();
  const availability = getAvailability(record.available_from);
  const status = candidateStatuses.find(
    (candidateStatus) => candidateStatus.value === record.status,
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-1">
      {status && (
        <Badge variant="outline" className="gap-1.5">
          <span
            className="inline-block size-2 rounded-full"
            style={{ backgroundColor: status.color }}
          />
          {status.label}
        </Badge>
      )}
      <Chip
        icon={
          availability.kind === "from" ? <CalendarClock /> : <CalendarCheck />
        }
      >
        {availability.kind === "now"
          ? translate("resources.contacts.profile.available_now", {
              _: "Available now",
            })
          : availability.kind === "from"
            ? translate("resources.contacts.profile.available_from", {
                _: "Available from %{date}",
                date: formatLocalizedDate(
                  `${availability.date}T00:00:00`,
                  locale,
                ),
              })
            : translate("resources.contacts.profile.availability_unknown", {
                _: "Availability unknown",
              })}
      </Chip>
      {record.skills?.map((skill) => (
        <Badge key={skill} variant="secondary">
          {skill}
        </Badge>
      ))}
    </div>
  );
};

const Chip = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <Badge variant="outline" className="gap-1 [&_svg]:size-3">
    {icon}
    {children}
  </Badge>
);
