import { useGetOne } from "ra-core";
import { Navigate, useParams } from "react-router";

import type { Application } from "../types";
import { applicationPanelPath } from "./applicationPanelPath";

/** `#/applications/:id/show` redirects to the panel on the vacancy board */
export const ApplicationShow = () => {
  const { id } = useParams<{ id: string }>();
  const { data: application } = useGetOne<Application>(
    "applications",
    { id: id! },
    { enabled: id != null },
  );
  if (!application) return null;
  return <Navigate to={applicationPanelPath(application)} replace />;
};
