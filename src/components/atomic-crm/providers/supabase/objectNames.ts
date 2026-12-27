/** A file name of the attachments bucket, as this app writes them */
export const isSafeObjectName = (name: string) =>
  !/[/\\%?#]/.test(name) && name !== "." && name !== "..";

/** The extension an uploaded file keeps, if it is a plain one */
export const safeExtension = (fileName: string) =>
  /\.[A-Za-z0-9]{1,10}$/.exec(fileName)?.[0] ?? "";
