import { config } from "../../root/config";

export const ATTACHMENTS_BUCKET = config.attachmentsBucket || "attachments";

/**
 * Stored files have generated names. This makes a signed link save the file
 * under its original name. Images and PDFs keep opening in the browser.
 */
export const namedDownloadUrl = (
  src: string,
  title?: string,
  type?: string,
): string => {
  const opensInBrowser =
    type?.startsWith("image/") ||
    type === "application/pdf" ||
    /\.(pdf|png|jpe?g|gif|webp)$/i.test(title ?? "");
  if (!title || opensInBrowser || !src.includes("/object/sign/")) return src;
  return `${src}&download=${encodeURIComponent(title)}`;
};
