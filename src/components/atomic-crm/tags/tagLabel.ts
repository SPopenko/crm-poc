import { POSSIBLE_DUPLICATE_TAG } from "../candidates/duplicates/importDuplicates";

/**
 * The name to show for a tag. The tag the app adds by itself is stored under a
 * fixed English name and shown in the user's language.
 */
export const tagLabel = (
  name: string,
  translate: (key: string, options: { _: string }) => string,
): string =>
  name === POSSIBLE_DUPLICATE_TAG
    ? translate("crm.tags.possible_duplicate", { _: name })
    : name;
