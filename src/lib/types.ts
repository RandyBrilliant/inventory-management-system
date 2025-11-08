export type Category = {
  id: string;
  name: string;
  description?: string;
};

export type Supplier = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
};

export type Warehouse = {
  id: string;
  name: string;
  location?: string;
};

export type Item = {
  id: string;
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
  createdAt?: string;
  updatedAt?: string;
};

export type StockMovementType = "in" | "out" | "adjustment";

export type StockMovement = {
  id: string;
  itemId: string;
  warehouseId: string;
  type: StockMovementType;
  quantity: number;
  reference?: string;
  note?: string;
  createdAt: string;
};

export type InventoryData = {
  categories: Category[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  items: Item[];
  stockMovements: StockMovement[];
  users: User[];
};

export type ItemFilters = {
  query?: string;
  categoryId?: string;
  supplierId?: string;
  lowStockOnly?: boolean;
};

export type DashboardSummary = {
  totalItems: number;
  totalCategories: number;
  totalSuppliers: number;
  totalOnHand: number;
  stockValue: number;
  potentialRevenue: number;
  lowStockItems: Item[];
  recentMovements: StockMovement[];
};

export type UserRole = "owner" | "manager" | "staff" | "viewer";

export type UserStatus = "active" | "invited" | "suspended";

export type User = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  title?: string;
  phone?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type UserFilters = {
  query?: string;
  role?: UserRole | "";
  status?: UserStatus | "";
};

