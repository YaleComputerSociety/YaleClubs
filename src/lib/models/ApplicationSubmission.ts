import mongoose, { Schema } from "mongoose";

const answerSchema = new Schema(
  {
    questionId: { type: String, required: true },
    type: { type: String, required: true, enum: ["short-answer", "multiple-choice"] },
    text: { type: String, maxlength: 50000 },
    selectedOptionId: { type: String },
  },
  { _id: false },
);

const submissionSchema = new Schema(
  {
    formId: { type: Schema.Types.ObjectId, ref: "ApplicationForm", required: true },
    applicantId: { type: Schema.Types.ObjectId, ref: "Users", required: true },
    applicantNetid: { type: String, required: true },
    applicantEmail: { type: String, required: true },
    answers: { type: [answerSchema], required: true },
    snapshot: {
      type: new Schema(
        {
          clubName: { type: String, required: true },
          title: { type: String, required: true },
          answers: {
            type: [
              new Schema(
                {
                  questionId: { type: String, required: true },
                  prompt: { type: String, required: true },
                  text: { type: String, required: true },
                },
                { _id: false },
              ),
            ],
            required: true,
          },
        },
        { _id: false },
      ),
      required: false,
    },
    submittedAt: { type: Date, required: true, default: Date.now },
    decision: { type: String, enum: ["pending", "accepted", "declined"], default: "pending" },
    decidedAt: { type: Date },
    decidedBy: { type: String },
  },
  { collection: "applicationsubmissions" },
);

submissionSchema.index({ formId: 1, applicantId: 1 }, { unique: true });
submissionSchema.index({ formId: 1, _id: -1 });
submissionSchema.index({ applicantNetid: 1, formId: 1 });

const ApplicationSubmission =
  mongoose.models.ApplicationSubmission || mongoose.model("ApplicationSubmission", submissionSchema);

// Keep the development model current across hot reloads.
for (const field of ["decision", "decidedAt", "decidedBy", "snapshot"] as const) {
  if (!ApplicationSubmission.schema.path(field)) {
    ApplicationSubmission.schema.add({ [field]: submissionSchema.obj[field] });
  }
}

export default ApplicationSubmission;
