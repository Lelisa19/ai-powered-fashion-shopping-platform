
import { db } from "./db.js";

const roles = [
    {
        name: "Platform Owner",
        code: "OWNER",
        description: "Full control over the entire fashion shopping platform.",
        isSystemRole: true,
    },
    {
        name: "Support Agent",
        code: "SUPPORT_AGENT",
        description: "Handles customer support and authorized platform operations.",
        isSystemRole: true,
    },
    {
        name: "Delivery Personnel",
        code: "DELIVERY_PERSONNEL",
        description: "Manages assigned deliveries and delivery updates.",
        isSystemRole: true,
    },
    {
        name: "Customer",
        code: "CUSTOMER",
        description: "Shops and manages personal account and orders.",
        isSystemRole: true,
    },
];

const permissions = [
    // Product management
    ["PRODUCT_VIEW", "View products", "View product information."],
    ["PRODUCT_CREATE", "Create products", "Add new products."],
    ["PRODUCT_UPDATE", "Update products", "Edit product information."],
    ["PRODUCT_DELETE", "Delete products", "Remove products."],
    ["PRODUCT_PUBLISH", "Publish products", "Publish products to customers."],

    // Categories
    ["CATEGORY_VIEW", "View categories", "View product categories."],
    ["CATEGORY_MANAGE", "Manage categories", "Create, update, and delete categories."],

    // Inventory
    ["INVENTORY_VIEW", "View inventory", "View product stock information."],
    ["INVENTORY_MANAGE", "Manage inventory", "Update stock and inventory records."],

    // Orders
    ["ORDER_VIEW", "View orders", "View order information."],
    ["ORDER_UPDATE", "Update orders", "Update permitted order information."],
    ["ORDER_CANCEL", "Cancel orders", "Cancel eligible orders."],

    // Customers
    ["CUSTOMER_VIEW", "View customers", "View customer information."],
    ["CUSTOMER_UPDATE", "Update customers", "Update permitted customer information."],

    // Payments and refunds
    ["PAYMENT_VIEW", "View payments", "View payment records."],
    ["PAYMENT_MANAGE", "Manage payments", "Perform authorized payment operations."],
    ["REFUND_MANAGE", "Manage refunds", "Process authorized refunds."],

    // Delivery
    ["DELIVERY_VIEW_ASSIGNED", "View assigned deliveries", "View deliveries assigned to the current delivery person."],
    ["DELIVERY_UPDATE_STATUS", "Update delivery status", "Update the progress of assigned deliveries."],
    ["DELIVERY_ASSIGN", "Assign deliveries", "Assign deliveries to delivery personnel."],

    // Customer conversations
    ["CONVERSATION_VIEW", "View conversations", "View authorized customer conversations."],
    ["CONVERSATION_REPLY", "Reply to conversations", "Respond to customer conversations."],
    ["CONVERSATION_MANAGE", "Manage conversations", "Manage and assign customer conversations."],

    // Staff and permissions
    ["AGENT_VIEW", "View support agents", "View support agent accounts."],
    ["AGENT_MANAGE", "Manage support agents", "Create and manage support agent accounts."],
    ["PERMISSION_MANAGE", "Manage permissions", "Grant and revoke individual permissions."],

    // Reports and settings
    ["REPORT_VIEW", "View reports", "View authorized platform reports."],
    ["SETTINGS_VIEW", "View settings", "View platform settings."],
    ["SETTINGS_MANAGE", "Manage settings", "Update platform settings."],
];

async function seedRoles() {
    for (const role of roles) {
        await db.orm.public.Role.upsert({
            create: role,
            update: {},
            conflictOn: ["code"],
        });

        console.log(`Role ready: ${role.code}`);
    }
}

async function seedPermissions() {
    for (const [code, name, description] of permissions) {
        await db.orm.public.Permission.upsert({
            create: { code, name, description },
            update: {},
            conflictOn: ["code"],
        });

        console.log(`Permission ready: ${code}`);
    }
}

async function seedRolePermissions() {
    const allPermissions = await db.orm.public.Permission
        .where({})
        .all();

    const ownerRole = await db.orm.public.Role
        .where({ code: "OWNER" })
        .firstOrThrow();

    const deliveryRole = await db.orm.public.Role
        .where({ code: "DELIVERY_PERSONNEL" })
        .firstOrThrow();

    const deliveryPermissionCodes = [
        "DELIVERY_VIEW_ASSIGNED",
        "DELIVERY_UPDATE_STATUS",
    ];

    const assignments = [
        ...allPermissions.map((permission) => ({
            roleId: ownerRole.id,
            permissionId: permission.id,
        })),

        ...allPermissions
            .filter((permission) =>
                deliveryPermissionCodes.includes(permission.code)
            )
            .map((permission) => ({
                roleId: deliveryRole.id,
                permissionId: permission.id,
            })),
    ];

    for (const assignment of assignments) {
        await db.orm.public.RolePermission.upsert({
            create: assignment,
            update: {},
            conflictOn: ["roleId", "permissionId"],
        });
    }

    console.log(`Created ${assignments.length} role-permission assignments.`);
}

async function main() {
    try {
        await seedRoles();
        await seedPermissions();
        await seedRolePermissions();
        console.log("Roles and permissions seeded successfully.");
    } catch (error) {
        console.error("Seeding failed:", error);
        process.exitCode = 1;
    } finally {
        await db.close();
    }
}

await main();
