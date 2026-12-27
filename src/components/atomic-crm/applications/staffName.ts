import type { StaffMember } from "../types";

export const staffName = (
  staffMember?: Pick<StaffMember, "first_name" | "last_name"> | null,
) =>
  staffMember
    ? [staffMember.first_name, staffMember.last_name].filter(Boolean).join(" ")
    : "";
