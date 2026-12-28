
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./modules/auth/auth.routes.js";
import { notFound } from "./middleware/notFound.js";
const app = express();

app.use(helmet());


app.use(
    cors({
        origin: "http://localhost:5173",
        credentials: true,
    }),
);

// Parse JSON request bodies
app.use(express.json({ limit: "1mb" }));

// Health check
app.get("/api/health", (_req, res) => {
    res.status(200).json({
        success: true,
        message: "Fashion platform API is running",
        timestamp: new Date().toISOString(),
    });
});

// Authentication routes
app.use("/api/auth", authRoutes);

app.use(notFound);

// Centralized error handling
app.use(errorHandler);

export default app;
