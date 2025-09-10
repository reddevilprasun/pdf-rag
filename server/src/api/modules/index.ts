import express from 'express';
import { PdfRoutes } from './pdf/pdf.route';
import { ChatRoutes } from './chat/chat.route';

const router = express.Router();

const moduleRoutes = [
  {
    path: '/pdf',
    route: PdfRoutes,
  },
  {
    path: '/chat',
    route: ChatRoutes,
  }
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;