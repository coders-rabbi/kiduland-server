import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { AdminDashboardService } from './admin-dashboard.service';
import { PresenceService } from '../presence/presence.service';

const getStats = catchAsync(async (_req, res) => {
  const data = await AdminDashboardService.getStats();
  sendResponse(res, { statusCode: 200, success: true, message: 'Stats retrieved successfully', data });
});

const getActivity = catchAsync(async (req, res) => {
  const requested = Number(req.query.limit);
  const limit = Number.isInteger(requested) ? Math.min(50, Math.max(1, requested)) : 10;
  const data = await AdminDashboardService.getActivity(limit);
  sendResponse(res, { statusCode: 200, success: true, message: 'Activity retrieved successfully', data });
});

const getLiveUsers = catchAsync(async (_req, res) => {
  const data = { liveUsers: PresenceService.countLive() };
  sendResponse(res, { statusCode: 200, success: true, message: 'Live users retrieved successfully', data });
});

export const AdminDashboardController = { getStats, getActivity, getLiveUsers };
