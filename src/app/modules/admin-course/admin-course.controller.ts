import type { Request } from 'express';
import AppError from '../../errors/AppError';
import { MAX_VIDEO_BYTES, VIDEO_EXTENSIONS, removeUploadedFiles } from '../../middlewares/mediaUpload';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { createUploadUrl, fileUrl, findFile, newFileKey, removeFile } from '../../utils/storage';
import { AdminCourseService } from './admin-course.service';
import { AdminCourseValidation } from './admin-course.validation';

const param = (value: string | string[] | undefined, name: string) => {
  if (typeof value !== 'string' || !value) throw new AppError(400, `A valid ${name} is required`);
  return value;
};

/** The database holds storage keys; responses carry addresses a browser can open. */
const lessonWithUrl = <T extends { videoUrl: string }>(req: Request, lesson: T): T => ({
  ...lesson,
  videoUrl: fileUrl(req, lesson.videoUrl),
});
const courseWithUrls = <T extends { thumbnailUrl: string | null; lessons: { videoUrl: string }[] }>(
  req: Request,
  course: T,
): T => ({
  ...course,
  thumbnailUrl: course.thumbnailUrl && fileUrl(req, course.thumbnailUrl),
  lessons: course.lessons.map((lesson) => lessonWithUrl(req, lesson)),
});

const listCourses = catchAsync(async (req, res) => {
  const courses = await AdminCourseService.listCourses();
  const data = courses.map((course) => courseWithUrls(req, course));
  sendResponse(res, { statusCode: 200, success: true, message: 'Courses retrieved successfully', data });
});

const getCourse = catchAsync(async (req, res) => {
  const course = await AdminCourseService.getCourse(param(req.params.courseId, 'course ID'));
  const data = courseWithUrls(req, course);
  sendResponse(res, { statusCode: 200, success: true, message: 'Course retrieved successfully', data });
});

const createCourse = catchAsync(async (req, res) => {
  const course = await AdminCourseService.createCourse(req.body, req.user?.id);
  const data = courseWithUrls(req, course);
  sendResponse(res, { statusCode: 201, success: true, message: 'Course created successfully', data });
});

const updateCourse = catchAsync(async (req, res) => {
  const course = await AdminCourseService.updateCourse(
    param(req.params.courseId, 'course ID'),
    req.body,
    req.user?.id,
  );
  const data = courseWithUrls(req, course);
  sendResponse(res, { statusCode: 200, success: true, message: 'Course updated successfully', data });
});

const deleteCourse = catchAsync(async (req, res) => {
  await AdminCourseService.deleteCourse(param(req.params.courseId, 'course ID'), req.user?.id);
  sendResponse(res, { statusCode: 200, success: true, message: 'Course deleted successfully' });
});

const createVideoUploadUrl = catchAsync(async (req, res) => {
  await AdminCourseService.getCourse(param(req.params.courseId, 'course ID'));
  const { contentType, size } = req.body as { contentType: string; size: number };
  const key = newFileKey('videos', 'lesson', VIDEO_EXTENSIONS[contentType]);
  const uploadUrl = await createUploadUrl(key, contentType, size);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Upload address created',
    // Null: no bucket, so the video is sent to this server with the lesson
    data: uploadUrl ? { uploadUrl, videoKey: key } : null,
  });
});

/** A video the browser put in the bucket itself: check what really arrived. */
const checkDirectUpload = async (key: string, fileName?: string) => {
  const stored = await findFile(key);
  if (!stored) throw new AppError(400, 'The video did not reach the storage. Please upload it again.');
  if (!stored.size || stored.size > MAX_VIDEO_BYTES || !(stored.contentType in VIDEO_EXTENSIONS)) {
    throw new AppError(400, 'Only MP4, WebM or MOV videos under the upload limit are accepted.');
  }
  return { key, originalName: fileName ?? key, size: stored.size };
};

const addLesson = catchAsync(async (req, res) => {
  const file = req.file;
  // Only this request's own video may be cleaned up, never one a lesson already uses
  let directKey: string | undefined;
  try {
    const body = await AdminCourseValidation.createLessonBody.parseAsync(req.body ?? {});
    if (!file && !body.videoKey) throw new AppError(400, 'Choose a video file to upload');
    if (!file && body.videoKey) {
      if (await AdminCourseService.isVideoInUse(body.videoKey)) {
        throw new AppError(409, 'This video already belongs to a lesson');
      }
      directKey = body.videoKey;
    }

    const video = file
      ? { key: `videos/${file.filename}`, originalName: file.originalname, size: file.size }
      : await checkDirectUpload(body.videoKey as string, body.fileName);
    const lesson = await AdminCourseService.addLesson(
      param(req.params.courseId, 'course ID'),
      body,
      video,
      req.user?.id,
    );
    const data = lessonWithUrl(req, lesson);
    sendResponse(res, { statusCode: 201, success: true, message: 'Lesson uploaded successfully', data });
  } catch (error) {
    // The video is already stored: don't keep it if the lesson was not saved
    await removeUploadedFiles([file]);
    if (directKey) await removeFile(directKey);
    throw error;
  }
});

const deleteLesson = catchAsync(async (req, res) => {
  await AdminCourseService.deleteLesson(
    param(req.params.courseId, 'course ID'),
    param(req.params.lessonId, 'lesson ID'),
    req.user?.id,
  );
  sendResponse(res, { statusCode: 200, success: true, message: 'Lesson deleted successfully' });
});

export const AdminCourseController = {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse,
  createVideoUploadUrl,
  addLesson,
  deleteLesson,
};
