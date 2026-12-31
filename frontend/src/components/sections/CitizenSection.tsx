import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ApiRequestError,
  fetchCitizenCategories,
  fetchCitizenComplaints,
  fetchCitizenComplaintUpdates,
  fetchCitizenOverview,
  fetchNearbyComplaints,
  searchAddressPlaces,
  submitCitizenComplaint,
  suggestCitizenCategory,
} from '../../services/authApi';
import type {
  CategorySuggestion,
  AuthorityPhoto,
  CitizenOverview,
  ComplaintCategory,
  ComplaintSummary,
  GeocodePlace,
  NearbyComplaint,
  User,
} from '../../types/auth';
import {
  NearbyMapSvg,
  ProfileCardSvg,
  ReportSpotSvg,
  ReportsListSvg,
  SummaryChartSvg,
} from '../CivicIllustrations';
import {
  ComplaintLocationPicker,
  type SelectedLocationValue,
} from '../ComplaintLocationPicker';
import { SearchExpand, ToggleSquash } from '../ui';
import { SectionShell, type SidebarNavItem } from './SectionShell';

const EMPTY_LOCATION: SelectedLocationValue = {
  latitude: null,
  longitude: null,
  formattedAddress: '',
  placeId: null,
  source: 'map_pin',
  accuracyMeters: null,
  confirmed: false,
};

interface CitizenSectionProps {
  user: User;
  pathname: string;
  onNavigate: (path: string) => void;
  onLogout: () => Promise<void>;
}

export type CitizenPage =
  | 'overview'
  | 'status-summary'
  | 'report'
  | 'my-reports'
  | 'nearby'
  | 'profile';

export const CITIZEN_PATHS: Record<CitizenPage, string> = {
  overview: '/citizen/overview',
  'status-summary': '/citizen/overview/status-summary',
  report: '/citizen/overview/report',
  'my-reports': '/citizen/overview/my-reports',
  nearby: '/citizen/overview/nearby',
  profile: '/citizen/profile',
};

function resolveCitizenPage(pathname: string): CitizenPage {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/citizen/overview/status-summary') return 'status-summary';
  if (clean === '/citizen/overview/report') return 'report';
  if (clean === '/citizen/overview/my-reports') return 'my-reports';
  if (clean === '/citizen/overview/nearby') return 'nearby';
  if (clean === '/citizen/profile') return 'profile';
  return 'overview';
}

// Nested sidebar hierarchy: Overview holds its 4 dedicated sub-route pages.
// Profile is intentionally excluded here and accessed via the top-right Profile button.
const SIDEBAR_NAV: SidebarNavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    path: CITIZEN_PATHS.overview,
    children: [
      {
        id: 'status-summary',
        label: 'Complaint Status Summary',
        path: CITIZEN_PATHS['status-summary'],
      },
      {
        id: 'report',
        label: 'Report a Civic Issue',
        path: CITIZEN_PATHS.report,
      },
      {
        id: 'my-reports',
        label: 'My Reports',
        path: CITIZEN_PATHS['my-reports'],
      },
      {
        id: 'nearby',
        label: 'Nearby Public Issues',
        path: CITIZEN_PATHS.nearby,
      },
    ],
  },
];

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
];

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Full-screen Citizen Portal with proper nested sub-routes under /citizen/overview/*
 * and a sticky, non-scrolling left navigation bar. Zero hardcoded complaints.
 */
