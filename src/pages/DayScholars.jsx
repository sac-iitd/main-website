import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  ShieldCheck,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  Check,
  LockKeyhole,
  CircleHelp,
  GraduationCap,
  MapPin,
  ChevronRight,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import campusImage from "../assets/home/iit_delhi.jpeg";
import "../styles/day-scholars.css";

const API = "/nexus/api/day-scholars";
const LOGIN = "/nexus/api/auth/iitd/start?purpose=day-scholars";
const SUPPORT =
  "mailto:dgssac@admin.iitd.ac.in?subject=Day%20Scholars%20hostel%20allotment%20query";
const LOGIN_ERRORS = {
  cancelled: "Sign-in was cancelled. You can try again whenever you’re ready.",
  expired: "Your sign-in link expired or was already used. Please start again.",
  busy: "Sign-in is busy right now. Please try again shortly.",
  failed: "We couldn’t complete your IIT Delhi sign-in. Please try again.",
};

async function loadRecord(signal) {
  const response = await fetch(`${API}/me`, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
    headers: { Accept: "application/json" },
  });
  if (response.status === 401) return { kind: "signed-out" };
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("application/json")
  )
    throw new Error("unavailable");
  const data = await response.json();
  if (
    !["matched", "not_found", "identity_unavailable"].includes(data.status) ||
    !data.identity ||
    (data.status === "matched" &&
      (!data.record?.entryNumber || !data.record?.hostel))
  ) {
    throw new Error("invalid-response");
  }
  return { kind: "signed-in", ...data };
}

function SupportLink({ children = "Contact SAC", className = "" }) {
  return (
    <a href={SUPPORT} className={`ds-text-link ${className}`}>
      <Mail size={16} aria-hidden="true" />
      {children}
    </a>
  );
}

function PrivacyNote() {
  return (
    <p className="ds-privacy">
      <ShieldCheck size={18} aria-hidden="true" />
      <span>Your account. Your details. Visible only to you.</span>
    </p>
  );
}

function RecordCard({ record }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(record.entryNumber);
      setCopied(true);
      setCopyFailed(false);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyFailed(true);
    }
  };
  return (
    <section className="ds-record" aria-labelledby="allotment-title">
      <div className="ds-record-top">
        <span className="ds-eyebrow">YOUR HOSTEL ALLOTMENT</span>
        <span className="ds-verified">
          <ShieldCheck size={15} aria-hidden="true" />
          IITD verified
        </span>
      </div>
      <div className="ds-hostel-icon">
        <Building2 size={32} strokeWidth={1.4} aria-hidden="true" />
      </div>
      <p className="ds-record-label">Your campus connection</p>
      <h2 id="allotment-title">
        {record.hostel}
        <span>Hostel</span>
      </h2>
      <div className="ds-hostel-meta">
        <MapPin size={15} aria-hidden="true" />
        IIT Delhi
        {record.hostelCode && (
          <>
            <span aria-hidden="true">·</span>
            {record.hostelCode}
          </>
        )}
      </div>
      <div className="ds-record-details">
        <div>
          <span>Student name</span>
          <strong>{record.name}</strong>
        </div>
        <div className="ds-entry-row">
          <div>
            <span>Entry number</span>
            <strong className="ds-mono">{record.entryNumber}</strong>
          </div>
          <button
            className="ds-copy"
            onClick={copy}
            aria-label="Copy entry number"
          >
            {copied ? (
              <>
                <Check size={15} />
                Copied
              </>
            ) : (
              "Copy"
            )}
          </button>
        </div>
        <div>
          <span>Entry year</span>
          <strong>{record.entryYear}</strong>
        </div>
      </div>
      <span className="ds-sr-only" role="status">
        {copied
          ? "Entry number copied."
          : copyFailed
            ? "Could not copy. Select the entry number to copy it manually."
            : ""}
      </span>
      {copyFailed && (
        <p className="ds-copy-error">
          Select your entry number to copy it manually.
        </p>
      )}
      <div className="ds-record-foot">
        <LockKeyhole size={15} aria-hidden="true" />
        Personal record · SAC allocation list
      </div>
    </section>
  );
}

