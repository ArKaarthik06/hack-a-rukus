import fs from 'fs/promises';
import path from 'path';
import { v4 as uuid } from 'uuid';

const dirCodes = path.join(path.resolve(), 'codes');

export const generateFile = async (format, content) => {
  const jobID = uuid();
  const ext = format.toLowerCase() === 'c++' ? 'cpp' : format.toLowerCase() === 'python' ? 'py' : format.toLowerCase();
  const filename = `${jobID}.${ext}`;
  const filePath = path.join(dirCodes, filename);

  await fs.mkdir(dirCodes, { recursive: true });
  await fs.writeFile(filePath, content);
  return { filepath: filePath, uuid: jobID };
};
