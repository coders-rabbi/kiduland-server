import prisma from '../../../db/db.config';
import AppError from '../../errors/AppError';
import { logAdminActivity } from '../../utils/adminActivity';
import { removeFile } from '../../utils/storage';
import { TCreateCourse, TCreateLesson, TUpdateCourse } from './admin-course.validation';

const withLessons = { lessons: { orderBy: { order: 'asc' } } } as const;

const findCourseOrThrow = async (courseId: string) => {
  const course = await prisma.course.findUnique({ where: { id: courseId }, include: withLessons });
  if (!course) throw new AppError(404, 'Course not found');
  return course;
};

/** The web address must stay unique: it is the course's public link. */
const assertSlugIsFree = async (slug: string, courseId?: string) => {
  const taken = await prisma.course.findUnique({ where: { slug }, select: { id: true } });
  if (taken && taken.id !== courseId) {
    throw new AppError(409, 'Another course already uses this web address');
  }
};

const listCourses = () =>
  prisma.course.findMany({ orderBy: { created_at: 'desc' }, include: withLessons });

const getCourse = (courseId: string) => findCourseOrThrow(courseId);

const createCourse = async (payload: TCreateCourse, adminId?: string) => {
  const { thumbnail, ...data } = payload;
  let course;
  try {
    await assertSlugIsFree(data.slug);
    course = await prisma.course.create({
      data: {
        ...data,
        thumbnailUrl: thumbnail,
        publishedAt: data.status === 'published' ? new Date() : null,
      },
      include: withLessons,
    });
  } catch (error) {
    // The thumbnail is already on disk: don't keep it if the course was not saved
    if (thumbnail) await removeFile(thumbnail);
    throw error;
  }
  await logAdminActivity(
    'course',
    `Course created: ${course.title}`,
    course.status === 'published' ? 'Published' : 'Draft',
    adminId,
  );
  return course;
};

const updateCourse = async (courseId: string, payload: TUpdateCourse, adminId?: string) => {
  const before = await findCourseOrThrow(courseId);
  if (payload.slug) await assertSlugIsFree(payload.slug, courseId);
  const course = await prisma.course.update({
    where: { id: courseId },
    data: {
      ...payload,
      // First publish only: the date search engines see must not move later
      ...(payload.status === 'published' && !before.publishedAt ? { publishedAt: new Date() } : {}),
    },
    include: withLessons,
  });
  const title =
    payload.status && payload.status !== before.status
      ? `Course ${payload.status === 'published' ? 'published' : 'moved to draft'}: ${course.title}`
      : `Course updated: ${course.title}`;
  await logAdminActivity('course', title, undefined, adminId);
  return course;
};

const deleteCourse = async (courseId: string, adminId?: string) => {
  const course = await findCourseOrThrow(courseId);
  await prisma.course.delete({ where: { id: courseId } });
  // Files go after the rows, so a failed delete never leaves rows pointing at nothing
  await Promise.all(course.lessons.map((lesson) => removeFile(lesson.videoUrl)));
  if (course.thumbnailUrl) await removeFile(course.thumbnailUrl);
  await logAdminActivity('course', `Course deleted: ${course.title}`, undefined, adminId);
};

const addLesson = async (
  courseId: string,
  payload: TCreateLesson,
  video: { key: string; originalName: string; size: number },
  adminId?: string,
) => {
  const course = await findCourseOrThrow(courseId);
  const lesson = await prisma.$transaction(async (tx) => {
    const last = await tx.courseLesson.aggregate({ where: { courseId }, _max: { order: true } });
    const created = await tx.courseLesson.create({
      data: {
        courseId,
        title: payload.title,
        description: payload.description || null,
        isFreePreview: payload.isFreePreview,
        durationSeconds: payload.durationSeconds,
        order: (last._max.order ?? 0) + 1,
        videoUrl: video.key,
        fileName: video.originalName.slice(0, 191),
        fileSize: video.size,
      },
    });
    await tx.course.update({ where: { id: courseId }, data: { updated_at: new Date() } });
    return created;
  });
  await logAdminActivity('lesson', `Video lesson added: ${lesson.title}`, course.title, adminId);
  return lesson;
};

/** One stored video belongs to one lesson: deleting a lesson deletes its file. */
const isVideoInUse = async (key: string) =>
  (await prisma.courseLesson.count({ where: { videoUrl: key } })) > 0;

const deleteLesson = async (courseId: string, lessonId: string, adminId?: string) => {
  const lesson = await prisma.courseLesson.findFirst({
    where: { id: lessonId, courseId },
    include: { course: { select: { title: true } } },
  });
  if (!lesson) throw new AppError(404, 'Lesson not found');

  await prisma.$transaction(async (tx) => {
    await tx.courseLesson.delete({ where: { id: lessonId } });
    // Close the gap so the order stays 1, 2, 3...
    await tx.courseLesson.updateMany({
      where: { courseId, order: { gt: lesson.order } },
      data: { order: { decrement: 1 } },
    });
  });
  await removeFile(lesson.videoUrl);
  await logAdminActivity('lesson', `Video lesson removed: ${lesson.title}`, lesson.course.title, adminId);
};

export const AdminCourseService = {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse,
  addLesson,
  isVideoInUse,
  deleteLesson,
};
