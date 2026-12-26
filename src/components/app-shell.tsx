import { OrgLogoTile } from "@/components/org-logo-tile";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Building2,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useSession } from "@/components/auth/session-provider";
import { DemoBanner } from "@/components/demo-banner";
import { OperatorMenuItem } from "@/components/operator/operator-menu-item";
import { NhsMergerBanner } from "@/components/nhs-merger-banner";
import { OrgAccessBanner } from "@/components/org-access-banner";
import { SectionTabs } from "@/components/section-nav";
import { ShellSlotsContext } from "@/components/shell-slots-context";
import { HealthRefreshWatcher } from "@/hooks/use-health-refresh";
import { useProgrammeNames, useProjectNames } from "@/hooks/use-hierarchy";
import { useFavourites } from "@/hooks/use-favourites";
import { useNotifications } from "@/hooks/use-notifications";
import { useCurrentPortfolio } from "@/hooks/use-current-portfolio";
import { useWorkspaceRole } from "@/hooks/use-permissions";
import { useWorkspaceArchived } from "@/hooks/use-workspaces";
import { appRoleLabel } from "@/services/org-settings";
import type { AppRole } from "@/services/auth";
import {
  hydrateSettings,
  orgDisplayNames,
  orgInitials,
  term,
  useSettings,
} from "@/services/settings";
import { useOrganisation } from "@/components/auth/organisation-provider";
import { isGuestUser, signOut } from "@/services/auth";
import { errorMessage } from "@/services/service-error";
import { toast } from "sonner";
import { allPages, findSection, sections, settingsSection } from "@/lib/navigation";
import { isPathEnabled } from "@/lib/modules";
import { selfSignup } from "@/lib/features";
import { cn } from "@/lib/utils";
import { useJoinRequests } from "@/hooks/use-members";
import { openIssueTask } from "@/components/issue-task-sheet";
import { useCanIssueTasks } from "@/hooks/use-project-sharing";

// The rail's expanded choice, remembered per user on this device.
const RAIL_KEY = "virtual-pmo-rail-expanded";
const RECENT_KEY = "virtual-pmo-recent-v2"; // v2: project codes and programme ids
interface RecentEntry {
  id: string;
  label: string;
  type: "Project" | "Programme";
  to: string;
}

