/**
 * Login and inbound-email addresses decide who an account belongs to, so only
 * an administrator may change a login email or add a secondary address. Anyone
 * may still remove their own.
 */
export const findForbiddenChange = ({
  isAdministrator,
  emailChanged,
  secondaryEmails,
  currentSecondaryEmails,
}: {
  isAdministrator: boolean;
  emailChanged: boolean;
  secondaryEmails: string[] | undefined;
  currentSecondaryEmails: string[] | null | undefined;
}): { code: string; message: string } | undefined => {
  if (isAdministrator) return undefined;

  if (emailChanged) {
    return {
      code: "email_change_forbidden",
      message: "Only an administrator can change a login email",
    };
  }

  const current = currentSecondaryEmails ?? [];
  if (secondaryEmails?.some((email) => !current.includes(email))) {
    return {
      code: "secondary_email_change_forbidden",
      message: "Only an administrator can add a secondary email",
    };
  }

  return undefined;
};
