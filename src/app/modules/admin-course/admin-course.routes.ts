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

// multipart/form-data: video, title, description?, isFreePreview?, durationSeconds?
router.post(
  '/:courseId/lessons',
  auth(),
  runUpload(videoUpload.single('video')),
  AdminCourseController.addLesson,
);

router.delete('/:courseId/lessons/:lessonId', auth(), AdminCourseController.deleteLesson);

export const AdminCourseRoutes = router;
