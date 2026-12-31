import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  assignAuthorityComplaint,
  fetchAuthorityComplaintDetail,
  fetchAuthorityComplaints,
  fetchAuthorityMapPins,
  fetchAuthorityOverview,
  updateAuthorityComplaintStatus,
} from '../../services/authApi';
import type {
  AuthorityComplaintDetail,
  AuthorityMapPin,
  AuthorityOverview,
  AuthorityQueueItem,
  DepartmentInfo,
  User,
} from '../../types/auth';
import { AuthorityMapView } from '../AuthorityMapView';
import {
  AuthorityDeskSvg,
  NearbyMapSvg,
  ProfileCardSvg,
  ReportsListSvg,
  SummaryChartSvg,
} from '../CivicIllustrations';
import { SearchExpand, ToggleSquash } from '../ui';
import { SectionShell, type SidebarNavItem } from './SectionShell';

interface AuthoritySectionProps {
  user: User;
  pathname: string;
  onNavigate: (path: string) => void;
  onLogout: () => Promise<void>;
}

export type AuthorityPage =
  | 'overview'
  | 'queue'
  | 'map'
  | 'departments'
  | 'detail'
  | 'profile';

export const AUTHORITY_PATHS = {
  overview: '/authority/overview',
  queue: '/authority/overview/queue',
  map: '/authority/overview/map',
  departments: '/authority/overview/departments',
  profile: '/authority/profile',
};

const SIDEBAR_NAV: SidebarNavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    path: AUTHORITY_PATHS.overview,
    children: [
      {
        id: 'queue',
        label: 'Incoming Complaints',
        path: AUTHORITY_PATHS.queue,
      },
      {
        id: 'map',
        label: 'Map View',
        path: AUTHORITY_PATHS.map,
      },
      {
        id: 'departments',
        label: 'Government Departments',
        path: AUTHORITY_PATHS.departments,
      },
    ],
  },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'needs_more_info', label: 'Needs More Info' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

const UPDATE_STATUS_OPTIONS = STATUS_OPTIONS.filter((o) => o.value !== 'all');

const PRIORITY_OPTIONS = [
  { value: 'all', label: 'All priorities' },
  { value: 'high', label: 'High Priority' },
  { value: 'normal', label: 'Normal' },
  { value: 'low', label: 'Low' },
];

const CATEGORY_LABELS: Record<string, string> = {
  road_damage: 'Road and pothole',
  garbage_sanitation: 'Garbage and sanitation',
  water_leakage: 'Water supply and leakage',
  drainage_sewage: 'Drainage and sewage',
  streetlight_electricity: 'Streetlight and electricity',
  other: 'Other / needs review',
};

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatPriorityLabel(priority: string | null): string {
  if (!priority) return 'Normal';
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}

function resolveAuthorityRoute(pathname: string): {
  page: AuthorityPage;
  complaintId: string | null;
} {
  const clean = pathname.replace(/\/+$/, '');
  const lower = clean.toLowerCase();

  if (lower.startsWith('/authority/overview/complaints/')) {
    const id = clean.slice('/authority/overview/complaints/'.length).trim();
    if (id) return { page: 'detail', complaintId: decodeURIComponent(id) };
  }
  if (lower === '/authority/overview/queue') {
    return { page: 'queue', complaintId: null };
  }
  if (lower === '/authority/overview/map') {
    return { page: 'map', complaintId: null };
  }
  if (lower === '/authority/overview/departments') {
    return { page: 'departments', complaintId: null };
  }
  if (lower === '/authority/profile') {
    return { page: 'profile', complaintId: null };
  }
  return { page: 'overview', complaintId: null };
}

