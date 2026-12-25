import { ReferenceManyField } from "@/components/admin/reference-many-field";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ShowBase,
  type ShowBaseProps,
  useShowContext,
  useTranslate,
} from "ra-core";
import { Link, useMatch, useNavigate } from "react-router";

import { useIsMobile } from "@/hooks/use-mobile";
import { ActivityLog } from "../activity/ActivityLog";
import { MobileContent } from "../layout/MobileContent";
import MobileHeader from "../layout/MobileHeader";
import { MobileBackButton } from "../misc/MobileBackButton";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { SubmissionsTable } from "../submissions/SubmissionsTable";
import type { Company } from "../types";
import { CompanyAside, UnitDetails } from "./CompanyAside";
import { CompanyAvatar } from "./CompanyAvatar";
import { CompanyJobsTab, NewJobButton } from "./CompanyJobsTab";
import { UnitContactPointsTab } from "./UnitContactPointsTab";
import { UnitQuarterPanel } from "./UnitQuarterPanel";
import { EditButton } from "@/components/admin/edit-button";

export const CompanyShow = (props: ShowBaseProps = {}) => {
  const isMobile = useIsMobile();

  return (
    <ShowBase {...props}>
      {isMobile ? <CompanyShowContentMobile /> : <CompanyShowContent />}
    </ShowBase>
  );
};

const CompanyShowContentMobile = () => {
  const translate = useTranslate();
  const { record, isPending } = useShowContext<Company>();
  if (isPending || !record) return null;

  return (
    <>
      <MobileHeader>
        <MobileBackButton to="/" />
        <div className="flex flex-1">
          <Link to="/">
            <h1 className="text-xl font-semibold">
              {translate("resources.companies.forcedCaseName")}
            </h1>
          </Link>
        </div>
      </MobileHeader>

      <MobileContent>
        <div className="mb-6">
          <div className="flex items-center mb-4">
            <CompanyAvatar />
            <div className="mx-3 flex-1">
              <h2 className="text-2xl font-bold">{record.name}</h2>
            </div>
          </div>
        </div>
        <UnitDetails record={record} />
        <UnitQuarterPanel record={record} />
        <UnitTabs />
      </MobileContent>
    </>
  );
};

const COMPANY_TABS = [
  "jobs",
  "contact-points",
  "submissions",
  "activity",
] as const;

type CompanyTab = (typeof COMPANY_TABS)[number];

const DEFAULT_TAB: CompanyTab = "jobs";

/** Vacancies, contact points, submissions and activity of the unit */
const UnitTabs = () => {
  const translate = useTranslate();
  const { record } = useShowContext<Company>();
  const navigate = useNavigate();

  // The tab lives in the URL so that it survives a reload
  const tabMatch = useMatch("/companies/:id/show/:tab");
  const tabParam = tabMatch?.params?.tab as CompanyTab | undefined;
  const currentTab =
    tabParam && COMPANY_TABS.includes(tabParam) ? tabParam : DEFAULT_TAB;

  const handleTabChange = (value: string) => {
    if (value === currentTab) return;
    navigate(
      value === DEFAULT_TAB
        ? `/companies/${record?.id}/show`
        : `/companies/${record?.id}/show/${value}`,
    );
  };

  if (!record) return null;

  const tabLabels: Record<CompanyTab, string> = {
    jobs: translate("units.tabs.vacancies", { _: "Vacancies" }),
    "contact-points": translate("units.tabs.contact_points", {
      _: "Contact points",
    }),
    submissions: translate("resources.submissions.name", { smart_count: 2 }),
    activity: translate("crm.common.activity"),
  };

  return (
    <Tabs value={currentTab} onValueChange={handleTabChange}>
      <TabsList className="w-full justify-start overflow-x-auto md:grid md:grid-cols-4">
        {COMPANY_TABS.map((tab) => (
          <TabsTrigger key={tab} value={tab}>
            {tabLabels[tab]}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="jobs" className="pt-2">
        <CompanyJobsTab />
      </TabsContent>
      <TabsContent value="contact-points" className="pt-2">
        <UnitContactPointsTab />
      </TabsContent>
      <TabsContent value="submissions" className="pt-2">
        <ReferenceManyField
          reference="submissions"
          target="company_id"
          sort={{ field: "submitted_at", order: "DESC" }}
          perPage={100}
          empty={
            <p className="text-sm text-muted-foreground py-4">
              {translate("units.empty_submissions", {
                _: "No candidate submitted to this unit yet.",
              })}
            </p>
          }
        >
          <SubmissionsTable hideUnit />
        </ReferenceManyField>
      </TabsContent>
      <TabsContent value="activity" className="pt-2">
        <ActivityLog companyId={record.id} context="company" />
      </TabsContent>
    </Tabs>
  );
};

const CompanyShowContent = () => {
  const { record, isPending } = useShowContext<Company>();
  const { unitTypes } = useConfigurationContext();
  const translate = useTranslate();

  if (isPending || !record) return null;

  const unitType =
    unitTypes.find((type) => type.value === record.unit_type)?.label ??
    record.unit_type;
  const subtitle = [
    unitType,
    record.region
      ? translate("units.region_suffix", {
          region: record.region,
          _: "%{region} region",
        })
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mt-2 flex pb-2 gap-8">
      <div className="flex-1 min-w-0">
        <Card>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <CompanyAvatar />
              <div className="flex-1">
                <h5 className="text-xl font-semibold">{record.name}</h5>
                {subtitle ? (
                  <p className="text-sm text-muted-foreground">{subtitle}</p>
                ) : null}
              </div>
              <EditButton label={translate("units.edit", { _: "Edit" })} />
              <NewJobButton />
            </div>
            <UnitTabs />
          </CardContent>
        </Card>
      </div>
      <CompanyAside />
    </div>
  );
};
