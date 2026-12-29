import { Prisma } from "../../../generated/prisma/client";

export interface QueryParams {
  searchTerm?: string;
  filter?: Record<string, any> | string;
  orderBy?: string | Record<string, any>;
  page?: string | number;
  limit?: string | number;
  academicSessionId?:string;
  class_id?: string;
  program_id?: string;
  department_id?: string;
}

export interface BuilderOptions {
  searchFields?: string[];
}

const safeParseJSON = (value: unknown, fallback: any) => {
  if (!value) return fallback;

  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }

  if (typeof value === 'object') return value;
  return fallback;
}

export const buildPrismaQuery = (query: QueryParams, options: BuilderOptions = {}) => {
  const requestedPage = Number(query.page);
  const requestedLimit = Number(query.limit);
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit =
    Number.isSafeInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 100)
      : 10;
  const skip = (page - 1) * limit;
  const take = limit;

  const parsedFilter = safeParseJSON(query.filter, {});
  const parsedOrderBy = safeParseJSON(query.orderBy, { created_at: 'desc' });
  
  const searchConditions: Prisma.Enumerable<any> = [];

  if (query.searchTerm && options.searchFields?.length) {
    const searchConditionsArray = options.searchFields.map((field) =>
      field.split('.').reduceRight<Record<string, unknown>>(
        (condition, key) => ({ [key]: condition }),
        { contains: query.searchTerm },
      ),
    );
    searchConditions.push({ OR: searchConditionsArray });
  }

  const where = {
    ...parsedFilter,
    ...(searchConditions.length > 0 ? { AND: searchConditions } : {}),
  };

  return {
    skip,
    take,
    where,
    orderBy: parsedOrderBy,
    page,
  };
};

export const calculatePaginationMeta = (totalItems: number, page: number, limit: number) => {
  return {
    totalItems,
    currentPage: page,
    totalPages: Math.ceil(totalItems / limit),
    limit,
  };
};
