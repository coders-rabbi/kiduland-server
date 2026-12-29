import { Router } from 'express';
import auth from '../../middlewares/auth';
import { processUploads, upload } from '../../middlewares/multer';
import { runUpload, videoUpload } from '../../middlewares/mediaUpload';
import validation from '../../middlewares/validation';
import { AdminCourseController } from './admin-course.controller';
import { AdminCourseValidation } from './admin-course.validation';

// Mounted at /admin/courses. Admins only.
const router = Router();

router.get('/', auth(), AdminCourseController.listCourses);

router.post(
  '/',
  auth(),
  runUpload(upload.single('thumbnail')),
  // Before processUploads, so a refused request never leaves its picture on disk
  validation(AdminCourseValidation.createCourseValidation),
  processUploads,
  AdminCourseController.createCourse,
);

router.get('/:courseId', auth(), AdminCourseController.getCourse);

router.patch(
  '/:courseId',
  auth(),
  validation(AdminCourseValidation.updateCourseValidation),
  AdminCourseController.updateCourse,
);

router.delete('/:courseId', auth(), AdminCourseController.deleteCourse);

// Step 1 of a lesson upload: where the browser should send the video
router.post(
  '/:courseId/lessons/upload-url',
  auth(),
  validation(AdminCourseValidation.createUploadUrlValidation),
  AdminCourseController.createVideoUploadUrl,
);

/**
 * Step 2: saves the lesson. title, description?, isFreePreview?, durationSeconds?, plus either
 *   videoKey, fileName  (JSON) when the video already went straight to the bucket, or
 *   video               (multipart file) when files are kept on this server.
 */
router.post(
  '/:courseId/lessons',
  auth(),
  runUpload(videoUpload.single('video')),
  AdminCourseController.addLesson,
);

router.delete('/:courseId/lessons/:lessonId', auth(), AdminCourseController.deleteLesson);

export const AdminCourseRoutes = router;
