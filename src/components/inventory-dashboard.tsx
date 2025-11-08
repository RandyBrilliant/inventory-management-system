"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { clsx } from "clsx";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  Factory,
  Package,
  Search,
  Tag,
  TriangleAlert,
  Warehouse,
} from "lucide-react";

import type {
  Category,
  DashboardSummary,
  Item,
  ItemFilters,
  StockMovement,
  Supplier,
  Warehouse as WarehouseType,
} from "@/lib/types";

type InventoryDashboardProps = {
  initialSummary: DashboardSummary;
  initialItems: Item[];
  initialMovements: StockMovement[];
  categories: Category[];
  suppliers: Supplier[];
  warehouses: WarehouseType[];
};

const jsonFetcher = <T,>(url: string): Promise<T> =>
  fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error(response.statusText);
    }
    return response.json();
  });

const inventoryFetcher = <T,>([endpoint, filters]: [string, ItemFilters]): Promise<T> => {
  const params = new URLSearchParams();
  if (filters.query) params.append("q", filters.query);
  if (filters.categoryId) params.append("categoryId", filters.categoryId);
  if (filters.supplierId) params.append("supplierId", filters.supplierId);
  if (filters.lowStockOnly) params.append("lowStock", "true");
  const search = params.toString();
  const url = `${endpoint}${search ? `?${search}` : ""}`;
  return jsonFetcher<T>(url);
};

type Feedback = {
  type: "success" | "error";
  message: string;
};

