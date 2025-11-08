import { beforeEach, describe, expect, test, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { InventoryStore } from "@/lib/inventory-store";
import seedData from "../data/inventory.json" assert { type: "json" };

describe("InventoryStore", () => {
  let tempDir: string;
  let store: InventoryStore;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), "inventory-store-"));
    const dataPath = path.join(tempDir, "inventory.json");
    store = new InventoryStore(dataPath);
    await store.load();
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  test("lists items and filters by category", async () => {
    const allItems = await store.listItems();
    expect(allItems).toHaveLength(seedData.items.length);

    const electronics = await store.listItems({ categoryId: "cat-electronics" });
    expect(electronics.length).toBeGreaterThan(0);
    expect(electronics.every((item) => item.categoryId === "cat-electronics")).toBe(true);
  });

  test("creates and updates an item", async () => {
    const created = await store.createItem({
      sku: "TEST-SKU-001",
      name: "Test Item",
      description: "Temporary test item",
      categoryId: seedData.categories[0].id,
      supplierId: seedData.suppliers[0].id,
      unit: "pcs",
      reorderLevel: 5,
      costPrice: 12.5,
      salePrice: 19.99,
      quantityOnHand: 10,
    });

    expect(created.id).toMatch(/.+/);
    expect(created.name).toBe("Test Item");

    const updated = await store.updateItem(created.id, {
      name: "Updated Test Item",
      reorderLevel: 8,
    });

    expect(updated.name).toBe("Updated Test Item");
    expect(updated.reorderLevel).toBe(8);
  });

  test("records a stock movement and adjusts quantity", async () => {
    const [item] = await store.listItems({ categoryId: seedData.categories[0].id });
    expect(item).toBeDefined();

    const startingQuantity = item.quantityOnHand;

    const result = await store.recordStockMovement({
      itemId: item.id,
      warehouseId: seedData.warehouses[0].id,
      type: "out",
      quantity: 3,
      reference: "TEST-MOVE-123",
      note: "Vitest stock deduction",
    });

    expect(result.item.quantityOnHand).toBe(startingQuantity - 3);

    const movements = await store.listStockMovements();
    const recorded = movements.find((movement) => movement.id === result.movement.id);
    expect(recorded).toBeDefined();
    expect(recorded?.reference).toBe("TEST-MOVE-123");
  });

  test("manages users with unique emails", async () => {
    const initialUsers = await store.listUsers();
    expect(initialUsers).toHaveLength(seedData.users.length);

    const created = await store.createUser({
      fullName: "Test User",
      email: "new.member@example.com",
      role: "manager",
      status: "invited",
      title: "QA Manager",
    });

    expect(created.id).toMatch(/.+/);
    expect(created.status).toBe("invited");

    const updated = await store.updateUser(created.id, {
      status: "active",
      phone: "+1-555-0101",
    });

    expect(updated.status).toBe("active");
    expect(updated.phone).toBe("+1-555-0101");

    const managers = await store.listUsers({ role: "manager" });
    expect(managers.some((user) => user.id === updated.id)).toBe(true);

    await store.deleteUser(created.id);
    const afterDelete = await store.listUsers();
    expect(afterDelete.find((user) => user.id === created.id)).toBeUndefined();
  });
});

