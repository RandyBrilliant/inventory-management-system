import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import seedData from "../../data/inventory.json" assert { type: "json" };
import {
  Category,
  DashboardSummary,
  InventoryData,
  Item,
  ItemFilters,
  StockMovement,
  StockMovementType,
  Supplier,
  User,
  UserFilters,
  UserRole,
  Warehouse,
} from "./types";

const categorySchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
});

const supplierSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
});

const warehouseSchema = z.object({
  id: z.string(),
  name: z.string(),
  location: z.string().optional(),
});

const itemSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  description: z.string().optional(),
  categoryId: z.string(),
  supplierId: z.string().optional(),
  unit: z.string(),
  reorderLevel: z.number().nonnegative(),
  costPrice: z.number().nonnegative(),
  salePrice: z.number().nonnegative().optional(),
  quantityOnHand: z.number(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

const stockMovementSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  warehouseId: z.string(),
  type: z.enum(["in", "out", "adjustment"]),
  quantity: z.number(),
  reference: z.string().optional(),
  note: z.string().optional(),
  createdAt: z.string(),
});

const userSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string().email(),
  role: z.enum(["owner", "manager", "staff", "viewer"]),
  status: z.enum(["active", "invited", "suspended"]),
  title: z.string().optional(),
  phone: z.string().optional(),
  lastLoginAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const inventorySchema = z.object({
  categories: z.array(categorySchema),
  suppliers: z.array(supplierSchema),
  warehouses: z.array(warehouseSchema),
  items: z.array(itemSchema),
  stockMovements: z.array(stockMovementSchema),
  users: z.array(userSchema),
});

const DATA_FILE = path.join(process.cwd(), "data", "inventory.json");

const cloneSeed = () => JSON.parse(JSON.stringify(seedData)) as InventoryData;

const normalizeString = (value: string) => value.toLowerCase().trim();

export class InventoryStore {
  #data: InventoryData | null = null;
  #filePath: string;

  constructor(filePath = DATA_FILE) {
    this.#filePath = filePath;
  }

