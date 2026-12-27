import { describe, it, expect } from "vitest";
import {
  extractMailCandidateData,
  extractEmployerName,
} from "./extractMailCandidateData";

describe("extractMailCandidateData", () => {
  it("extracts first name, last name, email, domain and employer name when Name is provided", () => {
    expect(
      extractMailCandidateData([
        {
          Email: "firstname.lastname@example.com",
          Name: "Firstname Lastname",
        },
      ]),
    ).toEqual([
      {
        firstName: "Firstname",
        lastName: "Lastname",
        email: "firstname.lastname@example.com",
        domain: "example.com",
        employerName: "Example",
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
        employerName: "Example",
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
        employerName: "Example",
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
        employerName: "Example",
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
        employerName: "Unit",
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
        employerName: "Unit",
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
      employerName: "Foo",
    });
    expect(result[1]).toMatchObject({
      firstName: "Bob",
      lastName: "Builder",
      domain: "bar.com",
      employerName: "Bar",
    });
  });

  it("returns an empty array for empty input", () => {
    expect(extractMailCandidateData([])).toEqual([]);
  });

  it("should lowercase email addresses", () => {
    expect(
      extractMailCandidateData([
        {
          Email: "Firstname.Lastname@example.com",
          Name: "Firstname Lastname",
        },
      ]),
    ).toEqual([
      {
        firstName: "Firstname",
        lastName: "Lastname",
        email: "firstname.lastname@example.com",
        domain: "example.com",
        employerName: "Example",
      },
    ]);
  });

  describe("extractEmployerName", () => {
    it("extracts employer name from lowercase domain", () => {
      expect(extractEmployerName("example.com")).toBe("Example");
    });

    it("extracts employer name from uppercase domain", () => {
      expect(extractEmployerName("Example.com")).toBe("Example");
    });

    it("extracts employer name from common free email provider", () => {
      expect(extractEmployerName("gmail.com")).toBe("Gmail");
    });

    it("extracts employer name from multi-part TLD (.co.uk)", () => {
      expect(extractEmployerName("example.co.uk")).toBe("Example");
    });

    it("extracts employer name with hyphen and converts to title case", () => {
      expect(extractEmployerName("example-unit.co.uk")).toBe("Example Unit");
    });

    it("extracts employer name with underscore and converts to title case", () => {
      expect(extractEmployerName("Example_Unit.com")).toBe("Example Unit");
    });

    it("extracts employer name with multiple hyphens", () => {
      expect(extractEmployerName("my-super-cool-unit.com")).toBe(
        "My Super Cool Unit",
      );
    });

    it("extracts employer name with multiple underscores", () => {
      expect(extractEmployerName("my_super_cool_unit.com")).toBe(
        "My Super Cool Unit",
      );
    });

    it("extracts employer name with mixed separators", () => {
      expect(extractEmployerName("my-super_cool-unit.com")).toBe(
        "My Super Cool Unit",
      );
    });

    it("handles invalid or unknown TLD domains gracefully", () => {
      expect(extractEmployerName("invalid.domain")).toBe("Invalid");
    });

    it("returns empty string for empty domain", () => {
      expect(extractEmployerName("")).toBe("");
    });

    it("handles domain with no TLD separator", () => {
      expect(extractEmployerName("nodots")).toBe("Nodots");
    });
  });
});
