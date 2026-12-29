import bcrypt from 'bcryptjs';
import prisma from '../../../db/db.config';
import {
  buildPrismaQuery,
  calculatePaginationMeta,
  QueryParams,
} from '../../builders/prismaBuilderQuery';
import AppError from '../../errors/AppError';
import {
  IKidsRegistrationCreate,
  IKidsRegistrationUpdate,
} from './kidsRegistration.type';

// Never expose the password hash.
const kidsRegistrationSelect = {
  id: true,
  learnerName: true,
  parentName: true,
  email: true,
  phone: true,
  relationshipWithChild: true,
  preferredLanguage: true,
  created_at: true,
  updated_at: true,
} as const;

const createKidsRegistrationIntoDB = async (
  payload: IKidsRegistrationCreate,
) => {
  const existing = await prisma.kidsRegistration.findUnique({
    where: { email: payload.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'A registration with this email already exists');
  }

  const hashedPassword = await bcrypt.hash(payload.password, 10);

  return prisma.kidsRegistration.create({
    data: { ...payload, password: hashedPassword },
    select: kidsRegistrationSelect,
  });
};

const getAllKidsRegistrationsFromDB = async (query: QueryParams) => {
  const { skip, take, where, orderBy, page } = buildPrismaQuery(query, {
    searchFields: ['learnerName', 'parentName', 'email', 'phone'],
  });

  const [data, totalItems] = await Promise.all([
    prisma.kidsRegistration.findMany({
      where,
      skip,
      take,
      orderBy,
      select: kidsRegistrationSelect,
    }),
    prisma.kidsRegistration.count({ where }),
  ]);

  return {
    meta: calculatePaginationMeta(totalItems, page, take),
    data,
  };
};

const getKidsRegistrationByIdFromDB = async (id: string) => {
  const registration = await prisma.kidsRegistration.findUnique({
    where: { id },
    select: kidsRegistrationSelect,
  });

  if (!registration) {
    throw new AppError(404, 'Kids registration not found');
  }

  return registration;
};

const updateKidsRegistrationIntoDB = async (
  id: string,
  payload: IKidsRegistrationUpdate,
) => {
  const registration = await prisma.kidsRegistration.findUnique({
    where: { id },
    select: { id: true, email: true },
  });

  if (!registration) {
    throw new AppError(404, 'Kids registration not found');
  }

  if (payload.email && payload.email !== registration.email) {
    const duplicate = await prisma.kidsRegistration.findUnique({
      where: { email: payload.email },
      select: { id: true },
    });

    if (duplicate) {
      throw new AppError(409, 'A registration with this email already exists');
    }
  }

  const data = { ...payload };
  if (data.password) {
    data.password = await bcrypt.hash(data.password, 10);
  }

  return prisma.kidsRegistration.update({
    where: { id },
    data,
    select: kidsRegistrationSelect,
  });
};

const deleteKidsRegistrationFromDB = async (id: string) => {
  const registration = await prisma.kidsRegistration.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!registration) {
    throw new AppError(404, 'Kids registration not found');
  }

  return prisma.kidsRegistration.delete({
    where: { id },
    select: kidsRegistrationSelect,
  });
};

export const KidsRegistrationService = {
  createKidsRegistrationIntoDB,
  getAllKidsRegistrationsFromDB,
  getKidsRegistrationByIdFromDB,
  updateKidsRegistrationIntoDB,
  deleteKidsRegistrationFromDB,
};