export function InventoryDashboard({
  initialSummary,
  initialItems,
  initialMovements,
  categories,
  suppliers,
  warehouses,
}: InventoryDashboardProps) {
  const pathname = usePathname();
  const [filters, setFilters] = useState<ItemFilters>({
    query: "",
    categoryId: "",
    supplierId: "",
    lowStockOnly: false,
  });

  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const {
    data: summary,
    mutate: mutateSummary,
    isLoading: summaryLoading,
  } = useSWR<DashboardSummary>("/api/summary", jsonFetcher, {
    fallbackData: initialSummary,
  });

  const {
    data: items,
    mutate: mutateItems,
    isLoading: itemsLoading,
  } = useSWR<Item[]>(["/api/items", filters], inventoryFetcher, {
    fallbackData: initialItems,
  });

  const {
    data: movements,
    mutate: mutateMovements,
    isLoading: movementsLoading,
  } = useSWR<StockMovement[]>(
    "/api/movements?limit=20",
    jsonFetcher,
    { fallbackData: initialMovements },
  );

  const resetFeedback = () => setFeedback(null);
  const notify = (message: string, type: Feedback["type"] = "success") =>
    setFeedback({ type, message });

  const categoryOptions = useMemo(
    () => categories.map((category) => ({ label: category.name, value: category.id })),
    [categories],
  );

  const supplierOptions = useMemo(
    () => suppliers.map((supplier) => ({ label: supplier.name, value: supplier.id })),
    [suppliers],
  );

  const warehouseOptions = useMemo(
    () => warehouses.map((warehouse) => ({ label: warehouse.name, value: warehouse.id })),
    [warehouses],
  );

  const categoryMap = useMemo(
    () =>
      categories.reduce<Record<string, Category>>((acc, category) => {
        acc[category.id] = category;
        return acc;
      }, {}),
    [categories],
  );

  const supplierMap = useMemo(
    () =>
      suppliers.reduce<Record<string, Supplier>>((acc, supplier) => {
        acc[supplier.id] = supplier;
        return acc;
      }, {}),
    [suppliers],
  );

  const warehouseMap = useMemo(
    () =>
      warehouses.reduce<Record<string, WarehouseType>>((acc, warehouse) => {
        acc[warehouse.id] = warehouse;
        return acc;
      }, {}),
    [warehouses],
  );

  const refreshAll = () =>
    Promise.all([mutateItems(), mutateSummary(), mutateMovements()]);

  const handleCreateItem = async (payload: Omit<Item, "id" | "createdAt" | "updatedAt">) => {
    try {
      resetFeedback();
      const response = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message ?? "Unable to create item.");
      }
      await refreshAll();
      notify("Item created successfully.");
    } catch (error) {
      console.error(error);
      notify(error instanceof Error ? error.message : "Unexpected error creating item.", "error");
    }
  };

  const handleUpdateItem = async (id: string, payload: Partial<Item>) => {
    try {
      resetFeedback();
      const response = await fetch(`/api/items/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message ?? "Unable to update item.");
      }
      setSelectedItem(null);
      await refreshAll();
      notify("Item updated successfully.");
    } catch (error) {
      console.error(error);
      notify(error instanceof Error ? error.message : "Unexpected error updating item.", "error");
    }
  };

  const handleDeleteItem = async (id: string) => {
    const confirmed = window.confirm("Are you sure you want to delete this item?");
    if (!confirmed) return;

    try {
      resetFeedback();
      const response = await fetch(`/api/items/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message ?? "Unable to delete item.");
      }
      await refreshAll();
      notify("Item deleted successfully.");
    } catch (error) {
      console.error(error);
      notify(error instanceof Error ? error.message : "Unexpected error deleting item.", "error");
    }
  };

  const handleRecordMovement = async (payload: {
    itemId: string;
    warehouseId: string;
    type: StockMovement["type"];
    quantity: number;
    reference?: string;
    note?: string;
  }) => {
    try {
      resetFeedback();
      const response = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message ?? "Unable to record stock movement.");
      }
      await refreshAll();
      notify("Stock movement recorded.");
    } catch (error) {
      console.error(error);
      notify(
        error instanceof Error ? error.message : "Unexpected error recording stock movement.",
        "error",
      );
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 md:flex-row">
      <aside className="w-full border-b border-slate-800 bg-slate-950/70 p-6 md:h-screen md:w-64 md:border-r md:border-b-0">
        <Link href="/" className="flex items-center gap-3">
          <Boxes className="h-8 w-8 text-emerald-400" />
          <div>
            <p className="text-sm uppercase tracking-widest text-slate-400">
              Insight Manager
            </p>
            <h1 className="text-lg font-semibold text-slate-100">
              Operations Suite
            </h1>
          </div>
        </Link>
        <p className="mt-6 text-sm leading-relaxed text-slate-400">
          Monitor stock levels, track movements, and stay on top of purchasing decisions with a focused dashboard.
        </p>
        <nav className="mt-8 space-y-2 text-sm font-medium text-slate-300">
          <SidebarLink
            href="/"
            label="Inventory Dashboard"
            active={pathname === "/"}
          />
          <SidebarLink
            href="/users"
            label="User Management"
            active={pathname?.startsWith("/users") ?? false}
          />
          <span className="block rounded-md px-3 py-2 text-slate-500">
            Reporting (coming soon)
          </span>
          <span className="block rounded-md px-3 py-2 text-slate-500">
            Settings
          </span>
        </nav>
      </aside>

      <main className="flex-1 space-y-8 bg-slate-900/40 p-6 md:p-10">
        <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-white">
              Inventory Overview
            </h2>
            <p className="text-sm text-slate-400">
              Real-time visibility into stock health, supplier performance, and transaction activity.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {feedback && (
              <div
                className={clsx(
                  "rounded-md px-3 py-2 text-sm font-medium",
                  feedback.type === "success"
                    ? "bg-emerald-500/10 text-emerald-300 ring-1 ring-inset ring-emerald-500/30"
                    : "bg-rose-500/10 text-rose-300 ring-1 ring-inset ring-rose-500/30",
                )}
              >
                {feedback.message}
              </div>
            )}
            <button
              onClick={refreshAll}
              className="inline-flex items-center gap-2 rounded-md bg-slate-800 px-3 py-2 text-sm font-medium text-white ring-1 ring-white/10 transition hover:bg-slate-700"
              type="button"
            >
              Refresh Data
            </button>
          </div>
        </header>

        <section>
          <SummaryCards summary={summary} loading={summaryLoading} />
        </section>

        <section className="grid gap-6 lg:grid-cols-[2fr,1fr]">
          <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 shadow-xl shadow-slate-950/40 backdrop-blur">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">Inventory Items</h3>
                <p className="text-sm text-slate-400">
                  Filter and maintain catalogue details with live stock adjustments.
                </p>
              </div>
              <InventoryFilters
                filters={filters}
                onChange={setFilters}
                categories={categoryOptions}
                suppliers={supplierOptions}
              />
            </div>
            <InventoryTable
              items={items}
              loading={itemsLoading}
              categoryMap={categoryMap}
              supplierMap={supplierMap}
              onEdit={setSelectedItem}
              onDelete={handleDeleteItem}
            />
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-lg shadow-slate-950/40 backdrop-blur">
              <h3 className="text-lg font-semibold text-white">Add Item</h3>
              <p className="text-sm text-slate-400">
                Register new SKU entries, supplier details, and replenish minimum stock levels.
              </p>
              <ItemForm
                categories={categoryOptions}
                suppliers={supplierOptions}
                onSubmit={handleCreateItem}
              />
            </div>
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-lg shadow-slate-950/40 backdrop-blur">
              <h3 className="text-lg font-semibold text-white">Record Movement</h3>
              <p className="text-sm text-slate-400">
                Track incoming restocks, outbound sales, or manual corrections across warehouses.
              </p>
              <MovementForm
                items={items ?? []}
                warehouses={warehouseOptions}
                onSubmit={handleRecordMovement}
                loadingItems={itemsLoading}
              />
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <LowStockPanel
            summary={summary}
            loading={summaryLoading}
            categoryMap={categoryMap}
          />
          <MovementTimeline
            movements={movements}
            loading={movementsLoading}
            itemsMap={Object.fromEntries((items ?? []).map((item) => [item.id, item]))}
            warehouses={warehouseMap}
          />
        </section>

        {selectedItem && (
          <EditDrawer
            item={selectedItem}
            categories={categoryOptions}
            suppliers={supplierOptions}
            onClose={() => setSelectedItem(null)}
            onSubmit={(updates) => handleUpdateItem(selectedItem.id, updates)}
          />
        )}
      </main>
    </div>
  );
}

