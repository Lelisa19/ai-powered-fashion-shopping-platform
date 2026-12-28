
import argon2 from "argon2";
import { SignJWT } from "jose";
import { db } from "../../prisma/db.js";

// ==========================================
// Authentication Error
// ==========================================

export class AuthServiceError extends Error {
    constructor(
        message: string,
        public readonly statusCode: number,
    ) {
        super(message);
        this.name = "AuthServiceError";
    }
}

// ==========================================
// Input Types
// ==========================================

interface RegisterCustomerInput {
    name: string;
    email: string;
    password: string;
}

interface LoginCustomerInput {
    email: string;
    password: string;
}

// ==========================================
// Constants
// ==========================================

const CUSTOMER_ROLE_CODE = "CUSTOMER";
const JWT_ALGORITHM = "HS256";
const ACCESS_TOKEN_EXPIRY = "15m";

// ==========================================
// Helper: Get JWT Secret
// ==========================================

function getJwtSecret(): Uint8Array {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET is not configured.");
    }

    return new TextEncoder().encode(secret);
}

// ==========================================
// Customer Registration
// ==========================================

export async function registerCustomer(
    input: RegisterCustomerInput,
) {
    // 1. Normalize customer information.
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const password = input.password;

    // 2. Validate name.
    if (name.length < 2 || name.length > 100) {
        throw new AuthServiceError(
            "Name must contain between 2 and 100 characters.",
            400,
        );
    }

    // 3. Validate email.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new AuthServiceError(
            "Please provide a valid email address.",
            400,
        );
    }

    // 4. Validate password.
    if (
        typeof password !== "string" ||
        password.length < 12 ||
        Buffer.byteLength(password, "utf8") > 128
    ) {
        throw new AuthServiceError(
            "Password must contain at least 12 characters and cannot exceed 128 bytes.",
            400,
        );
    }

    // 5. Check for an existing account.
    const existingUser = await db.orm.public.User
        .where({ email })
        .select("id")
        .first();

    if (existingUser) {
        throw new AuthServiceError(
            "An account with this email already exists.",
            409,
        );
    }

    // 6. Retrieve the CUSTOMER role.
    const customerRole = await db.orm.public.Role
        .where({ code: CUSTOMER_ROLE_CODE })
        .first();

    if (!customerRole) {
        throw new Error(
            "CUSTOMER role is missing. Run the database seed first.",
        );
    }

    // 7. Hash the password using Argon2id.
    const passwordHash = await argon2.hash(password, {
        type: argon2.argon2id,
    });

    // 8. Create the customer account.
    try {
        const user = await db.orm.public.User
            .select("id", "name", "email", "roleId")
            .create({
                name,
                email,
                passwordHash,
                roleId: customerRole.id,
            });

        return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: CUSTOMER_ROLE_CODE,
        };
    } catch (error) {
        // Handle duplicate email constraint.
        if (
            typeof error === "object" &&
            error !== null &&
            "sqlState" in error &&
            error.sqlState === "23505"
        ) {
            throw new AuthServiceError(
                "An account with this email already exists.",
                409,
            );
        }

        throw error;
    }
}

// ==========================================
// Customer Login
// ==========================================

export async function loginCustomer(
    input: LoginCustomerInput,
) {
    // 1. Normalize email.
    const email = input.email.trim().toLowerCase();

    if (
        !email ||
        typeof input.password !== "string" ||
        !input.password
    ) {
        throw new AuthServiceError(
            "Email and password are required.",
            400,
        );
    }

    // 2. Find the user.
    const user = await db.orm.public.User
        .where({ email })
        .first();

    if (!user) {
        throw new AuthServiceError(
            "Invalid email or password.",
            401,
        );
    }

    // 3. Check account status.
    if (user.status !== "ACTIVE") {
        throw new AuthServiceError(
            "Your account is unavailable. Please contact support.",
            403,
        );
    }

    // 4. Verify password.
    const passwordMatches = await argon2.verify(
        user.passwordHash,
        input.password,
    );

    if (!passwordMatches) {
        throw new AuthServiceError(
            "Invalid email or password.",
            401,
        );
    }

    // 5. Retrieve the user's current role.
    const role = await db.orm.public.Role
        .where({ id: user.roleId })
        .first();

    if (!role) {
        throw new Error("User role is missing.");
    }

    // 6. Generate access token.
    const accessToken = await new SignJWT({})
        .setProtectedHeader({
            alg: JWT_ALGORITHM,
        })
        .setSubject(String(user.id))
        .setIssuedAt()
        .setExpirationTime(ACCESS_TOKEN_EXPIRY)
        .sign(getJwtSecret());

    // 7. Return safe account information.
    return {
        accessToken,
        tokenType: "Bearer",
        expiresIn: 900,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: role.code,
        },
    };
}
