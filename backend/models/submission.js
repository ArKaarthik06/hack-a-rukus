import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema({
  submissionId: { type: String, required: true, index: true },
  problem:      { type: String, required: true, index: true },
  user:         { type: String, required: true, index: true },
  contestId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Contest', default: null, index: true },
  username:     { type: String, required: true },
  lang:         { type: String, default: null },
  codeHash:     { type: String, default: null, index: true },
  score:        { type: Number, required: true },
  result:       { type: String, enum: ['Accepted', 'Wrong Answer', 'Runtime Error', 'Time Limit Exceeded', 'Compilation Error', 'Pending', 'Judging'], default: 'Pending' },
  detail:       { type: String, default: null },
  time:         { type: Number },
  memory:       { type: Number },
}, { timestamps: { createdAt: 'submittedAt', updatedAt: false } });

submissionSchema.index({ contestId: 1, problem: 1, user: 1, result: 1, submittedAt: 1 });
submissionSchema.index({ user: 1, submittedAt: -1 });
submissionSchema.index({ user: 1, problem: 1, contestId: 1, codeHash: 1 });

export default mongoose.model('Submission', submissionSchema);
