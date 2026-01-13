import { Response } from 'express';
import { ZodError } from 'zod';

/**
 * Standard error response structure
 */
export interface ErrorResponse {
  error: string;
  details?: any;
}

/**
 * Sends a standardized error response
 */
export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  details?: any
): void {
  const response: ErrorResponse = { error: message };
  if (details) {
    response.details = details;
  }
  res.status(statusCode).json(response);
}

/**
 * Handles validation errors from Zod
 */
export function handleValidationError(res: Response, error: ZodError): void {
  console.warn('Validation error:', error.errors);
  sendError(res, 400, 'Validation error', error.errors);
}

/**
 * Handles generic errors with appropriate status codes
 */
export function handleError(res: Response, error: unknown, context?: string): void {
  if (error instanceof ZodError) {
    handleValidationError(res, error);
    return;
  }

  // Log the error for debugging
  console.error('Error occurred:', {
    context,
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined
  });

  // Send generic error response
  sendError(res, 500, 'Internal server error');
}

/**
 * Common error responses
 */
export const ErrorResponses = {
  notAuthenticated: (res: Response) => sendError(res, 401, 'Not authenticated'),
  forbidden: (res: Response, message = 'Forbidden') => sendError(res, 403, message),
  notFound: (res: Response, resource = 'Resource') => sendError(res, 404, `${resource} not found`),
  badRequest: (res: Response, message: string) => sendError(res, 400, message),
  unauthorized: (res: Response, message = 'Invalid credentials') => sendError(res, 401, message),
  serverError: (res: Response, message = 'Internal server error') => sendError(res, 500, message),
};
