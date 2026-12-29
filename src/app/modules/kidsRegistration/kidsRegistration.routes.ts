import { Router } from 'express';
import auth from '../../middlewares/auth';
import validation from '../../middlewares/validation';
import { KidsRegistrationController } from './kidsRegistration.controller';
import { kidsRegistrationValidation } from './kidsRegistration.validation';

const router = Router();

// Public: parents register themselves.
router.post(
  '/',
  validation(kidsRegistrationValidation.createKidsRegistrationSchemaValidation),
  KidsRegistrationController.createKidsRegistration,
);

router.get(
  '/',
  auth(),
  KidsRegistrationController.getAllKidsRegistrations,
);

router.get(
  '/:id',
  auth(),
  KidsRegistrationController.getKidsRegistrationById,
);

router.put(
  '/:id',
  auth(),
  validation(kidsRegistrationValidation.updateKidsRegistrationSchemaValidation),
  KidsRegistrationController.updateKidsRegistration,
);

router.delete(
  '/:id',
  auth(),
  KidsRegistrationController.deleteKidsRegistration,
);

export const KidsRegistrationRoutes = router;
