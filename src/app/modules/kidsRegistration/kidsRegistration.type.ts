export interface IKidsRegistrationCreate {
  learnerName: string;
  parentName: string;
  email: string;
  phone: string;
  password: string;
  relationshipWithChild: string;
  preferredLanguage: string;
}

export type IKidsRegistrationUpdate = Partial<IKidsRegistrationCreate>;
