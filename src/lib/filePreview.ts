/** Types a browser can show from a blob: URL without running anything */
const INERT_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
];

/**
 * Object URL for previewing a picked file. A blob: URL has the app's origin, so
 * anything but an inert type is served as a download.
 */
export const createPreviewUrl = (file: File): string =>
  URL.createObjectURL(
    INERT_TYPES.includes(file.type)
      ? file
      : new Blob([file], { type: "application/octet-stream" }),
  );