  async load(): Promise<InventoryData> {
    if (this.#data) {
      return this.#data;
    }

    try {
      const fileContent = await fs.readFile(this.#filePath, "utf-8");
      const parsed = inventorySchema.parse(JSON.parse(fileContent));
      this.#data = parsed;
    } catch (error: unknown) {
      const nodeError = error as NodeJS.ErrnoException;
      if (nodeError.code === "ENOENT") {
        this.#data = inventorySchema.parse(cloneSeed());
        await this.persist();
      } else {
        throw error;
      }
    }

    return this.#data!;
  }

  async persist(): Promise<void> {
    if (!this.#data) {
      return;
    }

    const directory = path.dirname(this.#filePath);
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(this.#filePath, JSON.stringify(this.#data, null, 2), "utf-8");
  }

  async listCategories(): Promise<Category[]> {
    const data = await this.load();
    return data.categories;
  }

  async listSuppliers(): Promise<Supplier[]> {
    const data = await this.load();
    return data.suppliers;
  }

  async listWarehouses(): Promise<Warehouse[]> {
    const data = await this.load();
    return data.warehouses;
  }

  async listItems(filters?: ItemFilters): Promise<Item[]> {
    const data = await this.load();
    let items = [...data.items];

    if (filters?.query) {
      const query = normalizeString(filters.query);
      items = items.filter((item) =>
        [
          item.name,
          item.sku,
          item.description ?? "",
        ].some((value) => normalizeString(value).includes(query)),
      );
    }

    if (filters?.categoryId) {
      items = items.filter((item) => item.categoryId === filters.categoryId);
    }

    if (filters?.supplierId) {
      items = items.filter((item) => item.supplierId === filters.supplierId);
    }

    if (filters?.lowStockOnly) {
      items = items.filter((item) => item.quantityOnHand <= item.reorderLevel);
    }

    return items.sort((a, b) => a.name.localeCompare(b.name));
  }

  async getItem(id: string): Promise<Item | undefined> {
    const data = await this.load();
    return data.items.find((item) => item.id === id);
  }

  async createItem(
    payload: Omit<Item, "id" | "createdAt" | "updatedAt" | "quantityOnHand"> & {
      quantityOnHand?: number;
    },
  ): Promise<Item> {
    const data = await this.load();

    if (data.items.some((item) => normalizeString(item.sku) === normalizeString(payload.sku))) {
      throw new Error("An item with this SKU already exists.");
    }

    const now = new Date().toISOString();
    const item: Item = {
      ...payload,
      id: randomUUID(),
      quantityOnHand: payload.quantityOnHand ?? 0,
      createdAt: now,
      updatedAt: now,
    };

    data.items.push(item);
    await this.persist();
    return item;
  }

  async updateItem(id: string, updates: Partial<Omit<Item, "id">>): Promise<Item> {
    const data = await this.load();
    const index = data.items.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error("Item not found.");
    }

    const existing = data.items[index];

    if (updates.sku && updates.sku !== existing.sku) {
      const isDuplicate = data.items.some(
        (item) =>
          item.id !== id && normalizeString(item.sku) === normalizeString(updates.sku!),
      );
      if (isDuplicate) {
        throw new Error("Another item with this SKU already exists.");
      }
    }

    const now = new Date().toISOString();
    const updated: Item = {
      ...existing,
      ...updates,
      id,
      updatedAt: now,
    };

    data.items[index] = updated;
    await this.persist();
    return updated;
  }

  async deleteItem(id: string): Promise<void> {
    const data = await this.load();
    const existing = data.items.find((item) => item.id === id);
    if (!existing) {
      throw new Error("Item not found.");
    }

    data.items = data.items.filter((item) => item.id !== id);
    data.stockMovements = data.stockMovements.filter((movement) => movement.itemId !== id);
    await this.persist();
  }

  async listStockMovements(limit = 100): Promise<StockMovement[]> {
    const data = await this.load();
    return [...data.stockMovements]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, limit);
  }

  async recordStockMovement(input: {
    itemId: string;
    warehouseId: string;
    type: StockMovementType;
    quantity: number;
    reference?: string;
    note?: string;
  }): Promise<{ movement: StockMovement; item: Item }> {
    const data = await this.load();
    const item = data.items.find((i) => i.id === input.itemId);
    if (!item) {
      throw new Error("Item not found.");
    }

    if (!data.warehouses.some((warehouse) => warehouse.id === input.warehouseId)) {
      throw new Error("Warehouse not found.");
    }

    if (input.type !== "adjustment" && input.quantity < 0) {
      throw new Error("Quantity must be positive for stock in/out movements.");
    }

    if (input.quantity === 0) {
      throw new Error("Quantity must be non-zero.");
    }

    const quantityDelta =
      input.type === "in"
        ? input.quantity
        : input.type === "out"
          ? -input.quantity
          : input.quantity;

    const now = new Date().toISOString();

    const movement: StockMovement = {
      id: randomUUID(),
      itemId: input.itemId,
      warehouseId: input.warehouseId,
      type: input.type,
      quantity: input.quantity,
      reference: input.reference,
      note: input.note,
      createdAt: now,
    };

    data.stockMovements.push(movement);

    const updatedItem: Item = {
      ...item,
      quantityOnHand: item.quantityOnHand + quantityDelta,
      updatedAt: now,
    };

    const itemIndex = data.items.findIndex((i) => i.id === item.id);
    data.items[itemIndex] = updatedItem;

    await this.persist();

    return { movement, item: updatedItem };
  }

  async listUsers(filters?: UserFilters): Promise<User[]> {
    const data = await this.load();
    let users = [...data.users];

    if (filters?.query) {
      const query = normalizeString(filters.query);
      users = users.filter((user) =>
        [user.fullName, user.email, user.title ?? ""].some((value) =>
          normalizeString(value).includes(query),
        ),
      );
    }

    if (filters?.role) {
      users = users.filter((user) => user.role === filters.role);
    }

    if (filters?.status) {
      users = users.filter((user) => user.status === filters.status);
    }

    return users.sort((a, b) =>
      a.fullName.localeCompare(b.fullName, undefined, { sensitivity: "base" }),
    );
  }

  async getUser(id: string): Promise<User | undefined> {
    const data = await this.load();
    return data.users.find((user) => user.id === id);
  }

  async createUser(
    payload: {
      fullName: string;
      email: string;
      role: UserRole;
      status?: User["status"];
      title?: string;
      phone?: string;
    },
  ): Promise<User> {
    const data = await this.load();
    const normalizedEmail = normalizeString(payload.email);

    if (
      data.users.some(
        (user) => normalizeString(user.email) === normalizedEmail,
      )
    ) {
      throw new Error("A user with this email already exists.");
    }

    const now = new Date().toISOString();
    const user: User = {
      id: randomUUID(),
      fullName: payload.fullName,
      email: payload.email,
      role: payload.role,
      status: payload.status ?? "invited",
      title: payload.title,
      phone: payload.phone,
      createdAt: now,
      updatedAt: now,
    };

    data.users.push(user);
    await this.persist();
    return user;
  }

  async updateUser(
    id: string,
    updates: Partial<Omit<User, "id" | "createdAt">>,
  ): Promise<User> {
    const data = await this.load();
    const index = data.users.findIndex((user) => user.id === id);
    if (index === -1) {
      throw new Error("User not found.");
    }

    if (updates.email) {
      const normalizedEmail = normalizeString(updates.email);
      const isDuplicate = data.users.some(
        (user) =>
          user.id !== id && normalizeString(user.email) === normalizedEmail,
      );
      if (isDuplicate) {
        throw new Error("Another user with this email already exists.");
      }
    }

    const existing = data.users[index];
    const now = new Date().toISOString();

    const updated: User = {
      ...existing,
      ...updates,
      id,
      createdAt: existing.createdAt,
      updatedAt: now,
    };

    data.users[index] = updated;
    await this.persist();
    return updated;
  }

  async recordUserLogin(id: string, timestamp = new Date().toISOString()) {
    const data = await this.load();
    const index = data.users.findIndex((user) => user.id === id);
    if (index === -1) {
      throw new Error("User not found.");
    }

    data.users[index] = {
      ...data.users[index],
      lastLoginAt: timestamp,
      updatedAt: timestamp,
    };

    await this.persist();
  }

  async deleteUser(id: string): Promise<void> {
    const data = await this.load();
    const exists = data.users.some((user) => user.id === id);
    if (!exists) {
      throw new Error("User not found.");
    }

    data.users = data.users.filter((user) => user.id !== id);
    await this.persist();
  }

  async getDashboardSummary(): Promise<DashboardSummary> {
    const data = await this.load();

    const totalOnHand = data.items.reduce(
      (total, item) => total + item.quantityOnHand,
      0,
    );

    const stockValue = data.items.reduce(
      (total, item) => total + item.quantityOnHand * item.costPrice,
      0,
    );

    const potentialRevenue = data.items.reduce((total, item) => {
      if (typeof item.salePrice === "number") {
        return total + item.quantityOnHand * item.salePrice;
      }
      return total + item.quantityOnHand * item.costPrice;
    }, 0);

    const lowStockItems = data.items
      .filter((item) => item.quantityOnHand <= item.reorderLevel)
      .sort((a, b) => a.quantityOnHand - b.quantityOnHand)
      .slice(0, 10);

    const recentMovements = [...data.stockMovements]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 10);

    return {
      totalItems: data.items.length,
      totalCategories: data.categories.length,
      totalSuppliers: data.suppliers.length,
      totalOnHand,
      stockValue,
      potentialRevenue,
      lowStockItems,
      recentMovements,
    };
  }
}

export const inventoryStore = new InventoryStore();

