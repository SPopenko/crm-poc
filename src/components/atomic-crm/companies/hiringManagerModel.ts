import type { Identifier } from "ra-core";

import type { Contact } from "../types";

/** The short "Add hiring manager" form */
export interface HiringManagerFormValues {
  first_name: string;
  last_name: string;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
}

/** A hiring manager is a contact of type client_contact attached to the client */
export const buildHiringManager = (
  values: HiringManagerFormValues,
  companyId: Identifier,
  salesId: Identifier | undefined,
  now: Date = new Date(),
): Partial<Contact> => ({
  first_name: values.first_name,
  last_name: values.last_name,
  title: values.title ?? "",
  company_id: companyId,
  contact_type: "client_contact",
  email_jsonb: values.email ? [{ email: values.email, type: "Work" }] : [],
  phone_jsonb: values.phone ? [{ number: values.phone, type: "Work" }] : [],
  sales_id: salesId,
  first_seen: now.toISOString(),
  last_seen: now.toISOString(),
  tags: [],
});
