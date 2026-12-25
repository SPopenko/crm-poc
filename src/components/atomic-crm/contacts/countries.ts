/** ISO 3166-1 alpha-2 codes; names come from Intl.DisplayNames in the UI language */
const ISO_COUNTRY_CODES =
  "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(
    " ",
  );

export type CountryChoice = { id: string; name: string };

/** The name of a country code in the given language; other text stays as typed */
export const getCountryName = (code: string, locale: string): string =>
  /^[A-Z]{2}$/.test(code)
    ? (new Intl.DisplayNames([locale, "en"], { type: "region" }).of(code) ??
      code)
    : code;

/** Country choices sorted by their name in the given language */
export const getCountryChoices = (locale: string): CountryChoice[] => {
  let names: Intl.DisplayNames | undefined;
  try {
    names = new Intl.DisplayNames([locale, "en"], { type: "region" });
  } catch {
    names = undefined;
  }
  return ISO_COUNTRY_CODES.map((id) => ({
    id,
    name: names?.of(id) ?? id,
  })).sort((a, b) => a.name.localeCompare(b.name, locale));
};
