import {
  CoreAdminContext,
  ListBase,
  memoryStore,
  ReferenceManyFieldBase,
  useListContext,
  type DataProvider,
  type GetListParams,
} from "ra-core";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { testI18nProvider } from "@/components/atomic-crm/providers/commons/i18nProvider";

import { SelectAllButton } from "./select-all-button";

/** 1500 records answered at most 1000 per request, like the API */
const records = Array.from({ length: 1500 }, (_, index) => ({ id: index + 1 }));

const createProvider = () => {
  const getList = vi.fn(async (_: string, { pagination }: GetListParams) => {
    const { page, perPage } = pagination!;
    const start = (page - 1) * perPage;
    return {
      data: records.slice(start, start + Math.min(perPage, 1000)),
      total: records.length,
    };
  });
  return { getList } as unknown as DataProvider & { getList: typeof getList };
};

const Selection = () => {
  const { selectedIds } = useListContext();
  return (
    <output aria-label="selection">
      {selectedIds.length} from {selectedIds[0]}
    </output>
  );
};

const renderButton = async (dataProvider: DataProvider, limit?: number) => {
  const screen = await render(
    <CoreAdminContext
      dataProvider={dataProvider}
      i18nProvider={testI18nProvider}
      store={memoryStore()}
    >
      <ListBase
        resource="candidates"
        perPage={10}
        sort={{ field: "id", order: "DESC" }}
        filter={{ archived: false }}
        filterDefaultValues={{ status: "new" }}
        disableSyncWithLocation
      >
        <SelectAllButton limit={limit} />
        <Selection />
      </ListBase>
    </CoreAdminContext>,
  );
  await screen.getByRole("button", { name: "Select all" }).click();
  return screen;
};

describe("SelectAllButton", () => {
  it("selects every matching record past the size of one request", async () => {
    const dataProvider = createProvider();

    const screen = await renderButton(dataProvider);

    await expect
      .element(screen.getByLabelText("selection"))
      .toHaveTextContent("1500 from 1500");
    expect(dataProvider.getList.mock.lastCall?.[1].filter).toEqual({
      status: "new",
      archived: false,
    });
  });

  it("selects only the related records in a reference field", async () => {
    const getManyReference = vi.fn(async () => ({
      data: records.slice(0, 3),
      total: 3,
    }));
    const dataProvider = Object.assign(createProvider(), { getManyReference });
    const screen = await render(
      <CoreAdminContext
        dataProvider={dataProvider}
        i18nProvider={testI18nProvider}
        store={memoryStore()}
      >
        <ReferenceManyFieldBase
          record={{ id: 1 }}
          reference="candidates"
          target="staff_id"
        >
          <SelectAllButton />
          <Selection />
        </ReferenceManyFieldBase>
      </CoreAdminContext>,
    );

    await screen.getByRole("button", { name: "Select all" }).click();

    await expect
      .element(screen.getByLabelText("selection"))
      .toHaveTextContent("3 from 1");
    expect(dataProvider.getList).not.toHaveBeenCalled();
  });

  it("selects the first records in the list's sort order up to the limit", async () => {
    const screen = await renderButton(createProvider(), 1200);

    await expect
      .element(screen.getByLabelText("selection"))
      .toHaveTextContent("1200 from 1500");
  });
});
