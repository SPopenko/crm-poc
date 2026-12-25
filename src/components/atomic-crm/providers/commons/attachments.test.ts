import { namedDownloadUrl } from "./attachments";

const SIGNED =
  "https://x.test/storage/v1/object/sign/attachments/1.docx?token=t";

describe("namedDownloadUrl", () => {
  it("asks for the original name of a file the browser cannot show", () => {
    expect(namedDownloadUrl(SIGNED, "My CV.docx")).toBe(
      `${SIGNED}&download=My%20CV.docx`,
    );
  });

  it("leaves images, PDFs and unsigned links as they are", () => {
    expect(namedDownloadUrl(SIGNED, "cv.pdf")).toBe(SIGNED);
    expect(namedDownloadUrl(SIGNED, "photo", "image/png")).toBe(SIGNED);
    expect(namedDownloadUrl("blob:abc", "My CV.docx")).toBe("blob:abc");
  });
});
