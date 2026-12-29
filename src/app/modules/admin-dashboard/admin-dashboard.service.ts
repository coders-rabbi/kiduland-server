import prisma from '../../../db/db.config';

/**
 * Numbers for the admin overview. Game totals are not here: the website
 * counts its own game library, uploaded games included.
 */
const getStats = async () => {
  const [courses, publishedCourses, videos, learners, uploadedGames] = await Promise.all([
    prisma.course.count(),
    prisma.course.count({ where: { status: 'published' } }),
    prisma.courseLesson.count(),
    prisma.kidsRegistration.count(),
    prisma.game.count(),
  ]);
  return { courses, publishedCourses, videos, learners, uploadedGames };
};

/** Latest admin changes plus new learner sign-ups, newest first. */
const getActivity = async (limit: number) => {
  const [activities, learners] = await Promise.all([
    prisma.adminActivity.findMany({ orderBy: { created_at: 'desc' }, take: limit }),
    prisma.kidsRegistration.findMany({
      orderBy: { created_at: 'desc' },
      take: limit,
      select: { id: true, learnerName: true, parentName: true, created_at: true },
    }),
  ]);

  return [
    ...activities.map((a) => ({
      id: a.id,
      kind: a.kind,
      title: a.title,
      detail: a.detail ?? undefined,
      at: a.created_at.toISOString(),
    })),
    ...learners.map((l) => ({
      id: `learner-${l.id}`,
      kind: 'learner',
      title: `New learner: ${l.learnerName}`,
      detail: `Parent: ${l.parentName}`,
      at: l.created_at.toISOString(),
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
};

export const AdminDashboardService = { getStats, getActivity };
