import { Content } from "./Content";
import { Commerce } from "./Commerce";
import { Operations } from "./Operations";
import { useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router";
import {
  Activity,
  BarChart3,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FolderKanban,
  GraduationCap,
  Image,
  Inbox,
  Menu,
  RefreshCw,
  Search,
  Server,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { Assignments } from "./Assignments";
import { Editorial } from "./Editorial";
import { Workspace } from "./Workspace";
import { Reviewer } from "../Reviewer";
import { Clips } from "./Clips";
import { PhotoDrafts } from "./PhotoDrafts";
import { BarBreakdownChart, TrendSparkline } from "../components/AdminCharts";
import { AdminTable } from "../components/AdminTable";
import { CommandCenter, type CommandItem } from "../components/CommandCenter";
import { SystemsHealth } from "../components/SystemsHealth";
import { isWithinRange, useAdmPrefs, type DateRange } from "../admPrefs";
import { useOnlineStatus, useStandaloneMode } from "../pwa";

type RecordKey = { id: string; version: number };
type ProjectRow = RecordKey & {
  title: string;
  member: string;
  details: string;
  phase: string;
};
type MessageRow = RecordKey & {
  name: string;
  service: string;
  status: string;
  received_at: string;
};
type EventRow = {
  target: string;
  operation: string;
  actor: string;
  value: string;
  version: number;
  recorded: number;
};
type Dashboard = {
  people: (RecordKey & { active: number; label: string | null })[];
  projects: ProjectRow[];
  messages: MessageRow[];
  events: EventRow[];
  stats: { ready: number; photos: number; samples: number };
  storage: boolean;
};
type Detail = {
  email: string;
  details: string;
  schedule: string;
  budget: string;
  timing: string;
};

async function request(operation: string, fields: object = {}) {
  const res = await fetch("/api/session", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action: "owner", operation }),
  });
  if (!res.ok)
    throw Error(
      res.status === 409
        ? "Record changed or name already used. Refresh before retrying."
        : "Owner access unavailable. Refresh or sign in again.",
    );
  return res.json();
}

const tabs = [
  "Overview",
  "Operations",
  "Inbox",
  "Commerce",
  "Projects",
  "People",
  "Assignments",
  "Media",
  "Academy",
  "Systems",
  "Activity",
  "My workspace",
] as const;

type TabName = (typeof tabs)[number];

const tabIcons: Record<TabName, typeof BarChart3> = {
  Overview: BarChart3,
  Operations: CalendarClock,
  Inbox: Inbox,
  Commerce: CreditCard,
  Projects: FolderKanban,
  People: Users,
  Assignments: CheckSquare,
  Media: Image,
  Academy: GraduationCap,
  Systems: Server,
  Activity: Activity,
  "My workspace": UserCheck,
};

const projectPhases = ["Active", "Awaiting review", "Delivered", "Archived"];

function useIsWideDesktop() {
  const [wide, setWide] = useState<boolean>(() =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(min-width: 960px)").matches
      : true,
  );
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 960px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return wide;
}

