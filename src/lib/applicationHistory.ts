import type { FormQuestion } from "./applicationForms";
import type { SubmissionAnswer } from "./applicationSubmissions";

export type ApplicationSnapshot = {
  clubName: string;
  title: string;
  answers: { questionId: string; prompt: string; text: string }[];
};

export function snapshotAnswers(questions: FormQuestion[], answers: SubmissionAnswer[]) {
  return questions.map((question) => {
    const answer = answers.find((entry) => entry.questionId === question.id);
    const text =
      answer?.type === "short-answer"
        ? answer.text
        : answer?.type === "multiple-choice" && question.type === "multiple-choice"
          ? question.options.find((option) => option.id === answer.selectedOptionId)?.text
          : undefined;
    return { questionId: question.id, prompt: question.prompt, text: text ?? "Answer unavailable" };
  });
}

// Legacy submissions remain readable until they have been backfilled.
export function applicationHistory(submission: {
  snapshot?: ApplicationSnapshot;
  answers: SubmissionAnswer[];
  formId: { title: string; questions: FormQuestion[]; clubId: { name: string } | null } | null;
}) {
  return (
    submission.snapshot ?? {
      clubName: submission.formId?.clubId?.name ?? "Club unavailable",
      title: submission.formId?.title ?? "Application unavailable",
      answers: snapshotAnswers(submission.formId?.questions ?? [], submission.answers),
    }
  );
}
