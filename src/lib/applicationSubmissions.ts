import type { FormQuestion } from "./applicationForms";

export type SubmissionAnswer =
  | { questionId: string; type: "short-answer"; text: string }
  | { questionId: string; type: "multiple-choice"; selectedOptionId: string };

export function countWords(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function validateSubmissionAnswers(
  input: unknown,
  questions: FormQuestion[],
): { answers: SubmissionAnswer[]; error?: never } | { answers?: never; error: string } {
  if (!Array.isArray(input) || input.length !== questions.length) {
    return { error: "Answer every question exactly once." };
  }
  const byId = new Map<string, Record<string, unknown>>();
  for (const answer of input) {
    if (
      typeof answer !== "object" ||
      answer === null ||
      Array.isArray(answer) ||
      typeof answer.questionId !== "string" ||
      byId.has(answer.questionId)
    ) {
      return { error: "Each answer must reference a unique question." };
    }
    byId.set(answer.questionId, answer);
  }
  const answers: SubmissionAnswer[] = [];
  for (const [index, question] of questions.entries()) {
    const answer = byId.get(question.id);
    if (!answer) return { error: `Answer question ${index + 1}.` };
    if (question.type === "short-answer") {
      if (typeof answer.text !== "string" || !answer.text.trim()) return { error: `Answer question ${index + 1}.` };
      if (answer.text.length > 50000 || countWords(answer.text) > question.wordLimit) {
        return { error: `Keep question ${index + 1} within ${question.wordLimit} words and 50,000 characters.` };
      }
      answers.push({ questionId: question.id, type: "short-answer", text: answer.text.trim() });
    } else {
      if (
        typeof answer.selectedOptionId !== "string" ||
        !question.options.some((option) => option.id === answer.selectedOptionId)
      ) {
        return { error: `Select a valid choice for question ${index + 1}.` };
      }
      answers.push({ questionId: question.id, type: "multiple-choice", selectedOptionId: answer.selectedOptionId });
    }
  }
  return { answers };
}
