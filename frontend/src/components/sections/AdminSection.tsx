import { useCallback, useEffect, useState } from 'react';
import {
  assignAdminAccountByEmail,
  deleteAdminRoleInvite,
  fetchAdminComplaints,
  fetchAdminDepartments,
  fetchAdminOverview,
  fetchAdminUsers,
  updateAdminUserRole,
} from '../../services/authApi';
import type {
  AdminComplaintItem,
  AdminDepartmentItem,
  AdminOverview,
  AdminUserItem,
  DepartmentInfo,
  RoleInviteItem,
  User,
  UserRole,
} from '../../types/auth';
import {
  AuthorityDeskSvg,
  CitizenGroupSvg,
  MaintenanceGearSvg,
  ProfileCardSvg,
  ReportsListSvg,
} from '../CivicIllustrations';
import { SearchExpand, ToggleSquash } from '../ui';
import { SectionShell, type SidebarNavItem } from './SectionShell';

interface AdminSectionProps {
  user: User;
  pathname: string;
  onNavigate: (path: string) => void;
  onLogout: () => Promise<void>;
}

type AdminPage =
  | 'overview'
  | 'users'
  | 'departments'
  | 'complaints'
  | 'profile';

const ADMIN_PATHS: Record<AdminPage, string> = {
  overview: '/admin/overview',
  users: '/admin/overview/users',
  departments: '/admin/overview/departments',
  complaints: '/admin/overview/complaints',
  profile: '/admin/profile',
};

