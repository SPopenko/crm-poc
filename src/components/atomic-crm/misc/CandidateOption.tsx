import { useRecordContext } from "ra-core";

import { Avatar } from "../candidates/Avatar";
import { PositionLine } from "../candidates/CandidateHeader";
import type { Candidate } from "../types";

// eslint-disable-next-line react-refresh/only-export-components
const CandidateOptionRender = () => {
  const record: Candidate | undefined = useRecordContext();
  if (!record) return null;
  return (
    <div className="flex flex-row gap-4 items-center justify-start whitespace-normal text-left">
      <Avatar height={40} width={40} record={record} />
      <div className="flex flex-col items-start gap-1">
        <span>
          {record.first_name} {record.last_name}
          {record.candidate_code && (
            <span className="ml-2 font-mono text-xs text-muted-foreground">
              {record.candidate_code}
            </span>
          )}
        </span>
        <span className="text-xs text-muted-foreground">
          <PositionLine record={record} />
        </span>
      </div>
    </div>
  );
};
export const candidateOptionText = <CandidateOptionRender />;
