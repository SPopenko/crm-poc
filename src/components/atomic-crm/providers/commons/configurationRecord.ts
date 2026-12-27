import type { ConfigurationContextValue } from "../../root/ConfigurationContext";

/** The stored configuration and the version a later update is checked against */
export interface ConfigurationRecord {
  config: ConfigurationContextValue;
  version: string;
}

/**
 * The configuration changed since the version an update was based on: nothing
 * was written. It carries no HTTP status, so it never signs the user out.
 */
export class ConfigurationConflictError extends Error {
  constructor() {
    super("The configuration was changed elsewhere");
    this.name = "ConfigurationConflictError";
  }
}
