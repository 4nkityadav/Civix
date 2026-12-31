import step1SpotImg from "../assets/workflow/step-1-spot.jpg";
import step2ReportImg from "../assets/workflow/step-2-report.jpg";
import step3RepairImg from "../assets/workflow/step-3-repair.jpg";
import step4ResolvedImg from "../assets/workflow/step-4-resolved.jpg";
import {
  AuthorityDeskSvg,
  CitizenGroupSvg,
  NearbyMapSvg,
  ReportSpotSvg,
  ReportsListSvg,
} from "./CivicIllustrations";
import { CivicPulseLogo } from "./CivicPulseLogo";

interface LandingPageProps {
  onGoToLogin: () => void;
}

interface WorkflowStep {
  num: string;
  title: string;
  image: string;
  alt: string;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    num: "01",
    title: "Problem Spotted",
    image: step1SpotImg,
    alt: "A friendly boy in a light blue shirt spotting a problem on a sunny neighborhood street",
  },
  {
    num: "02",
    title: "Online Reporting",
    image: step2ReportImg,
    alt: "The boy taking a photo of the problem on his phone for online reporting on BETTERBLOCK",
  },
  {
    num: "03",
    title: "Team Fixes It",
    image: step3RepairImg,
    alt: "Two municipal workers repairing the reported issue on the same sunny street",
  },
  {
    num: "04",
    title: "Issue Resolved",
    image: step4ResolvedImg,
    alt: "The smiling boy walking along the clean, resolved neighborhood street",
  },
];

const FEATURE_ROWS = [
  {
    id: "report",
    label: "Easy Reporting",
    title: "Share local civic issues in a few minutes",
    text: "Tell us what needs attention—damaged roads, overflowing bins, blocked drains, water leaks, or broken street lights. Add a short note and attach clear photos from your phone.",
    points: [
      "Choose a simple category that fits the problem",
      "Attach up to four photos and remove any before sending",
      "Clear, plain wording—no confusing paperwork",
    ],
    Illustration: ReportSpotSvg,
  },
  {
    id: "location",
    label: "Exact Location",
    title: "Mark the actual spot, not just your address",
    text: "Every report stores the exact spot of the problem so repair teams do not have to guess where to go. Use your device location or enter the location details manually.",
    points: [
      "Confirm the spot before you send your report",
      "Add a helpful nearby landmark or street name",
      "Works even if location permission is turned off",
    ],
    Illustration: NearbyMapSvg,
  },
  {
    id: "nearby",
    label: "Neighborhood View",
    title: "Check nearby reports before posting a new one",
    text: "See issues already shared around your area so neighbors stay informed and avoid sending duplicate reports for the same street problem.",
    points: [
      "Search around any spot by choosing a distance",
      "Personal phone numbers and emails stay private",
      "Helps local teams focus faster on shared issues",
    ],
    Illustration: CitizenGroupSvg,
  },
  {
    id: "track",
    label: "Full Progress",
    title: "Follow every update from start to finish",
    text: "You never have to wonder whether your complaint was received. View a simple summary and follow each stage from received to reviewed, assigned, in progress, and fixed.",
    points: [
      "Filter your own reports by status anytime",
      "See clear progress counts in one place",
      "Separate spaces for citizens, staff, and site admins",
    ],
    Illustration: ReportsListSvg,
  },
  {
    id: "teams",
    label: "Trusted Resolution",
    title: "Real teams verify and close every report",
    text: "Authorized municipal teams review every complaint before acting. Status changes and updates come directly from responsible staff so citizens always see honest progress.",
    points: [
      "Every report is reviewed by an authorized account",
      "Clear history of updates from start to closure",
      "Designed first for a city-level pilot, ready to grow",
    ],
    Illustration: AuthorityDeskSvg,
  },
];

/**
 * Full-screen public landing page shown at "/" before the login portal.
 */
