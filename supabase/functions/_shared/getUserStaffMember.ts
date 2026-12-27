import { type User } from "jsr:@supabase/supabase-js@2";
import { supabaseAdmin } from "./supabaseAdmin.ts";

/**
 * Get the staffMember associated to the provided user.
 */
export const getUserStaffMember = async (user: User) => {
  return (
    await supabaseAdmin
      .from("staff")
      .select("*")
      .eq("user_id", user.id)
      .single()
  )?.data;
};
