"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormQuestion } from "@/lib/applicationForms";
import type { SubmissionAnswer } from "@/lib/applicationSubmissions";
import { ApplicationDecision, decisionLabels, decisionStyles } from "@/lib/applicationDecisions";
import { ApplicationSnapshot, snapshotAnswers } from "@/lib/applicationHistory";

type Response = {
  _id: string;
  applicantNetid: string;
  applicantEmail: string;
  submittedAt: string;
  answers: SubmissionAnswer[];
  snapshot?: ApplicationSnapshot;
  decision?: ApplicationDecision;
  decidedAt?: string;
};

export default function ApplicationResponses({
  formId,
  questions,
  onTotalChange,
}: {
  formId: string;
  questions: FormQuestion[];
  onTotalChange: (total: number) => void;
}) {
  const [submissions, setSubmissions] = useState<Response[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const moreRef = useRef<AbortController | null>(null);
  const pendingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadingMore(false);
    setError("");
    setSubmissions([]);
    setNextCursor(null);
    fetch(`/api/application-submissions?${new URLSearchParams({ formId })}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load submissions.");
        if (controller.signal.aborted) return;
        setSubmissions(result.submissions);
        setNextCursor(result.nextCursor);
        setTotal(result.total);
        onTotalChange(result.total);
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : "Unable to load submissions.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      moreRef.current?.abort();
      pendingRef.current = false;
    };
  }, [formId, reload, onTotalChange]);

  const loadMore = async () => {
    if (!nextCursor || pendingRef.current) return;
    pendingRef.current = true;
    const controller = new AbortController();
    moreRef.current = controller;
    setLoadingMore(true);
    setError("");
    try {
      const response = await fetch(
        `/api/application-submissions?${new URLSearchParams({ formId, before: nextCursor })}`,
        { signal: controller.signal, cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load submissions.");
      if (controller.signal.aborted) return;
      setSubmissions((current) => [...current, ...result.submissions]);
      setNextCursor(result.nextCursor);
      setTotal(result.total);
      onTotalChange(result.total);
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(reason instanceof Error ? reason.message : "Unable to load submissions.");
    } finally {
      pendingRef.current = false;
      if (!controller.signal.aborted) setLoadingMore(false);
    }
  };

  return (
    <div aria-label="Application submissions" className="space-y-3 px-4 pb-4 sm:px-5">
      <button
        type="button"
        disabled={loading || loadingMore}
        onClick={() => setReload((current) => current + 1)}
        className="text-sm font-medium text-clubPurple disabled:opacity-50"
      >
        Refresh submissions
      </button>
      {loading && (
        <p role="status" className="text-sm text-gray-500">
          Loading submissions…
        </p>
      )}
      {!loading && !error && !submissions.length && (
        <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">No submissions yet.</p>
      )}
      {!loading && submissions.length > 0 && (
        <p className="text-xs text-gray-500">
          {total} {total === 1 ? "submission" : "submissions"}
        </p>
      )}
      {submissions.map((submission) => (
        <details key={submission._id} className="rounded-lg border border-gray-200 bg-gray-50">
          <summary className="cursor-pointer p-3 text-sm font-medium text-gray-800">
            {submission.applicantNetid}
            <span
              className={`ml-3 inline-block rounded-full px-2 py-1 text-xs ${decisionStyles[submission.decision ?? "pending"]}`}
            >
              {decisionLabels[submission.decision ?? "pending"]}
            </span>
            <span className="ml-3 text-xs font-normal text-gray-500">
              {new Date(submission.submittedAt).toLocaleString()}
            </span>
          </summary>
          <div className="space-y-4 border-t border-gray-200 p-3">
            <a href={`mailto:${submission.applicantEmail}`} className="break-all text-sm text-clubPurple">
              {submission.applicantEmail}
            </a>
            <DecisionControls
              submission={submission}
              onSaved={(updated) =>
                setSubmissions((current) =>
                  current.map((entry) => (entry._id === updated._id ? { ...entry, ...updated } : entry)),
                )
              }
            />
            {(submission.snapshot?.answers ?? snapshotAnswers(questions, submission.answers)).map((answer, index) => (
              <div key={answer.questionId}>
                <h4 className="whitespace-pre-wrap text-sm font-medium text-gray-800">
                  {index + 1}. {answer.prompt}
                </h4>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-600">{answer.text}</p>
              </div>
            ))}
          </div>
        </details>
      ))}
      {error && (
        <div role="alert" className="text-sm text-red-700">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => (submissions.length ? void loadMore() : setReload((current) => current + 1))}
            className="mt-1 underline"
          >
            Retry submissions
          </button>
        </div>
      )}
      {nextCursor && !error && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={loadMore}
          className="text-sm font-medium text-clubPurple disabled:opacity-50"
        >
          {loadingMore ? "Loading…" : "Load more submissions"}
        </button>
      )}
    </div>
  );
}

function DecisionControls({
  submission,
  onSaved,
}: {
  submission: Response;
  onSaved: (updated: Pick<Response, "_id" | "decision" | "decidedAt">) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const pending = useRef(false);
  const save = async (decision: ApplicationDecision) => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/application-submissions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: submission._id, decision }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save the decision.");
      onSaved(result);
      setMessage("Decision saved. The student can see it in My Apps.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save the decision.");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  return (
    <div className="space-y-2 rounded-lg border border-gray-200 bg-white p-3">
      <p className="text-sm text-gray-600">Decisions are visible to the student in My Apps as soon as you save.</p>
      <div className="flex flex-wrap gap-2">
        {(["accepted", "declined", "pending"] as const).map((decision) => (
          <button
            key={decision}
            type="button"
            disabled={saving || (submission.decision ?? "pending") === decision}
            onClick={() => void save(decision)}
            className={`rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-40 ${decisionStyles[decision]}`}
          >
            {decision === "accepted" ? "Accept" : decision === "declined" ? "Decline" : "Reset to pending"}
          </button>
        ))}
      </div>
      {saving && (
        <p role="status" className="text-sm text-gray-500">
          Saving decision…
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-green-700">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function ApplicationResponseSection({
  formId,
  questions,
  count,
  onCountChange,
}: {
  formId: string;
  questions: FormQuestion[];
  count: number;
  onCountChange: (formId: string, total: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const updateTotal = useCallback((total: number) => onCountChange(formId, total), [formId, onCountChange]);
  return (
    <details className="border-t border-gray-100" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-clubPurple hover:bg-purple-50 sm:px-5">
        View submissions ({count})
      </summary>
      {open && <ApplicationResponses formId={formId} questions={questions} onTotalChange={updateTotal} />}
    </details>
  );
}