export function AuthoritySection({
  user,
  pathname,
  onNavigate,
  onLogout,
}: AuthoritySectionProps) {
  const { page: activePage, complaintId } = resolveAuthorityRoute(pathname);

  const [overview, setOverview] = useState<AuthorityOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [selectedDeptId, setSelectedDeptId] = useState<string>('all');

  // Incoming queue state
  const [queueItems, setQueueItems] = useState<AuthorityQueueItem[]>([]);
  const [queueSchemaReady, setQueueSchemaReady] = useState<boolean | null>(
    null,
  );
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [queuePage, setQueuePage] = useState(1);
  const [queueTotalPages, setQueueTotalPages] = useState(0);
  const [queueTotal, setQueueTotal] = useState(0);

  // Map view state
  const [mapPins, setMapPins] = useState<AuthorityMapPin[]>([]);
  const [mapSchemaReady, setMapSchemaReady] = useState<boolean | null>(null);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  // Complaint detail / action state
  const [detail, setDetail] = useState<AuthorityComplaintDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState('under_review');
  const [statusNote, setStatusNote] = useState('');
  const [nextPriority, setNextPriority] = useState('normal');
  const [transferDeptId, setTransferDeptId] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Local preferences in Profile
  const [notifyNew, setNotifyNew] = useState(true);
  const [notifyUrgent, setNotifyUrgent] = useState(true);

  const departments: DepartmentInfo[] = overview?.departments ?? [];
  const boundDepartment = overview?.assignedDepartment ?? null;
  const effectiveDeptId = boundDepartment?.id ?? selectedDeptId;

  const formatCategory = useCallback(
    (id: string) => CATEGORY_LABELS[id] ?? id,
    [],
  );

  const departmentForCategory = useCallback(
    (categoryId: string): DepartmentInfo | null =>
      departments.find((d) => d.categories.includes(categoryId)) ?? null,
    [departments],
  );

  const goTo = (path: string) => onNavigate(path);
  const openComplaint = useCallback(
    (id: string) =>
      onNavigate(`/authority/overview/complaints/${encodeURIComponent(id)}`),
    [onNavigate],
  );

  const loadOverview = useCallback((deptId: string) => {
    setOverviewError(null);
    fetchAuthorityOverview(deptId)
      .then((data) => {
        setOverview(data);
        if (data.assignedDepartment) {
          setSelectedDeptId(data.assignedDepartment.id);
        }
      })
      .catch((err: Error) => setOverviewError(err.message));
  }, []);

  useEffect(() => {
    loadOverview(effectiveDeptId);
  }, [loadOverview, effectiveDeptId]);

  useEffect(() => {
    if (activePage !== 'queue') return;
    let active = true;
    setQueueLoading(true);
    setQueueError(null);

    const timer = window.setTimeout(() => {
      fetchAuthorityComplaints({
        status: statusFilter,
        priority: priorityFilter,
        department: effectiveDeptId,
        search: searchQuery,
        page: queuePage,
        limit: 15,
      })
        .then((res) => {
          if (!active) return;
          setQueueSchemaReady(res.schemaReady);
          setQueueItems(res.items);
          setQueueTotalPages(res.pagination.totalPages);
          setQueueTotal(res.pagination.total);
        })
        .catch((err: Error) => {
          if (active) setQueueError(err.message);
        })
        .finally(() => {
          if (active) setQueueLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    activePage,
    statusFilter,
    priorityFilter,
    effectiveDeptId,
    searchQuery,
    queuePage,
  ]);

  useEffect(() => {
    if (activePage !== 'map') return;
    let active = true;
    setMapLoading(true);
    setMapError(null);

    fetchAuthorityMapPins(effectiveDeptId)
      .then((res) => {
        if (!active) return;
        setMapSchemaReady(res.schemaReady);
        setMapPins(res.pins);
      })
      .catch((err: Error) => {
        if (active) setMapError(err.message);
      })
      .finally(() => {
        if (active) setMapLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activePage, effectiveDeptId]);

  useEffect(() => {
    if (activePage !== 'detail' || !complaintId) return;
    let active = true;
    setDetailLoading(true);
    setDetailError(null);
    setActionSuccess(null);
    setActionError(null);

    fetchAuthorityComplaintDetail(complaintId)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        setNextStatus(res.complaint.status);
        setNextPriority(res.complaint.priority ?? 'normal');
        const currentDept = departments.find((d) =>
          d.categories.includes(res.complaint.category),
        );
        setTransferDeptId(currentDept?.id ?? '');
      })
      .catch((err: Error) => {
        if (active) setDetailError(err.message);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activePage, complaintId, departments]);

  const handleStatusSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintId || actionBusy) return;
    setActionBusy(true);
    setActionSuccess(null);
    setActionError(null);
    try {
      await updateAuthorityComplaintStatus(complaintId, {
        status: nextStatus,
        note: statusNote.trim() || undefined,
      });
      const refreshed = await fetchAuthorityComplaintDetail(complaintId);
      setDetail(refreshed);
      setStatusNote('');
      setActionSuccess(
        `Status updated to "${formatStatusLabel(refreshed.complaint.status)}".`,
      );
      loadOverview(effectiveDeptId);
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleAssignSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintId || actionBusy) return;
    setActionBusy(true);
    setActionSuccess(null);
    setActionError(null);
    try {
      await assignAuthorityComplaint(complaintId, {
        priority: nextPriority,
        departmentId: transferDeptId || undefined,
      });
      const refreshed = await fetchAuthorityComplaintDetail(complaintId);
      setDetail(refreshed);
      setActionSuccess('Priority and department updated.');
      loadOverview(effectiveDeptId);
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setActionBusy(false);
    }
  };

  const activeDepartmentInfo = useMemo(() => {
    if (boundDepartment) return boundDepartment;
    if (selectedDeptId === 'all') return null;
    return departments.find((d) => d.id === selectedDeptId) ?? null;
  }, [boundDepartment, selectedDeptId, departments]);

  const formattedLastLogin = new Date(user.lastLoginAt).toLocaleString(
    undefined,
    { dateStyle: 'medium', timeStyle: 'short' },
  );

  const formattedCreated = new Date(user.createdAt).toLocaleDateString(
    undefined,
    { dateStyle: 'long' },
  );

  const headerMeta: Record<
    AuthorityPage,
    { kicker: string; title: string; subtitle: string }
  > = {
    overview: {
      kicker: 'Authority Portal  /  Overview',
      title: overview?.message ?? `Welcome, ${user.name}.`,
      subtitle: activeDepartmentInfo
        ? `Operating desk: ${activeDepartmentInfo.name}. Review incoming citizen reports, set priority, and post updates.`
        : 'Review citizen complaints across government departments, assign priority, and track progress until resolved.',
    },
    queue: {
      kicker: 'Authority Portal  /  Incoming Complaints',
      title: 'Incoming Complaints',
      subtitle:
        'Search, filter, and open complaints submitted to your department.',
    },
    map: {
      kicker: 'Authority Portal  /  Map View',
      title: 'Complaints Map View',
      subtitle:
        'See exact pinned locations on the map color-coded by status and priority.',
    },
    departments: {
      kicker: 'Authority Portal  /  Government Departments',
      title: 'Government Departments',
      subtitle:
        'Each authority department handles its own type of civic problem using a separate Officer ID.',
    },
    detail: {
      kicker: 'Authority Portal  /  Complaint Review',
      title: detail?.complaint.title ?? 'Complaint Review',
      subtitle:
        'Check full report details, update status, set priority, or transfer to the right department.',
    },
    profile: {
      kicker: 'Authority Portal  /  Profile',
      title: 'Officer Profile',
      subtitle:
        'Your unique Officer ID account details, department scope, and alert preferences.',
    },
  };

  const currentMeta = headerMeta[activePage];
  const sidebarActiveId =
    activePage === 'profile'
      ? undefined
      : activePage === 'detail'
        ? 'queue'
        : activePage;

  return (
    <SectionShell
      user={user}
      sectionTitle={currentMeta.kicker}
      roleTag={
        activeDepartmentInfo ? activeDepartmentInfo.shortName : 'Authority'
      }
      heading={currentMeta.title}
      subtitle={currentMeta.subtitle}
      onLogout={onLogout}
      navItems={SIDEBAR_NAV}
      activeNavId={sidebarActiveId}
      onSelectNav={(_id, path) => onNavigate(path)}
      showProfileButton
      isProfileActive={activePage === 'profile'}
      onOpenProfile={() => goTo(AUTHORITY_PATHS.profile)}
    >
      {overviewError && (
        <div className="alert-box" role="alert" style={{ marginBottom: 22 }}>
          {overviewError}
        </div>
      )}

      {/* Department desk selector bar (locked once bound in DB to a specific officer ID) */}
      {activePage !== 'profile' &&
        activePage !== 'detail' &&
        departments.length > 0 && (
          <div className="authority-dept-bar">
            <div className="authority-dept-bar__copy">
              <span className="authority-dept-bar__label">
                {boundDepartment ? 'Assigned Department' : 'Active Authority Desk'}
              </span>
              <strong className="authority-dept-bar__name">
                {boundDepartment
                  ? boundDepartment.name
                  : activeDepartmentInfo
                    ? activeDepartmentInfo.name
                    : 'All Government Departments'}
              </strong>
            </div>

            {!boundDepartment && (
              <div className="authority-dept-bar__control">
                <label htmlFor="auth-dept-select" className="form-hint">
                  Filter by desk:
                </label>
                <select
                  id="auth-dept-select"
                  className="form-input form-select-compact"
                  value={selectedDeptId}
                  onChange={(e) => {
                    setSelectedDeptId(e.target.value);
                    setQueuePage(1);
                  }}
                >
                  <option value="all">All Departments</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.shortName}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

      {/* PAGE: /authority/overview */}
      {activePage === 'overview' && (
        <div className="overview-stack">
          <section className="formal-section" aria-labelledby="auth-stats-h">
            <div className="formal-section__head">
              <h2 id="auth-stats-h" className="formal-section__title">
                Department Workload Summary
              </h2>
              <button
                type="button"
                className="btn-link"
                onClick={() => goTo(AUTHORITY_PATHS.queue)}
              >
                Open complaints queue →
              </button>
            </div>

            <div className="stat-grid">
              <article className="stat-card">
                <span className="stat-card__label">Waiting Review</span>
                <strong className="stat-card__value">
                  {overview?.counts
                    ? overview.counts.submitted + overview.counts.under_review
                    : '—'}
                </strong>
                <span className="stat-card__meta">
                  New or being checked by staff
                </span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Assigned &amp; Active</span>
                <strong className="stat-card__value">
                  {overview?.counts
                    ? overview.counts.assigned + overview.counts.in_progress
                    : '—'}
                </strong>
                <span className="stat-card__meta">
                  Field work underway
                </span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">High Priority</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.high_priority : '—'}
                </strong>
                <span className="stat-card__meta">
                  Unresolved urgent issues
                </span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Resolved</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.resolved : '—'}
                </strong>
                <span className="stat-card__meta">
                  Completed and closed reports
                </span>
              </article>
            </div>
          </section>

          <section className="formal-section" aria-labelledby="auth-tools-h">
            <div className="formal-section__head">
              <h2 id="auth-tools-h" className="formal-section__title">
                Officer Actions
              </h2>
            </div>

            <div className="service-grid">
              <article className="service-card">
                <div className="service-card__icon-row">
                  <ReportsListSvg size={64} />
                </div>
                <div className="service-card__top">
                  <span className="service-card__num">01</span>
                  <h3 className="service-card__title">Incoming Complaints</h3>
                </div>
                <p className="service-card__desc">
                  View submitted reports, filter by urgency or status, update
                  progress notes, or transfer misrouted complaints.
                </p>
                <div className="service-card__foot">
                  <button
                    type="button"
                    className="btn-action btn-action--primary"
                    onClick={() => goTo(AUTHORITY_PATHS.queue)}
                  >
                    Open Queue
                  </button>
                </div>
              </article>

              <article className="service-card">
                <div className="service-card__icon-row">
                  <NearbyMapSvg size={64} />
                </div>
                <div className="service-card__top">
                  <span className="service-card__num">02</span>
                  <h3 className="service-card__title">Map View</h3>
                </div>
                <p className="service-card__desc">
                  Inspect exact map pins for potholes, transformer blasts, water
                  leaks, and blocked drains across your city.
                </p>
                <div className="service-card__foot">
                  <button
                    type="button"
                    className="btn-action btn-action--secondary"
                    onClick={() => goTo(AUTHORITY_PATHS.map)}
                  >
                    Open Map
                  </button>
                </div>
              </article>

              <article className="service-card">
                <div className="service-card__icon-row">
                  <AuthorityDeskSvg size={64} />
                </div>
                <div className="service-card__top">
                  <span className="service-card__num">03</span>
                  <h3 className="service-card__title">Government Departments</h3>
                </div>
                <p className="service-card__desc">
                  See how Municipal Corporation, Electricity, Water Supply, and
                  Drainage desks each operate with separate Officer IDs.
                </p>
                <div className="service-card__foot">
                  <button
                    type="button"
                    className="btn-action btn-action--secondary"
                    onClick={() => goTo(AUTHORITY_PATHS.departments)}
                  >
                    View Desks
                  </button>
                </div>
              </article>
            </div>
          </section>
        </div>
      )}

      {/* SUB-PAGE: /authority/overview/queue */}
      {activePage === 'queue' && (
        <section className="formal-panel" aria-label="Incoming complaints queue">
          <div className="formal-panel__toolbar">
            <div>
              <h2 className="formal-section__title">Complaints Queue</h2>
              <p className="form-hint">
                {queueSchemaReady
                  ? `${queueTotal} matching report${queueTotal === 1 ? '' : 's'}.`
                  : 'Real complaints will load here once report saving is connected.'}
              </p>
            </div>

            <div className="toolbar-controls">
              <SearchExpand
                value={searchQuery}
                onChange={(val) => {
                  setSearchQuery(val);
                  setQueuePage(1);
                }}
                placeholder="Search title or area..."
              />
              <select
                className="form-input form-select-compact"
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setQueuePage(1);
                }}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                className="form-input form-select-compact"
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setQueuePage(1);
                }}
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {queueError && (
            <div className="alert-box" role="alert">
              {queueError}
            </div>
          )}

          {queueLoading ? (
            <p className="form-hint">Loading incoming complaints...</p>
          ) : queueSchemaReady === false ? (
            <div className="empty-state">
              <ReportsListSvg size={76} />
              <strong>No complaints connected yet</strong>
              <p>
                Once citizen reports are saved in the database, every report for{' '}
                {activeDepartmentInfo
                  ? activeDepartmentInfo.name
                  : 'your department'}{' '}
                will appear in this table for review and updates.
              </p>
            </div>
          ) : queueItems.length === 0 ? (
            <div className="empty-state">
              <ReportsListSvg size={76} />
              <strong>No matching complaints</strong>
              <p>Try clearing the search box or switching status/priority.</p>
            </div>
          ) : (
            <>
              <div className="authority-table-wrap">
                <table className="authority-table">
                  <thead>
                    <tr>
                      <th>Issue</th>
                      <th>Department</th>
                      <th>Location</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Reported</th>
                      <th aria-label="Action" />
                    </tr>
                  </thead>
                  <tbody>
                    {queueItems.map((item) => {
                      const dept = departmentForCategory(item.category);
                      return (
                        <tr key={item.id}>
                          <td>
                            <strong className="authority-table__title">
                              {item.title}
                            </strong>
                            <span className="authority-table__sub">
                              {formatCategory(item.category)}
                            </span>
                          </td>
                          <td>{dept?.shortName ?? 'General Desk'}</td>
                          <td>
                            <span className="authority-table__addr">
                              {item.formattedAddress ??
                                (item.latitude !== null &&
                                item.longitude !== null
                                  ? `${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)}`
                                  : 'Not set')}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`priority-badge priority-badge--${item.priority ?? 'normal'}`}
                            >
                              {formatPriorityLabel(item.priority)}
                            </span>
                          </td>
                          <td>
                            <span className="status-badge">
                              {formatStatusLabel(item.status)}
                            </span>
                          </td>
                          <td>
                            {new Date(item.createdAt).toLocaleDateString(
                              undefined,
                              { dateStyle: 'medium' },
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn-action btn-action--secondary btn-action--compact"
                              onClick={() => openComplaint(item.id)}
                            >
                              Review
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {queueTotalPages > 1 && (
                <div className="authority-pagination">
                  <button
                    type="button"
                    className="btn-action btn-action--secondary btn-action--compact"
                    disabled={queuePage <= 1}
                    onClick={() => setQueuePage((p) => Math.max(1, p - 1))}
                  >
                    ← Previous
                  </button>
                  <span className="form-hint">
                    Page {queuePage} of {queueTotalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-action btn-action--secondary btn-action--compact"
                    disabled={queuePage >= queueTotalPages}
                    onClick={() =>
                      setQueuePage((p) => Math.min(queueTotalPages, p + 1))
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

      {/* SUB-PAGE: /authority/overview/map */}
      {activePage === 'map' && (
        <section className="formal-panel" aria-label="Complaints map view">
          <div className="formal-section__head">
            <h2 className="formal-section__title">Live Location Pins</h2>
            <span className="formal-section__tag">
              {mapSchemaReady ? `${mapPins.length} pins` : 'Ready for live data'}
            </span>
          </div>

          {mapError && (
            <div className="alert-box" role="alert">
              {mapError}
            </div>
          )}

          {mapLoading ? (
            <p className="form-hint">Loading map pins...</p>
          ) : (
            <AuthorityMapView
              pins={mapPins}
              onOpenComplaint={openComplaint}
              formatCategory={formatCategory}
              formatStatus={formatStatusLabel}
            />
          )}

          {mapSchemaReady === false && (
            <p className="form-hint">
              The map is ready. As soon as complaint saving is connected, every
              citizen-pinned issue for your department will appear automatically.
            </p>
          )}
        </section>
      )}

      {/* SUB-PAGE: /authority/overview/departments */}
      {activePage === 'departments' && (
        <section className="formal-section" aria-label="Government departments">
          <div className="formal-section__head">
            <h2 className="formal-section__title">
              Separate Authority Desks
            </h2>
            <span className="formal-section__tag">
              Unique Officer ID per department
            </span>
          </div>

          <div className="dept-grid">
            {departments.map((dept) => {
              const isAssigned = boundDepartment?.id === dept.id;
              const isActive = selectedDeptId === dept.id;
              return (
                <article
                  key={dept.id}
                  className={`dept-card${isAssigned ? ' is-assigned' : isActive ? ' is-selected' : ''}`}
                >
                  <div className="dept-card__top">
                    <span className="dept-card__group">
                      {dept.authorityGroup}
                    </span>
                    {isAssigned && (
                      <span className="dept-card__badge">Your Desk</span>
                    )}
                  </div>
                  <h3 className="dept-card__title">{dept.name}</h3>
                  <p className="dept-card__desc">{dept.description}</p>
                  <div className="dept-card__chips">
                    {dept.examples.map((ex) => (
                      <span key={ex} className="dept-chip">
                        {ex}
                      </span>
                    ))}
                  </div>
                  <div className="dept-card__foot">
                    <span className="form-hint">
                      Code: <code>{dept.id}</code>
                    </span>
                    {!boundDepartment && (
                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => {
                          setSelectedDeptId(dept.id);
                          goTo(AUTHORITY_PATHS.queue);
                        }}
                      >
                        View queue →
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* SUB-PAGE: /authority/overview/complaints/:id */}
      {activePage === 'detail' && (
        <section className="formal-panel" aria-label="Complaint review details">
          <div className="authority-detail-top">
            <button
              type="button"
              className="btn-link"
              onClick={() => goTo(AUTHORITY_PATHS.queue)}
            >
              ← Back to Incoming Complaints
            </button>
          </div>

          {detailError && (
            <div className="alert-box" role="alert">
              {detailError}
            </div>
          )}

          {detailLoading ? (
            <p className="form-hint">Loading complaint details...</p>
          ) : detail ? (
            <div className="authority-detail-grid">
              <div className="authority-detail-main">
                <div className="authority-detail-badges">
                  <span className="status-badge">
                    {formatStatusLabel(detail.complaint.status)}
                  </span>
                  <span
                    className={`priority-badge priority-badge--${detail.complaint.priority ?? 'normal'}`}
                  >
                    {formatPriorityLabel(detail.complaint.priority)} Priority
                  </span>
                  <span className="location-meta-pill">
                    {formatCategory(detail.complaint.category)}
                  </span>
                </div>

                <h2 className="formal-section__title">
                  {detail.complaint.title}
                </h2>
                <p className="authority-detail-desc">
                  {detail.complaint.description}
                </p>

                <div className="detail-meta-grid">
                  <div>
                    <span className="detail-label">Location</span>
                    <strong className="detail-value">
                      {detail.complaint.formattedAddress ??
                        'Address not provided'}
                    </strong>
                    {detail.complaint.latitude !== null &&
                      detail.complaint.longitude !== null && (
                        <span className="form-hint">
                          {detail.complaint.latitude.toFixed(6)},{' '}
                          {detail.complaint.longitude.toFixed(6)}
                        </span>
                      )}
                  </div>
                  <div>
                    <span className="detail-label">Reported On</span>
                    <strong className="detail-value">
                      {new Date(detail.complaint.createdAt).toLocaleString(
                        undefined,
                        { dateStyle: 'medium', timeStyle: 'short' },
                      )}
                    </strong>
                  </div>
                </div>

                <div className="authority-timeline">
                  <h3 className="authority-timeline__title">Update History</h3>
                  {detail.updates.length === 0 ? (
                    <p className="form-hint">
                      No status updates recorded yet.
                    </p>
                  ) : (
                    <ul className="timeline-list">
                      {detail.updates.map((upd) => (
                        <li key={upd.id} className="timeline-item">
                          <div className="timeline-item__head">
                            <strong>{formatStatusLabel(upd.status)}</strong>
                            <span className="form-hint">
                              {upd.updatedByName ?? 'Officer'} ·{' '}
                              {new Date(upd.createdAt).toLocaleString(
                                undefined,
                                { dateStyle: 'medium', timeStyle: 'short' },
                              )}
                            </span>
                          </div>
                          {upd.note && <p>{upd.note}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <aside className="authority-detail-side">
                {actionSuccess && (
                  <div className="success-box" role="status">
                    {actionSuccess}
                  </div>
                )}
                {actionError && (
                  <p className="form-warning" role="alert">
                    {actionError}
                  </p>
                )}

                <form
                  className="authority-action-card"
                  onSubmit={handleStatusSave}
                >
                  <h3>Update Progress</h3>
                  <div className="form-row">
                    <label className="form-label" htmlFor="auth-status-select">
                      Status
                    </label>
                    <select
                      id="auth-status-select"
                      className="form-input"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                    >
                      {UPDATE_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-row">
                    <label className="form-label" htmlFor="auth-status-note">
                      Progress Note (Visible to Citizen)
                    </label>
                    <textarea
                      id="auth-status-note"
                      className="form-input form-textarea"
                      rows={3}
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="e.g., Team inspected the transformer and scheduled replacement today."
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn-action btn-action--primary"
                    disabled={actionBusy}
                  >
                    {actionBusy ? 'Saving...' : 'Save Status Update'}
                  </button>
                </form>

                <form
                  className="authority-action-card"
                  onSubmit={handleAssignSave}
                >
                  <h3>Priority &amp; Department</h3>
                  <div className="form-row">
                    <label className="form-label" htmlFor="auth-prio-select">
                      Priority
                    </label>
                    <select
                      id="auth-prio-select"
                      className="form-input"
                      value={nextPriority}
                      onChange={(e) => setNextPriority(e.target.value)}
                    >
                      <option value="high">High Priority</option>
                      <option value="normal">Normal</option>
                      <option value="low">Low</option>
                    </select>
                  </div>

                  <div className="form-row">
                    <label className="form-label" htmlFor="auth-transfer-select">
                      Responsible Department
                    </label>
                    <select
                      id="auth-transfer-select"
                      className="form-input"
                      value={transferDeptId}
                      onChange={(e) => setTransferDeptId(e.target.value)}
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="btn-action btn-action--secondary"
                    disabled={actionBusy}
                  >
                    Update Priority / Transfer
                  </button>
                </form>
              </aside>
            </div>
          ) : null}
        </section>
      )}

      {/* PAGE: /authority/profile */}
      {activePage === 'profile' && (
        <div className="profile-stack">
          <section className="formal-panel" aria-label="Officer account details">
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
                <span className="section-role-tag">
                  {boundDepartment
                    ? boundDepartment.name
                    : 'Authority Officer Account'}
                </span>
              </div>

              <div className="profile-header__art">
                <ProfileCardSvg size={118} />
              </div>
            </div>

            <div className="profile-detail-list">
              <div className="profile-detail-row">
                <span className="profile-detail-label">Officer Name</span>
                <strong className="profile-detail-value">{user.name}</strong>
              </div>
              <div className="profile-detail-row">
                <span className="profile-detail-label">Official Login ID</span>
                <strong className="profile-detail-value">{user.email}</strong>
              </div>
              <div className="profile-detail-row">
                <span className="profile-detail-label">Account Type</span>
                <strong className="profile-detail-value">
                  Authority Officer
                </strong>
              </div>
              <div className="profile-detail-row">
                <span className="profile-detail-label">
                  Assigned Department
                </span>
                <strong className="profile-detail-value">
                  {boundDepartment
                    ? boundDepartment.name
                    : 'Not linked to a single department yet'}
                </strong>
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

          <section className="formal-panel" aria-label="Officer alerts">
            <div className="formal-section__head">
              <h2 className="formal-section__title">Alert Preferences</h2>
              <span className="formal-section__tag">Preview</span>
            </div>

            <div className="profile-pref-list">
              <div className="profile-pref-row">
                <div>
                  <strong className="profile-pref-title">
                    New Department Reports
                  </strong>
                  <p className="form-hint">
                    Get notified when a citizen submits a new issue for your
                    department.
                  </p>
                </div>
                <ToggleSquash
                  checked={notifyNew}
                  onChange={setNotifyNew}
                  label="New Department Reports"
                />
              </div>

              <div className="profile-pref-row">
                <div>
                  <strong className="profile-pref-title">
                    High Priority Alerts
                  </strong>
                  <p className="form-hint">
                    Highlight urgent safety issues such as transformer blasts or
                    open manholes.
                  </p>
                </div>
                <ToggleSquash
                  checked={notifyUrgent}
                  onChange={setNotifyUrgent}
                  label="High Priority Alerts"
                />
              </div>
            </div>
          </section>

          <section className="formal-panel" aria-label="Summary shortcut">
            <div className="profile-summary-row">
              <SummaryChartSvg size={58} />
              <div>
                <h3 className="authority-timeline__title">
                  Need to review pending cases?
                </h3>
                <p className="form-hint">
                  Go back to your department queue to filter, update status, or
                  transfer reports to another government desk.
                </p>
              </div>
              <button
                type="button"
                className="btn-action btn-action--primary"
                onClick={() => goTo(AUTHORITY_PATHS.queue)}
              >
                Go to Queue
              </button>
            </div>
          </section>
        </div>
      )}
    </SectionShell>
  );
}
