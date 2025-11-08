import { InventoryDashboard } from "@/components/inventory-dashboard";
import { inventoryStore } from "@/lib/inventory-store";

export default async function Home() {
  const [summary, items, movements, categories, suppliers, warehouses] =
    await Promise.all([
      inventoryStore.getDashboardSummary(),
      inventoryStore.listItems(),
      inventoryStore.listStockMovements(20),
      inventoryStore.listCategories(),
      inventoryStore.listSuppliers(),
      inventoryStore.listWarehouses(),
    ]);

  return (
    <InventoryDashboard
      initialSummary={summary}
      initialItems={items}
      initialMovements={movements}
      categories={categories}
      suppliers={suppliers}
      warehouses={warehouses}
    />
  );
}
