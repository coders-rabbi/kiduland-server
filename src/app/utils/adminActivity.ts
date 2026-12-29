/* eslint-disable no-console */
import prisma from '../../db/db.config';

export type AdminActivityKind = 'course' | 'lesson' | 'game' | 'learner';

const clip = (text: string | undefined, max = 191) =>
  text === undefined ? undefined : text.length > max ? `${text.slice(0, max - 1)}…` : text;

/**
 * Adds a line to the admin dashboard's activity feed. Never throws: a failed
 * log must not undo the change it describes.
 */
export const logAdminActivity = async (
  kind: AdminActivityKind,
  title: string,
  detail?: string,
  administratorId?: string,
) => {
  try {
    await prisma.adminActivity.create({
      data: { kind, title: clip(title) as string, detail: clip(detail), administratorId },
    });
  } catch (error) {
    console.error('Could not log admin activity:', error);
  }
};