const SIDEBAR_NAV: SidebarNavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    path: ADMIN_PATHS.overview,
    children: [
      {
        id: 'users',
        label: 'Users & Roles',
        path: ADMIN_PATHS.users,
      },
      {
        id: 'departments',
        label: 'Departments',
        path: ADMIN_PATHS.departments,
      },
      {
        id: 'complaints',
        label: 'All Complaints',
        path: ADMIN_PATHS.complaints,
      },
    ],
  },
];

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'citizen', label: 'Citizen' },
  { value: 'staff', label: 'Authority Officer' },
  { value: 'admin', label: 'Admin' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

const CATEGORY_LABELS: Record<string, string> = {
  road_damage: 'Road and pothole',
  garbage_sanitation: 'Garbage and sanitation',
  water_leakage: 'Water supply and leakage',
  drainage_sewage: 'Drainage and sewage',
  streetlight_electricity: 'Streetlight and electricity',
  other: 'Other / needs review',
};

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ${mins % 60}m`;
}

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function resolveAdminPage(pathname: string): AdminPage {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/admin/overview/users') return 'users';
  if (clean === '/admin/overview/departments') return 'departments';
  if (clean === '/admin/overview/complaints') return 'complaints';
  if (clean === '/admin/profile') return 'profile';
  return 'overview';
}

export function AdminSection({
  user,
  pathname,
  onNavigate,
  onLogout,
}: AdminSectionProps) {
  const activePage = resolveAdminPage(pathname);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Users & Roles state
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [invites, setInvites] = useState<RoleInviteItem[]>([]);
  const [departmentsMeta, setDepartmentsMeta] = useState<DepartmentInfo[]>([]);
  const [assignName, setAssignName] = useState('');
  const [assignEmail, setAssignEmail] = useState('');
  const [assignRole, setAssignRole] = useState<UserRole>('staff');
  const [assignDeptId, setAssignDeptId] = useState('municipal_roads');
  const [assignBusy, setAssignBusy] = useState(false);
  const [roleDrafts, setRoleDrafts] = useState<
    Record<string, { role: UserRole; departmentId: string }>
  >({});
  const [usersRoleFilter, setUsersRoleFilter] = useState('all');
  const [usersSearch, setUsersSearch] = useState('');
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [usersSuccess, setUsersSuccess] = useState<string | null>(null);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  // Departments state
  const [deptItems, setDeptItems] = useState<AdminDepartmentItem[]>([]);
  const [deptSchemaReady, setDeptSchemaReady] = useState<boolean | null>(null);
  const [deptLoading, setDeptLoading] = useState(false);
  const [deptError, setDeptError] = useState<string | null>(null);

  // Complaints oversight state
  const [complaints, setComplaints] = useState<AdminComplaintItem[]>([]);
  const [complaintsSchemaReady, setComplaintsSchemaReady] = useState<
    boolean | null
  >(null);
  const [compDeptFilter, setCompDeptFilter] = useState('all');
  const [compStatusFilter, setCompStatusFilter] = useState('all');
  const [compSearch, setCompSearch] = useState('');
  const [compPage, setCompPage] = useState(1);
  const [compTotalPages, setCompTotalPages] = useState(0);
  const [compLoading, setCompLoading] = useState(false);
  const [compError, setCompError] = useState<string | null>(null);

  // Profile alert preference preview
  const [notifyErrors, setNotifyErrors] = useState(true);
  const [notifyNewOfficers, setNotifyNewOfficers] = useState(true);

  const goTo = (page: AdminPage) => onNavigate(ADMIN_PATHS[page]);

  const loadOverview = useCallback(() => {
    setOverviewError(null);
    fetchAdminOverview()
      .then(setOverview)
      .catch((err: Error) => setOverviewError(err.message));
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadUsers = useCallback(() => {
    setUsersLoading(true);
    setUsersError(null);
    fetchAdminUsers({ role: usersRoleFilter, search: usersSearch })
      .then((res) => {
        setUsers(res.users);
        setInvites(res.invites);
        setDepartmentsMeta(res.departments);
        const drafts: Record<string, { role: UserRole; departmentId: string }> =
          {};
        for (const u of res.users) {
          drafts[u.id] = {
            role: u.role,
            departmentId:
              u.departmentId ?? res.departments[0]?.id ?? 'municipal_roads',
          };
        }
        setRoleDrafts(drafts);
      })
      .catch((err: Error) => setUsersError(err.message))
      .finally(() => setUsersLoading(false));
  }, [usersRoleFilter, usersSearch]);

  useEffect(() => {
    if (activePage !== 'users') return;
    const t = window.setTimeout(loadUsers, 180);
    return () => window.clearTimeout(t);
  }, [activePage, loadUsers]);

  useEffect(() => {
    if (activePage !== 'departments') return;
    let active = true;
    setDeptLoading(true);
    setDeptError(null);
    fetchAdminDepartments()
      .then((res) => {
        if (!active) return;
        setDeptItems(res.departments);
        setDeptSchemaReady(res.schemaReady);
      })
      .catch((err: Error) => {
        if (active) setDeptError(err.message);
      })
      .finally(() => {
        if (active) setDeptLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activePage]);

  useEffect(() => {
    if (activePage !== 'complaints') return;
    let active = true;
    setCompLoading(true);
    setCompError(null);
    const t = window.setTimeout(() => {
      fetchAdminComplaints({
        department: compDeptFilter,
        status: compStatusFilter,
        search: compSearch,
        page: compPage,
        limit: 15,
      })
        .then((res) => {
          if (!active) return;
          setComplaintsSchemaReady(res.schemaReady);
          setComplaints(res.items);
          setDepartmentsMeta(res.departments);
          setCompTotalPages(res.pagination.totalPages);
        })
        .catch((err: Error) => {
          if (active) setCompError(err.message);
        })
        .finally(() => {
          if (active) setCompLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [activePage, compDeptFilter, compStatusFilter, compSearch, compPage]);

  const handleAssignByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (assignBusy) return;
    setAssignBusy(true);
    setUsersError(null);
    setUsersSuccess(null);
    try {
      const result = await assignAdminAccountByEmail({
        name: assignName,
        email: assignEmail,
        role: assignRole,
        departmentId: assignRole === 'staff' ? assignDeptId : null,
      });
      if (result.status === 'updated_existing') {
        setUsersSuccess(
          `Updated existing account ${result.user.email} (${result.user.name}) as ${
            result.user.role === 'staff'
              ? `Authority Officer — ${result.user.departmentName ?? result.user.departmentId}`
              : result.user.role === 'admin'
                ? 'Admin'
                : 'Citizen'
          }.`,
        );
      } else {
        setUsersSuccess(
          `Saved pre-assignment for ${result.invite.email} (${result.invite.name}). They will automatically get this role and department when they sign in with Google.`,
        );
      }
      setAssignName('');
      setAssignEmail('');
      loadUsers();
      loadOverview();
    } catch (err) {
      setUsersError((err as Error).message);
    } finally {
      setAssignBusy(false);
    }
  };

  const handleRemoveInvite = async (email: string) => {
    setUsersError(null);
    setUsersSuccess(null);
    try {
      await deleteAdminRoleInvite(email);
      setInvites((prev) => prev.filter((i) => i.email !== email));
      setUsersSuccess(`Removed pending assignment for ${email}.`);
    } catch (err) {
      setUsersError((err as Error).message);
    }
  };

  const handleSaveUserRole = async (target: AdminUserItem) => {
    const draft = roleDrafts[target.id];
    if (!draft || savingUserId) return;
    setSavingUserId(target.id);
    setUsersError(null);
    setUsersSuccess(null);
    try {
      const updated = await updateAdminUserRole(target.id, {
        role: draft.role,
        departmentId: draft.role === 'staff' ? draft.departmentId : null,
      });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setUsersSuccess(
        `Updated ${updated.email} to ${
          updated.role === 'staff'
            ? `Authority Officer (${updated.departmentName ?? updated.departmentId})`
            : updated.role === 'admin'
              ? 'Admin'
              : 'Citizen'
        }.`,
      );
      loadOverview();
    } catch (err) {
      setUsersError((err as Error).message);
    } finally {
      setSavingUserId(null);
    }
  };

  const formattedLastLogin = new Date(user.lastLoginAt).toLocaleString(
    undefined,
    { dateStyle: 'medium', timeStyle: 'short' },
  );

  const formattedCreated = new Date(user.createdAt).toLocaleDateString(
    undefined,
    { dateStyle: 'long' },
  );

  const headerMeta: Record<
    AdminPage,
    { kicker: string; title: string; subtitle: string }
  > = {
    overview: {
      kicker: 'Admin Console  /  Overview',
      title: overview?.message ?? `Welcome, ${user.name}.`,
      subtitle:
        'Oversee all accounts, government department assignments, system health, and platform readiness.',
    },
    users: {
      kicker: 'Admin Console  /  Users & Roles',
      title: 'Users & Roles',
      subtitle:
        'Promote accounts to Authority Officer or Admin and assign each Officer ID to its exact government department.',
    },
    departments: {
      kicker: 'Admin Console  /  Departments',
      title: 'Government Departments',
      subtitle:
        'View which unique Officer IDs are assigned to each department and their complaint workload.',
    },
    complaints: {
      kicker: 'Admin Console  /  All Complaints',
      title: 'All Complaints Oversight',
      subtitle:
        'Platform-wide view of complaints across every government department.',
    },
    profile: {
      kicker: 'Admin Console  /  Profile',
      title: 'Admin Profile',
      subtitle: 'Your administrator account details and alert preferences.',
    },
  };

  const currentMeta = headerMeta[activePage];

  return (
    <SectionShell
      user={user}
      sectionTitle={currentMeta.kicker}
      roleTag="Admin"
      heading={currentMeta.title}
      subtitle={currentMeta.subtitle}
      onLogout={onLogout}
      navItems={SIDEBAR_NAV}
      activeNavId={activePage === 'profile' ? undefined : activePage}
      onSelectNav={(_id, path) => onNavigate(path)}
      showProfileButton
      isProfileActive={activePage === 'profile'}
      onOpenProfile={() => goTo('profile')}
    >
      {overviewError && (
        <div className="alert-box" role="alert" style={{ marginBottom: 22 }}>
          {overviewError}
        </div>
      )}

      {/* PAGE: /admin/overview */}
      {activePage === 'overview' && (
        <div className="overview-stack">
          <section className="formal-section" aria-labelledby="adm-stats-h">
            <div className="formal-section__head">
              <h2 id="adm-stats-h" className="formal-section__title">
                Platform Status Summary
              </h2>
            </div>

            <div className="stat-grid">
              <article className="stat-card">
                <span className="stat-card__label">Total Accounts</span>
                <strong className="stat-card__value">
                  {overview ? overview.userCounts.total : '—'}
                </strong>
                <span className="stat-card__meta">
                  {overview
                    ? `${overview.userCounts.citizen} Citizen · ${overview.userCounts.staff} Officer · ${overview.userCounts.admin} Admin`
                    : 'Loading...'}
                </span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Authority Officers</span>
                <strong className="stat-card__value">
                  {overview ? overview.userCounts.staff : '—'}
                </strong>
                <span className="stat-card__meta">
                  Across {overview?.departmentCount ?? 6} department desks
                </span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">System Status</span>
                <strong className="stat-card__value">
                  {overview
                    ? overview.databaseConnected
                      ? 'Online'
                      : 'Offline'
                    : '—'}
                </strong>
                <span className="stat-card__meta">
                  {overview?.databaseConnected
                    ? 'Database connected'
                    : 'Check connection'}
                </span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Server Uptime</span>
                <strong className="stat-card__value">
                  {overview ? formatUptime(overview.uptimeSeconds) : '—'}
                </strong>
                <span className="stat-card__meta">Since last restart</span>
              </article>
            </div>
          </section>

          {overview?.readiness && (
            <section className="formal-panel" aria-label="Module readiness">
              <div className="formal-section__head">
                <h2 className="formal-section__title">Module Readiness</h2>
                <span className="formal-section__tag">Live check</span>
              </div>

              <div className="readiness-grid">
                {[
                  { label: 'Accounts & Login', ready: overview.readiness.usersReady },
                  {
                    label: 'Officer Departments',
                    ready: overview.readiness.officerProfilesReady,
                  },
                  {
                    label: 'Complaint Records',
                    ready: overview.readiness.complaintsReady,
                  },
                  {
                    label: 'Evidence Photos',
                    ready: overview.readiness.photosReady,
                  },
                  {
                    label: 'Progress Timeline',
                    ready: overview.readiness.updatesReady,
                  },
                ].map((m) => (
                  <div key={m.label} className="readiness-card">
                    <strong>{m.label}</strong>
                    <span
                      className={`readiness-badge${m.ready ? ' is-ready' : ''}`}
                    >
                      {m.ready ? 'Active' : 'Pending setup'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="formal-section" aria-labelledby="adm-tools-h">
            <div className="formal-section__head">
              <h2 id="adm-tools-h" className="formal-section__title">
                Admin Controls
              </h2>
            </div>

            <div className="service-grid">
              <article className="service-card">
                <div className="service-card__icon-row">
                  <CitizenGroupSvg size={64} />
                </div>
                <div className="service-card__top">
                  <span className="service-card__num">01</span>
                  <h3 className="service-card__title">Users &amp; Roles</h3>
                </div>
                <p className="service-card__desc">
                  Assign Citizen, Authority Officer, or Admin roles and bind
                  each unique Officer ID to its government department.
                </p>
                <div className="service-card__foot">
                  <button
                    type="button"
                    className="btn-action btn-action--primary"
                    onClick={() => goTo('users')}
                  >
                    Manage Accounts
                  </button>
                </div>
              </article>

              <article className="service-card">
                <div className="service-card__icon-row">
                  <AuthorityDeskSvg size={64} />
                </div>
                <div className="service-card__top">
                  <span className="service-card__num">02</span>
                  <h3 className="service-card__title">Departments</h3>
                </div>
                <p className="service-card__desc">
                  Review all government departments, verify assigned Officer
                  IDs, and monitor open vs. resolved counts per desk.
                </p>
                <div className="service-card__foot">
                  <button
                    type="button"
                    className="btn-action btn-action--secondary"
                    onClick={() => goTo('departments')}
                  >
                    View Departments
                  </button>
                </div>
              </article>

              <article className="service-card">
                <div className="service-card__icon-row">
                  <ReportsListSvg size={64} />
                </div>
                <div className="service-card__top">
                  <span className="service-card__num">03</span>
                  <h3 className="service-card__title">All Complaints</h3>
                </div>
                <p className="service-card__desc">
                  Platform-wide oversight table covering every department and
                  complaint status across the city.
                </p>
                <div className="service-card__foot">
                  <button
                    type="button"
                    className="btn-action btn-action--secondary"
                    onClick={() => goTo('complaints')}
                  >
                    Open Oversight
                  </button>
                </div>
              </article>
            </div>
          </section>
        </div>
      )}

      {/* SUB-PAGE: /admin/overview/users */}
      {activePage === 'users' && (
        <div className="overview-stack">
          <section
            className="formal-panel"
            aria-label="Add or assign an authority officer by email"
          >
            <div className="formal-section__head">
              <h2 className="formal-section__title">
                Assign Officer / Account by Email
              </h2>
              <span className="formal-section__tag">
                Works before or after first login
              </span>
            </div>
            <p className="form-hint">
              Enter a person&apos;s name, Google email ID, role, and department.
              If they haven&apos;t signed in yet, the assignment applies
              automatically on their very first Google login.
            </p>

            <form
              className="admin-assign-form"
              onSubmit={handleAssignByEmail}
              noValidate
            >
              <div className="form-grid-2">
                <div className="form-row">
                  <label className="form-label" htmlFor="adm-assign-name">
                    Full Name <span className="req-mark">*</span>
                  </label>
                  <input
                    id="adm-assign-name"
                    type="text"
                    className="form-input"
                    value={assignName}
                    onChange={(e) => setAssignName(e.target.value)}
                    placeholder="e.g., Rajesh Sharma"
                    required
                  />
                </div>

                <div className="form-row">
                  <label className="form-label" htmlFor="adm-assign-email">
                    Google Email ID <span className="req-mark">*</span>
                  </label>
                  <input
                    id="adm-assign-email"
                    type="email"
                    className="form-input"
                    value={assignEmail}
                    onChange={(e) => setAssignEmail(e.target.value)}
                    placeholder="e.g., electricity.officer@gmail.com"
                    required
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-row">
                  <label className="form-label" htmlFor="adm-assign-role">
                    Role <span className="req-mark">*</span>
                  </label>
                  <select
                    id="adm-assign-role"
                    className="form-input"
                    value={assignRole}
                    onChange={(e) => setAssignRole(e.target.value as UserRole)}
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {assignRole === 'staff' && (
                  <div className="form-row">
                    <label className="form-label" htmlFor="adm-assign-dept">
                      Government Department <span className="req-mark">*</span>
                    </label>
                    <select
                      id="adm-assign-dept"
                      className="form-input"
                      value={assignDeptId}
                      onChange={(e) => setAssignDeptId(e.target.value)}
                    >
                      {departmentsMeta.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="form-footer">
                <button
                  type="submit"
                  className="btn-action btn-action--primary"
                  disabled={assignBusy}
                >
                  {assignBusy ? 'Assigning...' : 'Assign Account'}
                </button>
              </div>
            </form>

            {invites.length > 0 && (
              <div className="admin-invites-box">
                <h3 className="authority-timeline__title">
                  Pending First-Login Assignments ({invites.length})
                </h3>
                <ul className="timeline-list">
                  {invites.map((inv) => (
                    <li key={inv.email} className="insights-row">
                      <div>
                        <strong>{inv.name}</strong>{' '}
                        <span className="authority-table__sub">
                          {inv.email} ·{' '}
                          {inv.role === 'staff'
                            ? `Authority Officer (${inv.departmentName ?? inv.departmentId})`
                            : inv.role === 'admin'
                              ? 'Admin'
                              : 'Citizen'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn-action btn-action--secondary btn-action--compact"
                        onClick={() => void handleRemoveInvite(inv.email)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="formal-panel" aria-label="Manage users and roles">
          <div className="formal-panel__toolbar">
            <div>
              <h2 className="formal-section__title">Account Directory</h2>
              <p className="form-hint">
                {users.length} account{users.length === 1 ? '' : 's'} shown.
                Changes apply immediately on the user&apos;s next request.
              </p>
            </div>

            <div className="toolbar-controls">
              <SearchExpand
                value={usersSearch}
                onChange={setUsersSearch}
                placeholder="Search name or email..."
              />
              <select
                className="form-input form-select-compact"
                aria-label="Filter accounts by role"
                value={usersRoleFilter}
                onChange={(e) => setUsersRoleFilter(e.target.value)}
              >
                <option value="all">All roles</option>
                <option value="citizen">Citizen</option>
                <option value="staff">Authority Officer</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          {usersSuccess && (
            <div className="success-box" role="status">
              {usersSuccess}
            </div>
          )}
          {usersError && (
            <p className="form-warning" role="alert">
              {usersError}
            </p>
          )}

          {usersLoading ? (
            <p className="form-hint">Loading accounts...</p>
          ) : (
            <div className="authority-table-wrap">
              <table className="authority-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Role</th>
                    <th>Department (for Officers)</th>
                    <th>Last Sign-In</th>
                    <th aria-label="Save action" />
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const draft = roleDrafts[u.id] ?? {
                      role: u.role,
                      departmentId:
                        u.departmentId ??
                        departmentsMeta[0]?.id ??
                        'municipal_roads',
                    };
                    const isSelf = u.id === user.id;
                    const changed =
                      draft.role !== u.role ||
                      (draft.role === 'staff' &&
                        draft.departmentId !== (u.departmentId ?? ''));

                    return (
                      <tr key={u.id}>
                        <td>
                          <strong className="authority-table__title">
                            {u.name} {isSelf ? '(You)' : ''}
                          </strong>
                          <span className="authority-table__sub">
                            {u.email}
                          </span>
                        </td>
                        <td>
                          <select
                            className="form-input form-select-compact"
                            aria-label={`Role for ${u.email}`}
                            value={draft.role}
                            disabled={isSelf}
                            onChange={(e) =>
                              setRoleDrafts((prev) => ({
                                ...prev,
                                [u.id]: {
                                  ...draft,
                                  role: e.target.value as UserRole,
                                },
                              }))
                            }
                          >
                            {ROLE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          {draft.role === 'staff' ? (
                            <select
                              className="form-input form-select-compact"
                              aria-label={`Department for ${u.email}`}
                              value={draft.departmentId}
                              onChange={(e) =>
                                setRoleDrafts((prev) => ({
                                  ...prev,
                                  [u.id]: {
                                    ...draft,
                                    departmentId: e.target.value,
                                  },
                                }))
                              }
                            >
                              {departmentsMeta.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.shortName}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="form-hint">Not applicable</span>
                          )}
                        </td>
                        <td>
                          {new Date(u.lastLoginAt).toLocaleDateString(
                            undefined,
                            { dateStyle: 'medium' },
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn-action btn-action--primary btn-action--compact"
                            disabled={
                              !changed || savingUserId === u.id || isSelf
                            }
                            onClick={() => void handleSaveUserRole(u)}
                          >
                            {savingUserId === u.id ? 'Saving...' : 'Save'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        </div>
      )}

      {/* SUB-PAGE: /admin/overview/departments */}
      {activePage === 'departments' && (
        <section className="formal-section" aria-label="All departments">
          <div className="formal-section__head">
            <h2 className="formal-section__title">Department Desks</h2>
            <span className="formal-section__tag">
              {deptItems.length} government desks
            </span>
          </div>

          {deptError && (
            <div className="alert-box" role="alert">
              {deptError}
            </div>
          )}

          {deptLoading ? (
            <p className="form-hint">Loading departments...</p>
          ) : (
            <div className="dept-grid">
              {deptItems.map((dept) => (
                <article key={dept.id} className="dept-card">
                  <div className="dept-card__top">
                    <span className="dept-card__group">
                      {dept.authorityGroup}
                    </span>
                    <span className="dept-chip">
                      {dept.officers.length} officer
                      {dept.officers.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <h3 className="dept-card__title">{dept.name}</h3>
                  <p className="dept-card__desc">{dept.description}</p>

                  <div className="dept-officers-list">
                    <span className="detail-label">Assigned Officer IDs</span>
                    {dept.officers.length === 0 ? (
                      <p className="form-hint">No officer assigned yet.</p>
                    ) : (
                      dept.officers.map((off) => (
                        <div key={off.id} className="dept-officer-row">
                          <strong>{off.name}</strong>
                          <span>{off.email}</span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="dept-card__foot">
                    <span className="form-hint">
                      {deptSchemaReady
                        ? `${dept.openComplaints ?? 0} open · ${dept.resolvedComplaints ?? 0} resolved`
                        : 'Complaint counts ready once enabled'}
                    </span>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => goTo('users')}
                    >
                      Assign →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SUB-PAGE: /admin/overview/complaints */}
      {activePage === 'complaints' && (
        <section className="formal-panel" aria-label="All complaints oversight">
          <div className="formal-panel__toolbar">
            <div>
              <h2 className="formal-section__title">Platform Complaints</h2>
              <p className="form-hint">
                Read-only oversight across every government department.
              </p>
            </div>

            <div className="toolbar-controls">
              <SearchExpand
                value={compSearch}
                onChange={(val) => {
                  setCompSearch(val);
                  setCompPage(1);
                }}
                placeholder="Search title or area..."
              />
              <select
                className="form-input form-select-compact"
                aria-label="Filter by department"
                value={compDeptFilter}
                onChange={(e) => {
                  setCompDeptFilter(e.target.value);
                  setCompPage(1);
                }}
              >
                <option value="all">All departments</option>
                {departmentsMeta.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.shortName}
                  </option>
                ))}
              </select>
              <select
                className="form-input form-select-compact"
                aria-label="Filter by status"
                value={compStatusFilter}
                onChange={(e) => {
                  setCompStatusFilter(e.target.value);
                  setCompPage(1);
                }}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {compError && (
            <div className="alert-box" role="alert">
              {compError}
            </div>
          )}

          {compLoading ? (
            <p className="form-hint">Loading complaints...</p>
          ) : complaintsSchemaReady === false ? (
            <div className="empty-state">
              <MaintenanceGearSvg size={76} />
              <strong>Complaint records not connected yet</strong>
              <p>
                Once the complaint tables are created in PostgreSQL, all reports
                across every department will appear here for oversight.
              </p>
            </div>
          ) : complaints.length === 0 ? (
            <div className="empty-state">
              <ReportsListSvg size={76} />
              <strong>No matching complaints</strong>
              <p>No reports match the current filters.</p>
            </div>
          ) : (
            <>
              <div className="authority-table-wrap">
                <table className="authority-table">
                  <thead>
                    <tr>
                      <th>Issue</th>
                      <th>Category</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th>Reported</th>
                    </tr>
                  </thead>
                  <tbody>
                    {complaints.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong className="authority-table__title">
                            {c.title}
                          </strong>
                        </td>
                        <td>{CATEGORY_LABELS[c.category] ?? c.category}</td>
                        <td>{c.formattedAddress ?? 'Pinned location'}</td>
                        <td>
                          <span className="status-badge">
                            {formatStatusLabel(c.status)}
                          </span>
                        </td>
                        <td>
                          {new Date(c.createdAt).toLocaleDateString(undefined, {
                            dateStyle: 'medium',
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {compTotalPages > 1 && (
                <div className="authority-pagination">
                  <button
                    type="button"
                    className="btn-action btn-action--secondary btn-action--compact"
                    disabled={compPage <= 1}
                    onClick={() => setCompPage((p) => Math.max(1, p - 1))}
                  >
                    ← Previous
                  </button>
                  <span className="form-hint">
                    Page {compPage} of {compTotalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-action btn-action--secondary btn-action--compact"
                    disabled={compPage >= compTotalPages}
                    onClick={() =>
                      setCompPage((p) => Math.min(compTotalPages, p + 1))
                    }
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* PAGE: /admin/profile */}
      {activePage === 'profile' && (
        <div className="profile-stack">
          <section className="formal-panel" aria-label="Admin account details">
            <div className="profile-header">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="profile-avatar-lg"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className="profile-avatar-lg profile-avatar-lg--fallback"
                  aria-hidden="true"
                >
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="profile-header__info">
                <h2 className="profile-name">{user.name}</h2>
                <p className="profile-email">{user.email}</p>
                <span className="section-role-tag">Platform Administrator</span>
              </div>

              <div className="profile-header__art">
                <ProfileCardSvg size={118} />
              </div>
            </div>

            <div className="profile-detail-list">
              <div className="profile-detail-row">
                <span className="profile-detail-label">Name</span>
                <strong className="profile-detail-value">{user.name}</strong>
              </div>
              <div className="profile-detail-row">
                <span className="profile-detail-label">Admin Email ID</span>
                <strong className="profile-detail-value">{user.email}</strong>
              </div>
              <div className="profile-detail-row">
                <span className="profile-detail-label">Role</span>
                <strong className="profile-detail-value">Administrator</strong>
              </div>
              <div className="profile-detail-row">
                <span className="profile-detail-label">Account Created</span>
                <strong className="profile-detail-value">
                  {formattedCreated}
                </strong>
              </div>
              <div className="profile-detail-row">
                <span className="profile-detail-label">Last Signed In</span>
                <strong className="profile-detail-value">
                  {formattedLastLogin}
                </strong>
              </div>
            </div>
          </section>

          <section className="formal-panel" aria-label="Admin alert settings">
            <div className="formal-section__head">
              <h2 className="formal-section__title">Alert Preferences</h2>
              <span className="formal-section__tag">Preview</span>
            </div>

            <div className="profile-pref-list">
              <div className="profile-pref-row">
                <div>
                  <strong className="profile-pref-title">System Alerts</strong>
                  <p className="form-hint">
                    Get notified if database or backend health needs attention.
                  </p>
                </div>
                <ToggleSquash
                  checked={notifyErrors}
                  onChange={setNotifyErrors}
                  label="System Alerts"
                />
              </div>

              <div className="profile-pref-row">
                <div>
                  <strong className="profile-pref-title">
                    Role &amp; Officer Changes
                  </strong>
                  <p className="form-hint">
                    Track updates when new Officer IDs are assigned to
                    departments.
                  </p>
                </div>
                <ToggleSquash
                  checked={notifyNewOfficers}
                  onChange={setNotifyNewOfficers}
                  label="Role and Officer Changes"
                />
              </div>
            </div>
          </section>
        </div>
      )}
    </SectionShell>
  );
}
