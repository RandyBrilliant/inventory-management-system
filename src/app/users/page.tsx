import { UserManagement } from "@/components/user-management";
import { inventoryStore } from "@/lib/inventory-store";

export const metadata = {
  title: "User Management | Insight Manager",
  description:
    "Invite teammates, assign roles, and manage account status within the Insight Manager workspace.",
};

export default async function UsersPage() {
  const users = await inventoryStore.listUsers();

  return <UserManagement initialUsers={users} />;
}

