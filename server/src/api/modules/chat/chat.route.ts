import express from 'express';
import { requireAuth } from '@clerk/express';
import { ChatController } from './chat.controller';

const router = express.Router();

router.post('/', requireAuth(), ChatController.postMessage);

export const ChatRoutes = router;