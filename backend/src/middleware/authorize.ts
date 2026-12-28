
import type { RequestHandler } from "express";
import { db } from "../prisma/db.js";

export const authorize = (
    permissionCode: string,
): RequestHandler => {
    const code = permissionCode.trim();

    if (!code) {
        throw new Error("Permission code cannot be empty.");
    }

    return async (req, res, next) => {
        // 1. Ensure the user is authenticated.
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: "Authentication is required.",
            });
            return;
        }

        try {
            const { id: userId, roleId } = req.user;

            // 2. Find the requested permission.
            const permission = await db.orm.public.Permission
                .where({ code })
                .first();

            if (!permission) {
                throw new Error(
                    `Permission "${code}" does not exist in the database.`,
                );
            }

            // 3. Check for an individual user permission override.
            const userPermission = await db.orm.public.UserPermission
                .where({
                    userId,
                    permissionId: permission.id,
                })
                .first();

            if (userPermission) {
                if (userPermission.effect === "REVOKE") {
                    res.status(403).json({
                        success: false,
                        message: "You do not have permission to perform this action.",
                    });
                    return;
                }

                if (userPermission.effect === "GRANT") {
                    next();
                    return;
                }
            }

            // 4. If no individual override exists, check the user's role.
            const rolePermission = await db.orm.public.RolePermission
                .where({
                    roleId,
                    permissionId: permission.id,
                })
                .first();

            if (!rolePermission) {
                res.status(403).json({
                    success: false,
                    message: "You do not have permission to perform this action.",
                });
                return;
            }

            // 5. Permission granted.
            next();
        } catch (error) {
            next(error);
        }
    };
};
