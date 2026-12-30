import {
  errorCodes,
  isErrorWithCode,
  pick,
  types,
} from '@react-native-documents/picker';
import { Platform } from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';
import {
  resumeDownloadPath,
  type PickedFile,
  type Resume,
} from '../api/applying';
import { ApiError, withToken } from '../api/client';
import { API_BASE_URL } from '../config';

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
const extension = (filename: string) =>
  filename.split('.').pop()?.toLowerCase() ?? '';

/** The chosen file, or null when the user closed the picker. */
export async function pickResume(): Promise<
  (PickedFile & { size: number | null }) | null
> {
  try {
    const [file] = await pick({ type: [types.pdf, types.doc, types.docx] });
    const name = file.name || 'resume.pdf';
    return {
      uri: file.uri,
      name,
      type: file.type || MIME[extension(name)] || 'application/octet-stream',
      size: file.size,
    };
  } catch (error) {
    if (
      isErrorWithCode(error) &&
      error.code === errorCodes.OPERATION_CANCELED
    ) {
      return null;
    }
    throw error;
  }
}

const { fs } = ReactNativeBlobUtil;
const folder = `${fs.dirs.CacheDir}/resumes`;

/** Downloaded resumes hold personal details, so they are not kept around. */
export const clearResumeFiles = () => fs.unlink(folder).catch(() => {});

export async function openResume(resume: Resume) {
  await clearResumeFiles();
  const path = `${folder}/${resume.filename.replace(/[/\\]/g, '_')}`;
  await withToken(async accessToken => {
    let status: number;
    try {
      const response = await ReactNativeBlobUtil.config({
        path,
        timeout: 60000,
      }).fetch('GET', `${API_BASE_URL}${resumeDownloadPath(resume.id)}`, {
        Authorization: `Bearer ${accessToken}`,
      });
      status = response.info().status;
    } catch {
      throw new ApiError(
        0,
        'Could not reach the server. Check your internet connection.',
      );
    }
    if (status !== 200) {
      throw new ApiError(status, 'Could not download this resume.');
    }
  });
  if (Platform.OS === 'ios') {
    await ReactNativeBlobUtil.ios.previewDocument(path);
  } else {
    await ReactNativeBlobUtil.android.actionViewIntent(
      path,
      MIME[extension(resume.filename)] ?? '*/*',
    );
  }
}
