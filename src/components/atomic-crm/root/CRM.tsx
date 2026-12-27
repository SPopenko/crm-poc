import { MobilePage } from "../layout/MobileContent";
import type {
  CoreAdminProps,
  AuthProvider,
  DashboardComponent,
  LayoutComponent,
} from "ra-core";
import { CustomRoutes, localStorageStore, Resource } from "ra-core";
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Route } from "react-router";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { Admin } from "@/components/admin/admin";
import { ForgotPasswordPage } from "@/components/supabase/forgot-password-page";
import { SetPasswordPage } from "@/components/supabase/set-password-page";
import { OAuthConsentPage } from "@/components/supabase/oauth-consent-page";

import units from "../units";
import candidates from "../candidates";
import vacancies from "../vacancies";
import submissions from "../submissions";
import applications from "../applications";
import { Dashboard } from "../dashboard/Dashboard";
import { MobileDashboard } from "../dashboard/MobileDashboard";
import { Layout } from "../layout/Layout";
import { MobileLayout } from "../layout/MobileLayout";
import { SignupPage } from "../login/SignupPage";
import { ConfirmationRequired } from "../login/ConfirmationRequired";
import {
  getAuthProvider as defaultAuthProviderBuilder,
  getDataProvider as defaultDataProviderBuilder,
} from "../providers/supabase";
import staff from "../staff";
import { ProfilePage } from "../settings/ProfilePage";
import {
  ApplyPage,
  ImportPage,
  SettingsPage,
  SettingsPageMobile,
} from "./lazyPages";
import {
  CONFIGURATION_STORE_KEY,
  type ConfigurationContextValue,
} from "./ConfigurationContext";
import type { CrmDataProvider } from "../providers/types";
import { defaultConfiguration } from "./defaultConfiguration";
import { i18nProvider as defaulti18nProvider } from "../providers/commons/i18nProvider";
import { StartPage } from "../login/StartPage.tsx";
import { PageLoadLayout } from "./PageLoadLayout";
import { MobileTasksList } from "../tasks/MobileTasksList.tsx";
import { CandidateListMobile } from "../candidates/CandidateList.tsx";
import { CandidateShow } from "../candidates/CandidateShow.tsx";
import { UnitShow } from "../units/UnitShow.tsx";
import { NoteShowPage } from "../notes/NoteShowPage.tsx";

import { isQueryPersisted, OFFLINE_CACHE_KEY } from "./offlineCache";
import { blockFormPrefill } from "./blockFormPrefill";

// Runs when the module loads, which is before the router is created
blockFormPrefill();
const defaultStore = localStorageStore(undefined, "CRM");

export type CRMProps = {
  dataProvider?: CrmDataProvider;
  authProvider?: AuthProvider;
  i18nProvider?: CoreAdminProps["i18nProvider"];
  store?: CoreAdminProps["store"];
  dashboard?: DashboardComponent;
  layout?: LayoutComponent;
} & Partial<ConfigurationContextValue>;

/**
 * CRM Component
 *
 * This component sets up and renders the main CRM application using `ra-core`. It provides
 * default configurations and themes but allows for customization through props. The component
 * seeds the store with any custom prop values for backwards compatibility.
 *
 * @param {string} currency - The ISO 4217 currency code used to format monetary values (e.g. "USD", "EUR", "GBP").
 * @param {RaThemeOptions} darkTheme - The theme to use when the application is in dark mode.
 * @param {RaThemeOptions} lightTheme - The theme to use when the application is in light mode.
 * @param {string} darkModeLogo - Logo shown in dark mode and on the auth pages. Must be an imported asset, an absolute URL, or a data URI — never a route-relative path like "./logos/x.svg", which breaks on nested routes such as /oauth/consent (issue #291).
 * @param {string} lightModeLogo - Logo shown in light mode. Same rule as darkModeLogo: imported asset, absolute URL, or data URI only.
 * @param {CandidateStatus[]} candidateStatuses - The candidate statuses, with a colour.
 * Other configuration keys (candidateSources, rejectionReasons, noteTypes) default to defaultConfiguration.
 * @param {LabeledValue[]} taskTypes - The types of tasks used in the application.
 * @param {string} title - The title of the CRM application.
 *
 * @returns {JSX.Element} The rendered CRM application.
 *
 * @example
 * // Basic usage of the CRM component
 * import { CRM } from '@/components/atomic-crm/dashboard/CRM';
 *
 * const App = () => (
 *     <CRM
 *         darkModeLogo="https://example.com/logo-dark.svg"
 *         lightModeLogo="https://example.com/logo-light.svg"
 *         title="My Custom CRM"
 *         lightTheme={{
 *             ...defaultTheme,
 *             palette: {
 *                 primary: { main: '#0000ff' },
 *             },
 *         }}
 *     />
 * );
 *
 * export default App;
 */
