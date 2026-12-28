
import type { RequestHandler } from "express";
import {
    AuthServiceError,
    registerCustomer,
    loginCustomer,
} from "./auth.service.js";

// ==========================================
// Customer Registration Controller
// ==========================================

export const register: RequestHandler = async (
    req,
    res,
    next,
) => {
    try {
        // 1. Read information submitted by the frontend.
        const { name, email, password } = req.body;

        // 2. Validate the request data types.
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            res.status(400).json({
                success: false,
                message: "Name, email, and password are required.",
            });
            return;
        }

        // 3. Call the authentication service.
        const customer = await registerCustomer({
            name,
            email,
            password,
        });

        // 4. Return a successful response.
        res.status(201).json({
            success: true,
            message: "Customer account created successfully.",
            data: customer,
        });
    } catch (error) {
        // 5. Handle known authentication errors.
        if (error instanceof AuthServiceError) {
            res.status(error.statusCode).json({
                success: false,
                message: error.message,
            });
            return;
        }

        // 6. Forward unexpected errors.
        next(error);
    }
};

// ==========================================
// Customer Login Controller
// ==========================================

export const login: RequestHandler = async (
    req,
    res,
    next,
) => {
    try {
        // 1. Read login information.
        const { email, password } = req.body;

        // 2. Validate the request data types.
        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            res.status(400).json({
                success: false,
                message: "Email and password are required.",
            });
            return;
        }

        // 3. Call the authentication service.
        const result = await loginCustomer({
            email,
            password,
        });

        // 4. Return the access token and user information.
        res.status(200).json({
            success: true,
            message: "Login successful.",
            data: result,
        });
    } catch (error) {
        // 5. Handle known authentication errors.
        if (error instanceof AuthServiceError) {
            res.status(error.statusCode).json({
                success: false,
                message: error.message,
            });
            return;
        }

        // 6. Forward unexpected errors.
        next(error);
    }
};
