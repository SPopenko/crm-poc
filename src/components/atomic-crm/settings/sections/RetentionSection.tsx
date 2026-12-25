import { useDataProvider, useNotify, useTranslate } from "ra-core";
import { useState } from "react";
import { Confirm } from "@/components/admin/confirm";
import { Button } from "@/components/ui/button";

import {
  isEmptyPurge,
  type PurgeResult,
} from "../../providers/commons/retention";
import type { CrmDataProvider } from "../../providers/types";
import { SettingsSection } from "../tabs/SettingsSection";

/**
 * Settings › Data retention: an administrator checks what is past the retention
 * period, then erases it. Nothing is erased without this.
 */
export const RetentionSection = () => {
  const translate = useTranslate();
  const notify = useNotify();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const [found, setFound] = useState<PurgeResult | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  const run = async (dryRun: boolean) => {
    setIsBusy(true);
    try {
      const result = await dataProvider.purgeExpiredPersonalData(dryRun);
      setFound(dryRun ? result : null);
      if (!dryRun) notify("crm.settings.retention.done");
    } catch {
      notify("crm.settings.retention.error", { type: "error" });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <SettingsSection title="crm.settings.sections.retention">
      <p className="text-sm text-muted-foreground">
        {translate("crm.settings.retention.description")}
      </p>
      <Button
        type="button"
        variant="outline"
        className="w-fit self-start"
        disabled={isBusy}
        onClick={() => run(true)}
      >
        {translate("crm.settings.retention.check")}
      </Button>
      {found ? (
        <div className="space-y-2" role="status">
          {isEmptyPurge(found) ? (
            <p className="text-sm">
              {translate("crm.settings.retention.nothing")}
            </p>
          ) : (
            <>
              <p className="text-sm">
                {translate("crm.settings.retention.found", { ...found })}
              </p>
              <Button
                type="button"
                variant="destructive"
                className="w-fit"
                disabled={isBusy}
                onClick={() => setIsConfirming(true)}
              >
                {translate("crm.settings.retention.erase")}
              </Button>
            </>
          )}
        </div>
      ) : null}
      <Confirm
        isOpen={isConfirming}
        title="crm.settings.retention.confirm_title"
        content="crm.settings.retention.confirm_content"
        onConfirm={() => {
          setIsConfirming(false);
          void run(false);
        }}
        onClose={() => setIsConfirming(false)}
      />
    </SettingsSection>
  );
};
