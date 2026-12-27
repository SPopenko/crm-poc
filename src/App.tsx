import { CRM } from "@/components/atomic-crm/root/CRM";

/**
 * Application entry point
 *
 * Customize Recruiting CRM by passing props to the CRM component:
 *  - title / darkModeLogo / lightModeLogo
 *  - candidateStatuses / candidateSources / rejectionReasons / closureReasons
 *  - unitTypes / noteTypes / taskTypes
 *  - letterTemplate / currency
 *  - dataProvider / authProvider / i18nProvider / store / dashboard / layout
 *
 * Logos must be an imported asset, an absolute URL, or a data URI — never a
 * route-relative path like "./img/logo.png", which breaks on nested routes.
 *
 * @example
 * import logoDark from "./logo-dark.svg";
 * import logoLight from "./logo-light.svg";
 *
 * const App = () => (
 *    <CRM
 *       darkModeLogo={logoDark}
 *       lightModeLogo={logoLight}
 *       title="Acme Recruiting"
 *    />
 * );
 */
const App = () => <CRM />;

export default App;