export const CRM = ({
  dataProvider = defaultDataProviderBuilder(),
  authProvider = defaultAuthProviderBuilder(),
  i18nProvider = defaulti18nProvider,
  store = defaultStore,
  dashboard,
  layout,
  ...configurationProps
}: CRMProps) => {
  // Only defined overrides: the admins spread these after their own defaults
  const rest = { ...(dashboard && { dashboard }), ...(layout && { layout }) };
  // Seed the store with CRM prop values if not already stored
  // (backwards compatibility for prop-based config)
  useEffect(() => {
    if (!store.getItem(CONFIGURATION_STORE_KEY)) {
      store.setItem(CONFIGURATION_STORE_KEY, {
        ...defaultConfiguration,
        ...configurationProps,
      } satisfies ConfigurationContextValue);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  // on login, pre-fetch the configuration to avoid a flickering
  // when accessing the app for the first time
  const wrappedAuthProvider = useMemo<AuthProvider>(
    () => ({
      ...authProvider,
      login: async (params: any) => {
        const result = await authProvider.login(params);
        try {
          const config = await dataProvider.getConfiguration();
          if (Object.keys(config).length > 0) {
            store.setItem(CONFIGURATION_STORE_KEY, config);
          }
        } catch {
          // Non-critical: config will load via useConfigurationLoader
        }
        return result;
      },
      handleCallback: async (params: any) => {
        if (!authProvider.handleCallback) {
          throw new Error(
            "handleCallback is not implemented in the authProvider",
          );
        }
        const result = await authProvider.handleCallback(params);
        // Read by now, so the address can be tidied
        if (window.location.hash.startsWith("#/auth-callback?")) {
          window.history.replaceState(
            window.history.state,
            "",
            "#/auth-callback",
          );
        }
        try {
          const config = await dataProvider.getConfiguration();
          if (Object.keys(config).length > 0) {
            store.setItem(CONFIGURATION_STORE_KEY, config);
          }
        } catch {
          // Non-critical: config will load via useConfigurationLoader
        }
        return result;
      },
      logout: async (params: any) => {
        try {
          store.removeItem(CONFIGURATION_STORE_KEY);
        } catch {
          // Ignore
        }
        return authProvider.logout(params);
      },
    }),
    [authProvider, dataProvider, store],
  );

  const adminProps = {
    dataProvider,
    authProvider: wrappedAuthProvider,
    i18nProvider,
    store,
    loginPage: StartPage,
    requireAuth: true,
    disableTelemetry: true,
    ...rest,
  };

  return (
    <PageLoadLayout>
      {(isMobile) => {
        const ResponsiveAdmin = isMobile ? MobileAdmin : DesktopAdmin;
        return <ResponsiveAdmin {...adminProps} />;
      }}
    </PageLoadLayout>
  );
};

const DesktopAdmin = (
  props: CoreAdminProps & {
    dashboard?: DashboardComponent;
    layout?: LayoutComponent;
  },
) => {
  return (
    <Admin
      layout={props.layout ?? Layout}
      dashboard={props.dashboard ?? Dashboard}
      {...props}
    >
      <CustomRoutes noLayout>
        <Route path={ApplyPage.path} element={<ApplyPage />} />
        <Route path={SignupPage.path} element={<SignupPage />} />
        <Route
          path={ConfirmationRequired.path}
          element={<ConfirmationRequired />}
        />
        <Route path={SetPasswordPage.path} element={<SetPasswordPage />} />
        <Route
          path={ForgotPasswordPage.path}
          element={<ForgotPasswordPage />}
        />
        <Route path={OAuthConsentPage.path} element={<OAuthConsentPage />} />
      </CustomRoutes>

      <CustomRoutes>
        <Route path={ProfilePage.path} element={<ProfilePage />} />
        <Route path={SettingsPage.path} element={<SettingsPage />} />
        <Route path={ImportPage.path} element={<ImportPage />} />
      </CustomRoutes>
      <Resource name="vacancies" {...vacancies} />
      <Resource name="candidates" {...candidates} />
      <Resource name="units" {...units} />
      <Resource name="submissions" {...submissions} />
      <Resource name="applications" {...applications} />
      {/* No screens of their own: used by references and custom queries */}
      <Resource name="interviews" />
      <Resource name="pipelines" />
      <Resource name="pipeline_stages" />
      <Resource name="vacancies_summary" recordRepresentation="title" />
      <Resource name="applications_summary" />
      <Resource name="application_stage_changes" />
      <Resource name="candidate_notes" />
      <Resource name="tasks" />
      <Resource name="staff" {...staff} />
      <Resource name="tags" />
    </Admin>
  );
};

// Earlier versions saved every query there, candidate data included
localStorage.removeItem("REACT_QUERY_OFFLINE_CACHE");

const mobilePage = (Screen: ComponentType) => () => (
  <MobilePage>
    <Screen />
  </MobilePage>
);
const MobileUnitList = mobilePage(units.list);
const MobileSubmissionList = mobilePage(submissions.list);
const MobileVacancyList = mobilePage(vacancies.list);
const MobileVacancyShow = mobilePage(vacancies.show);
const MobileUnitCreate = mobilePage(units.create);
const MobileUnitEdit = mobilePage(units.edit);

const MobileAdmin = (
  props: CoreAdminProps & {
    dashboard?: DashboardComponent;
    layout?: LayoutComponent;
  },
) => {
  // kept across renders: a new client would empty every screen
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            gcTime: 1000 * 60 * 60 * 24, // 24 hours
            networkMode: "offlineFirst",
          },
          mutations: {
            networkMode: "offlineFirst",
          },
        },
      }),
  );
  const [asyncStoragePersister] = useState(() =>
    createAsyncStoragePersister({
      storage: localStorage,
      key: OFFLINE_CACHE_KEY,
    }),
  );

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: asyncStoragePersister,
        dehydrateOptions: {
          shouldDehydrateQuery: isQueryPersisted,
        },
      }}
    >
      <Admin
        queryClient={queryClient}
        layout={props.layout ?? MobileLayout}
        dashboard={props.dashboard ?? MobileDashboard}
        {...props}
      >
        <CustomRoutes noLayout>
          <Route path={ApplyPage.path} element={<ApplyPage />} />
          <Route path={SignupPage.path} element={<SignupPage />} />
          <Route
            path={ConfirmationRequired.path}
            element={<ConfirmationRequired />}
          />
          <Route path={SetPasswordPage.path} element={<SetPasswordPage />} />
          <Route
            path={ForgotPasswordPage.path}
            element={<ForgotPasswordPage />}
          />
          <Route path={OAuthConsentPage.path} element={<OAuthConsentPage />} />
        </CustomRoutes>
        <CustomRoutes>
          <Route
            path={SettingsPageMobile.path}
            element={<SettingsPageMobile />}
          />
        </CustomRoutes>
        <Resource
          name="candidates"
          list={CandidateListMobile}
          show={CandidateShow}
          recordRepresentation={candidates.recordRepresentation}
        >
          <Route path=":id/notes/:noteId" element={<NoteShowPage />} />
        </Resource>
        <Resource
          name="units"
          list={MobileUnitList}
          show={UnitShow}
          create={MobileUnitCreate}
          edit={MobileUnitEdit}
        />
        <Resource name="submissions" list={MobileSubmissionList} />
        <Resource name="tasks" list={MobileTasksList} />
        {/* the vacancy page, so its board works on mobile (E05) */}
        <Resource
          name="vacancies"
          list={MobileVacancyList}
          show={MobileVacancyShow}
          recordRepresentation={vacancies.recordRepresentation}
        />
      </Admin>
    </PersistQueryClientProvider>
  );
};