export function CitizenSection({
  user,
  pathname,
  onNavigate,
  onLogout,
}: CitizenSectionProps) {
  const activePage = resolveCitizenPage(pathname);

  const [overview, setOverview] = useState<CitizenOverview | null>(null);
  const [categories, setCategories] = useState<ComplaintCategory[]>([]);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // My Reports state
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [reports, setReports] = useState<ComplaintSummary[]>([]);
  const [reportsSchemaReady, setReportsSchemaReady] = useState<boolean | null>(
    null,
  );
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [updatesCache, setUpdatesCache] = useState<
    Record<
      string,
      {
        loading: boolean;
        updates: Array<{
          id: string;
          status: string;
          note: string | null;
          updatedByName: string | null;
          createdAt: string;
        }>;
        photos: AuthorityPhoto[];
      }
    >
  >({});

  const toggleReportUpdates = async (reportId: string) => {
    if (expandedReportId === reportId) {
      setExpandedReportId(null);
      return;
    }
    setExpandedReportId(reportId);
    setUpdatesCache((prev) => ({
      ...prev,
      [reportId]: {
        loading: true,
        updates: prev[reportId]?.updates ?? [],
        photos: prev[reportId]?.photos ?? [],
      },
    }));
    try {
      const data = await fetchCitizenComplaintUpdates(reportId);
      setUpdatesCache((prev) => ({
        ...prev,
        [reportId]: {
          loading: false,
          updates: data.updates,
          photos: data.photos,
        },
      }));
    } catch {
      setUpdatesCache((prev) => ({
        ...prev,
        [reportId]: { loading: false, updates: [], photos: [] },
      }));
    }
  };

  // Nearby Issues state
  const [nearbyPlaceQuery, setNearbyPlaceQuery] = useState('');
  const [nearbyPlaces, setNearbyPlaces] = useState<GeocodePlace[]>([]);
  const [nearbyPlaceSearching, setNearbyPlaceSearching] = useState(false);
  const [nearbyGeoLoading, setNearbyGeoLoading] = useState(false);
  const [nearbyGeoMessage, setNearbyGeoMessage] = useState<string | null>(null);
  const [nearbyLat, setNearbyLat] = useState('');
  const [nearbyLng, setNearbyLng] = useState('');
  const [nearbyRadius, setNearbyRadius] = useState('2000');
  const [nearbyItems, setNearbyItems] = useState<NearbyComplaint[]>([]);
  const [nearbySchemaReady, setNearbySchemaReady] = useState<boolean | null>(
    null,
  );
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [nearbySearched, setNearbySearched] = useState(false);

  // Report an Issue form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [categoryManual, setCategoryManual] = useState(false);
  const [categorySuggestion, setCategorySuggestion] =
    useState<CategorySuggestion | null>(null);
  const suggestSeqRef = useRef(0);
  const [location, setLocation] =
    useState<SelectedLocationValue>(EMPTY_LOCATION);
  const [selectedPhotos, setSelectedPhotos] = useState<
    Array<{ id: string; file: File; previewUrl: string }>
  >([]);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const selectedPhotosRef = useRef<
    Array<{ id: string; file: File; previewUrl: string }>
  >([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  // Local preference preview inside Profile (uses ToggleSquash)
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyStatus, setNotifyStatus] = useState(true);

  const goTo = (page: CitizenPage) => {
    onNavigate(CITIZEN_PATHS[page]);
  };

  useEffect(() => {
    let active = true;
    Promise.all([fetchCitizenOverview(), fetchCitizenCategories()])
      .then(([ov, cats]) => {
        if (!active) return;
        setOverview(ov);
        setCategories(cats);
        if (cats[0]) setCategory((prev) => prev || cats[0]!.id);
      })
      .catch((err: Error) => {
        if (active) setOverviewError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (activePage !== 'my-reports') return;
    let active = true;
    setReportsLoading(true);
    setReportsError(null);

    fetchCitizenComplaints({ status: statusFilter, page: 1, limit: 20 })
      .then((res) => {
        if (!active) return;
        setReportsSchemaReady(res.schemaReady);
        setReports(res.items);
      })
      .catch((err: Error) => {
        if (active) setReportsError(err.message);
      })
      .finally(() => {
        if (active) setReportsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activePage, statusFilter]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.formattedAddress ?? '').toLowerCase().includes(q),
    );
  }, [reports, searchQuery]);

  // Debounced smart category suggestion as citizen types title/description
  useEffect(() => {
    if (activePage !== 'report') return;
    const combinedLen = title.trim().length + description.trim().length;
    if (combinedLen < 6) {
      setCategorySuggestion(null);
      return;
    }

    const reqId = ++suggestSeqRef.current;
    const timer = window.setTimeout(() => {
      suggestCitizenCategory({ title, description })
        .then((suggestion) => {
          if (suggestSeqRef.current !== reqId) return;
          setCategorySuggestion(suggestion);
          if (
            !categoryManual &&
            suggestion.category &&
            suggestion.category !== 'other' &&
            categories.some((c) => c.id === suggestion.category)
          ) {
            setCategory(suggestion.category);
          }
        })
        .catch(() => {
          if (suggestSeqRef.current === reqId) setCategorySuggestion(null);
        });
    }, 450);

    return () => {
      window.clearTimeout(timer);
    };
  }, [activePage, title, description, categoryManual, categories]);

  const handleUseNearbyLocation = () => {
    if (!navigator.geolocation) {
      setNearbyGeoMessage('Location access is not supported in this browser.');
      return;
    }
    setNearbyGeoLoading(true);
    setNearbyGeoMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNearbyLat(pos.coords.latitude.toFixed(6));
        setNearbyLng(pos.coords.longitude.toFixed(6));
        setNearbyGeoMessage(null);
        setNearbyGeoLoading(false);
      },
      (err) => {
        setNearbyGeoLoading(false);
        setNearbyGeoMessage(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. You can search a place name or enter coordinates instead.'
            : 'Unable to fetch your current location. Try searching a place name instead.',
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const handleNearbyPlaceLookup = async () => {
    const q = nearbyPlaceQuery.trim();
    if (q.length < 2) {
      setNearbyGeoMessage(
        'Type at least 2 characters of a street, area, or landmark.',
      );
      setNearbyPlaces([]);
      return;
    }
    setNearbyPlaceSearching(true);
    setNearbyGeoMessage(null);
    try {
      const places = await searchAddressPlaces(q);
      setNearbyPlaces(places);
      if (places.length === 0) {
        setNearbyGeoMessage(
          'No matching places found. Try a nearby area name.',
        );
      }
    } catch {
      setNearbyGeoMessage(
        'Place search is unavailable right now. Enter coordinates instead.',
      );
    } finally {
      setNearbyPlaceSearching(false);
    }
  };

  const handleSelectNearbyPlace = (place: GeocodePlace) => {
    setNearbyLat(place.latitude.toFixed(6));
    setNearbyLng(place.longitude.toFixed(6));
    setNearbyPlaceQuery(place.displayName);
    setNearbyPlaces([]);
    setNearbyGeoMessage(null);
  };

  // Keep ref in sync and clean up object URLs on unmount to prevent memory leaks.
  useEffect(() => {
    selectedPhotosRef.current = selectedPhotos;
  }, [selectedPhotos]);

  useEffect(() => {
    return () => {
      selectedPhotosRef.current.forEach((p) =>
        URL.revokeObjectURL(p.previewUrl),
      );
    };
  }, []);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    // Reset input value so removing and re-picking the same file works cleanly.
    e.target.value = '';
    if (incoming.length === 0) return;

    const valid = incoming.filter(
      (f) => f.type.startsWith('image/') && f.size <= 5 * 1024 * 1024,
    );
    const rejectedCount = incoming.length - valid.length;

    setSelectedPhotos((prev) => {
      const remainingSlots = Math.max(0, 4 - prev.length);
      const accepted = valid.slice(0, remainingSlots).map((file) => ({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));

      if (valid.length > remainingSlots) {
        setPhotoMessage('You can attach up to 4 photos total.');
      } else if (rejectedCount > 0) {
        setPhotoMessage('Only image files up to 5 MB each can be added.');
      } else {
        setPhotoMessage(null);
      }

      return [...prev, ...accepted];
    });
  };

  const handleRemovePhoto = (photoId: string) => {
    setSelectedPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== photoId);
    });
    setPhotoMessage(null);
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const clearAllPhotos = () => {
    setSelectedPhotos((prev) => {
      prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return [];
    });
    setPhotoMessage(null);
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const handleResetForm = () => {
    setTitle('');
    setDescription('');
    setCategory(categories[0]?.id ?? '');
    setCategoryManual(false);
    setCategorySuggestion(null);
    setLocation(EMPTY_LOCATION);
    clearAllPhotos();
    setFieldErrors({});
    setFormError(null);
    setSubmitSuccess(null);
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setFieldErrors({});
    setFormError(null);
    setSubmitSuccess(null);

    if (location.latitude === null || location.longitude === null) {
      setFieldErrors({
        'location.latitude':
          'Click on the map, search an address, or use your location first.',
      });
      setFormError('Please mark where the problem is located on the map.');
      return;
    }

    setSubmitting(true);

    try {
      const created = await submitCitizenComplaint({
        title,
        description,
        category,
        location: {
          latitude: location.latitude,
          longitude: location.longitude,
          formattedAddress: location.formattedAddress.trim() || null,
          placeId: location.placeId,
          source: location.source,
          accuracyMeters: location.accuracyMeters,
          confirmed: location.confirmed,
        },
      });

      setSubmitSuccess(
        `Complaint "${created.title}" submitted (status: ${formatStatusLabel(created.status)}).`,
      );
      setTitle('');
      setDescription('');
      setCategoryManual(false);
      setCategorySuggestion(null);
      setLocation(EMPTY_LOCATION);
      clearAllPhotos();

      fetchCitizenOverview()
        .then(setOverview)
        .catch(() => undefined);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormError(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setFormError('Could not submit complaint. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleNearbySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setNearbyLoading(true);
    setNearbyError(null);
    setNearbySearched(true);
    try {
      const res = await fetchNearbyComplaints({
        lat: Number(nearbyLat),
        lng: Number(nearbyLng),
        radius: Number(nearbyRadius),
      });
      setNearbySchemaReady(res.schemaReady);
      setNearbyItems(res.items);
    } catch (err) {
      setNearbyError((err as Error).message);
    } finally {
      setNearbyLoading(false);
    }
  };

  const categoryLabel = (id: string) =>
    categories.find((c) => c.id === id)?.label ?? id;

  const formattedLastLogin = new Date(user.lastLoginAt).toLocaleString(
    undefined,
    { dateStyle: 'medium', timeStyle: 'short' },
  );

  const formattedCreated = new Date(user.createdAt).toLocaleDateString(
    undefined,
    { dateStyle: 'long' },
  );

  const headerMeta: Record<
    CitizenPage,
    { kicker: string; title: string; subtitle: string }
  > = {
    overview: {
      kicker: 'Citizen Portal  /  Home',
      title: overview?.message ?? `Welcome, ${user.name}.`,
      subtitle:
        'Report a local problem, check updates on your complaints, or see issues already reported near you.',
    },
    'status-summary': {
      kicker: 'Citizen Portal  /  Status Summary',
      title: 'Complaint Status Summary',
      subtitle:
        'See how many of your reported issues are waiting, being worked on, or already fixed.',
    },
    report: {
      kicker: 'Citizen Portal  /  Report an Issue',
      title: 'Report a Civic Issue',
      subtitle:
        'Tell us what happened and share the exact spot so the local team can find and fix it.',
    },
    'my-reports': {
      kicker: 'Citizen Portal  /  My Reports',
      title: 'My Reports',
      subtitle:
        'View all the problems you have reported and check their latest progress.',
    },
    nearby: {
      kicker: 'Citizen Portal  /  Nearby Issues',
      title: 'Nearby Public Issues',
      subtitle:
        'Check if someone has already reported the same problem near your location.',
    },
    profile: {
      kicker: 'Citizen Portal  /  Profile',
      title: 'Your Profile',
      subtitle: 'Your Google account details and notification preferences.',
    },
  };

  const currentMeta = headerMeta[activePage];

  return (
    <SectionShell
      user={user}
      sectionTitle={currentMeta.kicker}
      roleTag="Citizen"
      heading={currentMeta.title}
      subtitle={currentMeta.subtitle}
      onLogout={onLogout}
      navItems={SIDEBAR_NAV}
      activeNavId={activePage === 'profile' ? undefined : activePage}
      onSelectNav={(_id, path) => onNavigate(path)}
      showProfileButton
      isProfileActive={activePage === 'profile'}
      onOpenProfile={() => goTo('profile')}
      onQuickReport={() => goTo('report')}
    >
      {overviewError && (
        <div className="alert-box" role="alert" style={{ marginBottom: 22 }}>
          {overviewError}
        </div>
      )}

      {/* PAGE: /citizen/overview */}
      {activePage === 'overview' && (
        <div className="overview-stack">
          <section
            className="formal-section"
            aria-labelledby="ov-stats-heading"
          >
            <div className="formal-section__head">
              <h2 id="ov-stats-heading" className="formal-section__title">
                Complaint Status Summary
              </h2>
              <button
                type="button"
                className="btn-link"
                onClick={() => goTo('status-summary')}
              >
                See all details →
              </button>
            </div>

            <div className="stat-grid">
              <article className="stat-card">
                <span className="stat-card__label">Total Reported</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.total : '—'}
                </strong>
                <span className="stat-card__meta">
                  {overview?.schemaReady
                    ? 'All issues you have shared'
                    : 'Not available yet'}
                </span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Being Handled</span>
                <strong className="stat-card__value">
                  {overview?.counts
                    ? overview.counts.assigned + overview.counts.in_progress
                    : '—'}
                </strong>
                <span className="stat-card__meta">
                  {overview?.counts
                    ? `${overview.counts.under_review} waiting for review`
                    : 'Updated as staff respond'}
                </span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Fixed / Closed</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.resolved : '—'}
                </strong>
                <span className="stat-card__meta">
                  Confirmed completed by the team
                </span>
              </article>
            </div>
          </section>

          <section
            className="formal-section"
            aria-labelledby="ov-services-heading"
          >
            <div className="formal-section__head">
              <h2 id="ov-services-heading" className="formal-section__title">
                What You Can Do
              </h2>
              <span className="formal-section__tag">Quick Actions</span>
            </div>

            <div className="service-grid">
              <article className="service-card">
                <div className="service-card__icon-row">
                  <ReportSpotSvg size={64} />
                </div>
                <div className="service-card__top">
                  <span className="service-card__num">01</span>
                  <h3 className="service-card__title">Report a Civic Issue</h3>
                </div>
                <p className="service-card__desc">
                  Share a road, garbage, water, drain, or streetlight problem
                  with a photo and the exact spot on the map.
                </p>
                <div className="service-card__foot">
                  <button
                    type="button"
                    className="btn-action btn-action--primary"
                    onClick={() => goTo('report')}
                  >
                    Report an Issue
                  </button>
                </div>
              </article>

              <article className="service-card">
                <div className="service-card__icon-row">
                  <ReportsListSvg size={64} />
                </div>
                <div className="service-card__top">
                  <span className="service-card__num">02</span>
                  <h3 className="service-card__title">My Reports</h3>
                </div>
                <p className="service-card__desc">
                  Look up the problems you sent in and follow every update until
                  they are fixed.
                </p>
                <div className="service-card__foot">
                  <button
                    type="button"
                    className="btn-action btn-action--secondary"
                    onClick={() => goTo('my-reports')}
                  >
                    View My Reports
                  </button>
                </div>
              </article>

              <article className="service-card">
                <div className="service-card__icon-row">
                  <NearbyMapSvg size={64} />
                </div>
                <div className="service-card__top">
                  <span className="service-card__num">03</span>
                  <h3 className="service-card__title">Nearby Public Issues</h3>
                </div>
                <p className="service-card__desc">
                  See problems already reported around an area before sending a
                  new one.
                </p>
                <div className="service-card__foot">
                  <button
                    type="button"
                    className="btn-action btn-action--secondary"
                    onClick={() => goTo('nearby')}
                  >
                    Search Nearby
                  </button>
                </div>
              </article>
            </div>
          </section>
        </div>
      )}

      {/* SUB-PAGE: /citizen/overview/status-summary */}
      {activePage === 'status-summary' && (
        <div className="overview-stack">
          <section
            className="formal-section"
            aria-label="Full progress summary"
          >
            <div className="formal-section__head">
              <div className="heading-with-spot">
                <SummaryChartSvg size={54} />
                <h2 className="formal-section__title">Progress Summary</h2>
              </div>
              <span className="formal-section__tag">Your Reports</span>
            </div>

            <div className="stat-grid">
              <article className="stat-card">
                <span className="stat-card__label">Total Reported</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.total : '—'}
                </strong>
                <span className="stat-card__meta">All issues sent by you</span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Submitted</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.submitted : '—'}
                </strong>
                <span className="stat-card__meta">Received by BETTERBLOCK</span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Under Review</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.under_review : '—'}
                </strong>
                <span className="stat-card__meta">Being checked by staff</span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Assigned</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.assigned : '—'}
                </strong>
                <span className="stat-card__meta">Sent to the right team</span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">In Progress</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.in_progress : '—'}
                </strong>
                <span className="stat-card__meta">
                  Work is currently underway
                </span>
              </article>

              <article className="stat-card">
                <span className="stat-card__label">Fixed / Closed</span>
                <strong className="stat-card__value">
                  {overview?.counts ? overview.counts.resolved : '—'}
                </strong>
                <span className="stat-card__meta">Marked done by the team</span>
              </article>
            </div>
          </section>

          <div className="summary-actions">
            <button
              type="button"
              className="btn-action btn-action--primary"
              onClick={() => goTo('report')}
            >
              Report a Civic Issue
            </button>
            <button
              type="button"
              className="btn-action btn-action--secondary"
              onClick={() => goTo('my-reports')}
            >
              View My Reports
            </button>
          </div>
        </div>
      )}

      {/* SUB-PAGE: /citizen/overview/report */}
      {activePage === 'report' && (
        <section className="formal-panel" aria-label="Submit a civic complaint">
          {submitSuccess && (
            <div className="success-box" role="status">
              {submitSuccess}
            </div>
          )}

          <form
            className="report-form"
            onSubmit={handleSubmitComplaint}
            noValidate
          >
            <div className="form-section">
              <div className="form-section__head">
                <span className="form-section__num">1</span>
                <div>
                  <h2 className="form-section__title">About the Problem</h2>
                  <p className="form-section__sub">
                    Write a short title and describe what needs to be fixed.
                  </p>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-row">
                  <label className="form-label" htmlFor="cp-title">
                    Issue Title <span className="req-mark">*</span>
                  </label>
                  <input
                    id="cp-title"
                    type="text"
                    className="form-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Damaged road near market entrance"
                    maxLength={140}
                    required
                  />
                  {fieldErrors.title && (
                    <span className="form-error">{fieldErrors.title}</span>
                  )}
                </div>

                <div className="form-row">
                  <label className="form-label" htmlFor="cp-category">
                    Category <span className="req-mark">*</span>
                  </label>
                  <select
                    id="cp-category"
                    className="form-input"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setCategoryManual(true);
                    }}
                    required
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  {categorySuggestion &&
                    categorySuggestion.category !== 'other' &&
                    categorySuggestion.category !== category && (
                      <div className="category-suggestion" role="status">
                        <span className="category-suggestion__text">
                          Suggested: <strong>{categorySuggestion.label}</strong>
                          {categorySuggestion.matchedTerms.length > 0
                            ? ` (from "${categorySuggestion.matchedTerms.slice(0, 3).join('", "')}")`
                            : ''}
                        </span>
                        <button
                          type="button"
                          className="category-suggestion__btn"
                          onClick={() => {
                            setCategory(categorySuggestion.category);
                            setCategoryManual(false);
                          }}
                        >
                          Use this
                        </button>
                      </div>
                    )}
                  {categorySuggestion &&
                    categorySuggestion.category === category &&
                    categorySuggestion.matchedTerms.length > 0 && (
                      <span className="form-hint">
                        Suggested from your words:{' '}
                        {categorySuggestion.matchedTerms.slice(0, 3).join(', ')}
                      </span>
                    )}
                  {fieldErrors.category && (
                    <span className="form-error">{fieldErrors.category}</span>
                  )}
                </div>
              </div>

              <div className="form-row">
                <label className="form-label" htmlFor="cp-description">
                  Written Description <span className="req-mark">*</span>
                </label>
                <textarea
                  id="cp-description"
                  className="form-input form-textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the size, impact, and exact surroundings of the problem so staff can locate and resolve it."
                  rows={4}
                  maxLength={2000}
                  required
                />
                <div className="form-row__meta">
                  {fieldErrors.description ? (
                    <span className="form-error">
                      {fieldErrors.description}
                    </span>
                  ) : (
                    <span className="form-hint">Minimum 10 characters.</span>
                  )}
                  <span className="form-hint">{description.length} / 2000</span>
                </div>
              </div>
            </div>

            <div className="form-section">
              <div className="form-section__head">
                <span className="form-section__num">2</span>
                <div>
                  <h2 className="form-section__title">Add Photos</h2>
                  <p className="form-section__sub">
                    You can attach up to 4 clear photos (5 MB each).
                  </p>
                </div>
              </div>

              <div className="form-row">
                <label className="form-label" htmlFor="cp-photos">
                  Choose Photos (Optional)
                </label>
                <input
                  ref={photoInputRef}
                  id="cp-photos"
                  type="file"
                  accept="image/*"
                  multiple
                  className="form-input form-file-input"
                  onChange={handlePhotoSelect}
                  disabled={selectedPhotos.length >= 4}
                />

                {photoMessage && (
                  <span className="form-error" role="status">
                    {photoMessage}
                  </span>
                )}

                {selectedPhotos.length > 0 ? (
                  <>
                    <div
                      className="photo-preview-grid"
                      aria-label="Selected photos"
                    >
                      {selectedPhotos.map((photo) => (
                        <div key={photo.id} className="photo-preview-card">
                          <img
                            src={photo.previewUrl}
                            alt={photo.file.name}
                            className="photo-preview-img"
                          />
                          <button
                            type="button"
                            className="photo-remove-btn"
                            aria-label={`Remove ${photo.file.name}`}
                            title={`Remove ${photo.file.name}`}
                            onClick={() => handleRemovePhoto(photo.id)}
                          >
                            ×
                          </button>
                          <span
                            className="photo-preview-name"
                            title={photo.file.name}
                          >
                            {photo.file.name}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="form-hint">
                      {selectedPhotos.length} of 4 selected — click the × button
                      on any photo to remove it. Photo saving will turn on soon.
                    </p>
                  </>
                ) : (
                  <p className="form-hint">
                    Phone photos (JPG, PNG, or WebP) are supported.
                  </p>
                )}
              </div>
            </div>

            <div className="form-section">
              <div className="form-section__head">
                <span className="form-section__num">3</span>
                <div>
                  <h2 className="form-section__title">Where Is the Problem?</h2>
                  <p className="form-section__sub">
                    Drop a pin on the map, search an address, or use your
                    current location to mark the exact spot.
                  </p>
                </div>
              </div>

              <ComplaintLocationPicker
                value={location}
                onChange={setLocation}
                fieldErrors={fieldErrors}
              />
            </div>

            <div className="form-footer">
              <button
                type="button"
                className="btn-action btn-action--secondary"
                onClick={handleResetForm}
                disabled={submitting}
              >
                Clear Form
              </button>
              <button
                type="submit"
                className={`btn-action btn-action--primary btn-progress${submitting ? ' is-loading' : ''}`}
                disabled={submitting}
                aria-busy={submitting}
              >
                {submitting && (
                  <span className="btn-spinner" aria-hidden="true" />
                )}
                <span>
                  {submitting ? 'Submitting Complaint...' : 'Submit Complaint'}
                </span>
              </button>
            </div>

            {formError && (
              <p className="form-warning" role="alert">
                {formError}
              </p>
            )}
          </form>
        </section>
      )}

      {/* SUB-PAGE: /citizen/overview/my-reports */}
      {activePage === 'my-reports' && (
        <section className="formal-panel" aria-label="My submitted reports">
          <div className="formal-panel__toolbar">
            <div>
              <h2 className="formal-section__title">Submitted Reports</h2>
              <p className="form-hint">
                Filter by workflow status or search loaded reports.
              </p>
            </div>

            <div className="toolbar-controls">
              <SearchExpand
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search reports..."
              />
              <select
                className="form-input form-select-compact"
                aria-label="Filter reports by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {STATUS_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {reportsError && (
            <div className="alert-box" role="alert">
              {reportsError}
            </div>
          )}

          {reportsLoading ? (
            <p className="form-hint">Loading your reports...</p>
          ) : reportsSchemaReady === false ? (
            <div className="empty-state">
              <ReportsListSvg size={76} />
              <strong>No reports available yet</strong>
              <p>
                Your submitted complaints will appear here once reporting is
                turned on.
              </p>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="empty-state">
              <ReportsListSvg size={76} />
              <strong>No matching complaints</strong>
              <p>No complaints match the current filter or search term yet.</p>
              <button
                type="button"
                className="btn-action btn-action--primary"
                onClick={() => goTo('report')}
              >
                Report an Issue
              </button>
            </div>
          ) : (
            <div className="report-list">
              {filteredReports.map((item) => (
                <article key={item.id} className="report-card">
                  <div className="report-card__top">
                    <strong className="report-card__title">{item.title}</strong>
                    <span className="status-badge">
                      {formatStatusLabel(item.status)}
                    </span>
                  </div>
                  <p className="report-card__desc">{item.description}</p>
                  <div className="report-card__meta">
                    <span>{categoryLabel(item.category)}</span>
                    {item.latitude !== null && item.longitude !== null && (
                      <span>
                        {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                      </span>
                    )}
                    <span>
                      {new Date(item.createdAt).toLocaleDateString(undefined, {
                        dateStyle: 'medium',
                      })}
                    </span>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => void toggleReportUpdates(item.id)}
                    >
                      {expandedReportId === item.id
                        ? 'Hide updates'
                        : 'View officer updates →'}
                    </button>
                  </div>

                  {expandedReportId === item.id && (
                    <div className="citizen-updates-box">
                      {updatesCache[item.id]?.loading ? (
                        <p className="form-hint">Loading updates...</p>
                      ) : (updatesCache[item.id]?.updates.length ?? 0) === 0 &&
                        (updatesCache[item.id]?.photos.length ?? 0) === 0 ? (
                        <p className="form-hint">
                          No officer updates posted yet. Check back after the
                          assigned department reviews your report.
                        </p>
                      ) : (
                        <>
                          {updatesCache[item.id]!.updates.length > 0 && (
                            <ul className="timeline-list">
                              {updatesCache[item.id]!.updates.map((u) => (
                                <li key={u.id} className="timeline-item">
                                  <div className="timeline-item__head">
                                    <strong>
                                      {formatStatusLabel(u.status)}
                                    </strong>
                                    <span className="form-hint">
                                      {u.updatedByName ?? 'Department Officer'}{' '}
                                      ·{' '}
                                      {new Date(u.createdAt).toLocaleString(
                                        undefined,
                                        {
                                          dateStyle: 'medium',
                                          timeStyle: 'short',
                                        },
                                      )}
                                    </span>
                                  </div>
                                  {u.note && <p>{u.note}</p>}
                                </li>
                              ))}
                            </ul>
                          )}
                          {updatesCache[item.id]!.photos.some(
                            (p) => p.kind === 'resolution_proof',
                          ) && (
                            <div className="citizen-proof-block">
                              <span className="detail-label">
                                After-Work Proof Photos
                              </span>
                              <div className="photo-preview-grid">
                                {updatesCache[item.id]!.photos
                                  .filter((p) => p.kind === 'resolution_proof')
                                  .map((p) => (
                                    <a
                                      key={p.id}
                                      href={p.imageUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="photo-preview-card"
                                    >
                                      <img
                                        src={p.imageUrl}
                                        alt="Resolution proof from department"
                                        className="photo-preview-img"
                                      />
                                    </a>
                                  ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SUB-PAGE: /citizen/overview/nearby */}
      {activePage === 'nearby' && (
        <section className="formal-panel" aria-label="Nearby public complaints">
          <div className="formal-section__head">
            <h2 className="formal-section__title">Search Nearby</h2>
            <span className="formal-section__tag">
              Personal details stay private
            </span>
          </div>

          <div className="nearby-place-search">
            <div className="map-search-bar">
              <input
                type="search"
                className="form-input"
                placeholder="Search neighborhood, street, or landmark..."
                value={nearbyPlaceQuery}
                onChange={(e) => setNearbyPlaceQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleNearbyPlaceLookup();
                  }
                }}
                aria-label="Search nearby neighborhood or landmark"
              />
              <button
                type="button"
                className="btn-action btn-action--secondary"
                onClick={() => void handleNearbyPlaceLookup()}
                disabled={nearbyPlaceSearching}
              >
                {nearbyPlaceSearching ? 'Finding...' : 'Find place'}
              </button>
            </div>

            {nearbyPlaces.length > 0 && (
              <ul className="map-search-results" aria-label="Matching places">
                {nearbyPlaces.map((place, idx) => (
                  <li key={`${place.placeId ?? idx}-${place.latitude}`}>
                    <button
                      type="button"
                      className="map-search-result-btn"
                      onClick={() => handleSelectNearbyPlace(place)}
                    >
                      <span className="map-search-result-name">
                        {place.displayName}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {nearbyGeoMessage && (
              <p className="form-hint">{nearbyGeoMessage}</p>
            )}
          </div>

          <form className="nearby-form" onSubmit={handleNearbySearch}>
            <input
              type="number"
              step="any"
              className="form-input"
              placeholder="Latitude"
              value={nearbyLat}
              onChange={(e) => setNearbyLat(e.target.value)}
              required
            />
            <input
              type="number"
              step="any"
              className="form-input"
              placeholder="Longitude"
              value={nearbyLng}
              onChange={(e) => setNearbyLng(e.target.value)}
              required
            />
            <select
              className="form-input"
              value={nearbyRadius}
              onChange={(e) => setNearbyRadius(e.target.value)}
              aria-label="Search radius"
            >
              <option value="500">500 m</option>
              <option value="1000">1 km</option>
              <option value="2000">2 km</option>
              <option value="5000">5 km</option>
            </select>
            <button
              type="button"
              className="btn-action btn-action--secondary"
              onClick={handleUseNearbyLocation}
              disabled={nearbyGeoLoading}
            >
              {nearbyGeoLoading ? 'Locating...' : 'Use location'}
            </button>
            <button
              type="submit"
              className={`btn-action btn-action--primary btn-progress${nearbyLoading ? ' is-loading' : ''}`}
              disabled={nearbyLoading}
              aria-busy={nearbyLoading}
            >
              {nearbyLoading && (
                <span className="btn-spinner" aria-hidden="true" />
              )}
              <span>{nearbyLoading ? 'Searching...' : 'Search'}</span>
            </button>
          </form>

          {nearbyError && (
            <div className="alert-box" role="alert">
              {nearbyError}
            </div>
          )}

          {nearbySearched &&
            !nearbyLoading &&
            (nearbySchemaReady === false ? (
              <div className="empty-state">
                <NearbyMapSvg size={76} />
                <strong>No nearby reports available yet</strong>
                <p>
                  Reports shared around this area will appear here once
                  reporting is turned on.
                </p>
              </div>
            ) : nearbyItems.length === 0 ? (
              <div className="empty-state">
                <NearbyMapSvg size={76} />
                <strong>No nearby public reports found</strong>
                <p>No complaints exist inside the selected radius yet.</p>
              </div>
            ) : (
              <div className="report-list">
                {nearbyItems.map((item) => (
                  <article key={item.id} className="report-card">
                    <div className="report-card__top">
                      <strong className="report-card__title">
                        {item.title}
                      </strong>
                      <span className="status-badge">
                        {item.distanceMeters} m away
                      </span>
                    </div>
                    <div className="report-card__meta">
                      <span>{categoryLabel(item.category)}</span>
                      <span>{formatStatusLabel(item.status)}</span>
                      {item.formattedAddress && (
                        <span>{item.formattedAddress}</span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ))}
        </section>
      )}

      {/* PAGE: /citizen/profile */}
      {activePage === 'profile' && (
        <section className="profile-stack" aria-label="Citizen profile details">
          <div className="profile-identity">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="profile-identity__avatar"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="profile-identity__avatar profile-identity__avatar--fallback"
                aria-hidden="true"
              >
                {user.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="profile-identity__text">
              <h2 className="profile-identity__name">{user.name}</h2>
              <p className="profile-identity__email">{user.email}</p>
            </div>
            <span className="section-role-tag">Citizen Account</span>
          </div>

          <div className="formal-panel">
            <div className="formal-section__head">
              <div className="heading-with-spot">
                <ProfileCardSvg size={50} />
                <h3 className="formal-section__title">Your Details</h3>
              </div>
              <span className="formal-section__tag">Account Info</span>
            </div>

            <dl className="profile-dl">
              <div className="profile-dl__row">
                <dt>Full Name</dt>
                <dd>{user.name}</dd>
              </div>
              <div className="profile-dl__row">
                <dt>Email Address</dt>
                <dd>{user.email}</dd>
              </div>
              <div className="profile-dl__row">
                <dt>Email Status</dt>
                <dd>
                  {user.emailVerified ? 'Verified with Google' : 'Not verified'}
                </dd>
              </div>
              <div className="profile-dl__row">
                <dt>Account Type</dt>
                <dd>Citizen</dd>
              </div>
              <div className="profile-dl__row">
                <dt>Joined On</dt>
                <dd>{formattedCreated}</dd>
              </div>
              <div className="profile-dl__row">
                <dt>Last Signed In</dt>
                <dd>{formattedLastLogin}</dd>
              </div>
              <div className="profile-dl__row">
                <dt>Member ID</dt>
                <dd className="mono-text">{user.id}</dd>
              </div>
            </dl>
          </div>

          <div className="formal-panel">
            <div className="formal-section__head">
              <h3 className="formal-section__title">Notifications</h3>
              <span className="formal-section__tag">Preview</span>
            </div>

            <div className="profile-prefs">
              <ToggleSquash
                checked={notifyEmail}
                onChange={setNotifyEmail}
                label="Email me when my complaint status changes"
              />
              <ToggleSquash
                checked={notifyStatus}
                onChange={setNotifyStatus}
                label="Show alerts when an issue is fixed or needs more info"
              />
              <p className="form-hint">
                These alert settings will be saved automatically in a future
                update.
              </p>
            </div>
          </div>
        </section>
      )}
    </SectionShell>
  );
}
