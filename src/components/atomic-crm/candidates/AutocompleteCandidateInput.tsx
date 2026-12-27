import {
  useCreateSuggestionContext,
  useGetRecordRepresentation,
} from "ra-core";
import type { InputProps, RaRecord } from "ra-core";
import { useQueryClient } from "@tanstack/react-query";
import { useWatch } from "react-hook-form";
import { AutocompleteArrayInput } from "@/components/admin/autocomplete-array-input";

import { candidateOptionText } from "../misc/CandidateOption";
import { CandidateCreateSheet } from "./CandidateCreateSheet";

/**
 * Autocomplete input to pick several candidates, with on the fly creation.
 *
 * Unlike a unit — which a name is enough to create — a candidate needs a form,
 * so picking "Create ..." opens the candidate creation sheet rather than creating
 * the record silently.
 */
export const AutocompleteCandidateInput = ({
  validate,
  label,
}: Pick<InputProps, "validate" | "label">) => {
  // The rich option (avatar, title) is too tall for a selected chip
  const getCandidateName = useGetRecordRepresentation("candidates");
  return (
    <AutocompleteArrayInput
      label={label}
      validate={validate}
      optionText={candidateOptionText}
      inputText={getCandidateName}
      helperText={false}
      create={<CreateCandidate />}
      createItemLabel="resources.candidates.autocomplete.create_item"
      createLabel="resources.candidates.autocomplete.create_label"
    />
  );
};

const splitFullName = (fullName: string | undefined) => {
  const [first_name, ...rest] = (fullName ?? "").trim().split(/\s+/);
  return { first_name, last_name: rest.join(" ") };
};

const CreateCandidate = () => {
  const { filter, onCancel, onCreate } = useCreateSuggestionContext();
  const queryClient = useQueryClient();
  const unit_id = useWatch({ name: "unit_id" });

  const handleSuccess = (candidate: RaRecord) => {
    queryClient.invalidateQueries({ queryKey: ["candidates_summary"] });
    onCreate(candidate);
  };

  return (
    <CandidateCreateSheet
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      defaultValues={{ ...splitFullName(filter), unit_id }}
      mutationOptions={{ onSuccess: handleSuccess }}
      redirect={false}
    />
  );
};
