import type { Page } from "@playwright/test";

import { expect } from "./fixtures";

/** Waits for the visible text input showing this value (inputs expose it as a property, not an attribute) */
export const inputWithValue = async (page: Page, value: string) => {
  await expect
    .poll(() =>
      page.evaluate(
        (expected) =>
          [...document.querySelectorAll("input")].some(
            (input) => input.value === expected && input.checkVisibility(),
          ),
        value,
      ),
    )
    .toBe(true);
  const handle = await page.evaluateHandle(
    (expected) =>
      [...document.querySelectorAll("input")].find(
        (input) => input.value === expected && input.checkVisibility(),
      )!,
    value,
  );
  return handle.asElement()!;
};
