import AppError from '../../errors/AppError';
import { removeUploadedFiles } from '../../middlewares/mediaUpload';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { AdminCourseService } from './admin-course.service';
import { AdminCourseValidation } from './admin-course.validation';

const param = (value: string | string[] | undefined, name: string) => {
  if (typeof value !== 'string' || !value) throw new AppError(400, `A valid ${name} is required`);
  return value;
};

const listCourses = catchAsync(async (_req, res) => {
  const data = await AdminCourseService.listCourses();
  sendResponse(res, { statusCode: 200, success: true, message: 'Courses retrieved successfully', data });
});

const getCourse = catchAsync(async (req, res) => {
  const data = await AdminCourseService.getCourse(param(req.params.courseId, 'course ID'));
  sendResponse(res, { statusCode: 200, success: true, message: 'Course retrieved successfully', data });
});

const createCourse = catchAsync(async (req, res) => {
  const data = await AdminCourseService.createCourse(req.body, req.user?.id);
  sendResponse(res, { statusCode: 201, success: true, message: 'Course created successfully', data });
});

const updateCourse = catchAsync(async (req, res) => {
  const data = await AdminCourseService.updateCourse(
    param(req.params.courseId, 'course ID'),
    req.body,
    req.user?.id,
  );
  sendResponse(res, { statusCode: 200, success: true, message: 'Course updated successfully', data });
});

const deleteCourse = catchAsync(async (req, res) => {
  await AdminCourseService.deleteCourse(param(req.params.courseId, 'course ID'), req.user?.id);
  sendResponse(res, { statusCode: 200, success: true, message: 'Course deleted successfully' });
});

const addLesson = catchAsync(async (req, res) => {
  const video = req.file;
  try {
    if (!video) throw new AppError(400, 'Choose a video file to upload');
    const body = await AdminCourseValidation.createLessonBody.parseAsync(req.body ?? {});
    const data = await AdminCourseService.addLesson(
      param(req.params.courseId, 'course ID'),
      body,
      {
        url: `${req.protocol}://${req.get('host')}/videos/${video.filename}`,
        originalName: video.originalname,
        size: video.size,
      },
      req.user?.id,
    );
    sendResponse(res, { statusCode: 201, success: true, message: 'Lesson uploaded successfully', data });
  } catch (error) {
    // The video is already on disk: don't keep it if the lesson was not saved
    await removeUploadedFiles([video]);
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
  addLesson,
  deleteLesson,
};
