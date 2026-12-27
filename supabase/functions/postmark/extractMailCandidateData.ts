import { parse } from "tldts";

const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

export function extractUnitName(domain: string) {
  if (!domain) return "";
  let name = domain.split(".").at(-2) || domain;

  const parseResult = parse(domain);
  if (parseResult.domainWithoutSuffix) {
    name = parseResult.domainWithoutSuffix;
  }

  const humanizedName = name
    .replace(/[-_]+/g, " ")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
  return humanizedName;
}

/**
 * Extracts the first name, last name, email, and domain from a mail candidate.
 *
 * Example:
 *   "ToFull": [
 *     {
 *       "Email": "firstname.lastname@marmelab.com",
 *       "Name": "Firstname Lastname"
 *     }
 *   ]
 *
 * Return Value:
 *  {
 *    firstName: "Firstname",
 *    lastName: "Lastname",
 *    email: "firstname.lastname@marmelab.com",
 *    domain: "marmelab.com"
 * }
 *
 */
export const extractMailCandidateData = (
  ToFull: {
    Email: string;
    Name: string;
  }[],
) => {
  return ToFull.map((candidate) => ({
    ...candidate,
    Email: (candidate.Email || "").toLowerCase(),
  })).map((candidate) => {
    const domain = (candidate.Email.split("@").at(-1) || "").toLowerCase();
    const fullName =
      candidate.Name ||
      candidate.Email.split("@").slice(0, -1).join(" ").split(".").join(" ");
    let firstName = "";
    let lastName = fullName;
    if (fullName && fullName.includes(" ")) {
      const parts = fullName.split(" ");
      firstName = parts[0];
      lastName = parts.slice(1).join(" ");
    }
    const unitName = extractUnitName(domain);
    const website = `https://${domain}`;

    return {
      firstName: capitalize(firstName),
      lastName: capitalize(lastName),
      email: candidate.Email,
      domain,
      unitName,
      website,
    };
  });
};
