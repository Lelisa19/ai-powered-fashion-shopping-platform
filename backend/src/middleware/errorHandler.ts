
import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (
    error,
    _req,
    res,
    _next,
) => {
    // Log the actual error on the backend.
    console.error("Application error:", error);

    // Return a safe response to the client.
    res.status(500).json({
        success: false,
        message: "An unexpected server error occurred.",
    });
};
