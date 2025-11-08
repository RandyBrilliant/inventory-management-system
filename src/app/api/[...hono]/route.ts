import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { handle } from "hono/vercel";
import { z } from "zod";

import { inventoryStore } from "@/lib/inventory-store";
import type { UserRole, UserStatus } from "@/lib/types";

const app = new Hono().basePath("/api");

const itemPayloadSchema = z.object({
  sku: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  categoryId: z.string().min(1),
  supplierId: z.string().optional(),
  unit: z.string().min(1),
  reorderLevel: z.coerce.number().int().nonnegative(),
  costPrice: z.coerce.number().nonnegative(),
  salePrice: z.coerce.number().nonnegative().optional(),
  quantityOnHand: z.coerce.number().optional(),
});

const itemUpdateSchema = itemPayloadSchema.partial();

const movementSchema = z.object({
  itemId: z.string().min(1),
  warehouseId: z.string().min(1),
  type: z.enum(["in", "out", "adjustment"]),
  quantity: z.coerce.number(),
  reference: z.string().optional(),
  note: z.string().optional(),
});

const userPayloadSchema = z.object({
  fullName: z.string().min(1),
  email: z.string().email(),
  role: z.enum(["owner", "manager", "staff", "viewer"]),
  status: z.enum(["active", "invited", "suspended"]).optional(),
  title: z.string().optional(),
  phone: z.string().optional(),
});

const userUpdateSchema = userPayloadSchema
  .extend({
    lastLoginAt: z.string().optional(),
  })
  .partial();

const parseQueryBoolean = (value: string | undefined) => {
  if (!value) return false;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
};

app.get("/summary", async (c) => {
  const summary = await inventoryStore.getDashboardSummary();
  return c.json(summary);
});

app.get("/categories", async (c) => {
  const categories = await inventoryStore.listCategories();
  return c.json(categories);
});

app.get("/suppliers", async (c) => {
  const suppliers = await inventoryStore.listSuppliers();
  return c.json(suppliers);
});

app.get("/warehouses", async (c) => {
  const warehouses = await inventoryStore.listWarehouses();
  return c.json(warehouses);
});

app.get("/items", async (c) => {
  const query = c.req.query();
  const items = await inventoryStore.listItems({
    query: query.q,
    categoryId: query.categoryId,
    supplierId: query.supplierId,
    lowStockOnly: parseQueryBoolean(query.lowStock),
  });
  return c.json(items);
});

app.post("/items", async (c) => {
  const body = await c.req.json();
  const validated = itemPayloadSchema.parse(body);
  const item = await inventoryStore.createItem(validated);
  return c.json(item, 201);
});

app.get("/items/:id", async (c) => {
  const item = await inventoryStore.getItem(c.req.param("id"));
  if (!item) {
    throw new HTTPException(404, { message: "Item not found." });
  }
  return c.json(item);
});

app.put("/items/:id", async (c) => {
  const body = await c.req.json();
  const validated = itemUpdateSchema.parse(body);
  const item = await inventoryStore.updateItem(c.req.param("id"), validated);
  return c.json(item);
});

app.delete("/items/:id", async (c) => {
  await inventoryStore.deleteItem(c.req.param("id"));
  return c.json({ success: true });
});

app.get("/movements", async (c) => {
  const limit = Number.parseInt(c.req.query("limit") ?? "100", 10);
  const movements = await inventoryStore.listStockMovements(
    Number.isNaN(limit) ? 100 : limit,
  );
  return c.json(movements);
});

app.post("/movements", async (c) => {
  const body = await c.req.json();
  const validated = movementSchema.parse(body);
  const result = await inventoryStore.recordStockMovement(validated);
  return c.json(result, 201);
});

app.get("/users", async (c) => {
  const query = c.req.query();
  const filters = {
    query: query.q,
    role: query.role,
    status: query.status,
  };

  if (filters.role && !["owner", "manager", "staff", "viewer"].includes(filters.role)) {
    throw new HTTPException(400, { message: "Invalid role filter." });
  }

  if (filters.status && !["active", "invited", "suspended"].includes(filters.status)) {
    throw new HTTPException(400, { message: "Invalid status filter." });
  }

  const role = (filters.role ?? "") as UserRole | "";
  const status = (filters.status ?? "") as UserStatus | "";

  const users = await inventoryStore.listUsers({
    query: filters.query,
    role,
    status,
  });
  return c.json(users);
});

app.post("/users", async (c) => {
  const body = await c.req.json();
  const validated = userPayloadSchema.parse(body);
  const user = await inventoryStore.createUser(validated);
  return c.json(user, 201);
});

app.get("/users/:id", async (c) => {
  const user = await inventoryStore.getUser(c.req.param("id"));
  if (!user) {
    throw new HTTPException(404, { message: "User not found." });
  }
  return c.json(user);
});

app.put("/users/:id", async (c) => {
  const body = await c.req.json();
  const validated = userUpdateSchema.parse(body);
  const user = await inventoryStore.updateUser(c.req.param("id"), validated);
  return c.json(user);
});

app.delete("/users/:id", async (c) => {
  await inventoryStore.deleteUser(c.req.param("id"));
  return c.json({ success: true });
});

app.onError((error, c) => {
  if (error instanceof HTTPException) {
    return error.getResponse();
  }

  console.error("[API ERROR]", error);

  return c.json(
    {
      message: "Unexpected error occurred.",
    },
    500,
  );
});

export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const PATCH = handle(app);
export const DELETE = handle(app);
export const OPTIONS = handle(app);
export const runtime = "nodejs";

