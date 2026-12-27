import {
  CoreAdminContext,
  ListContextProvider,
  memoryStore,
  type DataProvider,
  type ListControllerResult,
} from "ra-core";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { testI18nProvider } from "../providers/commons/i18nProvider";
import { BulkTagButton } from "./BulkTagButton";

const ids = Array.from({ length: 45 }, (_, index) => index + 1);

describe("BulkTagButton", () => {
  it("updates a large selection a few candidates at a time", async () => {
    let inFlight = 0;
    let mostInFlight = 0;
    const update = vi.fn(async (_: string, { id, data }: any) => {
      mostInFlight = Math.max(mostInFlight, ++inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight--;
      return { data: { id, ...data } };
    });
    const dataProvider = {
      getMany: async () => ({ data: ids.map((id) => ({ id, tags: [] })) }),
      getList: async () => ({
        data: [{ id: 1, name: "VIP", color: "#eddcd2" }],
        total: 1,
      }),
      update,
    } as unknown as DataProvider;

    const screen = await render(
      <CoreAdminContext
        dataProvider={dataProvider}
        i18nProvider={testI18nProvider}
        store={memoryStore()}
      >
        <ListContextProvider
          value={
            {
              selectedIds: ids,
              onUnselectItems: () => {},
            } as unknown as ListControllerResult
          }
        >
          <BulkTagButton />
        </ListContextProvider>
      </CoreAdminContext>,
    );

    await screen.getByRole("button", { name: /^tag$/i }).click();
    await screen.getByRole("button", { name: "VIP" }).click();

    await expect.poll(() => update.mock.calls.length).toBe(45);
    expect(mostInFlight).toBe(20);
  });
});
