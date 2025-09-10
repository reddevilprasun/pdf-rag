import { ExpressRequestWithAuth } from '@clerk/express';

declare global {
  namespace Express {
    // Merge the Clerk-provided 'auth' method into the global Request interface
    interface Request {
      auth: ExpressRequestWithAuth['auth'];
    }
  }
}

// This export is needed to make the file a module
export {};