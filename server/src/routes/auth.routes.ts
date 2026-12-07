import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import { getActiveUserById, loginWithCredentials } from '../services/auth.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

const loginBodySchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export const authRouter = Router();

authRouter.post(
  '/login',
  asyncHandler(async (req: Request, res: Response) => {
    const body = loginBodySchema.parse(req.body ?? {});
    const data = await loginWithCredentials(body.username, body.password);
    return sendSuccess(res, data);
  })
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      throw new AppError('Autentikasi diperlukan.', 401);
    }
    const user = await getActiveUserById(req.user.id);
    return sendSuccess(res, { user });
  })
);

authRouter.post(
  '/logout',
  requireAuth,
  asyncHandler(async (_req: Request, res: Response) => {
    return sendSuccess(res, { message: 'Logout berhasil.' });
  })
);
