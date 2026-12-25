/**
 * Extension of an attachment name chosen by the sender. It goes into the storage
 * path, so anything but a short alphanumeric one is dropped.
 */
export const getSafeExtension = (name: string): string =>
  name.match(/\.[a-z0-9]{1,8}$/i)?.[0] ?? "";
