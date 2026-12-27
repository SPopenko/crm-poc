import { useQuery, useQueryClient } from "@tanstack/react-query";
import isEqual from "lodash/isEqual";
import { useDataProvider, useNotify } from "ra-core";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FieldValues } from "react-hook-form";

import {
  ConfigurationConflictError,
  type ConfigurationRecord,
} from "../providers/commons/configurationRecord";
import type { CrmDataProvider } from "../providers/types";
import {
  useConfigurationContext,
  useConfigurationUpdater,
  type ConfigurationContextValue,
} from "../root/ConfigurationContext";
import { normalizeLabeledValues } from "./tabs/labeledValues";

const RECORD_KEY = ["configuration-record"];

/** Set through <CRM> props, without an input on the page */
const BRANDING_KEYS = [
  "title",
  "lightModeLogo",
  "darkModeLogo",
  "currency",
] as const;

const LABELED_VALUE_KEYS = [
  "unitTypes",
  "candidateStatuses",
  "candidateSources",
  "rejectionReasons",
  "closureReasons",
  "noteTypes",
  "taskTypes",
] as const;

/** The stored configuration the form was filled from, with its version */
export interface ConfigurationSnapshot extends ConfigurationRecord {
  values: ConfigurationContextValue;
}

/** The configuration as stored now, with its version */
export const useConfigurationRecord = () => {
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const { data, error, refetch } = useQuery({
    queryKey: RECORD_KEY,
    queryFn: () => dataProvider.getConfigurationRecord(),
    // never fill the form from a copy read on an earlier visit
    gcTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (error) notify("ra.notification.http_error", { type: "error" });
  }, [error, notify]);

  // nothing when the read failed: the cached copy is the one that was refused
  const reload = useCallback(async () => {
    const result = await refetch();
    return result.isError ? undefined : result.data;
  }, [refetch]);

  return { record: data, reload };
};

/**
 * Keeps the config and version the form was filled from as one snapshot, and
 * saves the page's fields on top of it, refused if the stored one has changed.
 */
export const useConfigurationSnapshot = (
  record: ConfigurationRecord,
  reload: () => Promise<ConfigurationRecord | undefined>,
) => {
  const dataProvider = useDataProvider<CrmDataProvider>();
  const queryClient = useQueryClient();
  const notify = useNotify();
  const updateStore = useConfigurationUpdater();
  const context = useConfigurationContext();
  const toSnapshot = ({ config, version }: ConfigurationRecord) => ({
    config,
    version,
    // a fresh database stores {}: the missing keys show the app's values
    values: { ...context, ...config },
  });
  const [snapshot, setSnapshot] = useState<ConfigurationSnapshot>(() =>
    toSnapshot(record),
  );
  const adopt = (next: ConfigurationRecord) => setSnapshot(toSnapshot(next));
  /** Set by the Save button when the same click saves pipeline stages */
  const areStagesSaved = useRef(false);

  // The rest of the app, and the loader's cache, follow what the form shows
  useEffect(() => {
    if (Object.keys(snapshot.config).length === 0) return;
    updateStore(snapshot.config);
    queryClient.setQueryData(["configuration"], snapshot.config);
  }, [snapshot, updateStore, queryClient]);

  const save = async (data: FieldValues) => {
    if (areStagesSaved.current && isEqual(data, snapshot.values)) return;
    const config = {
      // a fresh database stores none: keep those the app was started with
      ...Object.fromEntries(
        BRANDING_KEYS.map((key) => [key, snapshot.values[key]]),
      ),
      ...snapshot.config,
      ...Object.fromEntries(
        LABELED_VALUE_KEYS.map((key) => [
          key,
          normalizeLabeledValues(data[key]),
        ]),
      ),
      letterTemplate: data.letterTemplate,
    } as ConfigurationContextValue;
    try {
      const saved = await dataProvider.updateConfiguration(
        config,
        snapshot.version,
      );
      // a read started before the write must not bring the old version back
      await queryClient.cancelQueries({ queryKey: RECORD_KEY });
      queryClient.setQueryData(RECORD_KEY, saved);
      await queryClient.cancelQueries({ queryKey: ["configuration"] });
      adopt(saved);
      notify("crm.settings.saved");
    } catch (error: unknown) {
      if (!(error instanceof ConfigurationConflictError)) {
        notify("crm.settings.save_error", { type: "error" });
        return;
      }
      const stored = await reload();
      if (!stored) {
        // the edits stay; useConfigurationRecord reports the failed read
        notify("crm.settings.save_error", { type: "error" });
        return;
      }
      notify("crm.settings.save_conflict", { type: "warning" });
      adopt(stored);
    }
  };

  return { snapshot, adopt, save, areStagesSaved };
};

/**
 * Resets the form to a new snapshot, and takes a newer stored configuration
 * only while the form holds no unsaved edits.
 */
export const useAdoptWhenClean = ({
  snapshot,
  record,
  adopt,
  isDirty,
  reset,
}: {
  snapshot: ConfigurationSnapshot;
  record: ConfigurationRecord;
  adopt: (record: ConfigurationRecord) => void;
  isDirty: boolean;
  reset: (values: FieldValues) => void;
}) => {
  const queryClient = useQueryClient();
  const shown = useRef(snapshot);
  const adoptRef = useRef(adopt);
  adoptRef.current = adopt;

  useEffect(() => {
    if (shown.current === snapshot) return;
    shown.current = snapshot;
    reset(snapshot.values);
  }, [snapshot, reset]);

  useEffect(() => {
    // the cache, not the prop: right after a save the prop is still the old one
    const latest =
      queryClient.getQueryData<ConfigurationRecord>(RECORD_KEY) ?? record;
    if (!isDirty && latest.version !== snapshot.version) {
      adoptRef.current(latest);
    }
  }, [record, isDirty, snapshot, queryClient]);
};
