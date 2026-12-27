import { useState } from "react";
import {
  InfiniteListBase,
  RecordRepresentation,
  ShowBase,
  useShowContext,
  useTranslate,
} from "ra-core";
import type { ShowBaseProps } from "ra-core";
import { useIsMobile } from "@/hooks/use-mobile";
import { ReferenceField } from "@/components/admin/reference-field";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Pencil } from "lucide-react";
import { Link, useSearchParams } from "react-router";

import MobileHeader from "../layout/MobileHeader";
import { MobileContent } from "../layout/MobileContent";
import { UnitAvatar } from "../units/UnitAvatar";
import { NotesIteratorMobile } from "../notes";
import { NoteCreateSheet } from "../notes/NoteCreateSheet";
import { TagsListEdit } from "./TagsListEdit";
import { CandidateEditSheet } from "./CandidateEditSheet";
import { CandidateStatusSelector } from "./CandidateFormInputs";
import { CandidatePersonalInfo } from "./CandidatePersonalInfo";
import { CandidateBackgroundInfo } from "./CandidateBackgroundInfo";
import { CandidateTimeline } from "./CandidateTimeline";
import { CandidateApplications } from "./CandidateApplications";
import { CandidateHeader, PositionLine } from "./CandidateHeader";
import { QuickActions } from "./QuickActions";
import { NoteComposerProvider } from "../notes/NoteComposerContext";
import { CandidateTasksList } from "./CandidateTasksList";
import type { Candidate } from "../types";
import { Avatar } from "./Avatar";
import { CandidateAside } from "./CandidateAside";
import { useTrackRecentCandidate } from "./useRecentCandidates";
import { MobileBackButton } from "../misc/MobileBackButton";

export const CandidateShow = (props: ShowBaseProps = {}) => {
  const isMobile = useIsMobile();

  return (
    <ShowBase
      queryOptions={{
        onError: isMobile
          ? () => {
              {
                /** Disable error notification as the content handles offline */
              }
            }
          : undefined,
      }}
      {...props}
    >
      {isMobile ? <CandidateShowContentMobile /> : <CandidateShowContent />}
    </ShowBase>
  );
};

const CandidateShowErrorMobile = () => {
  const translate = useTranslate();
  return (
    <>
      <MobileHeader>
        <MobileBackButton />
      </MobileHeader>
      <MobileContent>
        <div className="p-4 text-center text-muted-foreground">
          {translate("resources.candidates.show.error_loading")}
        </div>
      </MobileContent>
    </>
  );
};

const MOBILE_TABS = ["notes", "tasks", "details"];

