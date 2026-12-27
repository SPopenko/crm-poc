import { describe, it, expect } from "vitest";
import {
  extractMailCandidateData,
  extractUnitName,
} from "./extractMailCandidateData";

describe("extractMailCandidateData", () => {
  it("extracts first name, last name, email, domain, unit name, and website when Name is provided", () => {
    expect(
      extractMailCandidateData([
        {
          Email: "firstname.lastname@marmelab.com",
          Name: "Firstname Lastname",
        },
      ]),
    ).toEqual([
      {
        firstName: "Firstname",
        lastName: "Lastname",
        email: "firstname.lastname@marmelab.com",
        domain: "marmelab.com",
        unitName: "Marmelab",
        website: "https://marmelab.com",
      },
    ]);
  });

  it("derives name from email address when Name is empty", () => {
    expect(
      extractMailCandidateData([{ Email: "john.doe@example.com", Name: "" }]),
    ).toEqual([
      {
        firstName: "John",
        lastName: "Doe",
        email: "john.doe@example.com",
        domain: "example.com",
        unitName: "Example",
        website: "https://example.com",
      },
    ]);
  });

  it("sets empty firstName and capitalizes lastName when name has no space", () => {
    expect(
      extractMailCandidateData([{ Email: "alice@example.com", Name: "Alice" }]),
    ).toEqual([
      {
        firstName: "",
        lastName: "Alice",
        unitName: "Example",
        website: "https://example.com",
        email: "alice@example.com",
        domain: "example.com",
      },
    ]);
  });

  it("handles multi-part last name", () => {
    expect(
      extractMailCandidateData([
        {
          Email: "jean.de.la.fontaine@example.com",
          Name: "Jean De La Fontaine",
        },
      ]),
    ).toEqual([
      {
        firstName: "Jean",
        lastName: "De La Fontaine",
        unitName: "Example",
        website: "https://example.com",
        email: "jean.de.la.fontaine@example.com",
        domain: "example.com",
      },
    ]);
  });

  it("capitalizes names derived from email address", () => {
    expect(
      extractMailCandidateData([{ Email: "jane.smith@unit.org", Name: "" }]),
    ).toEqual([
      {
        unitName: "Unit",
        website: "https://unit.org",
        firstName: "Jane",
        lastName: "Smith",
        email: "jane.smith@unit.org",
        domain: "unit.org",
      },
    ]);
  });

  it("capitalizes names derived from Name field", () => {
    expect(
      extractMailCandidateData([
        {
          Email: "jane.smith@unit.org",
          Name: "jane smith",
        },
      ]),
    ).toEqual([
      {
        unitName: "Unit",
        website: "https://unit.org",
        firstName: "Jane",
        lastName: "Smith",
        email: "jane.smith@unit.org",
        domain: "unit.org",
      },
    ]);
  });

  it("processes multiple candidates", () => {
    const result = extractMailCandidateData([
      { Email: "alice@foo.com", Name: "Alice Wonder" },
      { Email: "bob@bar.com", Name: "Bob Builder" },
    ]);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      firstName: "Alice",
      lastName: "Wonder",
      domain: "foo.com",
      unitName: "Foo",
      website: "https://foo.com",
    });
    expect(result[1]).toMatchObject({
      firstName: "Bob",
      lastName: "Builder",
      domain: "bar.com",
      unitName: "Bar",
      website: "https://bar.com",
    });
  });

  it("returns an empty array for empty input", () => {
    expect(extractMailCandidateData([])).toEqual([]);
  });

  it("should lowercase email addresses", () => {
    expect(
      extractMailCandidateData([
        {
          Email: "Firstname.Lastname@marmelab.com",
          Name: "Firstname Lastname",
        },
      ]),
    ).toEqual([
      {
        firstName: "Firstname",
        lastName: "Lastname",
        email: "firstname.lastname@marmelab.com",
        domain: "marmelab.com",
        unitName: "Marmelab",
        website: "https://marmelab.com",
      },
    ]);
  });

  describe("extractUnitName", () => {
    it("extracts unit name from lowercase domain", () => {
      expect(extractUnitName("marmelab.com")).toBe("Marmelab");
    });

    it("extracts unit name from uppercase domain", () => {
      expect(extractUnitName("Marmelab.com")).toBe("Marmelab");
    });

    it("extracts unit name from common free email provider", () => {
      expect(extractUnitName("gmail.com")).toBe("Gmail");
    });

    it("extracts unit name from multi-part TLD (.co.uk)", () => {
      expect(extractUnitName("example.co.uk")).toBe("Example");
    });

    it("extracts unit name with hyphen and converts to title case", () => {
      expect(extractUnitName("example-unit.co.uk")).toBe("Example Unit");
    });

    it("extracts unit name with underscore and converts to title case", () => {
      expect(extractUnitName("Example_Unit.com")).toBe("Example Unit");
    });

    it("extracts unit name with multiple hyphens", () => {
      expect(extractUnitName("my-super-cool-unit.com")).toBe(
        "My Super Cool Unit",
      );
    });

    it("extracts unit name with multiple underscores", () => {
      expect(extractUnitName("my_super_cool_unit.com")).toBe(
        "My Super Cool Unit",
      );
    });

    it("extracts unit name with mixed separators", () => {
      expect(extractUnitName("my-super_cool-unit.com")).toBe(
        "My Super Cool Unit",
      );
    });

    it("handles invalid or unknown TLD domains gracefully", () => {
      expect(extractUnitName("invalid.domain")).toBe("Invalid");
    });

    it("returns empty string for empty domain", () => {
      expect(extractUnitName("")).toBe("");
    });

    it("handles domain with no TLD separator", () => {
      expect(extractUnitName("nodots")).toBe("Nodots");
    });
  });
});
