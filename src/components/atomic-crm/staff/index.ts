import type { StaffMember } from "../types";
import { StaffCreate } from "./StaffCreate";
import { StaffEdit } from "./StaffEdit";
import { StaffList } from "./StaffList";

export default {
  list: StaffList,
  create: StaffCreate,
  edit: StaffEdit,
  recordRepresentation: (record: StaffMember) =>
    `${record.first_name} ${record.last_name}`,
};
