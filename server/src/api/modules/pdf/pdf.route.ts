import express from 'express';
import multer from 'multer'
import { UserController } from './pdf.controller';
const upload = multer({ dest: 'uploads/'})

const router = express.Router();

router.post('/upload/pdf',upload.single('pdf'))
router.get('/:id', UserController.getUser);

export const UserRoutes = router;