const CandidateShowContentMobile = () => {
  const translate = useTranslate();
  // `?tab=tasks` opens a tab directly, e.g. from a global search result
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab =
    requestedTab && MOBILE_TABS.includes(requestedTab) ? requestedTab : "notes";
  const { record, isPending, error } = useShowContext<Candidate>();
  const [noteCreateOpen, setNoteCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  useTrackRecentCandidate();
  if (isPending) return null;
  // The error notification is disabled on mobile, so show the error here,
  // unless a cached record is still available (e.g. offline refetch failure)
  if (!record) return error ? <CandidateShowErrorMobile /> : null;

  const taskCount = record.nb_tasks ?? 0;

  return (
    <>
      {/* We need to repeat the note creation sheet here to support the note 
      create button that is rendered when there are no notes. */}
      <NoteCreateSheet
        open={noteCreateOpen}
        onOpenChange={setNoteCreateOpen}
        candidate_id={record.id}
      />
      <CandidateEditSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        candidateId={record.id}
      />
      <MobileHeader>
        <MobileBackButton />
        <div className="flex flex-1 min-w-0">
          <Link to="/candidates" className="flex-1 min-w-0">
            <h1 className="truncate text-xl font-semibold">
              <RecordRepresentation />
            </h1>
          </Link>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="rounded-full"
          aria-label={translate("ra.action.edit")}
          onClick={() => setEditOpen(true)}
        >
          <Pencil className="size-5" />
        </Button>
      </MobileHeader>
      <MobileContent>
        <div className="mb-6">
          <div className="flex items-center mb-4">
            <Avatar />
            <div className="mx-3 flex-1">
              <h2 className="text-2xl font-bold">
                <RecordRepresentation />
              </h2>
              <div className="inline-flex flex-wrap gap-x-1 text-sm text-muted-foreground">
                <PositionLine record={record} />
              </div>
            </div>
            <div>
              <ReferenceField
                source="unit_id"
                reference="units"
                link="show"
                className="no-underline"
              >
                <UnitAvatar />
              </ReferenceField>
            </div>
          </div>
        </div>

        <QuickActions />

        <Tabs
          value={activeTab}
          onValueChange={(tab) => setSearchParams({ tab }, { replace: true })}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-3 h-10">
            <TabsTrigger value="notes">
              {translate("resources.notes.name", { smart_count: 2 })}
            </TabsTrigger>
            <TabsTrigger value="tasks">
              {translate("crm.common.task_count", {
                smart_count: taskCount ?? 0,
              })}
            </TabsTrigger>
            <TabsTrigger value="details">
              {translate("crm.common.details")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="notes" className="mt-2">
            <InfiniteListBase
              resource="candidate_notes"
              filter={{ candidate_id: record.id }}
              sort={{ field: "date", order: "DESC" }}
              perPage={25}
              disableSyncWithLocation
              storeKey={false}
              empty={
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <p className="text-muted-foreground mb-4">
                    {translate("resources.notes.empty")}
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => setNoteCreateOpen(true)}
                  >
                    {translate("resources.notes.action.add")}
                  </Button>
                </div>
              }
              loading={false}
              error={false}
              queryOptions={{
                onError: () => {
                  /** override to hide notification as error case is handled by NotesIteratorMobile */
                },
              }}
            >
              <NotesIteratorMobile candidateId={record.id} showStatus />
            </InfiniteListBase>
          </TabsContent>

          <TabsContent value="tasks" className="mt-4">
            <CandidateTasksList />
          </TabsContent>

          <TabsContent value="details" className="mt-4">
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold">
                  {translate("resources.notes.fields.status")}
                </h3>
                <Separator />
                <div className="mt-3">
                  <CandidateStatusSelector />
                </div>
              </div>
              <div>
                <h3 className="text-lg font-semibold">
                  {translate(
                    "resources.candidates.field_categories.personal_info",
                  )}
                </h3>
                <Separator />
                <div className="mt-3">
                  <CandidatePersonalInfo />
                </div>
              </div>
              <div>
                <h3 className="text-lg font-semibold">
                  {translate(
                    "resources.candidates.field_categories.background_info",
                  )}
                </h3>
                <Separator />
                <div className="mt-3">
                  <CandidateBackgroundInfo />
                </div>
              </div>
              <div>
                <h3 className="text-lg font-semibold">
                  {translate("resources.tags.name", { smart_count: 2 })}
                </h3>
                <Separator />
                <div className="mt-3">
                  <TagsListEdit />
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </MobileContent>
    </>
  );
};

const CandidateShowContent = () => {
  const translate = useTranslate();
  const { record, isPending } = useShowContext<Candidate>();
  useTrackRecentCandidate();
  if (isPending || !record) return null;

  return (
    <NoteComposerProvider>
      <div className="mt-2 mb-2 flex gap-8">
        <div className="flex-1 min-w-0">
          <Card>
            <CardContent>
              <CandidateHeader />
              <QuickActions />
              <CandidateApplications />
              <section className="mt-6">
                <h6 className="text-lg font-semibold">
                  {translate("resources.candidates.profile.activity", {
                    _: "Activity",
                  })}
                </h6>
                <Separator className="mt-2" />
                <InfiniteListBase
                  resource="candidate_notes"
                  filter={{ candidate_id: record.id }}
                  sort={{ field: "date", order: "DESC" }}
                  perPage={25}
                  disableSyncWithLocation
                  storeKey={false}
                >
                  <CandidateTimeline />
                </InfiniteListBase>
              </section>
            </CardContent>
          </Card>
        </div>
        <CandidateAside showActions />
      </div>
    </NoteComposerProvider>
  );
};
