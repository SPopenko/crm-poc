import { createPreviewUrl } from "./filePreview";

describe("createPreviewUrl", () => {
  it.each(["text/html", "image/svg+xml", "text/xml", ""])(
    "serves a %s file as a download",
    async (type) => {
      const url = createPreviewUrl(new File(["<b>x</b>"], "a", { type }));
      expect((await (await fetch(url)).blob()).type).toBe(
        "application/octet-stream",
      );
    },
  );

  it("keeps the type of a PDF", async () => {
    const url = createPreviewUrl(
      new File(["x"], "cv.pdf", { type: "application/pdf" }),
    );
    expect((await (await fetch(url)).blob()).type).toBe("application/pdf");
  });
});
