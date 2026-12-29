import { QueryParams } from '../../builders/prismaBuilderQuery';
import AppError from '../../errors/AppError';
import catchAsync from '../../utils/catchAsync'; 
import sendResponse from '../../utils/sendResponse';
import { KidsRegistrationService } from './kidsRegistration.service';

const getRegistrationId = (id: string | string[] | undefined) => {
  if (typeof id !== 'string' || !id) {
    throw new AppError(400, 'A valid kids registration ID is required');
  }
  return id;
};

const createKidsRegistration = catchAsync(async (req, res) => {
  const data = await KidsRegistrationService.createKidsRegistrationIntoDB(
    req.body,
  );
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Kids registration created successfully',
    data,
  });
});

const getAllKidsRegistrations = catchAsync(async (req, res) => {
  const response = await KidsRegistrationService.getAllKidsRegistrationsFromDB(
    req.query as unknown as QueryParams,
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Kids registrations retrieved successfully',
    meta: response.meta,
    data: response.data,
  });
});

const getKidsRegistrationById = catchAsync(async (req, res) => {
  const data = await KidsRegistrationService.getKidsRegistrationByIdFromDB(
    getRegistrationId(req.params.id),
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Kids registration retrieved successfully',
    data,
  });
});

const updateKidsRegistration = catchAsync(async (req, res) => {
  const data = await KidsRegistrationService.updateKidsRegistrationIntoDB(
    getRegistrationId(req.params.id),
    req.body,
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Kids registration updated successfully',
    data,
  });
});

const deleteKidsRegistration = catchAsync(async (req, res) => {
  const data = await KidsRegistrationService.deleteKidsRegistrationFromDB(
    getRegistrationId(req.params.id),
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Kids registration deleted successfully',
    data,
  });
});

export const KidsRegistrationController = {
  createKidsRegistration,
  getAllKidsRegistrations,
  getKidsRegistrationById,
  updateKidsRegistration,
  deleteKidsRegistration,
};
