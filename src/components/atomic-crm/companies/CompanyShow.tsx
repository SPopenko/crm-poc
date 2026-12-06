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
import {
  AdditionalInfo,
  AddressInfo,
  CompanyAside,
  CompanyInfo,
  ContextInfo,
} from "./CompanyAside";
import { CompanyAvatar } from "./CompanyAvatar";
import { CompanyContactsMobile } from "./CompanyContactsMobile";
import { ClientTermsCard } from "./ClientTermsCard";
import { CompanyHiringManagersTab } from "./CompanyHiringManagersTab";
import { CompanyJobsTab } from "./CompanyJobsTab";
import { CompanyPlacementsTab } from "./CompanyPlacementsTab";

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
        <div className="mb-4">
          <ClientTermsCard />
        </div>
        <CompanyInfo record={record} />
        <CompanyContactsMobile record={record} />
        <AddressInfo record={record} />
        <ContextInfo record={record} />
        <AdditionalInfo record={record} />
      </MobileContent>
    </>
  );
};

const COMPANY_TABS = [
  "jobs",
  "hiring-managers",
  "submissions",
  "placements",
  "activity",
] as const;

type CompanyTab = (typeof COMPANY_TABS)[number];

const DEFAULT_TAB: CompanyTab = "jobs";

const CompanyShowContent = () => {
  const translate = useTranslate();
  const { record, isPending } = useShowContext<Company>();
  const { companySectors } = useConfigurationContext();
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

  if (isPending || !record) return null;

  const industry = companySectors.find((s) => s.value === record.sector)?.label;
  const tabLabels: Record<CompanyTab, string> = {
    jobs: translate("resources.companies.tabs.jobs", { _: "Jobs" }),
    "hiring-managers": translate("resources.companies.tabs.hiring_managers", {
      _: "Hiring managers",
    }),
    submissions: translate("resources.submissions.name", { smart_count: 2 }),
    placements: translate("resources.placements.name", { smart_count: 2 }),
    activity: translate("crm.common.activity"),
  };

  return (
    <div className="mt-2 flex pb-2 gap-8">
      <div className="flex-1 min-w-0">
        <Card>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <CompanyAvatar />
              <div className="flex-1">
                <h5 className="text-xl font-semibold">{record.name}</h5>
                {industry ? (
                  <p className="text-sm text-muted-foreground">{industry}</p>
                ) : null}
              </div>
            </div>
            <ClientTermsCard />
            <Tabs value={currentTab} onValueChange={handleTabChange}>
              <TabsList className="grid w-full grid-cols-5">
                {COMPANY_TABS.map((tab) => (
                  <TabsTrigger key={tab} value={tab}>
                    {tabLabels[tab]}
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value="jobs" className="pt-2">
                <CompanyJobsTab />
              </TabsContent>
              <TabsContent value="hiring-managers" className="pt-2">
                <CompanyHiringManagersTab />
              </TabsContent>
              <TabsContent value="submissions" className="pt-2">
                <ReferenceManyField
                  reference="submissions"
                  target="company_id"
                  sort={{ field: "submitted_at", order: "DESC" }}
                  perPage={100}
                  empty={
                    <p className="text-sm text-muted-foreground py-4">
                      {translate("resources.companies.empty_submissions", {
                        _: "No candidate submitted to this client yet.",
                      })}
                    </p>
                  }
                >
                  <SubmissionsTable hideClient />
                </ReferenceManyField>
              </TabsContent>
              <TabsContent value="placements" className="pt-2">
                <CompanyPlacementsTab />
              </TabsContent>
              <TabsContent value="activity" className="pt-2">
                <ActivityLog companyId={record.id} context="company" />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
      <CompanyAside />
    </div>
  );
};
