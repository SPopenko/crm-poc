/**
 * The attachments bucket is private. Records keep a stable (public-shaped) URL
 * that identifies the file but does not open it: it is swapped for an expiring
 * signed URL when data is read, and swapped back before data is saved.
 * See adr/ADR-0139-private-attachments.md
 */
import type { DataProvider } from "ra-core";

import { ATTACHMENTS_BUCKET } from "../commons/attachments";
import { getSupabaseClient } from "./supabase";

const EXPIRES_IN_SECONDS = 60 * 60;

const FILE_URL = new RegExp(
  `^https?://[^\\s?#]+/storage/v1/object/(?:public|sign)/${ATTACHMENTS_BUCKET}/([^\\s?#]+)(?:\\?\\S*)?$`,
);

// Reuses a signed URL for the first half of its life, so that images are not
// downloaded again on every refetch.
const signedUrls = new Map<string, { url: string; reuseUntil: number }>();

// Far above any real file URL, signed ones included. Longer text is not a file
// URL, and matching it against FILE_URL can take very long
const MAX_URL_LENGTH = 2048;

const isFileUrl = (value: string) =>
  value.length <= MAX_URL_LENGTH && FILE_URL.test(value);

/** Never throws: any stored text goes through here, whoever wrote it */
const getFileName = (value: string) => {
  if (!isFileUrl(value)) return undefined;
  try {
    return decodeURIComponent(FILE_URL.exec(value)![1]);
  } catch {
    // Not a valid URL encoding, so not one of our files
    return undefined;
  }
};

// Records nest a few levels at most: anything deeper is left as it is
const MAX_DEPTH = 20;

/** Copies arrays and plain objects, leaving files, dates, etc. untouched */
const mapStrings = (
  value: any,
  map: (text: string) => string,
  depth = 0,
): any => {
  if (typeof value === "string") return map(value);
  if (depth >= MAX_DEPTH) return value;
  if (Array.isArray(value)) {
    return value.map((item) => mapStrings(item, map, depth + 1));
  }
  if (value == null || Object.getPrototypeOf(value) !== Object.prototype) {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      mapStrings(item, map, depth + 1),
    ]),
  );
};

const sign = async (names: string[]) => {
  const now = Date.now();
  const missing = names.filter(
    (name) => !((signedUrls.get(name)?.reuseUntil ?? 0) > now),
  );
  if (missing.length === 0) return;

  const { data, error } = await getSupabaseClient()
    .storage.from(ATTACHMENTS_BUCKET)
    .createSignedUrls(missing, EXPIRES_IN_SECONDS);
  if (error) {
    // The records are still usable, only their files cannot be opened
    console.error("createSignedUrls.error", error);
    return;
  }
  for (const { path, signedUrl } of data) {
    if (path && signedUrl) {
      signedUrls.set(path, {
        url: signedUrl,
        reuseUntil: now + (EXPIRES_IN_SECONDS / 2) * 1000,
      });
    }
  }
};

/** Replaces every file URL found in the data with a URL that opens the file */
export const signFileUrls = async <T>(data: T): Promise<T> => {
  const names = new Set<string>();
  mapStrings(data, (text) => {
    const name = getFileName(text);
    if (name) names.add(name);
    return text;
  });
  if (names.size === 0) return data;

  await sign([...names]);

  return mapStrings(data, (text) => {
    const name = getFileName(text);
    return (name && signedUrls.get(name)?.url) || text;
  });
};

/** Removes signatures, so that expiring URLs are never stored */
export const toStoredFileUrls = <T>(data: T): T =>
  mapStrings(data, (text) =>
    isFileUrl(text)
      ? text.replace("/object/sign/", "/object/public/").split("?")[0]
      : text,
  );

const signResult = async <T extends { data: unknown }>(result: T) => ({
  ...result,
  data: await signFileUrls(result.data),
});

const storedParams = <T extends { data: unknown; previousData?: unknown }>(
  params: T,
) => ({
  ...params,
  data: toStoredFileUrls(params.data),
  ...(params.previousData
    ? { previousData: toStoredFileUrls(params.previousData) }
    : {}),
});

export const withSignedFiles = <T extends DataProvider>(provider: T): T => ({
  ...provider,
  getList: async (resource: string, params: any) =>
    signResult(await provider.getList(resource, params)),
  getOne: async (resource: string, params: any) =>
    signResult(await provider.getOne(resource, params)),
  getMany: async (resource: string, params: any) =>
    signResult(await provider.getMany(resource, params)),
  getManyReference: async (resource: string, params: any) =>
    signResult(await provider.getManyReference(resource, params)),
  create: async (resource: string, params: any) =>
    signResult(await provider.create(resource, storedParams(params))),
  update: async (resource: string, params: any) =>
    signResult(await provider.update(resource, storedParams(params))),
});
