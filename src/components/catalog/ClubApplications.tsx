"use client";

import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, FileText, LoaderCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import type { FormQuestion } from "@/lib/applicationForms";
import { countWords, validateSubmissionAnswers } from "@/lib/applicationSubmissions";

type OpenForm = { _id: string; title: string; closesAt: string; questions: FormQuestion[] };

export default function ClubApplications({
  clubId,
  onSubmittingChange,
}: {
  clubId: string;
  onSubmittingChange: (submitting: boolean) => void;
}) {
  const { isLoggedIn, user } = useAuth();
  const [serverAuthenticated, setServerAuthenticated] = useState(false);
  const canApply = isLoggedIn && Boolean(user?.netid) && serverAuthenticated;
  const fieldId = useId();
  const [forms, setForms] = useState<OpenForm[]>([]);
  const [submittedIds, setSubmittedIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<OpenForm | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [attempted, setAttempted] = useState(false);
  const [success, setSuccess] = useState("");
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    setSelected(null);
    setValues({});
    setSuccess("");
    setAttempted(false);
  }, [clubId, user?.netid]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setServerAuthenticated(false);
    setError("");
    fetch(`/api/application-forms/open?${new URLSearchParams({ clubId })}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load applications.");
        if (!controller.signal.aborted) {
          setForms(result.forms);
          setSubmittedIds(result.submittedFormIds);
          setServerAuthenticated(result.authenticated === true);
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : "Unable to load applications.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [clubId, isLoggedIn, user?.netid, reload]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected || submittingRef.current) return;
    if (!canApply) {
      setError("Sign in before submitting an application.");
      return;
    }
    setAttempted(true);
    setError("");
    const input = selected.questions.map((question) => ({
      questionId: question.id,
      ...(question.type === "short-answer"
        ? { text: values[question.id] ?? "" }
        : { selectedOptionId: values[question.id] ?? "" }),
    }));
    const validated = validateSubmissionAnswers(input, selected.questions);
    if (!validated.answers) {
      setError(validated.error);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    onSubmittingChange(true);
    try {
      const response = await fetch("/api/application-submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formId: selected._id, answers: validated.answers }),
      });
      const result = await response.json();
      if (response.status === 401) setServerAuthenticated(false);
      if (!response.ok && !result.alreadySubmitted)
        throw new Error(result.error || "Unable to submit your application.");
      setSubmittedIds((current) => [...current, selected._id]);
      setSuccess(
        result.alreadySubmitted
          ? "You have already applied to this form."
          : `Your application to “${selected.title}” was submitted.`,
      );
      setSelected(null);
      setValues({});
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to submit your application. Please try again.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      onSubmittingChange(false);
    }
  };

  const openForms = forms.filter((form) => now < new Date(form.closesAt).getTime());
  const closed = selected && now >= new Date(selected.closesAt).getTime();

  return (
    <section
      aria-label="Club applications"
      className="mt-5 space-y-3 rounded-xl border border-purple-100 bg-purple-50/40 p-4"
    >
      <h2 className="flex items-center gap-2 font-semibold text-gray-900">
        <FileText size={18} aria-hidden="true" />
        Applications
      </h2>
      {success && (
        <p role="status" className="flex items-start gap-2 text-sm text-green-700">
          <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" />
          {success}
        </p>
      )}
      {loading && !selected && (
        <p role="status" className="text-sm text-gray-500">
          Loading applications…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {!selected && !loading && error && (
        <button
          type="button"
          onClick={() => setReload((current) => current + 1)}
          className="text-sm font-medium text-clubPurple underline"
        >
          Try again
        </button>
      )}
      {!selected && !loading && !error && openForms.length === 0 && (
        <p className="text-sm text-gray-600">There are no applications open at this time.</p>
      )}
      {!selected &&
        !loading &&
        openForms.map((form) => (
          <div
            key={form._id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-3"
          >
            <div>
              <h3 className="font-medium text-gray-900">{form.title}</h3>
              <p className="mt-1 text-xs text-gray-500">
                Closes {new Date(form.closesAt).toLocaleString()} · {form.questions.length} questions
              </p>
            </div>
            {submittedIds.includes(form._id) ? (
              <span className="text-sm font-medium text-green-700">Applied</span>
            ) : canApply ? (
              <button
                type="button"
                onClick={() => {
                  setSelected(form);
                  setValues({});
                  setAttempted(false);
                  setError("");
                  setSuccess("");
                }}
                className="rounded-lg bg-clubPurple px-4 py-2 text-sm font-medium text-white hover:bg-clubBlurple"
              >
                Apply
              </button>
            ) : (
              <a
                href="/api/auth/redirect?from=%2F"
                className="rounded-lg bg-clubPurple px-4 py-2 text-sm font-medium text-white hover:bg-clubBlurple"
              >
                Sign in to apply
              </a>
            )}
          </div>
        ))}
      {selected && !canApply && (
        <p className="text-sm text-gray-700">
          Sign in to continue applying.{" "}
          <a href="/api/auth/redirect?from=%2F" className="font-medium text-clubPurple underline">
            Sign in
          </a>
        </p>
      )}
      {selected && canApply && (
        <form onSubmit={submit} noValidate className="space-y-4">
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              setSelected(null);
              setError("");
            }}
            className="inline-flex items-center gap-1 text-sm text-clubPurple"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to applications
          </button>
          <h3 className="font-semibold text-gray-900">{selected.title}</h3>
          <p className="text-xs text-gray-500">
            Closes {new Date(selected.closesAt).toLocaleString()}. You can submit once per form.
          </p>
          {closed && (
            <p role="alert" className="text-sm text-red-700">
              This application has closed.
            </p>
          )}
          <fieldset disabled={submitting || Boolean(closed)} className="min-w-0 space-y-4">
            {selected.questions.map((question, index) => {
              const value = values[question.id] ?? "";
              const invalid =
                attempted &&
                (!value.trim() || (question.type === "short-answer" && countWords(value) > question.wordLimit));
              const id = `${fieldId}-${index}`;
              return question.type === "short-answer" ? (
                <div key={question.id} className="space-y-2">
                  <label htmlFor={id} className="block whitespace-pre-wrap text-sm font-medium text-gray-800">
                    {index + 1}. {question.prompt}
                  </label>
                  <textarea
                    id={id}
                    required
                    rows={4}
                    maxLength={50000}
                    value={value}
                    aria-invalid={invalid}
                    aria-describedby={`${id}-limit`}
                    onChange={(event) => setValues((current) => ({ ...current, [question.id]: event.target.value }))}
                    className="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-clubPurple focus:outline-none focus:ring-1 focus:ring-clubPurple"
                  />
                  <p
                    id={`${id}-limit`}
                    className={`text-xs ${countWords(value) > question.wordLimit ? "text-red-700" : "text-gray-500"}`}
                  >
                    {countWords(value)} / {question.wordLimit} words
                  </p>
                </div>
              ) : (
                <fieldset key={question.id} aria-invalid={invalid} className="space-y-2">
                  <legend className="mb-2 whitespace-pre-wrap text-sm font-medium text-gray-800">
                    {index + 1}. {question.prompt}
                  </legend>
                  {question.options.map((option) => (
                    <label
                      key={option.id}
                      className="flex items-start gap-2 rounded-lg border border-gray-200 bg-white p-3 text-sm text-gray-700"
                    >
                      <input
                        type="radio"
                        name={id}
                        required
                        value={option.id}
                        checked={value === option.id}
                        onChange={() => setValues((current) => ({ ...current, [question.id]: option.id }))}
                        className="mt-0.5 accent-clubPurple"
                      />
                      <span className="whitespace-pre-wrap break-words">{option.text}</span>
                    </label>
                  ))}
                </fieldset>
              );
            })}
            <button
              type="submit"
              disabled={submitting || Boolean(closed)}
              className="inline-flex items-center gap-2 rounded-lg bg-clubPurple px-4 py-2 text-sm font-semibold text-white hover:bg-clubBlurple disabled:opacity-50"
            >
              {submitting && (
                <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              )}
              {submitting ? "Submitting…" : "Submit application"}
            </button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
