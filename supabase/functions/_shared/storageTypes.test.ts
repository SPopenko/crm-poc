import { readFileSync } from "node:fs";
import { ATTACHMENTS_BUCKET } from "./storageTypes.ts";

describe("ATTACHMENTS_BUCKET", () => {
  it("is the bucket the storage policies name", () => {
    const policies = readFileSync(
      new URL("../../schemas/07_storage.sql", import.meta.url),
      "utf8",
    );
    const buckets = [...policies.matchAll(/bucket_id = '([^']*)'/g)].map(
      (match) => match[1],
    );

    expect(new Set(buckets)).toEqual(new Set([ATTACHMENTS_BUCKET]));
  });
});
