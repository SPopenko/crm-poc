import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { corsHeaders, OptionsMiddleware } from "../_shared/cors.ts";
import { createErrorResponse } from "../_shared/utils.ts";
import { AuthMiddleware, UserMiddleware } from "../_shared/authentication.ts";
import { getUserStaffMember } from "../_shared/getUserStaffMember.ts";
import {
  findInvalidEmail,
  MAX_SECONDARY_EMAILS,
  normalizeSecondaryEmails,
} from "./secondaryEmails.ts";
import { findForbiddenChange } from "./profileRules.ts";
import { canInviteAgain } from "./invitationRules.ts";
import { getStoredFileNames } from "../_shared/candidateNames.ts";
import { ATTACHMENTS_BUCKET } from "../_shared/storageTypes.ts";
import { getUnreferencedNames } from "../_shared/unreferencedFiles.ts";

const BAN_DURATION = "87600h";

/** Writes the flags in the name of the administrator, for the audit log */
async function updateStaffMemberAccess(
  actorUserId: string,
  user_id: string,
  flags: { administrator?: boolean; disabled?: boolean },
) {
  const { data: staff, error: staffError } = await supabaseAdmin.rpc(
    "set_staff_access",
    {
      p_actor: actorUserId,
      p_user_id: user_id,
      p_administrator: flags.administrator,
      p_disabled: flags.disabled,
    },
  );

  if (!staff?.length || staffError) {
    console.error("Error updating user:", staffError);
    throw staffError ?? new Error("Failed to update staff member");
  }
  return staff.at(0);
}

async function createStaffMember(
  user_id: string,
  data: {
    email: string;
    first_name: string;
    last_name: string;
  },
) {
  const { data: staff, error: staffError } = await supabaseAdmin
    .from("staff")
    .insert({ ...data, user_id })
    .select("*");

  if (!staff?.length || staffError) {
    console.error("Error creating user:", staffError);
    throw staffError ?? new Error("Failed to create staff member");
  }
  return staff.at(0);
}

async function findEmailUsedByAnotherStaffMember(
  emails: string[],
  excludeStaffId?: number,
) {
  const isTakenBy = async (
    column: "email" | "secondary_emails",
    email: string,
  ) => {
    const selected = supabaseAdmin.from("staff").select("id");
    let query =
      column === "email"
        ? selected.eq("email", email)
        : selected.contains("secondary_emails", JSON.stringify([email]));

    if (excludeStaffId !== undefined) {
      query = query.neq("id", excludeStaffId);
    }

    const { data: matches, error: staffError } = await query.limit(1);

    if (staffError) {
      console.error("Error fetching staff:", staffError);
      throw staffError;
    }

    return Boolean(matches?.length);
  };

  for (const email of emails) {
    if (
      (await isTakenBy("email", email)) ||
      (await isTakenBy("secondary_emails", email))
    ) {
      return email;
    }
  }

  return undefined;
}

async function updateStaffMemberSecondaryEmails(
  user_id: string,
  secondary_emails: string[],
) {
  const { error: staffError } = await supabaseAdmin
    .from("staff")
    .update({ secondary_emails })
    .eq("user_id", user_id);

  if (staffError) {
    console.error("Error updating user:", staffError);
    throw staffError;
  }
}

async function updateStaffMemberAvatar(user_id: string, avatar: unknown) {
  const { data: staff, error: staffError } = await supabaseAdmin
    .from("staff")
    .update({ avatar })
    .eq("user_id", user_id)
    .select("*");

  if (!staff?.length || staffError) {
    console.error("Error updating user:", staffError);
    throw staffError ?? new Error("Failed to update staff member");
  }
  return staff.at(0);
}

// Done here rather than by a database trigger: the request the trigger would
// send takes the function address from a signed-in user's token, which this
// function does not write with. A failure leaves an unused file behind, but must
// not fail the save.
async function removeReplacedPicture(previous: unknown) {
  try {
    const names = getStoredFileNames(previous);
    if (names.length === 0) return;
    // Checked after the save: a file that any row still uses is kept
    const unused = await getUnreferencedNames(names);
    if (unused.length === 0) return;
    const { error } = await supabaseAdmin.storage
      .from(ATTACHMENTS_BUCKET)
      .remove(unused);
    if (error) throw error;
  } catch (error) {
    console.error("Error removing the previous picture:", error);
  }
}

