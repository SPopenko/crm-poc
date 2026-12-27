/** Fixed: the storage policies and the bucket limits in SQL use this name */
export const ATTACHMENTS_BUCKET = "attachments";

/**
 * Types the attachments bucket accepts (see the bucket's allowed_mime_types).
 * Anything else is stored as a plain download, never served as a page or image.
 */
const STORED_TYPES = new Set([
  "application/octet-stream",
  "application/pdf",
  "application/rtf",
  "application/zip",
  "application/msword",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/vnd.oasis.opendocument.presentation",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/heic",
  "image/x-icon",
  "text/plain",
  "text/csv",
  "message/rfc822",
]);

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const toStoredType = (type: string | undefined): string => {
  const bare = (type ?? "").split(";")[0].trim().toLowerCase();
  return STORED_TYPES.has(bare) ? bare : "application/octet-stream";
};
