import { useState } from "react";
import {
  useCanAccess,
  useDelete,
  useGetIdentity,
  useGetList,
  useNotify,
  useRecordContext,
  useTranslate,
} from "ra-core";
import type { Identifier } from "ra-core";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { Company, UnitContactPoint } from "../types";
import { UnitContactPointDialog } from "./UnitContactPointDialog";

const MAX_CONTACT_POINTS = 200;
const RESOURCE = "unit_contact_points";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** The flat list of people of the unit, with who decides on which vacancy */
export const UnitContactPointsTab = () => {
  const translate = useTranslate();
  const notify = useNotify();
  const company = useRecordContext<Company>();
  const [dialog, setDialog] = useState<
    { contactPointId?: Identifier } | undefined
  >();
  const { data: contactPoints = [] } = useGetList<UnitContactPoint>(
    RESOURCE,
    {
      filter: { company_id: company?.id },
      pagination: { page: 1, perPage: MAX_CONTACT_POINTS },
      sort: { field: "name", order: "ASC" },
    },
    { enabled: company != null },
  );
  const { data: vacancies = [] } = useGetList<{
    id: Identifier;
    title: string;
    decision_maker_id?: Identifier | null;
    sales_id?: Identifier | null;
  }>(
    "jobs",
    {
      filter: { company_id: company?.id },
      pagination: { page: 1, perPage: MAX_CONTACT_POINTS },
      sort: { field: "title", order: "ASC" },
    },
    { enabled: company != null },
  );
  const [deleteOne] = useDelete();
  const { identity } = useGetIdentity();
  const { canAccess: isAdministrator } = useCanAccess({
    resource: "sales",
    action: "list",
  });
  if (!company) return null;

  const decidesOn = (contactPointId: Identifier) =>
    vacancies
      .filter((vacancy) => vacancy.decision_maker_id === contactPointId)
      .map((vacancy) => vacancy.title);

  // Changing a decision-maker changes their vacancies: not another recruiter's
  const canChange = (contactPointId: Identifier) =>
    isAdministrator === true ||
    !vacancies.some(
      (vacancy) =>
        vacancy.decision_maker_id === contactPointId &&
        vacancy.sales_id != null &&
        String(vacancy.sales_id) !== String(identity?.id),
    );

  const remove = (contactPoint: UnitContactPoint) =>
    deleteOne(
      RESOURCE,
      { id: contactPoint.id, previousData: contactPoint },
      {
        onSuccess: () =>
          notify(
            translate("units.contact_points.deleted", {
              _: "Contact point deleted",
            }),
          ),
      },
    );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {translate("units.contact_points.help", {
          _: "People in the unit the recruiter works with. A vacancy names one of them as the decision-maker.",
        })}
      </p>
      {contactPoints.length ? (
        <ul className="flex flex-col gap-2">
          {contactPoints.map((contactPoint) => {
            const decides = decidesOn(contactPoint.id);
            return (
              <li
                key={contactPoint.id}
                className="flex items-center gap-3 rounded-lg border p-3"
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-muted text-xs"
                >
                  {initials(contactPoint.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{contactPoint.name}</div>
                  <div className="text-sm text-muted-foreground">
                    {contactPoint.role}
                  </div>
                </div>
                <div className="text-right text-sm text-muted-foreground">
                  <div>{contactPoint.phone}</div>
                  <div>{contactPoint.email}</div>
                </div>
                <div className="w-44 text-xs text-muted-foreground">
                  {decides.length
                    ? translate("units.contact_points.decides", {
                        titles: decides.join(", "),
                        _: "Decides: %{titles}",
                      })
                    : null}
                </div>
                {canChange(contactPoint.id) && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={translate("units.contact_points.edit_named", {
                        name: contactPoint.name,
                        _: "Edit %{name}",
                      })}
                      onClick={() =>
                        setDialog({ contactPointId: contactPoint.id })
                      }
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={translate(
                        "units.contact_points.delete_named",
                        {
                          name: contactPoint.name,
                          _: "Delete %{name}",
                        },
                      )}
                      onClick={() => remove(contactPoint)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">
          {translate("units.contact_points.empty", {
            _: "No contact points yet.",
          })}
        </p>
      )}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setDialog({})}
        >
          <Plus className="h-4 w-4" />
          {translate("units.contact_points.add_button", {
            _: "Add contact point",
          })}
        </Button>
      </div>
      {dialog ? (
        <UnitContactPointDialog
          companyId={company.id}
          contactPointId={dialog.contactPointId}
          onClose={() => setDialog(undefined)}
        />
      ) : null}
    </div>
  );
};
