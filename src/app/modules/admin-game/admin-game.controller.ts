import { removeUploadedFiles } from '../../middlewares/mediaUpload';
import catchAsync from '../../utils/catchAsync';
import sendResponse from '../../utils/sendResponse';
import { AdminGameService, GameFiles } from './admin-game.service';
import { uploadGameBody } from './admin-game.validation';

const uploadGame = catchAsync(async (req, res) => {
  const fields = (req.files ?? {}) as Record<string, Express.Multer.File[] | undefined>;
  const files: GameFiles = {
    zip: fields.zip?.[0],
    files: fields.files,
    thumbnail: fields.thumbnail?.[0],
  };
  try {
    const body = await uploadGameBody.parseAsync(req.body ?? {});
    const data = await AdminGameService.uploadGame(body, files, req.user?.id);
    sendResponse(res, { statusCode: 201, success: true, message: 'Game uploaded successfully', data });
  } finally {
    // Multer's temporary copies are never needed after this request
    await removeUploadedFiles([files.zip, files.thumbnail, ...(files.files ?? [])]);
  }
});

export const AdminGameController = { uploadGame };
