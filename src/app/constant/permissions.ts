const createCrudPermission = <const T extends string>(model: T) =>
  ({
    create: `${model}.create`,
    view: `${model}.view`,
    edit: `${model}.edit`,
    delete: `${model}.delete`,
  }) as const;

// ─────────────────────────────────────────────────────────────────────────
// RBAC
// ─────────────────────────────────────────────────────────────────────────

const administration = {
  administrator: createCrudPermission('administrator'),
  role: createCrudPermission('role'),
  userRole: createCrudPermission('userRole'),
  permission: createCrudPermission('permission'),
  rolePermission: createCrudPermission('rolePermission'),
} as const;

const dashboard = {
  view: 'dashboard.view',
} as const;

// ─────────────────────────────────────────────────────────────────────────
// Fact-checking content
// ─────────────────────────────────────────────────────────────────────────

const factChecking = {
  news: createCrudPermission('news'),
  claimSources: createCrudPermission('claimSources'),
  newsCategory: createCrudPermission('newsCategory'),
  claimType: createCrudPermission('claimType'),
  politicalParty: createCrudPermission('politicalParty'),
  dashboard: createCrudPermission('dashboard'),
} as const;

// ─────────────────────────────────────────────────────────────────────────
// Website content
// ─────────────────────────────────────────────────────────────────────────

const website = {
  generalContactInfo: createCrudPermission('generalContactInfo'),
  faq: createCrudPermission('faq'),
  socialMedia: createCrudPermission('socialMedia'),
  contactUs: createCrudPermission('contactUs'),
  aboutUs: createCrudPermission('aboutUs'),
  whoWeAre: createCrudPermission('whoWeAre'),
  whoWeAreItem: createCrudPermission('whoWeAreItem'),
  ourMission: createCrudPermission('ourMission'),
  whyImportant: createCrudPermission('whyImportant'),
  ourStandard: createCrudPermission('ourStandard'),
  converge: createCrudPermission('converge'),
  ourIntegrityCommitment: createCrudPermission('ourIntegrityCommitment'),
  subscribe: createCrudPermission('subscribe'),
  customAdd: createCrudPermission('customAdd'),
} as const;

// ─────────────────────────────────────────────────────────────────────────
// Kids
// ─────────────────────────────────────────────────────────────────────────

const kids = {
  kidsRegistration: createCrudPermission('kidsRegistration'),
} as const;

export const permissions = {
  administration,
  dashboard,
  factChecking,
  website,
  kids,
} as const;

type PermissionValue<T> = T extends string
  ? T
  : T extends readonly unknown[]
    ? PermissionValue<T[number]>
    : T extends object
      ? PermissionValue<T[keyof T]>
      : never;

export type Permission = PermissionValue<typeof permissions>;

const collectPermissions = (value: unknown): string[] => {
  if (typeof value === 'string') {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => collectPermissions(item));
  }

  if (value && typeof value === 'object') {
    return Object.values(value).flatMap((item) => collectPermissions(item));
  }

  return [];
};

export const allPermissions = collectPermissions(permissions) as Permission[];