function createStaffMemberResponse(staffMember: unknown) {
  return new Response(JSON.stringify({ data: staffMember }), {
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

async function sendInvitation(email: string) {
  const { error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email);
  if (!error) return undefined;

  console.error("Error sending the invitation email:", error);
  // The account is kept: saving the same email again sends the invitation again
  return createErrorResponse(500, "Failed to send invitation mail", {
    code: "invitation_not_sent",
  });
}

/** The staff member waiting for an invitation at this address, if any */
async function findStaffMemberToInviteAgain(
  email: string,
  disabledRequested: boolean,
) {
  const { data: matches, error: staffError } = await supabaseAdmin
    .from("staff")
    .select("*")
    .eq("email", email)
    .limit(2);
  if (staffError) {
    console.error("Error fetching staff:", staffError);
    throw staffError;
  }
  if (matches?.length !== 1) return undefined;
  const staffMember = matches[0];

  const { data, error: userError } = await supabaseAdmin.auth.admin.getUserById(
    staffMember.user_id,
  );
  if (userError || !data.user) {
    console.error("Error fetching user:", userError);
    throw userError ?? new Error("Failed to fetch user");
  }

  const allowed = canInviteAgain({
    email,
    disabledRequested,
    staffMember,
    authUser: data.user,
  });
  return allowed ? staffMember : undefined;
}

async function inviteAgain({
  actorUserId,
  user_id,
  email,
  first_name,
  last_name,
  administrator,
}: {
  actorUserId: string;
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  administrator?: boolean;
}) {
  // A trigger copies the name to the staff member
  const { error: userError } = await supabaseAdmin.auth.admin.updateUserById(
    user_id,
    { user_metadata: { first_name, last_name } },
  );
  if (userError) {
    console.error("Error updating user:", userError);
    return createErrorResponse(500, "Internal Server Error");
  }

  const staffMember = await updateStaffMemberAccess(actorUserId, user_id, {
    administrator,
  });

  return (
    (await sendInvitation(email)) ?? createStaffMemberResponse(staffMember)
  );
}

async function inviteUser(req: Request, currentUserStaffMember: any) {
  // A password is never taken from the request: the invited person sets it
  const { email, first_name, last_name, disabled, administrator } =
    await req.json();

  if (!currentUserStaffMember.administrator) {
    return createErrorResponse(401, "Not Authorized");
  }

  const takenEmail = await findEmailUsedByAnotherStaffMember(
    email ? [email.trim().toLowerCase()] : [],
  );
  if (takenEmail) {
    const pending = await findStaffMemberToInviteAgain(
      takenEmail,
      Boolean(disabled),
    );
    if (pending) {
      return inviteAgain({
        actorUserId: currentUserStaffMember.user_id,
        user_id: pending.user_id,
        email: takenEmail,
        first_name,
        last_name,
        administrator,
      });
    }
    return createErrorResponse(
      409,
      `Email already used by another user: ${takenEmail}`,
      { code: "email_taken", email: takenEmail },
    );
  }

  const id = crypto.randomUUID();
  const { error: invitationError } = await supabaseAdmin
    .from("user_invitations")
    .insert({ user_id: id });

  if (invitationError) {
    console.error(`Error inviting user: invitation_error=${invitationError}`);
    return createErrorResponse(500, "Internal Server Error");
  }

  const { data, error: userError } = await supabaseAdmin.auth.admin.createUser({
    id,
    email,
    user_metadata: { first_name, last_name },
    ...(disabled && { ban_duration: BAN_DURATION }),
  });

  let user = data?.user;

  if (!user && userError?.code === "email_exists") {
    // This may happen if users cleared their database but not the users
    // We have to create the staffMember directly
    const { data, error } = await supabaseAdmin.rpc("get_user_id_by_email", {
      email,
    });

    if (!data || error) {
      console.error(
        `Error inviting user: error=${error ?? "could not fetch users for email"}`,
      );
      return createErrorResponse(500, "Internal Server Error");
    }

    user = data[0];
    try {
      const { data: existingStaffMember, error: staffError } =
        await supabaseAdmin.from("staff").select("*").eq("user_id", user.id);
      if (staffError) {
        return createErrorResponse(staffError.status, staffError.message, {
          code: staffError.code,
        });
      }
      if (existingStaffMember.length > 0) {
        return createErrorResponse(
          400,
          "A staff member for this email already exists",
        );
      }

      if (disabled) {
        const { error: banError } =
          await supabaseAdmin.auth.admin.updateUserById(user.id, {
            ban_duration: BAN_DURATION,
          });
        if (banError) {
          console.error("Error disabling user:", banError);
          return createErrorResponse(500, "Internal Server Error");
        }
      }

      await createStaffMember(user.id, { email, first_name, last_name });
      const staffMember = await updateStaffMemberAccess(
        currentUserStaffMember.user_id,
        user.id,
        { administrator, disabled },
      );

      return new Response(
        JSON.stringify({
          data: staffMember,
        }),
        {
          headers: { "Content-Type": "application/json", ...corsHeaders },
        },
      );
    } catch (error) {
      return createErrorResponse(
        (error as any).status ?? 500,
        (error as Error).message,
        {
          code: (error as any).code,
        },
      );
    }
  } else {
    if (userError) {
      console.error(`Error inviting user: user_error=${userError}`);
      return createErrorResponse(userError.status, userError.message, {
        code: userError.code,
      });
    }
    if (!data?.user) {
      console.error("Error inviting user: undefined user");
      return createErrorResponse(500, "Internal Server Error");
    }
  }

  // The flags come first, so that a failed email leaves the account complete
  let staffMember;
  try {
    staffMember = await updateStaffMemberAccess(
      currentUserStaffMember.user_id,
      user.id,
      { administrator, disabled },
    );
  } catch (e) {
    console.error("Error updating staff member access:", e);
    return createErrorResponse(500, "Internal Server Error");
  }

  // No invitation for an account created disabled: once enabled, its owner
  // sets a password with "Forgot password"
  const failedInvitation = disabled ? undefined : await sendInvitation(email);
  return failedInvitation ?? createStaffMemberResponse(staffMember);
}

async function patchUser(req: Request, currentUserStaffMember: any) {
  const {
    staff_id,
    email,
    secondary_emails,
    first_name,
    last_name,
    avatar,
    administrator,
    disabled,
  } = await req.json();
  const { data: staffMember } = await supabaseAdmin
    .from("staff")
    .select("*")
    .eq("id", staff_id)
    .single();

  if (!staffMember) {
    return createErrorResponse(404, "Not Found");
  }

  // Users can only update their own profile unless they are an administrator
  if (
    !currentUserStaffMember.administrator &&
    currentUserStaffMember.id !== staffMember.id
  ) {
    return createErrorResponse(401, "Not Authorized");
  }

  const emailChanged = Boolean(
    email && email.trim().toLowerCase() !== staffMember.email.toLowerCase(),
  );
  const forbidden = findForbiddenChange({
    isAdministrator: currentUserStaffMember.administrator,
    emailChanged,
    secondaryEmails: normalizeSecondaryEmails(secondary_emails),
    currentSecondaryEmails: staffMember.secondary_emails,
  });
  if (forbidden) {
    return createErrorResponse(403, forbidden.message, {
      code: forbidden.code,
    });
  }

  if (emailChanged) {
    const takenEmail = await findEmailUsedByAnotherStaffMember(
      [email.trim().toLowerCase()],
      staff_id,
    );
    if (takenEmail) {
      return createErrorResponse(
        409,
        `Email already used by another user: ${takenEmail}`,
        { code: "email_taken", email: takenEmail },
      );
    }
  }

  let normalizedSecondaryEmails: string[] | undefined;
  if (secondary_emails !== undefined) {
    normalizedSecondaryEmails = normalizeSecondaryEmails(secondary_emails);
    if (!normalizedSecondaryEmails) {
      return createErrorResponse(400, "secondary_emails must be an array", {
        code: "invalid_secondary_emails_payload",
      });
    }

    if (normalizedSecondaryEmails.length > MAX_SECONDARY_EMAILS) {
      return createErrorResponse(
        400,
        `No more than ${MAX_SECONDARY_EMAILS} secondary emails are allowed`,
        { code: "too_many_secondary_emails" },
      );
    }

    const invalidEmail = findInvalidEmail(normalizedSecondaryEmails);
    if (invalidEmail) {
      return createErrorResponse(
        400,
        `Invalid secondary email: ${invalidEmail}`,
        { code: "invalid_secondary_email", email: invalidEmail },
      );
    }

    const takenEmail = await findEmailUsedByAnotherStaffMember(
      normalizedSecondaryEmails,
      staff_id,
    );
    if (takenEmail) {
      return createErrorResponse(
        409,
        `Secondary email already used by another user: ${takenEmail}`,
        { code: "secondary_email_taken", email: takenEmail },
      );
    }
  }

  const primaryEmail = (email ?? staffMember.email).trim().toLowerCase();
  const effectiveSecondaryEmails =
    normalizedSecondaryEmails ??
    (Array.isArray(staffMember.secondary_emails)
      ? staffMember.secondary_emails
      : []);

  if (effectiveSecondaryEmails.includes(primaryEmail)) {
    return createErrorResponse(
      409,
      `Secondary email is already the main address: ${primaryEmail}`,
      { code: "secondary_email_is_primary", email: primaryEmail },
    );
  }

  if (emailChanged) {
    // the database refuses a login email change nobody approved
    const { error: approvalError } = await supabaseAdmin
      .from("auth_email_change_approvals")
      .upsert({
        user_id: staffMember.user_id,
        new_email: email.trim().toLowerCase(),
        approved_by: currentUserStaffMember.user_id,
        created_at: new Date().toISOString(),
      });
    if (approvalError) {
      console.error("Error approving the email change:", approvalError);
      return createErrorResponse(500, "Internal Server Error");
    }
  }

  const { data, error: userError } =
    await supabaseAdmin.auth.admin.updateUserById(staffMember.user_id, {
      ...(emailChanged && { email }),
      ...(currentUserStaffMember.administrator &&
        typeof disabled === "boolean" && {
          ban_duration: disabled ? BAN_DURATION : "none",
        }),
      // A trigger copies both names to the staff member: a partial update must
      // not leave one out
      user_metadata: {
        first_name: first_name ?? staffMember.first_name,
        last_name: last_name ?? staffMember.last_name,
      },
    });

  if (emailChanged) {
    // used up by the database on success: nothing may stay open after a failure
    await supabaseAdmin
      .from("auth_email_change_approvals")
      .delete()
      .eq("user_id", staffMember.user_id);
  }

  if (!data?.user || userError) {
    console.error("Error patching user:", userError);
    return createErrorResponse(500, "Internal Server Error");
  }

  try {
    // null removes the picture
    if (avatar !== undefined) {
      await updateStaffMemberAvatar(data.user.id, avatar);
      await removeReplacedPicture(staffMember.avatar);
    }

    if (normalizedSecondaryEmails) {
      await updateStaffMemberSecondaryEmails(
        data.user.id,
        normalizedSecondaryEmails,
      );
    }
  } catch (e) {
    console.error("Error updating staff member picture or emails:", e);
    return createErrorResponse(500, "Internal Server Error");
  }

  // Only administrators can update the administrator and disabled status
  if (!currentUserStaffMember.administrator) {
    const { data: new_staffMember } = await supabaseAdmin
      .from("staff")
      .select("*")
      .eq("id", staff_id)
      .single();
    return new Response(
      JSON.stringify({
        data: new_staffMember,
      }),
      {
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      },
    );
  }

  // A partial update, such as a new avatar, leaves both flags as they are
  const isAdministratorAfter =
    typeof administrator === "boolean"
      ? administrator
      : staffMember.administrator;
  try {
    const updatedStaffMember = await updateStaffMemberAccess(
      currentUserStaffMember.user_id,
      data.user.id,
      {
        administrator: isAdministratorAfter,
        disabled: typeof disabled === "boolean" ? disabled : undefined,
      },
    );
    return new Response(
      JSON.stringify({
        data: updatedStaffMember,
      }),
      {
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      },
    );
  } catch (e) {
    console.error("Error updating staff member access:", e);
    return createErrorResponse(500, "Internal Server Error");
  }
}

Deno.serve(async (req: Request) =>
  OptionsMiddleware(req, async (req) =>
    AuthMiddleware(req, async (req) =>
      UserMiddleware(req, async (req, user) => {
        const currentUserStaffMember = await getUserStaffMember(user);
        if (!currentUserStaffMember) {
          return createErrorResponse(401, "Unauthorized");
        }

        try {
          if (req.method === "POST") {
            return await inviteUser(req, currentUserStaffMember);
          }

          if (req.method === "PATCH") {
            return await patchUser(req, currentUserStaffMember);
          }
        } catch (e) {
          console.error("Unhandled error in the users function:", e);
          return createErrorResponse(500, "Internal Server Error");
        }

        return createErrorResponse(405, "Method Not Allowed");
      }),
    ),
  ),
);
