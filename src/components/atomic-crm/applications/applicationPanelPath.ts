import type { Identifier } from "ra-core";

import { APPLICATION_PARAM } from "./useOpenApplicationParam";

/** Link to the application panel on its job board */
export const applicationPanelPath = (application: {
  id: Identifier;
  job_id: Identifier;
}): string =>
  `/jobs/${application.job_id}/show?${APPLICATION_PARAM}=${application.id}`;