export function LandingPage({ onGoToLogin }: LandingPageProps) {
  return (
    <div className="landing-page">
      {/* Header: logo left, bold uppercase motto centered, Login button right */}
      <header className="landing-header">
        <div className="landing-header__inner">
          <div className="landing-header__left">
            <CivicPulseLogo size="md" />
          </div>

          <p className="landing-quote">
            Report locally. Respond thoughtfully. Build better communities.
          </p>

          <div className="landing-header__right">
            <a
              href="/login"
              className="btn-action btn-action--primary landing-login-btn"
              onClick={(e) => {
                if (
                  e.metaKey ||
                  e.ctrlKey ||
                  e.shiftKey ||
                  e.altKey ||
                  e.button !== 0
                ) {
                  return;
                }
                e.preventDefault();
                onGoToLogin();
              }}
            >
              Login
            </a>
          </div>
        </div>
      </header>

      <main className="landing-main">
        {/* Band 1: Visual 4-frame city workflow storyboard */}
        <section
          className="landing-diagram-band"
          aria-labelledby="how-it-works-heading"
        >
          <div className="landing-container">
            <div className="landing-diagram-head">
              <h1 id="how-it-works-heading" className="landing-diagram-title">
                How BETTERBLOCK Works for Citizens
              </h1>
              <p className="landing-diagram-sub">
                One simple path from spotting a local problem to seeing it
                resolved.
              </p>
            </div>

            <div
              className="workflow-diagram"
              role="list"
              aria-label="Visual story showing a problem spotted, online reporting, fixed by a team, and resolved"
            >
              {WORKFLOW_STEPS.map((step, index) => (
                <div
                  key={step.num}
                  className="workflow-step-wrap"
                  role="listitem"
                >
                  <figure className="workflow-photo-card">
                    <div className="workflow-photo-frame">
                      <img
                        src={step.image}
                        alt={step.alt}
                        className="wf-scene-img"
                      />
                    </div>
                    <figcaption className="workflow-photo-caption">
                      <span className="workflow-card__num">{step.num}</span>
                      <span className="workflow-card__title">{step.title}</span>
                    </figcaption>
                  </figure>

                  {index < WORKFLOW_STEPS.length - 1 && (
                    <span className="workflow-arrow" aria-hidden="true">
                      <svg
                        width="24"
                        height="20"
                        viewBox="0 0 28 20"
                        fill="none"
                      >
                        <line
                          x1="1"
                          y1="10"
                          x2="23"
                          y2="10"
                          stroke="#1B4B82"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                        <path
                          d="M17 4L24.5 10L17 16"
                          stroke="#1B4B82"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Band 2: Everything a citizen can do, with friendly illustrations in between */}
        <section
          className="landing-details-band"
          aria-labelledby="citizen-details-heading"
        >
          <div className="landing-container">
            <div className="landing-details-head">
              <h2
                id="citizen-details-heading"
                className="landing-section-title"
              >
                What You Can Do on BETTERBLOCK
              </h2>
              <p className="landing-section-sub">
                A single, organized place that connects residents with the local
                teams responsible for keeping neighborhoods clean, safe, and
                working.
              </p>
            </div>

            <div className="landing-feature-list">
              {FEATURE_ROWS.map((row, idx) => {
                const Icon = row.Illustration;
                const reversed = idx % 2 === 1;
                return (
                  <article
                    key={row.id}
                    className={`landing-feature-row${reversed ? " is-reversed" : ""}`}
                  >
                    <div className="landing-feature-node" aria-hidden="true">
                      <span>{String(idx + 1).padStart(2, "0")}</span>
                    </div>

                    <div className="landing-feature-content">
                      <span className="landing-feature-label">{row.label}</span>
                      <h3 className="landing-feature-title">{row.title}</h3>
                      <p className="landing-feature-text">{row.text}</p>
                      <ul className="landing-feature-points">
                        {row.points.map((pt) => (
                          <li key={pt}>{pt}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="landing-feature-art" aria-hidden="true">
                      <div className="landing-feature-art__frame">
                        <Icon size={128} />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Closing summary inviting visitors to Login */}
            <div className="landing-cta-strip">
              <div className="landing-cta-strip__copy">
                <h2 className="landing-cta-strip__title">
                  Ready to report a problem in your area?
                </h2>
                <p className="landing-cta-strip__sub">
                  Sign in with your Google account to open the Citizen Portal,
                  submit a report, and track updates.
                </p>
              </div>
              <a
                href="/login"
                className="btn-action btn-action--primary landing-login-btn"
                onClick={(e) => {
                  if (
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey ||
                    e.button !== 0
                  ) {
                    return;
                  }
                  e.preventDefault();
                  onGoToLogin();
                }}
              >
                Go to Login
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Footer placeholder (routing for Contact Us and About Us will be added later) */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer__inner">
          <div className="landing-footer__brand">
            <p className="landing-footer__note">
              BETTERBLOCK — Local civic issue reporting &amp; tracking.
            </p>
            <div className="landing-footer__contact" aria-label="Contact details">
              <a
                className="landing-footer__contact-link"
                href="mailto:2025kuad3010@iiitkota.ac.in"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-10 6L2 7" />
                </svg>
                <span>2025kuad3010@iiitkota.ac.in</span>
              </a>
              <a
                className="landing-footer__contact-link"
                href="https://www.instagram.com/4nkityadav/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="2" width="20" height="20" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
                </svg>
                <span>@4nkityadav</span>
              </a>
            </div>
          </div>

          <div className="landing-footer__links" aria-label="Footer links">
            <button type="button" className="footer-placeholder-btn">
              About Us
            </button>
            <button type="button" className="footer-placeholder-btn">
              Contact Us
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
