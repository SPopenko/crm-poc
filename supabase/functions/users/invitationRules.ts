/**
 * Whether an invitation may be sent again to an address that already belongs to
 * a staff member: only to an account its owner has never used and that nobody
 * disabled. Anything else stays "email already used".
 */
export const canInviteAgain = ({
  email,
  disabledRequested,
  staffMember,
  authUser,
}: {
  email: string;
  disabledRequested: boolean;
  staffMember: { email: string; disabled: boolean };
  authUser: {
    email?: string;
    email_confirmed_at?: string | null;
    last_sign_in_at?: string | null;
    banned_until?: string | null;
  };
}): boolean => {
  const isSameAddress = [staffMember.email, authUser.email].every(
    (address) => address?.toLowerCase() === email.toLowerCase(),
  );

  return (
    isSameAddress &&
    !disabledRequested &&
    !staffMember.disabled &&
    !authUser.email_confirmed_at &&
    !authUser.last_sign_in_at &&
    !authUser.banned_until
  );
};
