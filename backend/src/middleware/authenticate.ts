
import type { RequestHandler } from "express";
import { jwtVerify } from "jose";
import { db } from "../prisma/db.js";

export interface AuthenticatedUser {
    id: number;
    name: string;
    email: string;
    roleId: number;
    roleCode: string;
}

declare global {
    namespace Express {
        interface Request {
            user?: AuthenticatedUser;
        }
    }
}

export const authenticate: RequestHandler = async (req, res, next) => {
    // 1. Read the Authorization header.
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
        res.status(401).json({
            success: false,
            message: "Authentication token is required.",
        });
        return;
    }

    const token = authorization.slice(7).trim();

    if (!token) {
        res.status(401).json({
            success: false,
            message: "Authentication token is missing.",
        });
        return;
    }

    // 2. Load the JWT secret.
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET is not configured.");
    }

    // 3. Verify the JWT.
    let userId: number;

    try {
        const { payload } = await jwtVerify(
            token,
            new TextEncoder().encode(secret),
            { algorithms: ["HS256"] },
        );

        if (
            typeof payload.sub !== "string" ||
            !/^[1-9]\d*$/.test(payload.sub) ||
            typeof payload.exp !== "number" ||
            payload.exp <= Math.floor(Date.now() / 1000)
        ) {
            res.status(401).json({
                success: false,
                message: "Invalid or expired authentication token.",
            });
            return;
        }

        userId = Number(payload.sub);

        if (!Number.isSafeInteger(userId)) {
            res.status(401).json({
                success: false,
                message: "Invalid authentication token.",
            });
            return;
        }
    } catch {
        res.status(401).json({
            success: false,
            message: "Invalid or expired authentication token.",
        });
        return;
    }

    // 4. Retrieve the current user from the database.
    const user = await db.orm.public.User
        .where({ id: userId })
        .first();

    if (!user || user.status !== "ACTIVE") {
        res.status(401).json({
            success: false,
            message: "Your account is unavailable. Please log in again.",
        });
        return;
    }

    // 5. Retrieve the user's current role.
    const role = await db.orm.public.Role
        .where({ id: user.roleId })
        .first();

    if (!role) {
        res.status(403).json({
            success: false,
            message: "Your account has no valid role.",
        });
        return;
    }

    // 6. Attach safe user information to the request.
    req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        roleId: user.roleId,
        roleCode: role.code,
    };

    next();
};
