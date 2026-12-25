import { render } from "vitest-browser-react";

import { Markdown } from "./Markdown";

describe("Markdown", () => {
  it("keeps formatting and links", async () => {
    const screen = await render(
      <Markdown>{"**bold** [site](https://example.com)"}</Markdown>,
    );
    const html = screen.container.innerHTML;
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain('href="https://example.com"');
  });

  it("drops styles, forms and remote content", async () => {
    const screen = await render(
      <Markdown>
        {
          'Hi <style>p{display:none}</style><form action="https://x.test"><input type="password"></form><img src="https://x.test/p.png"><p style="position:fixed" class="a">text</p>'
        }
      </Markdown>,
    );
    const root = screen.container.firstElementChild!;
    expect(
      root.querySelector("style, form, input, img, [style], p[class]"),
    ).toBeNull();
    expect(root.textContent).toContain("text");
  });
});
