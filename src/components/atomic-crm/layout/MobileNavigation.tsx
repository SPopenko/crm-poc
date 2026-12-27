import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  Briefcase,
  Building2,
  FileText,
  Home,
  ListTodo,
  MoreHorizontal,
  Plus,
  Settings,
  StickyNote,
  UserPlus,
  Users,
} from "lucide-react";
import { useTranslate } from "ra-core";
import {
  Link,
  matchPath,
  useLocation,
  useMatch,
  useNavigate,
} from "react-router";
import { CandidateCreateSheet } from "../candidates/CandidateCreateSheet";
import { useState } from "react";
import { NoteCreateSheet } from "../notes/NoteCreateSheet";
import { TaskCreateSheet } from "../tasks/TaskCreateSheet";

export const MobileNavigation = () => {
  const location = useLocation();
  const translate = useTranslate();

  let currentPath: string | boolean = "/";
  if (matchPath("/", location.pathname)) {
    currentPath = "/";
  } else if (matchPath("/candidates/*", location.pathname)) {
    currentPath = "/candidates";
  } else if (matchPath("/units/*", location.pathname)) {
    currentPath = "/units";
  } else if (matchPath("/vacancies/*", location.pathname)) {
    currentPath = "/vacancies";
  } else if (matchPath("/submissions/*", location.pathname)) {
    currentPath = "/submissions";
  } else if (matchPath("/tasks/*", location.pathname)) {
    currentPath = "/tasks";
  } else {
    currentPath = false;
  }

  // Check if the app is running as a PWA (standalone mode)
  const isPwa = window.matchMedia("(display-mode: standalone)").matches;
  // Check if it's iOS on the web
  const isWebiOS = /iPad|iPod|iPhone/.test(window.navigator.userAgent);

  return (
    <nav
      aria-label={translate("crm.navigation.label")}
      className="fixed bottom-0 left-0 right-0 z-50 bg-secondary h-14"
      style={{
        // iOS bug: even though viewport is set correctly, the bottom safe area inset is not accounted for
        // So we manually add some padding to avoid the navigation being too close to the home bar
        paddingBottom: isPwa && isWebiOS ? 15 : undefined,
        // We use box-sizing: border-box, so the height contains the padding.
        // To actually increase the padding, we need to increase the height as well
        height:
          "calc(var(--spacing)) * 6" + (isPwa && isWebiOS ? " + 15px" : ""),
      }}
    >
      <div className="flex justify-center max-w-lg mx-auto">
        <>
          <NavigationButton
            href="/"
            Icon={Home}
            label={translate("crm.shell.menu.dashboard")}
            isActive={currentPath === "/"}
          />
          <NavigationButton
            href="/vacancies"
            Icon={Briefcase}
            label={translate("crm.shell.menu.vacancies")}
            isActive={currentPath === "/vacancies"}
          />
          <NavigationButton
            href="/candidates"
            Icon={Users}
            label={translate("crm.shell.menu.candidates")}
            isActive={currentPath === "/candidates"}
          />
          <CreateButton />
          <MoreMenu currentPath={currentPath} />
          <SettingsButton />
        </>
      </div>
    </nav>
  );
};

const NavigationButton = ({
  href,
  Icon,
  label,
  isActive,
}: {
  href: string;
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  isActive: boolean;
}) => (
  <Link
    to={href}
    className={cn(
      buttonVariants({ variant: "ghost" }),
      "flex-col gap-1 h-auto py-2 px-0 rounded-md flex-1 min-w-0 shrink",
      isActive ? null : "text-muted-foreground",
    )}
  >
    <Icon className="size-6" />
    <span className="text-[0.55rem] tracking-tight font-medium">{label}</span>
  </Link>
);

const MoreMenu = ({ currentPath }: { currentPath: string | boolean }) => {
  const translate = useTranslate();
  const navigate = useNavigate();
  const isActive =
    currentPath === "/units" ||
    currentPath === "/submissions" ||
    currentPath === "/tasks";
  const items = [
    {
      href: "/units",
      Icon: Building2,
      label: translate("crm.shell.menu.units"),
    },
    {
      href: "/submissions",
      Icon: FileText,
      label: translate("crm.shell.menu.submissions"),
    },
    {
      href: "/tasks",
      Icon: ListTodo,
      label: translate("resources.tasks.name", { smart_count: 2 }),
    },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className={cn(
              "flex-col gap-1 h-auto py-2 px-0 rounded-md flex-1 min-w-0 shrink",
              isActive ? null : "text-muted-foreground",
            )}
          />
        }
      >
        <MoreHorizontal className="size-6" />
        <span className="text-[0.55rem] tracking-tight font-medium">
          {translate("crm.shell.menu.more", { _: "More" })}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map(({ href, Icon, label }) => (
          <DropdownMenuItem
            key={href}
            className="h-12 gap-3 px-4 text-base"
            onClick={() => navigate(href)}
          >
            <Icon className="size-5" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const CreateButton = () => {
  const translate = useTranslate();
  const candidate_id = useMatch("/candidates/:id/*")?.params.id;
  const [candidateCreateOpen, setCandidateCreateOpen] = useState(false);
  const [noteCreateOpen, setNoteCreateOpen] = useState(false);
  const [taskCreateOpen, setTaskCreateOpen] = useState(false);

  return (
    <>
      <CandidateCreateSheet
        open={candidateCreateOpen}
        onOpenChange={setCandidateCreateOpen}
      />
      <NoteCreateSheet
        open={noteCreateOpen}
        onOpenChange={setNoteCreateOpen}
        candidate_id={candidate_id}
      />
      <TaskCreateSheet
        open={taskCreateOpen}
        onOpenChange={setTaskCreateOpen}
        candidate_id={candidate_id}
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="default"
              size="icon"
              className="h-16 w-16 rounded-full -mt-3"
              aria-label={translate("ra.action.create")}
            />
          }
        >
          <Plus className="size-10" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center">
          <DropdownMenuItem
            className="h-12 gap-3 px-4 text-base"
            onClick={() => {
              setCandidateCreateOpen(true);
            }}
          >
            <UserPlus className="size-5" />
            {translate("resources.candidates.forcedCaseName")}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="h-12 gap-3 px-4 text-base"
            onClick={() => {
              setNoteCreateOpen(true);
            }}
          >
            <StickyNote className="size-5" />
            {translate("resources.notes.forcedCaseName")}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="h-12 gap-3 px-4 text-base"
            onClick={() => {
              setTaskCreateOpen(true);
            }}
          >
            <ListTodo className="size-5" />
            {translate("resources.tasks.forcedCaseName")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};

const SettingsButton = () => {
  const translate = useTranslate();
  const location = useLocation();
  const isActive = !!matchPath("/settings", location.pathname);

  return (
    <NavigationButton
      href="/settings"
      Icon={Settings}
      label={translate("crm.settings.title")}
      isActive={isActive}
    />
  );
};
