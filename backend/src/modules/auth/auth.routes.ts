
import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
    register,
    login,
} from "./auth.controller.js";

const router = Router();

// Customer registration
router.post("/register", register);

// User login
router.post("/login", login);
// Test authenticated user
router.get("/me", authenticate, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Authentication successful.",
        user: req.user,
    });
});
router.get(
    "/permission-test",
    authenticate,
    authorize("PRODUCT_CREATE"),
    (_req, res) => {
        res.status(200).json({
            success: true,
            message: "You have permission to create products.",
        });
    },
);
export default router;
