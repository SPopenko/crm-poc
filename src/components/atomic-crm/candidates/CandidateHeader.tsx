import { getCountryName } from "./countries";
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

import { UnitAvatar } from "../units/UnitAvatar";
import { formatLocalizedDate } from "../misc/RelativeDate";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Candidate } from "../types";
import { Avatar } from "./Avatar";
import { getAge, getAvailability } from "./candidateProfile";
import {
  candidateGender,
  translateCandidateGenderLabel,
} from "./candidateModel";

/**
 * Profile header: avatar, name, pronouns, "Title at Unit", location and,
 * for candidates, the expected salary, availability, skills and status chips.
 */
export const CandidateHeader = () => {
  const record = useRecordContext<Candidate>();
  const translate = useTranslate();
  if (!record) return null;
  const pronouns = candidateGender.find(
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
          {record.candidate_code && (
            <span className="font-mono text-sm text-muted-foreground">
              {record.candidate_code}
            </span>
          )}
          {pronouns && (
            <span className="text-sm text-muted-foreground">
              ({translateCandidateGenderLabel(pronouns, translate)})
            </span>
          )}
        </div>
        <CandidateSummaryLine record={record} />
        {record.city && (
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-3.5" />
            {record.city}
          </div>
        )}
        <CandidateChips record={record} />
      </div>
      {record.unit_id != null && (
        <div>
          <ReferenceField
            source="unit_id"
            reference="units"
            link="show"
            className="no-underline"
          >
            <UnitAvatar />
          </ReferenceField>
        </div>
      )}
    </div>
  );
};

/** "Civilian vacancy · citizen of X · 32 years": the parts that are known */
const CandidateSummaryLine = ({ record }: { record: Candidate }) => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  const age = getAge(record.date_of_birth);
  const parts = [
    record.civilian_job,
    record.citizenship
      ? translate("resources.candidates.profile.citizen_of", {
          _: "citizen of %{country}",
          country: getCountryName(record.citizenship, locale),
        })
      : null,
    age != null
      ? translate("resources.candidates.profile.age", {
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

/** "Title at Unit": the unit, else current_company */
export const PositionLine = ({ record }: { record: Candidate }) => {
  const translate = useTranslate();
  if (record.unit_id != null) {
    return (
      <>
        {record.title &&
          translate("resources.candidates.position_at", {
            title: record.title,
          })}
        <ReferenceField source="unit_id" reference="units" link="show">
          <TextField source="name" />
        </ReferenceField>
      </>
    );
  }
  if (record.title && record.current_company) {
    return (
      <>
        {translate("resources.candidates.position_at_unit", {
          title: record.title,
          unit: record.current_company,
        })}
      </>
    );
  }
  return <>{record.title || record.current_company}</>;
};

const CandidateChips = ({ record }: { record: Candidate }) => {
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
          ? translate("resources.candidates.profile.available_now", {
              _: "Available now",
            })
          : availability.kind === "from"
            ? translate("resources.candidates.profile.available_from", {
                _: "Available from %{date}",
                date: formatLocalizedDate(
                  `${availability.date}T00:00:00`,
                  locale,
                ),
              })
            : translate("resources.candidates.profile.availability_unknown", {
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