function readRecent(): RecentEntry[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as RecentEntry[];
  } catch {
    return [];
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  const canIssueTasks = useCanIssueTasks();
  const settings = useSettings();
  const [collapsed, setCollapsed] = useState(true);
  const [bandNode, setBandNode] = useState<HTMLElement | null>(null);
  const [statusNode, setStatusNode] = useState<HTMLElement | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const {
    feed: notifications,
    read: readNotifications,
    markRead,
    markAllRead,
    unread,
  } = useNotifications();
  const [inbox, setInbox] = useState(false);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState("");
  const projectList = useProjectNames().data ?? [];
  const programmeList = useProgrammeNames().data ?? [];
  const { favourites: favouriteRows } = useFavourites();
  const favourites = favouriteRows.flatMap(
    (row): Array<{ id: string; type: "Project" | "Programme"; label: string; key: string }> => {
      const project = row.projectId
        ? projectList.find((item) => item.id === row.projectId)
        : undefined;
      const programme = row.programmeId
        ? programmeList.find((item) => item.id === row.programmeId)
        : undefined;
      return project
        ? [{ id: row.id, type: "Project" as const, label: project.name, key: project.code }]
        : programme
          ? [{ id: row.id, type: "Programme" as const, label: programme.name, key: programme.id }]
          : [];
    },
  );
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [showFavourites, setShowFavourites] = useState(true);
  const [showRecent, setShowRecent] = useState(true);
  const [flyout, setFlyout] = useState<{ id: string; top: number; left: number } | null>(null);
  const flyoutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const path = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const activeSection = findSection(path);
  const { profile, organisation, organisations, switchOrganisation, switching } = useOrganisation();
  // Anonymous demo guest: no account settings, and "Create account" instead of a new organisation.
  const guest = isGuestUser(useSession().user);
  // Pending requests to join, for admins (empty for everyone else).
  const joinRequests = useJoinRequests().data?.length ?? 0;
  // Header: the effective role in the workspace being viewed (the selected portfolio's), which is
  // what decides the buttons on screen. The organisation role is shown in the profile menu.
  const { portfolio: currentPortfolio } = useCurrentPortfolio();
  const workspaceRole = useWorkspaceRole(currentPortfolio?.workspaceId);
  const workspaceArchived = useWorkspaceArchived(currentPortfolio?.workspaceId);
  const roleName = (role: string | null) =>
    role ? (appRoleLabel[role as AppRole] ?? role) : "No access";
  const user = {
    name: profile.displayName,
    email: profile.email,
    role: roleName(workspaceRole ?? organisation.role),
    orgRole: roleName(organisation.role),
  };
  // Signing out ends the session; the auth gate then shows the sign-in page.
  const logOut = () => {
    signOut().catch((error) => toast.error(errorMessage(error)));
  };

  useEffect(() => {
    hydrateSettings();
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  // Collapsed to the 64px icon rail by default; wide screens (1600px+) start expanded. The
  // user's own choice wins once made.
  const railKey = `${RAIL_KEY}:${profile.id}`;
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(railKey);
    } catch {
      /* storage unavailable */
    }
    setCollapsed(stored === null ? window.innerWidth < 1600 : stored !== "true");
  }, [railKey]);
  const toggleCollapsed = () =>
    setCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem(railKey, String(!next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  useEffect(() => {
    setRecent(readRecent());
  }, []);
  // Visiting a project or programme adds it to Recent.
  useEffect(() => {
    const project = /^\/portfolio\/projects\/([^/]+)/.exec(path)?.[1];
    const programme = /^\/portfolio\/programmes\/([^/]+)/.exec(path)?.[1];
    const entry: RecentEntry | undefined = project
      ? {
          id: decodeURIComponent(project),
          label:
            projectList.find((item) => item.code === decodeURIComponent(project))?.name ??
            decodeURIComponent(project),
          type: "Project",
          to: path,
        }
      : programme
        ? {
            id: programme,
            label: programmeList.find((item) => item.id === programme)?.name ?? "Programme",
            type: "Programme",
            to: path,
          }
        : undefined;
    if (!entry) return;
    setRecent((current) => {
      const next = [entry, ...current.filter((item) => item.id !== entry.id)].slice(0, 5);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, [path]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette(true);
      }
      if (event.key === "Escape") {
        setPalette(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // The brand colour drives the accent used across the app.
  useEffect(() => {
    const root = document.documentElement;
    const colour = settings.organisation.brandColour;
    root.style.setProperty("--primary", colour);
    root.style.setProperty("--sidebar-primary", colour);
    root.style.setProperty("--accent", `color-mix(in oklab, ${colour} 14%, var(--background))`);
    root.style.setProperty(
      "--accent-foreground",
      `color-mix(in oklab, ${colour} 78%, var(--foreground))`,
    );
    root.style.setProperty(
      "--sidebar-accent",
      `color-mix(in oklab, ${colour} 10%, var(--background))`,
    );
  }, [settings.organisation.brandColour]);

  const results = useMemo(() => {
    const text = query.toLowerCase();
    if (!text) return [];
    return [
      ...allPages
        .filter(
          (page) => page.label.toLowerCase().includes(text) && isPathEnabled(page.to, settings),
        )
        .map((page) => ({
          id: page.to,
          label: page.label,
          detail: page.section.label,
          to: page.to,
          params: undefined,
        })),
      ...projectList
        .filter(
          (item) => item.name.toLowerCase().includes(text) || item.code.toLowerCase() === text,
        )
        .slice(0, 6)
        .map((item) => ({
          id: item.id,
          label: item.name,
          detail: `${term("project", settings)} · ${item.code}`,
          to: "/portfolio/projects/$projectCode",
          params: { projectCode: item.code },
        })),
      ...programmeList
        .filter((item) => item.name.toLowerCase().includes(text))
        .slice(0, 4)
        .map((item) => ({
          id: item.id,
          label: item.name,
          detail: term("programme", settings),
          to: "/portfolio/programmes/$programmeId",
          params: { programmeId: item.id },
        })),
    ].slice(0, 10);
  }, [query, settings, projectList, programmeList]);

  const openFlyout = (id: string, element?: HTMLElement | null) => {
    if (flyoutTimer.current) clearTimeout(flyoutTimer.current);
    setFlyout((current) => {
      if (!element) return current?.id === id ? current : current;
      const box = element.getBoundingClientRect();
      return { id, top: box.top, left: box.right + 6 };
    });
  };
  const closeFlyout = () => {
    flyoutTimer.current = setTimeout(() => setFlyout(null), 140);
  };
  // Changing how values are formatted re-renders every page below.
  const formatKey = `${settings.regional.baseCurrency}-${settings.regional.dateFormat}-${settings.regional.compactFormatting}-${settings.regional.decimalPlaces}-${settings.regional.symbolPosition}-${JSON.stringify(settings.terminology.terms)}`;

  const navItems = [...sections, settingsSection];

  return (
    <TooltipProvider>
      <ShellSlotsContext.Provider value={{ band: bandNode, status: statusNode }}>
        <HealthRefreshWatcher />
        <div className="min-h-screen bg-background text-foreground">
          {/* The rail keeps the dark tokens; the header and top band sit on the page background. */}
          <aside
            aria-label="Main navigation"
            className={cn(
              "dark fixed inset-y-0 left-0 z-50 flex w-[220px] flex-col border-r border-pmo-line bg-pmo-panel font-geist text-pmo-text transition-[width,transform]",
              collapsed ? "min-[900px]:w-16" : "min-[900px]:w-[220px]",
              mobileOpen ? "translate-x-0" : "-translate-x-full min-[900px]:translate-x-0",
            )}
          >
            <div
              className={cn(
                "flex h-14 items-center border-b border-pmo-line px-3.5",
                collapsed && "min-[900px]:justify-center min-[900px]:px-0",
              )}
            >
              <OrgLogoTile
                logoUrl={settings.organisation.logoDataUrl}
                initials={orgInitials(orgDisplayNames(settings).shortName)}
                background={settings.organisation.logoBackground}
              />
              <div className={cn("ml-2.5 min-w-0", collapsed && "min-[900px]:hidden")}>
                <p className="truncate text-sm font-semibold">ORMO PMO</p>
                <p className="truncate text-[11px] text-pmo-muted">
                  {orgDisplayNames(settings).shortName} portfolio office
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto min-[900px]:hidden"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
              >
                <X />
              </Button>
            </div>

            <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2.5" aria-label="Sections">
              {navItems
                .filter((section) => section.id !== "settings")
                .map((section) => {
                  const Icon = section.icon;
                  const active = activeSection?.id === section.id;
                  const link = (
                    <Link
                      to={section.to}
                      onClick={() => setMobileOpen(false)}
                      aria-label={collapsed ? section.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex h-10 items-center gap-3 rounded-md px-3 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-pmo-panel-2 text-pmo-text"
                          : "text-pmo-muted hover:bg-pmo-panel-2/60 hover:text-pmo-text",
                        collapsed && "min-[900px]:justify-center min-[900px]:px-0",
                      )}
                    >
                      {active && (
                        <span
                          className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-pmo-accent"
                          aria-hidden
                        />
                      )}
                      <Icon className="size-[18px] shrink-0" />
                      <span className={cn("truncate", collapsed && "min-[900px]:sr-only")}>
                        {section.label}
                      </span>
                    </Link>
                  );
                  return (
                    <div
                      key={section.id}
                      className="relative"
                      onMouseEnter={(event) => {
                        if (collapsed) openFlyout(section.id, event.currentTarget);
                      }}
                      onMouseLeave={closeFlyout}
                    >
                      {collapsed ? (
                        <Tooltip>
                          <TooltipTrigger asChild>{link}</TooltipTrigger>
                          <TooltipContent side="right">{section.label}</TooltipContent>
                        </Tooltip>
                      ) : (
                        link
                      )}
                      {collapsed && flyout?.id === section.id && section.pages.length > 0 && (
                        <div
                          style={{ top: flyout.top, left: flyout.left }}
                          onMouseEnter={() => openFlyout(section.id)}
                          onMouseLeave={closeFlyout}
                          className="fixed z-50 hidden min-w-56 rounded-md border border-pmo-line bg-pmo-panel p-2 shadow-xl min-[900px]:block"
                        >
                          <p className="px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wide text-pmo-muted">
                            {section.label}
                          </p>
                          {section.pages
                            .filter((page) => isPathEnabled(page.to, settings))
                            .map((page) => (
                              <Link
                                key={page.to}
                                to={page.to}
                                onClick={() => setFlyout(null)}
                                className="flex h-9 items-center gap-2.5 rounded px-2 text-sm text-pmo-muted hover:bg-pmo-panel-2 hover:text-pmo-text"
                              >
                                <page.icon className="size-4" />
                                {page.label}
                              </Link>
                            ))}
                        </div>
                      )}
                    </div>
                  );
                })}

              {favourites.length > 0 && (
                <SidebarGroup
                  title="Favourites"
                  open={showFavourites}
                  collapsed={collapsed}
                  onToggle={() => setShowFavourites((value) => !value)}
                >
                  {favourites.map((item) =>
                    item.type === "Project" ? (
                      <Link
                        key={item.id}
                        to="/portfolio/projects/$projectCode"
                        params={{ projectCode: item.key }}
                        className={cn(
                          "flex h-8 items-center gap-2.5 rounded px-3 text-xs text-pmo-muted hover:bg-pmo-panel-2 hover:text-pmo-text",
                          collapsed && "min-[900px]:justify-center min-[900px]:px-0",
                        )}
                      >
                        <Star className="size-3.5 shrink-0 fill-primary text-primary" />
                        <span className={cn("truncate", collapsed && "min-[900px]:sr-only")}>
                          {item.label}
                        </span>
                      </Link>
                    ) : item.type === "Programme" ? (
                      <Link
                        key={item.id}
                        to="/portfolio/programmes/$programmeId"
                        params={{ programmeId: item.key }}
                        className={cn(
                          "flex h-8 items-center gap-2.5 rounded px-3 text-xs text-pmo-muted hover:bg-pmo-panel-2 hover:text-pmo-text",
                          collapsed && "min-[900px]:justify-center min-[900px]:px-0",
                        )}
                      >
                        <Star className="size-3.5 shrink-0 fill-primary text-primary" />
                        <span className={cn("truncate", collapsed && "min-[900px]:sr-only")}>
                          {item.label}
                        </span>
                      </Link>
                    ) : null,
                  )}
                </SidebarGroup>
              )}

              {recent.length > 0 && (
                <SidebarGroup
                  title="Recent"
                  open={showRecent}
                  collapsed={collapsed}
                  onToggle={() => setShowRecent((value) => !value)}
                >
                  {recent.map((item) => (
                    <Link
                      key={item.id}
                      to={
                        item.type === "Project"
                          ? "/portfolio/projects/$projectCode"
                          : "/portfolio/programmes/$programmeId"
                      }
                      params={
                        item.type === "Project"
                          ? { projectCode: item.id }
                          : { programmeId: item.id }
                      }
                      className={cn(
                        "flex h-8 items-center gap-2.5 rounded px-3 text-xs text-pmo-muted hover:bg-pmo-panel-2 hover:text-pmo-text",
                        collapsed && "min-[900px]:justify-center min-[900px]:px-0",
                      )}
                    >
                      <span className="grid size-3.5 shrink-0 place-items-center rounded-sm bg-pmo-panel-2 text-[8px] font-bold">
                        {item.type[0]}
                      </span>
                      {
                        <span className={cn("truncate", collapsed && "min-[900px]:sr-only")}>
                          {(item.type === "Project"
                            ? projectList.find((entry) => entry.code === item.id)?.name
                            : programmeList.find((entry) => entry.id === item.id)?.name) ??
                            item.label}
                        </span>
                      }
                    </Link>
                  ))}
                </SidebarGroup>
              )}
            </nav>

            <div className="border-t border-pmo-line p-2.5">
              {(() => {
                const active = activeSection?.id === "settings";
                const link = (
                  <Link
                    to="/settings"
                    onClick={() => setMobileOpen(false)}
                    aria-label={collapsed ? "Settings" : undefined}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex h-10 items-center gap-3 rounded-md px-3 text-[13px] font-medium",
                      active
                        ? "bg-pmo-panel-2 text-pmo-text"
                        : "text-pmo-muted hover:bg-pmo-panel-2/60 hover:text-pmo-text",
                      collapsed && "min-[900px]:justify-center min-[900px]:px-0",
                    )}
                  >
                    {active && (
                      <span
                        className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-pmo-accent"
                        aria-hidden
                      />
                    )}
                    <Settings className="size-[18px] shrink-0" />
                    <span className={cn(collapsed && "min-[900px]:sr-only")}>Settings</span>
                    {joinRequests > 0 && (
                      <span
                        className={cn(
                          "ml-auto rounded-full bg-pmo-accent px-1.5 text-[11px] font-semibold leading-5 text-white",
                          collapsed && "min-[900px]:absolute min-[900px]:right-1 min-[900px]:top-1",
                        )}
                        aria-label={`${joinRequests} request${joinRequests === 1 ? "" : "s"} to join`}
                      >
                        {joinRequests}
                      </span>
                    )}
                  </Link>
                );
                return collapsed ? (
                  <Tooltip>
                    <TooltipTrigger asChild>{link}</TooltipTrigger>
                    <TooltipContent side="right">Settings</TooltipContent>
                  </Tooltip>
                ) : (
                  link
                );
              })()}
              <Button
                variant="ghost"
                className={cn(
                  "mt-1 hidden w-full text-pmo-muted hover:bg-pmo-panel-2 hover:text-pmo-text min-[900px]:flex",
                  collapsed ? "min-[900px]:px-0" : "justify-start",
                )}
                onClick={toggleCollapsed}
                aria-expanded={!collapsed}
                aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
              >
                {collapsed ? (
                  <ChevronRight />
                ) : (
                  <>
                    <ChevronLeft />
                    <span>Collapse</span>
                  </>
                )}
              </Button>
            </div>
          </aside>

          <div
            className={cn(
              "flex min-h-screen flex-col transition-[padding]",
              collapsed ? "min-[900px]:pl-16" : "min-[900px]:pl-[220px]",
            )}
          >
            <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-pmo-line bg-background px-3 font-geist text-foreground sm:px-5">
              <Button
                variant="ghost"
                size="icon"
                className="min-[900px]:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <Menu />
              </Button>
              <div className="min-w-0 flex-1">
                {activeSection && activeSection.id !== "settings" ? (
                  <SectionTabs />
                ) : (
                  <p className="truncate text-[13px] font-semibold">{activeSection?.label}</p>
                )}
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {organisations.length > 1 ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        className="hidden max-w-56 gap-2 sm:flex"
                        aria-label={`Organisation: ${organisation.name}. Switch organisation`}
                        disabled={switching}
                      >
                        {switching ? <LoaderCircle className="animate-spin" /> : <Building2 />}
                        <span className="truncate">{organisation.name}</span>
                        <ChevronDown className="size-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64">
                      <div className="px-2 py-1.5 text-xs text-muted-foreground">
                        Switch organisation
                      </div>
                      {organisations.map((item) => (
                        <DropdownMenuItem
                          key={item.organisationId}
                          onSelect={() => switchOrganisation(item.organisationId)}
                        >
                          <Check
                            className={cn(
                              "size-4",
                              item.organisationId !== organisation.organisationId && "invisible",
                            )}
                          />
                          <span className="truncate">{item.name}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <span className="hidden max-w-56 items-center gap-2 truncate px-2 text-sm text-muted-foreground sm:flex">
                    <Building2 className="size-4" />
                    {organisation.name}
                  </span>
                )}
                <Button
                  variant="ghost"
                  onClick={() => setPalette(true)}
                  className="h-9 gap-2 px-2 text-[13px] font-normal text-pmo-muted lg:w-48 lg:justify-start lg:border lg:border-pmo-line lg:bg-pmo-bg"
                >
                  <Search className="size-4" aria-hidden />
                  {/* The name comes from the visible text, so it matches what sighted users see. */}
                  <span className="sr-only lg:not-sr-only">Search…</span>
                  <kbd className="ml-auto hidden rounded border border-pmo-line px-1.5 py-0.5 font-geist-mono text-[10px] lg:inline">
                    ⌘K
                  </kbd>
                </Button>
                <div className="relative">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setInbox(!inbox)}
                    aria-label="Notifications"
                  >
                    <Bell />
                    {unread > 0 && (
                      <span className="absolute right-1 top-1 size-2 rounded-full bg-health-bad" />
                    )}
                  </Button>
                  {inbox && (
                    <div className="absolute right-0 top-12 w-[340px] rounded-md border bg-popover p-3 shadow-xl">
                      <div className="flex items-center justify-between">
                        <strong>Notifications</strong>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={markAllRead}
                          disabled={unread === 0}
                        >
                          <CheckCheck />
                          Mark all read
                        </Button>
                      </div>
                      <div className="mt-2 divide-y">
                        {notifications.slice(0, 6).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => {
                              markRead([item.id]);
                              if (item.link) {
                                setInbox(false);
                                void navigate({ href: item.link });
                              }
                            }}
                            className={cn(
                              "block w-full py-3 text-left",
                              !readNotifications.includes(item.id) &&
                                !item.resolved &&
                                "font-semibold",
                              item.resolved && "text-muted-foreground",
                            )}
                          >
                            <span className="text-[10px] uppercase text-primary">{item.kind}</span>
                            <p className="mt-1 text-sm">{item.text}</p>
                          </button>
                        ))}
                        {!notifications.length && (
                          <p className="py-4 text-sm text-muted-foreground">
                            Nothing needs your attention.
                          </p>
                        )}
                      </div>
                      <Link
                        to="/home/notifications"
                        onClick={() => setInbox(false)}
                        className="mt-2 block text-xs font-semibold text-primary hover:underline"
                      >
                        Open the notification centre →
                      </Link>
                    </div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDark(!dark)}
                  aria-label="Toggle theme"
                >
                  {dark ? <Sun /> : <Moon />}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-11 gap-2 px-1 sm:px-2">
                      <span className="sr-only">Account menu: </span>
                      <span className="hidden min-w-0 text-right sm:block">
                        <span className="block text-xs font-semibold">{user?.name}</span>
                        <span
                          className="block text-[10px] text-muted-foreground"
                          title="Your role in the workspace you're viewing"
                        >
                          {user?.role}
                        </span>
                      </span>
                      <Avatar className="size-9 shrink-0">
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          {(user?.name ?? "")
                            .split(" ")
                            .map((part) => part[0])
                            .join("")
                            .slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <div className="px-2 py-1.5 text-xs text-muted-foreground">{user?.email}</div>
                    <div className="px-2 pb-1.5 text-xs text-muted-foreground">
                      Organisation role:{" "}
                      <span className="font-medium text-foreground">{user.orgRole}</span>
                    </div>
                    {currentPortfolio && (
                      <div className="px-2 pb-1.5 text-xs text-muted-foreground">
                        In this workspace:{" "}
                        <span className="font-medium text-foreground">{user.role}</span>
                        {workspaceArchived && " (archived, read-only)"}
                      </div>
                    )}
                    <DropdownMenuSeparator />
                    {selfSignup && (
                      <DropdownMenuItem
                        onSelect={() => navigate({ to: guest ? "/signup" : "/signup/setup" })}
                      >
                        <Plus />
                        {guest ? "Create account" : "Create organisation"}
                      </DropdownMenuItem>
                    )}
                    {!guest && (
                      <DropdownMenuItem
                        onSelect={() =>
                          navigate({ to: "/settings/$section", params: { section: "account" } })
                        }
                      >
                        <UserRound />
                        Account settings
                      </DropdownMenuItem>
                    )}
                    {!guest && <OperatorMenuItem />}
                    <DropdownMenuItem onSelect={logOut}>
                      <LogOut />
                      {guest ? "Leave the demo" : "Log out"}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            {/* Top band: filled by pages through <TopBand>; empty (no height) otherwise. It uses
                the page background, so it reads as one surface with the body. */}
            {/* GL-5: trial, payment and read-only banner (nothing for demo or a healthy plan). */}
            <OrgAccessBanner />
            <NhsMergerBanner />
            <DemoBanner />
            <div ref={setBandNode} className="bg-background font-geist text-foreground" />

            <main
              key={formatKey}
              className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-9"
            >
              {children}
            </main>
            {/* Sticky status bar: filled by pages through <StatusBarSlot>. */}
            <div ref={setStatusNode} className="sticky bottom-0 z-20" />
          </div>

          {(mobileOpen || palette) && (
            <button
              aria-label="Close overlay"
              className="fixed inset-0 z-40 bg-overlay min-[900px]:hidden"
              onClick={() => {
                setMobileOpen(false);
                setPalette(false);
              }}
            />
          )}
          {palette && (
            <>
              <button
                aria-label="Close command palette"
                className="fixed inset-0 z-40 bg-overlay"
                onClick={() => setPalette(false)}
              />
              <div
                role="dialog"
                aria-label="Command palette"
                className="fixed left-1/2 top-24 z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 rounded-md border bg-popover p-3 shadow-2xl"
              >
                <div className="relative">
                  <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    autoFocus
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Jump to a page, project or programme…"
                    className="h-11 pl-9"
                  />
                </div>
                {!query && (
                  <>
                    <p className="px-2 pb-2 pt-4 text-[10px] font-semibold uppercase text-muted-foreground">
                      Quick actions
                    </p>
                    <div className="grid gap-1 sm:grid-cols-3">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          navigate({ to: "/home/my-work" });
                          setPalette(false);
                        }}
                      >
                        My work
                      </Button>
                      {canIssueTasks && (
                        <Button
                          variant="ghost"
                          onClick={() => {
                            setPalette(false);
                            openIssueTask();
                          }}
                        >
                          Issue task
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        onClick={() => {
                          navigate({ to: "/settings" });
                          setPalette(false);
                        }}
                      >
                        Open settings
                      </Button>
                    </div>
                    <p className="px-2 pb-2 pt-4 text-[10px] font-semibold uppercase text-muted-foreground">
                      Sections
                    </p>
                    <div className="grid gap-1 sm:grid-cols-2">
                      {sections.map((section) => (
                        <Button
                          key={section.id}
                          variant="ghost"
                          className="justify-start"
                          onClick={() => {
                            navigate({ to: section.to });
                            setPalette(false);
                          }}
                        >
                          <section.icon className="size-4" />
                          {section.label}
                        </Button>
                      ))}
                    </div>
                  </>
                )}
                {query && (
                  <>
                    <p className="px-2 pb-2 pt-4 text-[10px] font-semibold uppercase text-muted-foreground">
                      Results
                    </p>
                    {results.map((item) => (
                      <button
                        key={`${item.to}-${item.id}`}
                        className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-accent"
                        onClick={() => {
                          navigate(
                            item.params ? { to: item.to, params: item.params } : { to: item.to },
                          );
                          setPalette(false);
                          setQuery("");
                        }}
                      >
                        <span className="flex-1 truncate">{item.label}</span>
                        <span className="text-xs text-muted-foreground">{item.detail}</span>
                      </button>
                    ))}
                    {!results.length && (
                      <p className="px-3 py-4 text-sm text-muted-foreground">
                        Nothing matches “{query}”.
                      </p>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </ShellSlotsContext.Provider>
    </TooltipProvider>
  );
}

function SidebarGroup({
  title,
  open,
  collapsed,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="pt-4">
      <button
        onClick={onToggle}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center gap-1 px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-pmo-muted hover:text-pmo-text",
          // Collapsed, the toggle is a divider line: keep a 24px target (WCAG 2.5.8).
          collapsed && "min-[900px]:min-h-6 min-[900px]:justify-center min-[900px]:px-0",
        )}
      >
        <span className={cn("flex items-center gap-1", collapsed && "min-[900px]:sr-only")}>
          {title}
          <ChevronDown className={cn("size-3 transition-transform", !open && "-rotate-90")} />
        </span>
        {collapsed && (
          <span className="hidden min-[900px]:block min-[900px]:h-px min-[900px]:w-6 min-[900px]:bg-pmo-line" />
        )}
      </button>
      {open && <div className="space-y-0.5">{children}</div>}
    </div>
  );
}
