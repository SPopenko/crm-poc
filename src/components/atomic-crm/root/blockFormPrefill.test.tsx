import { Form, TestMemoryRouter, useInput } from "ra-core";
import { afterEach, describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { blockFormPrefill, withoutPrefill } from "./blockFormPrefill";

const NameInput = () => {
  const { field } = useInput({ source: "name" });
  return <input aria-label="name" {...field} />;
};

afterEach(() => {
  window.history.replaceState(null, "", window.location.pathname);
});

describe("form values from the page address", () => {
  it("takes the prefill parameter out and keeps the others", () => {
    expect(withoutPrefill("#/profile?source=%7B%7D")).toBe("#/profile");
    expect(withoutPrefill("#/a?tab=x&s%6Furce=%7B%7D&y=1")).toBe(
      "#/a?tab=x&y=1",
    );
    expect(withoutPrefill("#/a?filter=%7B%22source%22%3A1%7D")).toBe(
      "#/a?filter=%7B%22source%22%3A1%7D",
    );
  });

  it("cleans the address on load and on later changes", () => {
    window.history.replaceState(null, "", "#/profile?source=%7B%7D");
    blockFormPrefill();
    expect(window.location.hash).toBe("#/profile");

    window.history.replaceState(null, "", "#/staff?source=%7B%7D");
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(window.location.hash).toBe("#/staff");
  });

  it("is read by the form library when left in place", async () => {
    const screen = await render(
      <TestMemoryRouter initialEntries={['/?source={"name":"other"}']}>
        <Form record={{ id: 1, name: "stored" }}>
          <NameInput />
        </Form>
      </TestMemoryRouter>,
    );
    await expect.element(screen.getByLabelText("name")).toHaveValue("other");
  });
});
