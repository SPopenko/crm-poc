import { HttpError } from "ra-core";

import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import {
  ConfigurationConflictError,
  type ConfigurationRecord,
} from "../commons/configurationRecord";
import { getSupabaseClient } from "./supabase";

// The version is Postgres' own row version, the xmin system column
const COLUMNS = "config,xmin";

const toRecord = (row: {
  config: ConfigurationContextValue;
  xmin: unknown;
}): ConfigurationRecord => ({ config: row.config, version: String(row.xmin) });

export const getConfigurationRecord =
  async (): Promise<ConfigurationRecord> => {
    const { data, error, status } = await getSupabaseClient()
      .from("configuration")
      .select(COLUMNS)
      .eq("id", 1)
      .single();
    if (error) {
      console.error("getConfigurationRecord.error", error);
      // the status lets authProvider.checkError log out an expired session
      throw new HttpError("Failed to read the configuration", status, error);
    }
    return toRecord(data);
  };

/**
 * Writes the configuration only if it still has this version: the check is a
 * filter of the UPDATE itself, so no other write can slip in between.
 */
export const updateConfiguration = async (
  config: ConfigurationContextValue,
  version: string,
): Promise<ConfigurationRecord> => {
  const { data, error, status } = await getSupabaseClient()
    .from("configuration")
    .update({ config })
    .eq("id", 1)
    .eq("xmin", version)
    .select(COLUMNS)
    .maybeSingle();
  if (error) {
    console.error("updateConfiguration.error", error);
    throw new HttpError("Failed to save the configuration", status, error);
  }
  if (data) return toRecord(data);
  // No row updated: either it changed, or row level security hides it from
  // updates. Only the version tells them apart.
  if ((await getConfigurationRecord()).version !== version) {
    throw new ConfigurationConflictError();
  }
  throw new Error("Not allowed to change the configuration");
};
