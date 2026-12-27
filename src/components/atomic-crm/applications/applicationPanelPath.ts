import type { Identifier } from "ra-core";

import { APPLICATION_PARAM } from "./useOpenApplicationParam";

/** Link to the application panel on its vacancy board */
export const applicationPanelPath = (application: {
  id: Identifier;
  vacancy_id: Identifier;
}): string =>
  `/vacancies/${application.vacancy_id}/show?${APPLICATION_PARAM}=${application.id}`;
