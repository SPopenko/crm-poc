import { useTranslate } from "ra-core";

import { AsideSection } from "../misc/AsideSection";
import type { Company } from "../types";
import { useUnitApplications } from "./useUnitApplications";
import { computeUnitQuarterStats } from "./unitStats";

/** This quarter's numbers of the unit */
export const UnitQuarterPanel = ({ record }: { record: Company }) => {
  const translate = useTranslate();
  const { data: applications = [] } = useUnitApplications(record.id);
  const stats = computeUnitQuarterStats(applications);
  const dash = "—";
  const cells = [
    {
      value: String(stats.submitted),
      label: translate("units.stats.submitted", {
        _: "submitted for interview",
      }),
    },
    {
      value: String(stats.recommended),
      label: translate("units.stats.recommended", { _: "recommended" }),
    },
    {
      value: stats.recommendRate == null ? dash : `${stats.recommendRate}%`,
      label: translate("units.stats.recommend_rate", {
        _: "recommend rate",
      }),
    },
    {
      value:
        stats.medianDaysToInterview == null
          ? dash
          : translate("units.stats.days", {
              days: stats.medianDaysToInterview,
              _: "%{days}d",
            }),
      label: translate("units.stats.median_days", {
        _: "median from applied to interview",
      }),
    },
  ];
  return (
    <AsideSection title={translate("units.stats.title", { _: "This quarter" })}>
      <div className="grid grid-cols-2 gap-3">
        {cells.map((cell) => (
          <div key={cell.label}>
            <div className="text-2xl font-semibold">{cell.value}</div>
            <div className="text-xs text-muted-foreground">{cell.label}</div>
          </div>
        ))}
      </div>
    </AsideSection>
  );
};
