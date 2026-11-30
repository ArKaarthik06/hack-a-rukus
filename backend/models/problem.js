import mongoose from 'mongoose';

const langMapSchema = new mongoose.Schema(
  {
    py: { type: String, default: '' },
    cpp: { type: String, default: '' },
    java: { type: String, default: '' },
  },
  { _id: false }
);

const problemSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  score: { type: Number, required: true },
  codeBase: { type: String, default: '' },
  boilerplates: { type: langMapSchema, default: () => ({}) },
  drivers: { type: langMapSchema, default: () => ({}) },
  testcases: [
    {
      input: { type: String },
      output: { type: String, required: true }
    }
  ],
  constraintLimit: { type: Number, required: true },
}, { timestamps: true });

export default mongoose.model('Problem', problemSchema);
