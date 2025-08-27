import { Request, Response } from 'express';

const getUser = (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'User data retrieved successfully!',
    data: { id: 1, name: 'John Doe' },
  });
};

export const UserController = {
  getUser,
};