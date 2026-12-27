import { DragDropContext } from "@hello-pangea/dnd";
import { I18nContextProvider } from "ra-core";
import { render } from "vitest-browser-react";

import { testI18nProvider } from "../../providers/commons/i18nProvider";
import { PipelineColumn } from "./PipelineColumn";

describe("PipelineColumn", () => {
  it.each([
    [1, "1 candidate"],
    [2, "2 candidates"],
  ])("labels a count of %i as '%s'", async (total, label) => {
    const screen = await render(
      <I18nContextProvider value={testI18nProvider}>
        <DragDropContext onDragEnd={() => {}}>
          <PipelineColumn
            stage={{
              id: 1,
              pipeline_id: 1,
              name: "Applied",
              kind: "in_progress",
              position: 0,
            }}
            cards={[]}
            total={total}
            isDragDisabled
            showStageSelect={false}
            pipelineId={1}
            onOpen={() => {}}
          />
        </DragDropContext>
      </I18nContextProvider>,
    );

    await expect
      .element(screen.getByLabelText(label, { exact: true }))
      .toBeVisible();
  });
});
