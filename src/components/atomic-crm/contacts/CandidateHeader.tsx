import {
  RecordRepresentation,
  useLocaleState,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { CalendarCheck, CalendarClock, MapPin, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { ReferenceField } from "@/components/admin/reference-field";
import { TextField } from "@/components/admin/text-field";
import { Badge } from "@/components/ui/badge";

import { CompanyAvatar } from "../companies/CompanyAvatar";
import { formatLocalizedDate } from "../misc/RelativeDate";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Contact } from "../types";
import { Avatar } from "./Avatar";
import {
  formatMoney,
  getAvailability,
  isClientContact,
} from "./candidateProfile";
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
          {pronouns && (
            <span className="text-sm text-muted-foreground">
              ({translateContactGenderLabel(pronouns, translate)})
            </span>
          )}
        </div>
        <div className="inline-flex flex-wrap gap-x-1 text-sm text-muted-foreground">
          <PositionLine record={record} />
        </div>
        {record.location && (
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-3.5" />
            {record.location}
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
  const { currency, candidateStatuses } = useConfigurationContext();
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
      {record.expected_salary != null && (
        <Chip icon={<Wallet />}>
          {translate("resources.contacts.profile.expects", {
            _: "Expects %{amount}",
            amount: formatMoney(record.expected_salary, currency, locale),
          })}
        </Chip>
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
