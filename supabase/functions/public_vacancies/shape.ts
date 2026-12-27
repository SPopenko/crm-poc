/** Pure helpers of the public vacancies API (story #79), unit tested. */

export interface VacancyRow {
  id: number;
  title: string;
  position_code: string | null;
  who_can_apply: string | null;
  unit_id: number;
  units: { id: number; name: string } | { id: number; name: string }[] | null;
}

export interface PublicVacancy {
  id: number;
  title: string;
  unit: { id: number; name: string };
  position_code: string | null;
  who_can_apply: string | null;
  apply_url: string;
}

/** Key from `x-api-key`, or `Authorization: Bearer <key>` */
export const extractApiKey = (headers: Headers): string | null => {
  const direct = headers.get("x-api-key")?.trim();
  if (direct) return direct;
  const bearer = headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i);
  return bearer ? bearer[1] : null;
};

/** The hosted form for a vacancy; the site can append `site` and `utm_*` params */
export const buildApplyUrl = (appUrl: string, vacancyId: number): string =>
  `${appUrl.replace(/\/+$/, "")}/#/apply?vacancy=${vacancyId}`;

export const shapeVacancy = (
  row: VacancyRow,
  appUrl: string,
): PublicVacancy => {
  const unit = Array.isArray(row.units) ? row.units[0] : row.units;
  return {
    id: row.id,
    title: row.title,
    unit: { id: row.unit_id, name: unit?.name ?? "" },
    position_code: row.position_code,
    who_can_apply: row.who_can_apply,
    apply_url: buildApplyUrl(appUrl, row.id),
  };
};