export default function Owner({
  editor,
  reviewer,
}: {
  editor: boolean;
  reviewer: boolean;
}) {
  const online = useOnlineStatus();
  const standalone = useStandaloneMode();
  const wide = useIsWideDesktop();
  const { prefs, update: updatePrefs, reset: resetPrefs } = useAdmPrefs();
  const [tab, setTab] = useState<TabName>("Overview"),
    [data, set] = useState<Dashboard>(),
    [query, search] = useState(""),
    [busy, wait] = useState(true),
    [note, say] = useState(""),
    [refreshedAt, setRefreshedAt] = useState(""),
    [detail, read] = useState<{ id: string; body: Detail }>(),
    [cmdOpen, setCmdOpen] = useState(false),
    [moreOpen, setMoreOpen] = useState(false),
    [customizeOpen, setCustomizeOpen] = useState(false);
  const draft = useRef({ body: "", id: "" });

  useEffect(() => {
    let mounted = true;
    request("load")
      .then((result) => {
        if (mounted) {
          set(result);
          setRefreshedAt(new Date().toLocaleTimeString());
        }
      })
      .catch((e) => {
        if (mounted) say(e.message);
      })
      .finally(() => {
        if (mounted) wait(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Global Cmd/Ctrl+K shortcut for Universal Command Center.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(name: TabName) {
    setTab(name);
    setMoreOpen(false);
    search("");
    read(undefined);
    say("");
  }

  async function run(
    op: string,
    fields: Record<string, unknown> = {},
    form?: HTMLFormElement,
  ) {
    if (busy) return;
    if (!online) {
      say("You are offline. Reconnect before changing studio records.");
      return;
    }
    wait(true);
    say("");
    try {
      const result = await request(op, fields);
      if (op === "readInquiry") {
        read({ id: String(fields.id), body: result });
        return;
      }
      set(result);
      setRefreshedAt(new Date().toLocaleTimeString());
      read(undefined);
      form?.reset();
      if (op === "project") {
        draft.current = { body: "", id: "" };
        search("");
      }
      say(op === "load" ? "Dashboard refreshed." : "Saved.");
    } catch (e) {
      set(undefined);
      read(undefined);
      say(e instanceof Error ? e.message : "Refresh and retry.");
    } finally {
      wait(false);
    }
  }

  const team = useMemo(
    () => data?.people.filter((p) => p.active && p.label) ?? [],
    [data],
  );
  const label = (id: string) => team.find((p) => p.id === id)?.label || id;
  const matches = (...values: string[]) =>
    values.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const navigation = useMemo(
    () => tabs.filter((t) => t !== "Academy" || reviewer),
    [reviewer],
  );

  const filteredMessages = useMemo(
    () =>
      (data?.messages ?? []).filter((m) =>
        isWithinRange(m.received_at, prefs.dateRange),
      ),
    [data, prefs.dateRange],
  );

  const filteredEvents = useMemo(
    () =>
      (data?.events ?? []).filter((ev) =>
        isWithinRange(ev.recorded * 1000, prefs.dateRange),
      ),
    [data, prefs.dateRange],
  );

  const inquiryBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of filteredMessages) {
      counts[m.status] = (counts[m.status] ?? 0) + 1;
    }
    return ["new", "reviewing", "replied", "closed"].map((status) => ({
      label: status,
      value: counts[status] ?? 0,
    }));
  }, [filteredMessages]);

  const projectBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of data?.projects ?? []) {
      counts[p.phase] = (counts[p.phase] ?? 0) + 1;
    }
    return projectPhases.map((phase) => ({
      label: phase,
      value: counts[phase] ?? 0,
    }));
  }, [data]);

  const activityTrend = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const ev of filteredEvents) {
      const day = new Date(ev.recorded * 1000).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
    }
    return Array.from(byDay.entries())
      .reverse()
      .map(([day, value]) => ({ label: day, value }));
  }, [filteredEvents]);

  const commandItems = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = navigation.map((name) => ({
      id: "nav:" + name,
      label: name,
      group: "Workspace",
      keywords: "tab section open",
      run: () => go(name),
    }));
    list.push(
      {
        id: "act:refresh",
        label: "Refresh dashboard data",
        group: "Action",
        run: () => void run("load"),
      },
      {
        id: "ext:packages",
        label: "Open Package Builder (/packages)",
        group: "Public",
        run: () => window.location.assign("/packages"),
      },
      {
        id: "ext:soundcraft",
        label: "Launch SoundCraft",
        group: "Systems",
        run: () =>
          window.open(
            "https://intervised-soundcraft.pages.dev",
            "_blank",
            "noopener,noreferrer",
          ),
      },
    );
    for (const p of (data?.projects ?? []).slice(0, 12)) {
      list.push({
        id: "proj:" + p.id,
        label: p.title,
        group: "Project",
        keywords: p.phase,
        run: () => {
          go("Projects");
          search(p.title);
        },
      });
    }
    for (const m of (data?.messages ?? []).slice(0, 12)) {
      list.push({
        id: "inq:" + m.id,
        label: `${m.name} — ${m.service}`,
        group: "Inquiry",
        keywords: m.status,
        run: () => {
          go("Inbox");
          search(m.name);
        },
      });
    }
    return list;
  }, [navigation, data]);

  function change(
    key: RecordKey,
    op: string,
    current: string,
    values: string[],
  ) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(op, {
            id: key.id,
            version: key.version,
            value: new FormData(e.currentTarget).get("value"),
          });
        }}
      >
        <label>
          Update status
          <select name="value" defaultValue={current}>
            {values.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button disabled={busy || !online} className="button">
          Save status
        </button>
      </form>
    );
  }

  return (
    <section
      className="owner-hub adm-shell"
      data-sidebar={prefs.sidebarOpen ? "open" : "collapsed"}
      data-density={prefs.density}
    >
      {wide && (
        <aside className="adm-sidebar" aria-label="Owner navigation">
          <button
            type="button"
            className="adm-nav-item"
            aria-label={prefs.sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            onClick={() => updatePrefs({ sidebarOpen: !prefs.sidebarOpen })}
          >
            {prefs.sidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
            {prefs.sidebarOpen && <span>Collapse</span>}
          </button>
          {navigation.map((t) => {
            const Icon = tabIcons[t];
            return (
              <button
                key={t}
                type="button"
                className="adm-nav-item"
                disabled={busy}
                aria-pressed={tab === t}
                title={t}
                onClick={() => go(t)}
              >
                <Icon size={16} aria-hidden="true" />
                {prefs.sidebarOpen && <span>{t}</span>}
              </button>
            );
          })}
        </aside>
      )}

      <div className="adm-main">
        <div className="adm-topbar">
          <div className="adm-topbar-left">
            <div className="adm-title-group">
              <h2>Studio command center</h2>
              <div className="adm-title-meta">
                <span className={`adm-badge ${online ? "adm-badge-gold" : "adm-badge-warn"}`}>
                  {online ? "Online" : "Offline"}
                </span>
                <span className="adm-badge">
                  {standalone ? "Installed app" : "Browser"}
                </span>
                {refreshedAt && <span>Updated {refreshedAt}</span>}
              </div>
            </div>
          </div>
          <div className="adm-topbar-right">
            <button
              type="button"
              className="adm-btn"
              onClick={() => setCmdOpen(true)}
            >
              <Search size={14} aria-hidden="true" />
              <span>Search (Cmd+K)</span>
            </button>
            <button
              type="button"
              className="adm-btn"
              disabled={busy || !online}
              onClick={() => void run("load")}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {!wide && (
          <div className="tabs owner-desk-tabs" aria-label="Owner operations">
            {navigation.map((t) => (
              <button
                key={t}
                type="button"
                disabled={busy}
                aria-pressed={tab === t}
                onClick={() => go(t)}
              >
                {t}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={moreOpen}
              onClick={() => setMoreOpen(true)}
            >
              <Menu size={14} aria-hidden="true" /> All sections
            </button>
          </div>
        )}

        <p role="status" className="adm-card-sub">
          {busy ? "Loading…" : note}
        </p>

        {!data && !busy && (
          <div className="private-empty">
            <h3>Dashboard unavailable</h3>
            <p>Refresh to recover the latest verified studio records.</p>
            <button className="button secondary" onClick={() => void run("load")}>
              Retry dashboard
            </button>
          </div>
        )}

        {data && (
          <>
            {["People"].includes(tab) && (
              <label>
                Search {tab.toLowerCase()}
                <input
                  type="search"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            )}

            {tab === "Overview" && (
              <div className="adm-main">
                <div className="adm-toolbar" style={{ justifyContent: "space-between" }}>
                  <div className="adm-toolbar">
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontSize: "0.8rem" }}>
                      Range
                      <select
                        aria-label="Date range"
                        value={prefs.dateRange}
                        onChange={(e) =>
                          updatePrefs({ dateRange: e.target.value as DateRange })
                        }
                      >
                        <option value="7d">Last 7 days</option>
                        <option value="30d">Last 30 days</option>
                        <option value="90d">Last 90 days</option>
                        <option value="all">All time</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      className="adm-btn"
                      onClick={() => setCustomizeOpen((v) => !v)}
                    >
                      Customize view
                    </button>
                  </div>
                  <Link className="text-link" to="/academy/workspace?view=Projects">
                    Academy project desk
                  </Link>
                </div>

                {customizeOpen && (
                  <div className="adm-card">
                    <div className="adm-card-head">
                      <h4>Dashboard preferences (saved on this device)</h4>
                      <button type="button" className="adm-btn" onClick={resetPrefs}>
                        Reset defaults
                      </button>
                    </div>
                    <div className="adm-toolbar">
                      <label style={{ display: "inline-flex", gap: "0.35rem", fontSize: "0.84rem" }}>
                        <input
                          type="checkbox"
                          checked={prefs.showCharts}
                          onChange={(e) => updatePrefs({ showCharts: e.target.checked })}
                        />
                        Show charts
                      </label>
                      <label style={{ display: "inline-flex", gap: "0.35rem", fontSize: "0.84rem" }}>
                        <input
                          type="checkbox"
                          checked={prefs.showActivity}
                          onChange={(e) => updatePrefs({ showActivity: e.target.checked })}
                        />
                        Show recent activity
                      </label>
                      <select
                        aria-label="Display density"
                        value={prefs.density}
                        onChange={(e) =>
                          updatePrefs({
                            density: e.target.value === "compact" ? "compact" : "comfortable",
                          })
                        }
                      >
                        <option value="comfortable">Comfortable density</option>
                        <option value="compact">Compact density</option>
                      </select>
                    </div>
                    <p className="adm-card-sub">
                      Preferences clear automatically when you sign out.
                    </p>
                  </div>
                )}

                <div className="owner-grid adm-kpi-grid">
                  {[
                    [
                      "New inquiries",
                      filteredMessages.filter((i) => i.status === "new").length,
                      "Inbox" as TabName,
                    ],
                    [
                      "Active projects",
                      data.projects.filter((i) => i.phase === "Active").length,
                      "Projects" as TabName,
                    ],
                    [
                      "Awaiting review",
                      data.projects.filter((i) => i.phase === "Awaiting review").length,
                      "Projects" as TabName,
                    ],
                    ["Tasks ready", data.stats.ready, "Assignments" as TabName],
                    ["Team members", team.length, "People" as TabName],
                    ...(editor
                      ? [["Photos awaiting review", data.stats.photos, "Media" as TabName]]
                      : []),
                    ...(reviewer
                      ? [["Academy submissions", data.stats.samples, "Academy" as TabName]]
                      : []),
                  ].map(([title, count, to]) => (
                    <button
                      key={String(title)}
                      type="button"
                      className="adm-kpi-card"
                      disabled={busy}
                      onClick={() => go(to as TabName)}
                    >
                      <strong>{count}</strong>
                      <span>{title}</span>
                    </button>
                  ))}
                </div>

                {prefs.showCharts && (
                  <div className="adm-chart-grid">
                    <BarBreakdownChart
                      title="Inquiries by status"
                      subtitle={`${filteredMessages.length} records in selected window`}
                      data={inquiryBreakdown}
                      onSelect={() => go("Inbox")}
                    />
                    <BarBreakdownChart
                      title="Projects by phase"
                      subtitle={`${data.projects.length} total studio projects`}
                      data={projectBreakdown}
                      onSelect={() => go("Projects")}
                    />
                    <TrendSparkline
                      title="Owner change activity"
                      subtitle={`${filteredEvents.length} recorded audit events`}
                      points={activityTrend}
                    />
                    <div className="adm-card">
                      <div className="adm-card-head">
                        <h3>Quick actions</h3>
                      </div>
                      <div className="adm-toolbar">
                        <button type="button" className="adm-btn adm-btn-primary" onClick={() => go("Projects")}>
                          Create project
                        </button>
                        <button type="button" className="adm-btn" onClick={() => go("Operations")}>
                          Schedule &amp; catalog
                        </button>
                        <button type="button" className="adm-btn" onClick={() => go("Commerce")}>
                          Quotes &amp; billing
                        </button>
                        <button type="button" className="adm-btn" onClick={() => go("Media")}>
                          Upload media
                        </button>
                        <button type="button" className="adm-btn" onClick={() => go("Systems")}>
                          Systems health
                        </button>
                      </div>
                      <p className="adm-card-sub">
                        Media storage: {data.storage ? "configured" : "unavailable"} · Check Square status in Commercial operations.
                      </p>
                    </div>
                  </div>
                )}

                {prefs.showActivity && (
                  <div className="adm-card">
                    <div className="adm-card-head">
                      <h3>Recent owner changes</h3>
                      <button type="button" className="adm-btn" onClick={() => go("Activity")}>
                        View all
                      </button>
                    </div>
                    {filteredEvents.length === 0 ? (
                      <p className="adm-card-sub">No activity recorded in this window.</p>
                    ) : (
                      filteredEvents.slice(0, 5).map((ev) => (
                        <article className="rule" key={ev.target + ":" + ev.version}>
                          <strong>
                            {ev.operation} · {ev.value}
                          </strong>
                          <p style={{ margin: "0.2rem 0" }}>
                            {data.projects.find((p) => p.id === ev.target)?.title || ev.target}
                          </p>
                          <small>
                            {ev.actor} · {new Date(ev.recorded * 1000).toLocaleString()}
                          </small>
                        </article>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {tab === "Operations" && <Operations />}

            {tab === "Commerce" && (
              <Commerce messages={data.messages} projects={data.projects} />
            )}

            {tab === "Inbox" && (
              <div className="adm-main">
                <div className="adm-card">
                  <h3 style={{ margin: 0 }}>Studio inquiries</h3>
                  <p className="adm-card-sub">Updating a status does not send a reply.</p>
                </div>
                <AdminTable<MessageRow>
                  rows={data.messages}
                  exportName="intervised-inquiries.csv"
                  statusOptions={["new", "reviewing", "replied", "closed"]}
                  getStatus={(m) => m.status}
                  searchText={(m) => `${m.name} ${m.service} ${m.status} ${m.id}`}
                  columns={[
                    {
                      key: "name",
                      label: "Name",
                      sortValue: (m) => m.name,
                      csvValue: (m) => m.name,
                      render: (m) => (
                        <>
                          <strong>{m.name}</strong>
                          <div className="adm-card-sub">{m.id}</div>
                        </>
                      ),
                    },
                    {
                      key: "service",
                      label: "Service",
                      sortValue: (m) => m.service,
                      csvValue: (m) => m.service,
                      render: (m) => m.service,
                    },
                    {
                      key: "status",
                      label: "Status",
                      sortValue: (m) => m.status,
                      csvValue: (m) => m.status,
                      render: (m) => <span className="adm-badge">{m.status}</span>,
                    },
                    {
                      key: "received",
                      label: "Received",
                      hideable: true,
                      sortValue: (m) => Date.parse(m.received_at) || 0,
                      csvValue: (m) => m.received_at,
                      render: (m) => new Date(m.received_at).toLocaleDateString(),
                    },
                    {
                      key: "actions",
                      label: "Actions",
                      render: (m) => (
                        <details>
                          <summary className="adm-btn" style={{ listStyle: "none" }}>
                            {m.name} · {m.service}
                          </summary>
                          <div style={{ marginTop: "0.5rem" }}>
                            {detail?.id === m.id ? (
                              <div style={{ whiteSpace: "pre-wrap", fontSize: "0.82rem", marginBottom: "0.5rem" }}>
                                {[
                                  detail.body.email,
                                  detail.body.details,
                                  detail.body.schedule,
                                  detail.body.budget,
                                  detail.body.timing,
                                ]
                                  .filter(Boolean)
                                  .join("\n")}
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busy || !online}
                                className="button"
                                onClick={() => void run("readInquiry", { id: m.id })}
                              >
                                Read inquiry
                              </button>
                            )}
                            {change(m, "inquiry", m.status, [
                              "new",
                              "reviewing",
                              "replied",
                              "closed",
                            ])}
                          </div>
                        </details>
                      ),
                    },
                  ]}
                  renderCard={(m) => (
                    <details>
                      <summary>
                        <strong>{m.name}</strong> · {m.service} · {m.status}
                      </summary>
                      <p className="adm-card-sub">
                        {m.id} · {new Date(m.received_at).toLocaleDateString()}
                      </p>
                      {detail?.id === m.id ? (
                        <div style={{ whiteSpace: "pre-wrap", fontSize: "0.84rem" }}>
                          {[
                            detail.body.email,
                            detail.body.details,
                            detail.body.schedule,
                            detail.body.budget,
                            detail.body.timing,
                          ]
                            .filter(Boolean)
                            .join("\n")}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !online}
                          className="button"
                          onClick={() => void run("readInquiry", { id: m.id })}
                        >
                          Read inquiry
                        </button>
                      )}
                      {change(m, "inquiry", m.status, [
                        "new",
                        "reviewing",
                        "replied",
                        "closed",
                      ])}
                    </details>
                  )}
                />
              </div>
            )}

            {tab === "People" && (
              <>
                <h3>Team directory</h3>
                <p>
                  Adding someone lets you assign them projects and tasks. Removing
                  them keeps existing work and their membership.
                </p>
                {data.people
                  .filter((p) => matches(p.id, p.label || ""))
                  .map((p) => (
                    <article className="rule" key={p.id + p.version}>
                      <h4>{p.label || p.id}</h4>
                      {p.label && <p>{p.id}</p>}
                      {!p.active && <p>Inactive</p>}
                      {p.label ? (
                        <details>
                          <summary>Remove from my team</summary>
                          <button
                            className="button"
                            disabled={busy || !online}
                            onClick={() =>
                              void run("teamAccess", {
                                id: p.id,
                                version: p.version,
                                value: false,
                              })
                            }
                          >
                            Confirm removal
                          </button>
                        </details>
                      ) : (
                        !!p.active && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              void run("teamAccess", {
                                id: p.id,
                                version: p.version,
                                value: true,
                                label: new FormData(e.currentTarget).get("label"),
                              });
                            }}
                          >
                            <label>
                              Team display name
                              <input name="label" required maxLength={120} />
                            </label>
                            <button className="button" disabled={busy || !online}>
                              Add to my team
                            </button>
                          </form>
                        )
                      )}
                    </article>
                  ))}
              </>
            )}

            {tab === "Projects" && (
              <div className="adm-main">
                <div className="adm-card">
                  <div className="adm-card-head">
                    <h3>Create project</h3>
                    <div className="adm-toolbar">
                      <button
                        type="button"
                        className="adm-btn"
                        aria-pressed={prefs.projectsView === "board"}
                        onClick={() => updatePrefs({ projectsView: "board" })}
                      >
                        Board
                      </button>
                      <button
                        type="button"
                        className="adm-btn"
                        aria-pressed={prefs.projectsView === "table"}
                        onClick={() => updatePrefs({ projectsView: "table" })}
                      >
                        Table
                      </button>
                    </div>
                  </div>
                  {team.length ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const fields = Object.fromEntries(
                          new FormData(e.currentTarget),
                        );
                        const body = JSON.stringify(fields);
                        if (draft.current.body !== body)
                          draft.current = { body, id: crypto.randomUUID() };
                        void run(
                          "project",
                          { ...fields, id: draft.current.id, version: 0 },
                          e.currentTarget,
                        );
                      }}
                    >
                      <label>
                        Project lead
                        <select name="label" required defaultValue="">
                          <option disabled value="">
                            Select member
                          </option>
                          {team.map((p) => (
                            <option key={p.id}>{p.label}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Project title
                        <input name="title" required maxLength={120} />
                      </label>
                      <label>
                        Scope and deliverables
                        <textarea name="details" required maxLength={2000} />
                      </label>
                      <button disabled={busy || !online} className="button">
                        Save project
                      </button>
                    </form>
                  ) : (
                    <button className="button" onClick={() => go("People")}>
                      Add a team member first
                    </button>
                  )}
                </div>

                {prefs.projectsView === "board" ? (
                  <div className="adm-kanban">
                    {projectPhases.map((phase) => {
                      const list = data.projects.filter((p) => p.phase === phase);
                      return (
                        <section className="adm-kanban-col" key={phase} aria-label={phase}>
                          <h4>
                            <span>{phase}</span>
                            <span>{list.length}</span>
                          </h4>
                          {list.length === 0 ? (
                            <p className="adm-card-sub">None</p>
                          ) : (
                            list.map((p) => (
                              <article className="adm-record-card" key={p.id + p.version}>
                                <strong>{p.title} · {p.phase}</strong>
                                <span className="adm-card-sub">{label(p.member)}</span>
                                <details>
                                  <summary className="adm-card-sub" style={{ cursor: "pointer" }}>
                                    Details &amp; move
                                  </summary>
                                  <p style={{ fontSize: "0.82rem" }}>{p.details}</p>
                                  {change(p, "phase", p.phase, projectPhases)}
                                </details>
                              </article>
                            ))
                          )}
                        </section>
                      );
                    })}
                  </div>
                ) : (
                  <AdminTable<ProjectRow>
                    rows={data.projects}
                    exportName="intervised-projects.csv"
                    statusOptions={projectPhases}
                    getStatus={(p) => p.phase}
                    searchText={(p) => `${p.title} ${p.phase} ${label(p.member)} ${p.details}`}
                    columns={[
                      {
                        key: "title",
                        label: "Project",
                        sortValue: (p) => p.title,
                        csvValue: (p) => p.title,
                        render: (p) => <strong>{p.title}</strong>,
                      },
                      {
                        key: "lead",
                        label: "Lead",
                        sortValue: (p) => label(p.member),
                        csvValue: (p) => label(p.member),
                        render: (p) => label(p.member),
                      },
                      {
                        key: "phase",
                        label: "Phase",
                        sortValue: (p) => p.phase,
                        csvValue: (p) => p.phase,
                        render: (p) => <span className="adm-badge">{p.phase}</span>,
                      },
                      {
                        key: "details",
                        label: "Scope",
                        hideable: true,
                        csvValue: (p) => p.details,
                        render: (p) => p.details.slice(0, 110),
                      },
                      {
                        key: "actions",
                        label: "Update",
                        render: (p) => (
                          <details>
                            <summary className="adm-btn" style={{ listStyle: "none" }}>
                              Move
                            </summary>
                            {change(p, "phase", p.phase, projectPhases)}
                          </details>
                        ),
                      },
                    ]}
                    renderCard={(p) => (
                      <details>
                        <summary>
                          <strong>{p.title}</strong> · {p.phase}
                        </summary>
                        <p className="adm-card-sub">
                          {label(p.member)} · {p.details}
                        </p>
                        {change(p, "phase", p.phase, projectPhases)}
                      </details>
                    )}
                  />
                )}
              </div>
            )}

            {tab === "Assignments" &&
              (team.length ? (
                <Assignments />
              ) : (
                <button className="button" onClick={() => go("People")}>
                  Add a team member first
                </button>
              ))}

            {tab === "Media" && (
              <>
                {editor && <Editorial />}
                <Content />
                <h3>My uploads</h3>
                <Clips />
                <PhotoDrafts />
              </>
            )}

            {tab === "Academy" && reviewer && <Reviewer embedded />}
            {tab === "Systems" && <SystemsHealth storageConfigured={data.storage} />}
            {tab === "My workspace" && <Workspace />}

            {tab === "Activity" && (
              <AdminTable<EventRow & { id: string }>
                rows={data.events.map((ev) => ({
                  ...ev,
                  id: ev.target + ":" + ev.version,
                }))}
                exportName="intervised-activity.csv"
                searchText={(e) => `${e.target} ${e.operation} ${e.value} ${e.actor}`}
                columns={[
                  {
                    key: "op",
                    label: "Operation",
                    sortValue: (e) => e.operation,
                    csvValue: (e) => e.operation,
                    render: (e) => <strong>{e.operation}</strong>,
                  },
                  {
                    key: "value",
                    label: "Value",
                    sortValue: (e) => e.value,
                    csvValue: (e) => e.value,
                    render: (e) => e.value,
                  },
                  {
                    key: "target",
                    label: "Record",
                    sortValue: (e) => e.target,
                    csvValue: (e) =>
                      data.projects.find((p) => p.id === e.target)?.title || e.target,
                    render: (e) =>
                      data.projects.find((p) => p.id === e.target)?.title || e.target,
                  },
                  {
                    key: "actor",
                    label: "Actor",
                    hideable: true,
                    csvValue: (e) => e.actor,
                    render: (e) => e.actor,
                  },
                  {
                    key: "time",
                    label: "Recorded",
                    sortValue: (e) => e.recorded,
                    csvValue: (e) => new Date(e.recorded * 1000).toISOString(),
                    render: (e) => new Date(e.recorded * 1000).toLocaleString(),
                  },
                ]}
                renderCard={(e) => (
                  <>
                    <strong>
                      {e.operation} · {e.value}
                    </strong>
                    <span className="adm-card-sub">
                      {data.projects.find((p) => p.id === e.target)?.title || e.target}
                    </span>
                    <small>
                      {e.actor} · {new Date(e.recorded * 1000).toLocaleString()}
                    </small>
                  </>
                )}
              />
            )}
          </>
        )}
      </div>

      {moreOpen && (
        <div
          className="adm-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="More studio sections"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="adm-sheet">
            <div className="adm-sheet-head">
              <strong>All sections</strong>
              <button
                type="button"
                className="pwa-icon-btn"
                aria-label="Close menu"
                onClick={() => setMoreOpen(false)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
            <div className="adm-sheet-grid">
              {navigation.map((t) => {
                const Icon = tabIcons[t];
                return (
                  <button
                    key={t}
                    type="button"
                    className="adm-nav-item"
                    aria-pressed={tab === t}
                    onClick={() => go(t)}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{t}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <CommandCenter
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        items={commandItems}
      />
    </section>
  );
}