function LoginCard({ notice }) {
  return (
    <section className="ds-login-card" aria-labelledby="login-title">
      <div className="ds-login-icon">
        <KeyRound size={30} strokeWidth={1.5} aria-hidden="true" />
      </div>
      <span className="ds-eyebrow">IIT DELHI STUDENTS</span>
      <h2 id="login-title">
        Your hostel details,
        <br />a little more personal.
      </h2>
      <p>
        Sign in with your IIT Delhi account to view the hostel allotted to you.
      </p>
      {notice && (
        <div className="ds-alert" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
      <a className="ds-primary-button" href={LOGIN}>
        <KeyRound size={18} aria-hidden="true" />
        Sign in with IIT Delhi
      </a>
      <div className="ds-login-sub">
        <LockKeyhole size={14} aria-hidden="true" />
        Continue securely with your Kerberos account
      </div>
      <div className="ds-card-divider" />
      <PrivacyNote />
    </section>
  );
}

export default function DayScholars() {
  const [view, setView] = useState({ kind: "loading" });
  const [notice, setNotice] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const request = useRef();
  const refresh = useCallback(async ({ quiet = false } = {}) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (!quiet) setView({ kind: "loading" });
    const timeout = setTimeout(() => controller.abort("timeout"), 12000);
    try {
      const result = await loadRecord(controller.signal);
      if (!controller.signal.aborted) setView(result);
    } catch {
      if (!controller.signal.aborted || controller.signal.reason === "timeout")
        setView({ kind: "error" });
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Day Scholars · SAC IIT Delhi";
    const url = new URL(window.location.href);
    if (url.searchParams.has("login")) {
      setNotice(
        LOGIN_ERRORS[url.searchParams.get("login")] || LOGIN_ERRORS.failed,
      );
      url.searchParams.delete("login");
      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
    refresh();
    // Recheck on return/back navigation and periodically so expired sessions clear.
    const recheck = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("pageshow", recheck);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") refresh({ quiet: true });
    }, 60000);
    return () => {
      request.current?.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("pageshow", recheck);
      document.title = previousTitle;
    };
  }, [refresh]);

  const logout = async () => {
    setSigningOut(true);
    setNotice("");
    try {
      const response = await fetch(`${API}/logout`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "X-SAC-Request": "day-scholars" },
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error("logout-failed");
      request.current?.abort();
      setView({ kind: "signed-out" });
    } catch {
      setNotice("We couldn’t sign you out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  };

  const signedIn = view.kind === "signed-in";
  const matched = signedIn && view.status === "matched";
  const firstName = (matched ? view.record.name : view.identity?.name)
    ?.trim()
    .split(/\s+/)[0];

  return (
    <div className="ds-page">
      <div className="ds-container">
        <nav className="ds-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">Day Scholars</span>
        </nav>
        <header className="ds-page-header">
          <div className="ds-service-mark">
            <span className="ds-service-icon">
              <GraduationCap size={20} aria-hidden="true" />
            </span>
            <div>
              <span>STUDENT AFFAIRS COUNCIL</span>
              <strong>Day Scholars</strong>
            </div>
          </div>
          <span className="ds-service-label">
            A campus connection for every student
          </span>
        </header>

        <div className={`ds-layout ${signedIn ? "ds-layout-signed-in" : ""}`}>
          <section className="ds-intro" aria-labelledby="ds-title">
            <span className="ds-kicker">
              <span />
              YOUR PLACE ON CAMPUS
            </span>
            <h1 id="ds-title">
              {signedIn ? (
                <>
                  Welcome{firstName ? `, ${firstName}` : " back"}.<br />
                  <em>
                    Your place
                    <br className="ds-desktop-break" /> on campus.
                  </em>
                </>
              ) : (
                <>
                  Your hostel,
                  <br />
                  <em>
                    one sign-in
                    <br className="ds-desktop-break" /> away.
                  </em>
                </>
              )}
            </h1>
            <p className="ds-intro-copy">
              {signedIn
                ? "Your Day Scholars details, linked to your verified IIT Delhi account."
                : "You’re part of campus life. Find your allotted hostel and stay connected to the IIT Delhi community."}
            </p>
            <div className="ds-campus-frame">
              <img src={campusImage} alt="The main building at IIT Delhi" />
              <div className="ds-campus-caption">
                <span className="ds-campus-caption-icon">
                  <Building2 size={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>One campus. A shared community.</strong>
                  <span>Indian Institute of Technology Delhi</span>
                </div>
              </div>
            </div>
          </section>

          <div className="ds-panel" aria-busy={view.kind === "loading"}>
            {view.kind === "loading" && (
              <section className="ds-loading-card" role="status">
                <div className="ds-loader" />
                <h2>Finding your campus connection</h2>
                <p>Checking your sign-in…</p>
              </section>
            )}
            {view.kind === "signed-out" && <LoginCard notice={notice} />}
            {view.kind === "error" && (
              <section className="ds-state-card" role="alert">
                <div className="ds-state-icon">
                  <RefreshCw size={28} aria-hidden="true" />
                </div>
                <h2>Let’s try that again.</h2>
                <p>
                  We couldn’t reach the hostel service. Please check your
                  connection and try again.
                </p>
                <button className="ds-primary-button" onClick={refresh}>
                  <RefreshCw size={18} aria-hidden="true" />
                  Try again
                </button>
                <SupportLink />
              </section>
            )}
            {signedIn && (
              <>
                <div className="ds-account-bar">
                  <span>
                    <span className="ds-account-check">
                      <Check size={13} aria-hidden="true" />
                    </span>
                    Signed in as <strong>{view.identity.kerberosId}</strong>
                  </span>
                  <button onClick={logout} disabled={signingOut}>
                    <LogOut size={15} aria-hidden="true" />
                    {signingOut ? "Signing out…" : "Sign out"}
                  </button>
                </div>
                {notice && (
                  <div className="ds-alert ds-account-alert" role="alert">
                    <AlertCircle size={18} aria-hidden="true" />
                    <span>{notice}</span>
                  </div>
                )}
                {matched ? (
                  <RecordCard record={view.record} />
                ) : (
                  <section className="ds-state-card">
                    <div className="ds-state-icon">
                      <Building2 size={28} aria-hidden="true" />
                    </div>
                    <span className="ds-eyebrow">YOU’RE SIGNED IN</span>
                    <h2>
                      {view.status === "identity_unavailable"
                        ? "We need a little help matching your account."
                        : "No allotment found just yet."}
                    </h2>
                    <p>
                      {view.status === "identity_unavailable"
                        ? "We couldn’t match your verified account to an entry number. Please contact SAC with your IITD email and entry number."
                        : "Your IITD account was verified, but there’s no matching entry in the current Day Scholars allocation list. SAC can help you check your details."}
                    </p>
                    <a href={SUPPORT} className="ds-primary-button">
                      <Mail size={18} aria-hidden="true" />
                      Contact SAC
                    </a>
                    <button
                      className="ds-text-link ds-refresh-link"
                      onClick={refresh}
                    >
                      <RefreshCw size={15} aria-hidden="true" />
                      Check again
                    </button>
                  </section>
                )}
                <PrivacyNote />
              </>
            )}
            <p className="ds-panel-help">
              <CircleHelp size={16} aria-hidden="true" />
              Need a hand? <SupportLink />
            </p>
          </div>
        </div>

        <section className="ds-information" aria-label="About this service">
          <article>
            <span className="ds-info-icon">
              <KeyRound size={20} aria-hidden="true" />
            </span>
            <div>
              <h2>One familiar sign-in</h2>
              <p>Use your IIT Delhi Kerberos account. No new account needed.</p>
            </div>
          </article>
          <article>
            <span className="ds-info-icon">
              <ShieldCheck size={20} aria-hidden="true" />
            </span>
            <div>
              <h2>Just your details</h2>
              <p>View your own allotment, in a space that’s personal to you.</p>
            </div>
          </article>
          <article>
            <span className="ds-info-icon">
              <Mail size={20} aria-hidden="true" />
            </span>
            <div>
              <h2>Here to help</h2>
              <p>
                Something doesn’t look right?{" "}
                <a href={SUPPORT}>Reach out to SAC.</a>
              </p>
            </div>
          </article>
        </section>
        <section className="ds-faq" aria-labelledby="ds-faq-title">
          <div>
            <span className="ds-eyebrow">A LITTLE MORE CLARITY</span>
            <h2 id="ds-faq-title">Good to know.</h2>
          </div>
          <div className="ds-faq-items">
            <details>
              <summary>Which account should I use?</summary>
              <p>
                Sign in with your own IIT Delhi Kerberos account. You’ll
                continue to IIT Delhi’s sign-in page and return here once your
                identity is verified.
              </p>
            </details>
            <details>
              <summary>I can’t find my allotment. What should I do?</summary>
              <p>
                Confirm that you used your own IITD account, then contact SAC
                with your entry number and IITD email. A missing record on this
                page doesn’t by itself confirm your allotment status.
              </p>
            </details>
            <details>
              <summary>
                Does this include a room or residential accommodation?
              </summary>
              <p>
                This page shows the hostel associated with you in SAC’s Day
                Scholars allocation list. It does not confirm a room, a
                residential seat, or permission to stay overnight. Contact SAC
                or the hostel office for clarification.
              </p>
            </details>
            <details>
              <summary>Can I look up another student?</summary>
              <p>
                This portal shows only the record associated with your verified
                IITD account.
              </p>
            </details>
          </div>
        </section>
        <div className="ds-bottom-note">
          <span>A service by the Student Affairs Council, IIT Delhi.</span>
          <a
            href="https://sac.iitd.ac.in/nexus"
            target="_blank"
            rel="noopener noreferrer"
          >
            Explore Nexus <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
