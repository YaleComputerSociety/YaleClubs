"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Header from "@/components/catalog/DisplayHeader";
import "@/app/display.css";
import "@/app/supporting-pages.css";
import { casSignInHref } from "@/lib/devLogin";
import { useAuth } from "@/contexts/AuthContext";
import type { FormQuestion } from "@/lib/applicationForms";
import type { SubmissionAnswer } from "@/lib/applicationSubmissions";
import { ApplicationDecision, decisionLabels, decisionStyles } from "@/lib/applicationDecisions";
import { applicationHistory, ApplicationSnapshot } from "@/lib/applicationHistory";

type Application = {
  _id: string;
  submittedAt: string;
  decision?: ApplicationDecision;
  decidedAt?: string;
  answers: SubmissionAnswer[];
  snapshot?: ApplicationSnapshot;
  formId: {
    title: string;
    closesAt: string;
    questions: FormQuestion[];
    clubId: { name: string } | null;
  } | null;
};

export default function MyAppsPage() {
  const { user } = useAuth();
  return <MyAppsContent key={user?.netid ?? "anonymous"} />;
}

function MyAppsContent() {
  const { isLoggedIn, user } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const pending = useRef(false);

  useEffect(() => {
    if (!isLoggedIn || !user?.netid) {
      setApplications([]);
      setOwner(null);
      setNextCursor(null);
      setCursor(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    pending.current = true;
    setError("");
    fetch(`/api/my-applications${cursor ? `?${new URLSearchParams({ before: cursor })}` : ""}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load your applications.");
        if (controller.signal.aborted) return;
        setApplications((current) => (cursor ? [...current, ...result.submissions] : result.submissions));
        setOwner(user.netid);
        setNextCursor(result.nextCursor);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : "Unable to load your applications.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          pending.current = false;
        }
      });
    return () => controller.abort();
  }, [isLoggedIn, user?.netid, cursor, reload]);

  const visible = owner === user?.netid ? applications : [];

  return (
    <div className="club-display supporting-page my-apps-page">
      <Header />
      <main className="supporting-content">
        <h1 className="supporting-title">My Apps</h1>
        <p className="my-apps-intro text-gray-600">
          Your submitted club applications, including past application rounds.
        </p>
        {!isLoggedIn ? (
          <div className="application-history-card">
            <p className="mb-4 text-gray-700">Sign in to see your applications.</p>
            <a href={casSignInHref("/my-apps")} className="application-button application-button-primary">
              Sign in
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setCursor(null);
                setReload((value) => value + 1);
              }}
              className="application-button"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Refresh decisions
            </button>
            {visible.map((application) => {
              const history = applicationHistory(application);
              return (
                <article key={application._id} className="application-history-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="application-club-name">{history.clubName}</p>
                      <h2 className="application-history-title">{history.title}</h2>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-sm font-medium ${decisionStyles[application.decision ?? "pending"]}`}
                    >
                      {decisionLabels[application.decision ?? "pending"]}
                    </span>
                  </div>
                  <p className="application-meta">Submitted {new Date(application.submittedAt).toLocaleString()}</p>
                  {application.decidedAt && (
                    <p className="application-meta">
                      Decision updated {new Date(application.decidedAt).toLocaleString()}
                    </p>
                  )}
                  {history.answers.length > 0 && (
                    <details className="mt-4 border-t border-gray-100 pt-4">
                      <summary className="application-link cursor-pointer text-sm">View submitted answers</summary>
                      <div className="mt-4 space-y-4">
                        {history.answers.map((answer, index) => (
                          <div key={answer.questionId}>
                            <h3 className="whitespace-pre-wrap text-sm font-medium text-gray-800">
                              {index + 1}. {answer.prompt}
                            </h3>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-600">{answer.text}</p>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </article>
              );
            })}
            {loading && (
              <p role="status" className="py-6 text-gray-500">
                Loading your applications…
              </p>
            )}
            {error && (
              <div role="alert" className="rounded-xl bg-red-50 p-5 text-red-700">
                <p>{error}</p>
                <button type="button" onClick={() => setReload((value) => value + 1)} className="mt-2 underline">
                  Try again
                </button>
              </div>
            )}
            {!loading && !error && visible.length === 0 && (
              <div className="application-history-card text-center">
                <h2 className="text-lg font-semibold text-gray-900">No applications yet</h2>
                <p className="mt-2 text-gray-600">When you submit a club application, it will appear here.</p>
                <Link href="/" className="application-link mt-4 inline-block underline">
                  Browse clubs
                </Link>
              </div>
            )}
            {nextCursor && !error && (
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  if (pending.current) return;
                  pending.current = true;
                  setCursor(nextCursor);
                }}
                className="application-button"
              >
                Load more applications
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
