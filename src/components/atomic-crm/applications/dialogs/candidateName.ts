export const candidateName = (application: {
  first_name?: string | null;
  last_name?: string | null;
}) => [application.first_name, application.last_name].filter(Boolean).join(" ");
