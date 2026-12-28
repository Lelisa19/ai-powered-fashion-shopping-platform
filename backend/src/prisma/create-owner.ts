import "dotenv/config";
import argon2 from "argon2";
import { db } from "./db.js";

async function createOwner() {
    const name = process.env.OWNER_NAME?.trim();
    const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
    const password = process.env.OWNER_PASSWORD;

    // Validate owner information
    if (!name || !email || !password) {
        throw new Error(
            "OWNER_NAME, OWNER_EMAIL, and OWNER_PASSWORD must be configured.",
        );
    }

    if (name.length < 2 || name.length > 100) {
        throw new Error("Owner name must contain 2 to 100 characters.");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("Please provide a valid owner email.");
    }

    if (
        password.length < 12 ||
        Buffer.byteLength(password, "utf8") > 128
    ) {
        throw new Error(
            "Owner password must contain at least 12 characters and cannot exceed 128 bytes.",
        );
    }

    // Check whether the OWNER role exists
    const ownerRole = await db.orm.public.Role
        .where({ code: "OWNER" })
        .first();

    if (!ownerRole) {
        throw new Error("OWNER role does not exist. Run the database seed first.");
    }

    // Prevent duplicate owner initialization
    const existingOwner = await db.orm.public.User
        .where({ roleId: ownerRole.id })
        .first();

    if (existingOwner) {
        throw new Error(
            "A Platform Owner already exists. Owner initialization is not allowed again.",
        );
    }

    // Prevent duplicate email addresses
    const existingUser = await db.orm.public.User
        .where({ email })
        .first();

    if (existingUser) {
        throw new Error("This email address is already registered.");
    }

    // Securely hash the password
    const passwordHash = await argon2.hash(password, {
        type: argon2.argon2id,
    });

    // Create the Platform Owner
    const owner = await db.orm.public.User
        .select("id", "name", "email", "roleId")
        .create({
            name,
            email,
            passwordHash,
            roleId: ownerRole.id,
        });

    console.log("Platform Owner created successfully.");
    console.log({
        id: owner.id,
        name: owner.name,
        email: owner.email,
        role: "OWNER",
    });
}

createOwner().catch((error: unknown) => {
    console.error(
        "Owner initialization failed:",
        error instanceof Error ? error.message : "Unknown error",
    );

    process.exitCode = 1;
});