const SidebarLink = ({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) => (
  <Link
    href={href}
    className={clsx(
      "block rounded-md px-3 py-2 transition",
      active
        ? "bg-slate-800/80 text-white"
        : "text-slate-400 hover:bg-slate-800/60 hover:text-white",
    )}
  >
    {label}
  </Link>
);

type SummaryCardsProps = {
  summary?: DashboardSummary;
  loading: boolean;
};

const SummaryCards = ({ summary, loading }: SummaryCardsProps) => {
  const cards = [
    {
      title: "Total Items",
      value: summary?.totalItems ?? 0,
      description: "Active SKUs in catalogue",
      icon: Package,
      accent: "from-sky-400/80 to-blue-500/80",
    },
    {
      title: "Stock On Hand",
      value: summary?.totalOnHand ?? 0,
      description: "Units available to promise",
      icon: Boxes,
      accent: "from-emerald-400/80 to-green-500/80",
    },
    {
      title: "Stock Value",
      value: summary ? `$${summary.stockValue.toLocaleString()}` : "$0",
      description: "Inventory carrying cost",
      icon: Tag,
      accent: "from-violet-400/80 to-indigo-500/80",
    },
    {
      title: "Suppliers",
      value: summary?.totalSuppliers ?? 0,
      description: "Active vendor partners",
      icon: Factory,
      accent: "from-amber-400/80 to-orange-500/80",
    },
  ] as const;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.title}
          className={clsx(
            "relative overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-lg shadow-slate-950/40 backdrop-blur transition hover:border-slate-700",
            loading && "animate-pulse",
          )}
        >
          <div className="absolute inset-0 opacity-60">
            <div
              className={clsx(
                "pointer-events-none absolute -top-24 right-0 h-40 w-40 rounded-full blur-3xl",
                `bg-gradient-to-br ${card.accent}`,
              )}
            />
          </div>
          <div className="relative flex items-start gap-4">
            <div className="rounded-xl bg-slate-900/70 p-3 ring-1 ring-slate-700/60">
              <card.icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm uppercase tracking-wide text-slate-400">{card.title}</p>
              <p className="mt-2 text-2xl font-semibold text-white">{card.value}</p>
              <p className="text-xs text-slate-400">{card.description}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

type Option = { label: string; value: string };

type InventoryFiltersProps = {
  filters: ItemFilters;
  onChange: (filters: ItemFilters) => void;
  categories: Option[];
  suppliers: Option[];
};

const InventoryFilters = ({
  filters,
  onChange,
  categories,
  suppliers,
}: InventoryFiltersProps) => {
  return (
    <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:items-center">
      <div className="relative w-full md:w-52">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          placeholder="Search SKU or name"
          className="w-full rounded-lg border border-slate-700 bg-slate-900/80 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          value={filters.query ?? ""}
          onChange={(event) =>
            onChange({
              ...filters,
              query: event.target.value,
            })
          }
        />
      </div>
      <select
        className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 md:w-48"
        value={filters.categoryId ?? ""}
        onChange={(event) =>
          onChange({
            ...filters,
            categoryId: event.target.value,
          })
        }
      >
        <option value="">All categories</option>
        {categories.map((category) => (
          <option key={category.value} value={category.value}>
            {category.label}
          </option>
        ))}
      </select>
      <select
        className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 md:w-48"
        value={filters.supplierId ?? ""}
        onChange={(event) =>
          onChange({
            ...filters,
            supplierId: event.target.value,
          })
        }
      >
        <option value="">All suppliers</option>
        {suppliers.map((supplier) => (
          <option key={supplier.value} value={supplier.value}>
            {supplier.label}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100">
        <input
          type="checkbox"
          className="rounded border-slate-600 bg-slate-800 text-emerald-500 focus:ring-emerald-500/40"
          checked={filters.lowStockOnly ?? false}
          onChange={(event) =>
            onChange({
              ...filters,
              lowStockOnly: event.target.checked,
            })
          }
        />
        Low stock
      </label>
    </div>
  );
};

type InventoryTableProps = {
  items?: Item[];
  loading: boolean;
  categoryMap: Record<string, Category>;
  supplierMap: Record<string, Supplier>;
  onEdit: (item: Item) => void;
  onDelete: (id: string) => void;
};

const InventoryTable = ({
  items,
  loading,
  categoryMap,
  supplierMap,
  onEdit,
  onDelete,
}: InventoryTableProps) => {
  if (loading && (!items || items.length === 0)) {
    return (
      <div className="flex h-40 items-center justify-center text-slate-400">
        Loading inventory…
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-slate-400">
        No items match your filters.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800/80">
      <table className="min-w-full divide-y divide-slate-800 bg-slate-950/60 text-left text-sm text-slate-200">
        <thead className="bg-slate-950/60 uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3 font-medium">SKU</th>
            <th className="px-4 py-3 font-medium">Item</th>
            <th className="px-4 py-3 font-medium">Category</th>
            <th className="px-4 py-3 font-medium">Supplier</th>
            <th className="px-4 py-3 font-medium text-right">On Hand</th>
            <th className="px-4 py-3 font-medium text-right">Reorder</th>
            <th className="px-4 py-3 font-medium text-right">Cost</th>
            <th className="px-4 py-3 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-900">
          {items.map((item) => {
            const lowStock = item.quantityOnHand <= item.reorderLevel;
            return (
              <tr key={item.id} className="transition hover:bg-slate-900/60">
                <td className="px-4 py-3 font-mono text-xs text-slate-400">
                  {item.sku}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-white">{item.name}</p>
                  <p className="text-xs text-slate-400">{item.description}</p>
                </td>
                <td className="px-4 py-3 text-slate-300">
                  {categoryMap[item.categoryId]?.name ?? "—"}
                </td>
                <td className="px-4 py-3 text-slate-300">
                  {item.supplierId ? supplierMap[item.supplierId]?.name ?? "—" : "—"}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-slate-100">
                  {item.quantityOnHand.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right text-slate-300">
                  {item.reorderLevel.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right text-slate-300">
                  ${item.costPrice.toFixed(2)}
                </td>
                <td className="px-4 py-3 text-right text-xs">
                  <button
                    className="mr-2 rounded-md border border-slate-700 px-2 py-1 font-medium text-slate-200 transition hover:border-emerald-500 hover:text-emerald-300"
                    type="button"
                    onClick={() => onEdit(item)}
                  >
                    Edit
                  </button>
                  <button
                    className="rounded-md border border-rose-700 px-2 py-1 font-medium text-rose-300 transition hover:bg-rose-600/20"
                    type="button"
                    onClick={() => onDelete(item.id)}
                  >
                    Delete
                  </button>
                  {lowStock && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-rose-300 ring-1 ring-rose-500/40">
                      <TriangleAlert className="h-3 w-3" />
                      Low stock
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

type ItemFormProps = {
  categories: Option[];
  suppliers: Option[];
  onSubmit: (payload: {
    sku: string;
    name: string;
    description?: string;
    categoryId: string;
    supplierId?: string;
    unit: string;
    reorderLevel: number;
    costPrice: number;
    salePrice?: number;
    quantityOnHand: number;
  }) => Promise<void>;
};

const ItemForm = ({ categories, suppliers, onSubmit }: ItemFormProps) => {
  const [state, setState] = useState({
    sku: "",
    name: "",
    description: "",
    categoryId: categories[0]?.value ?? "",
    supplierId: "",
    unit: "pcs",
    reorderLevel: 10,
    costPrice: 0,
    salePrice: 0,
    quantityOnHand: 0,
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({
        ...state,
        reorderLevel: Number(state.reorderLevel),
        costPrice: Number(state.costPrice),
        salePrice: Number(state.salePrice),
        quantityOnHand: Number(state.quantityOnHand),
      });
      setState({
        sku: "",
        name: "",
        description: "",
        categoryId: categories[0]?.value ?? "",
        supplierId: "",
        unit: "pcs",
        reorderLevel: 10,
        costPrice: 0,
        salePrice: 0,
        quantityOnHand: 0,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="mt-4 space-y-3 text-sm" onSubmit={handleSubmit}>
      <TextInput
        label="SKU"
        value={state.sku}
        onChange={(value) => setState((prev) => ({ ...prev, sku: value }))}
        required
      />
      <TextInput
        label="Item name"
        value={state.name}
        onChange={(value) => setState((prev) => ({ ...prev, name: value }))}
        required
      />
      <TextArea
        label="Description"
        value={state.description}
        onChange={(value) => setState((prev) => ({ ...prev, description: value }))}
      />
      <SelectInput
        label="Category"
        value={state.categoryId}
        onChange={(value) => setState((prev) => ({ ...prev, categoryId: value }))}
        options={categories}
      />
      <SelectInput
        label="Supplier"
        value={state.supplierId}
        onChange={(value) => setState((prev) => ({ ...prev, supplierId: value }))}
        options={[{ label: "Unassigned", value: "" }, ...suppliers]}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextInput
          label="Unit of measure"
          value={state.unit}
          onChange={(value) => setState((prev) => ({ ...prev, unit: value }))}
          required
        />
        <NumberInput
          label="Reorder level"
          min={0}
          value={state.reorderLevel}
          onChange={(value) => setState((prev) => ({ ...prev, reorderLevel: value }))}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <NumberInput
          label="Cost price"
          min={0}
          step={0.01}
          value={state.costPrice}
          onChange={(value) => setState((prev) => ({ ...prev, costPrice: value }))}
        />
        <NumberInput
          label="Sale price"
          min={0}
          step={0.01}
          value={state.salePrice}
          onChange={(value) => setState((prev) => ({ ...prev, salePrice: value }))}
        />
      </div>
      <NumberInput
        label="Initial quantity"
        min={0}
        value={state.quantityOnHand}
        onChange={(value) => setState((prev) => ({ ...prev, quantityOnHand: value }))}
      />
      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-75"
      >
        {submitting ? "Saving…" : "Save item"}
      </button>
    </form>
  );
};

type MovementFormProps = {
  items: Item[];
  warehouses: Option[];
  loadingItems: boolean;
  onSubmit: (payload: {
    itemId: string;
    warehouseId: string;
    type: StockMovement["type"];
    quantity: number;
    reference?: string;
    note?: string;
  }) => Promise<void>;
};

const MovementForm = ({ items, warehouses, loadingItems, onSubmit }: MovementFormProps) => {
  const [state, setState] = useState({
    itemId: "",
    warehouseId: warehouses[0]?.value ?? "",
    type: "in" as StockMovement["type"],
    quantity: 0,
    reference: "",
    note: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({
        ...state,
        quantity: Number(state.quantity),
      });
      setState((prev) => ({
        ...prev,
        quantity: 0,
        reference: "",
        note: "",
      }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="mt-4 space-y-3 text-sm" onSubmit={handleSubmit}>
      <label className="block">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Item
        </span>
        <select
          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100"
          value={state.itemId}
          onChange={(event) => setState((prev) => ({ ...prev, itemId: event.target.value }))}
          required
        >
          <option value="">
            {loadingItems ? "Loading items…" : "Select item"}
          </option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <SelectInput
        label="Warehouse"
        value={state.warehouseId}
        onChange={(value) => setState((prev) => ({ ...prev, warehouseId: value }))}
        options={warehouses}
      />
      <SelectInput
        label="Movement type"
        value={state.type}
        onChange={(value) =>
          setState((prev) => ({ ...prev, type: value as StockMovement["type"] }))
        }
        options={[
          { label: "Stock in", value: "in" },
          { label: "Stock out", value: "out" },
          { label: "Adjustment", value: "adjustment" },
        ]}
      />
      <NumberInput
        label="Quantity"
        value={state.quantity}
        onChange={(value) => setState((prev) => ({ ...prev, quantity: value }))}
        step={1}
      />
      <TextInput
        label="Reference"
        value={state.reference}
        onChange={(value) => setState((prev) => ({ ...prev, reference: value }))}
        placeholder="PO / SO / Adjustment code"
      />
      <TextArea
        label="Notes"
        value={state.note}
        onChange={(value) => setState((prev) => ({ ...prev, note: value }))}
      />
      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-blue-950 transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Recording…" : "Record movement"}
      </button>
    </form>
  );
};

type LowStockPanelProps = {
  summary?: DashboardSummary;
  loading: boolean;
  categoryMap: Record<string, Category>;
};

const LowStockPanel = ({ summary, loading, categoryMap }: LowStockPanelProps) => {
  return (
    <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-lg shadow-slate-950/40 backdrop-blur">
      <div className="flex items-center gap-2">
        <TriangleAlert className="h-5 w-5 text-amber-400" />
        <h3 className="text-lg font-semibold text-white">Low Stock Watchlist</h3>
      </div>
      <p className="mt-2 text-sm text-slate-400">
        Prioritize replenishment for items at or below reorder thresholds.
      </p>
      <div className="mt-4 space-y-3">
        {loading && (!summary?.lowStockItems || summary.lowStockItems.length === 0) ? (
          <div className="animate-pulse space-y-2">
            <div className="h-4 rounded bg-slate-700/50" />
            <div className="h-4 rounded bg-slate-700/40" />
            <div className="h-4 rounded bg-slate-700/30" />
          </div>
        ) : summary && summary.lowStockItems.length > 0 ? (
          summary.lowStockItems.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">{item.name}</p>
                  <p className="text-xs text-slate-400">
                    {categoryMap[item.categoryId]?.name ?? "Uncategorized"}
                  </p>
                </div>
                <span className="text-sm font-semibold text-amber-300">
                  {item.quantityOnHand.toLocaleString()} units
                </span>
              </div>
              <p className="mt-1 text-xs text-amber-200">
                Reorder level {item.reorderLevel.toLocaleString()} • Suggested restock{" "}
                {Math.max(item.reorderLevel * 2 - item.quantityOnHand, 0).toLocaleString()} units
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-400">No items currently flagged.</p>
        )}
      </div>
    </div>
  );
};

type MovementTimelineProps = {
  movements?: StockMovement[];
  loading: boolean;
  itemsMap: Record<string, Item>;
  warehouses: Record<string, WarehouseType>;
};

const MovementTimeline = ({
  movements,
  loading,
  itemsMap,
  warehouses,
}: MovementTimelineProps) => {
  return (
    <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-lg shadow-slate-950/40 backdrop-blur">
      <div className="flex items-center gap-2">
        <Warehouse className="h-5 w-5 text-sky-400" />
        <h3 className="text-lg font-semibold text-white">Recent Movements</h3>
      </div>
      <p className="mt-2 text-sm text-slate-400">
        Latest inbound, outbound, and adjustment transactions across warehouses.
      </p>
      <div className="mt-4 space-y-4">
        {loading && (!movements || movements.length === 0) ? (
          <div className="animate-pulse space-y-2">
            <div className="h-4 rounded bg-slate-700/40" />
            <div className="h-4 rounded bg-slate-700/40" />
            <div className="h-4 rounded bg-slate-700/40" />
          </div>
        ) : movements && movements.length > 0 ? (
          movements.map((movement) => {
            const item = itemsMap[movement.itemId];
            const warehouse = warehouses[movement.warehouseId];
            const isInbound = movement.type === "in";
            const isOutbound = movement.type === "out";
            return (
              <div
                key={movement.id}
                className="flex items-start gap-3 rounded-xl border border-slate-800/80 bg-slate-950/40 p-4"
              >
                <div
                  className={clsx(
                    "mt-1 rounded-full p-2 ring-2 ring-offset-2 ring-offset-slate-900",
                    isInbound
                      ? "bg-emerald-500/20 ring-emerald-500/40"
                      : isOutbound
                        ? "bg-rose-500/20 ring-rose-500/40"
                        : "bg-sky-500/20 ring-sky-500/40",
                  )}
                >
                  {isInbound ? (
                    <ArrowDownToLine className="h-4 w-4 text-emerald-300" />
                  ) : isOutbound ? (
                    <ArrowUpFromLine className="h-4 w-4 text-rose-300" />
                  ) : (
                    <Tag className="h-4 w-4 text-sky-300" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-white">
                      {movement.quantity} × {item?.name ?? "Unknown item"}
                    </p>
                    <span className="text-xs text-slate-400">
                      {format(new Date(movement.createdAt), "MMM d, yyyy h:mm a")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {isInbound ? "Stock received" : isOutbound ? "Stock dispatched" : "Manual adjustment"} •{" "}
                    {warehouse?.name ?? "Unknown warehouse"}
                  </p>
                  {movement.reference && (
                    <p className="mt-1 text-xs text-slate-500">
                      Ref: <span className="font-mono">{movement.reference}</span>
                    </p>
                  )}
                  {movement.note && (
                    <p className="mt-1 text-xs text-slate-400">{movement.note}</p>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <p className="text-sm text-slate-400">No recorded movements yet.</p>
        )}
      </div>
    </div>
  );
};

type EditDrawerProps = {
  item: Item;
  categories: Option[];
  suppliers: Option[];
  onClose: () => void;
  onSubmit: (updates: Partial<Item>) => Promise<void>;
};

const EditDrawer = ({
  item,
  categories,
  suppliers,
  onClose,
  onSubmit,
}: EditDrawerProps) => {
  const [state, setState] = useState({
    name: item.name,
    description: item.description ?? "",
    categoryId: item.categoryId,
    supplierId: item.supplierId ?? "",
    unit: item.unit,
    reorderLevel: item.reorderLevel,
    costPrice: item.costPrice,
    salePrice: item.salePrice ?? 0,
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({
        ...state,
        reorderLevel: Number(state.reorderLevel),
        costPrice: Number(state.costPrice),
        salePrice: Number(state.salePrice),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="h-full w-full max-w-md border-l border-slate-800 bg-slate-950/90 p-6 shadow-2xl shadow-black/70 md:rounded-l-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Edit item</h3>
            <p className="text-xs text-slate-400">{item.sku}</p>
          </div>
          <button
            type="button"
            className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-300 transition hover:bg-slate-700"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <form className="mt-6 space-y-3 text-sm" onSubmit={handleSubmit}>
          <TextInput
            label="Item name"
            value={state.name}
            onChange={(value) => setState((prev) => ({ ...prev, name: value }))}
            required
          />
          <TextArea
            label="Description"
            value={state.description}
            onChange={(value) => setState((prev) => ({ ...prev, description: value }))}
          />
          <SelectInput
            label="Category"
            value={state.categoryId}
            onChange={(value) => setState((prev) => ({ ...prev, categoryId: value }))}
            options={categories}
          />
          <SelectInput
            label="Supplier"
            value={state.supplierId}
            onChange={(value) => setState((prev) => ({ ...prev, supplierId: value }))}
            options={[{ label: "Unassigned", value: "" }, ...suppliers]}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextInput
              label="Unit of measure"
              value={state.unit}
              onChange={(value) => setState((prev) => ({ ...prev, unit: value }))}
            />
            <NumberInput
              label="Reorder level"
              min={0}
              value={state.reorderLevel}
              onChange={(value) => setState((prev) => ({ ...prev, reorderLevel: value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <NumberInput
              label="Cost price"
              min={0}
              step={0.01}
              value={state.costPrice}
              onChange={(value) => setState((prev) => ({ ...prev, costPrice: value }))}
            />
            <NumberInput
              label="Sale price"
              min={0}
              step={0.01}
              value={state.salePrice}
              onChange={(value) => setState((prev) => ({ ...prev, salePrice: value }))}
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {submitting ? "Updating…" : "Update item"}
          </button>
        </form>
      </div>
    </div>
  );
};

type TextInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
};

const TextInput = ({
  label,
  value,
  onChange,
  placeholder,
  required = false,
}: TextInputProps) => (
  <label className="block">
    <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
      {label}
    </span>
    <input
      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      required={required}
    />
  </label>
);

type TextAreaProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

const TextArea = ({ label, value, onChange, placeholder }: TextAreaProps) => (
  <label className="block">
    <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
      {label}
    </span>
    <textarea
      className="mt-1 h-20 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
    />
  </label>
);

type NumberInputProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
};

const NumberInput = ({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: NumberInputProps) => (
  <label className="block">
    <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
      {label}
    </span>
    <input
      type="number"
      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      min={min}
      max={max}
      step={step}
    />
  </label>
);

type SelectInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
};

const SelectInput = ({ label, value, onChange, options }: SelectInputProps) => (
  <label className="block">
    <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
      {label}
    </span>
    <select
      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
);

