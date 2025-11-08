"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { formatDistanceToNow } from "date-fns";
import { clsx } from "clsx";
import {
  Boxes,
  Mail,
  Phone,
  Search,
  Shield,
  TimerReset,
  Users as UsersIcon,
  UserCircle2,
  UserPlus,
} from "lucide-react";

import type { User, UserFilters, UserRole, UserStatus } from "@/lib/types";

type UserManagementProps = {
  initialUsers: User[];
};

const jsonFetcher = <T,>(url: string): Promise<T> =>
  fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error(response.statusText);
    }
    return response.json();
  });

const userFetcher = <T,>([endpoint, filters]: [string, UserFilters]): Promise<T> => {
  const params = new URLSearchParams();
  if (filters.query) params.append("q", filters.query);
  if (filters.role) params.append("role", filters.role);
  if (filters.status) params.append("status", filters.status);
  const search = params.toString();
  return jsonFetcher<T>(search ? `${endpoint}?${search}` : endpoint);
};

type Feedback = {
  type: "success" | "error";
  message: string;
};

const roleLabels: Record<UserRole, string> = {
  owner: "Owner",
  manager: "Manager",
  staff: "Staff",
  viewer: "Viewer",
};

const statusLabels: Record<UserStatus, string> = {
  active: "Active",
  invited: "Invited",
  suspended: "Suspended",
};

const statusStyles: Record<UserStatus, string> = {
  active: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/40",
  invited: "bg-sky-500/15 text-sky-200 ring-1 ring-sky-400/40",
  suspended: "bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/40",
};

export function UserManagement({ initialUsers }: UserManagementProps) {
  const pathname = usePathname();
  const [filters, setFilters] = useState<UserFilters>({
    query: "",
    role: "",
    status: "",
  });
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const {
    data: users,
    isLoading,
    mutate,
  } = useSWR<User[]>(["/api/users", filters], userFetcher, {
    fallbackData: initialUsers,
  });

  const stats = useMemo(() => {
    if (!users) {
      return {
        total: 0,
        roleCounts: {} as Record<UserRole, number>,
        statusCounts: {} as Record<UserStatus, number>,
      };
    }

    const roleCounts = users.reduce<Record<UserRole, number>>((acc, user) => {
      acc[user.role] = (acc[user.role] ?? 0) + 1;
      return acc;
    }, { owner: 0, manager: 0, staff: 0, viewer: 0 });

    const statusCounts = users.reduce<Record<UserStatus, number>>((acc, user) => {
      acc[user.status] = (acc[user.status] ?? 0) + 1;
      return acc;
    }, { active: 0, invited: 0, suspended: 0 });

    return {
      total: users.length,
      roleCounts,
      statusCounts,
    };
  }, [users]);

  const notify = (message: string, type: Feedback["type"] = "success") =>
    setFeedback({ message, type });
  const clearFeedback = () => setFeedback(null);

  const handleCreateUser = async (payload: {
    fullName: string;
    email: string;
    role: UserRole;
    status?: UserStatus;
    title?: string;
    phone?: string;
  }) => {
    clearFeedback();
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message ?? "Unable to create user.");
      }
      await mutate();
      notify("User invited successfully.");
    } catch (error) {
      console.error(error);
      notify(
        error instanceof Error ? error.message : "Unexpected error creating user.",
        "error",
      );
    }
  };

  const handleUpdateUser = async (id: string, payload: Partial<User>) => {
    clearFeedback();
    try {
      const response = await fetch(`/api/users/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message ?? "Unable to update user.");
      }
      await mutate();
      setSelectedUser(null);
      notify("User updated.");
    } catch (error) {
      console.error(error);
      notify(
        error instanceof Error ? error.message : "Unexpected error updating user.",
        "error",
      );
    }
  };

  const handleDeleteUser = async (id: string) => {
    const confirmed = window.confirm("Remove this user from the workspace?");
    if (!confirmed) return;

    clearFeedback();
    try {
      const response = await fetch(`/api/users/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message ?? "Unable to delete user.");
      }
      await mutate();
      notify("User removed.");
    } catch (error) {
      console.error(error);
      notify(
        error instanceof Error ? error.message : "Unexpected error deleting user.",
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
            Automations (coming soon)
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
              Team Directory
            </h2>
            <p className="text-sm text-slate-400">
              Control workspace access, invite collaborators, and monitor onboarding status.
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
              type="button"
              className="inline-flex items-center gap-2 rounded-md bg-slate-800 px-3 py-2 text-sm font-medium text-white ring-1 ring-white/10 transition hover:bg-slate-700"
              onClick={() => mutate()}
            >
              <TimerReset className="h-4 w-4" />
              Sync
            </button>
          </div>
        </header>

        <SummaryStrip stats={stats} />

        <section className="grid gap-6 lg:grid-cols-[2fr,1fr]">
          <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-6 shadow-xl shadow-slate-950/40 backdrop-blur">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">Members</h3>
                <p className="text-sm text-slate-400">
                  Filter by role or status to review account access and last activity.
                </p>
              </div>
              <UserFiltersBar filters={filters} setFilters={setFilters} />
            </div>
            <UsersTable
              users={users}
              loading={isLoading}
              onEdit={setSelectedUser}
              onDelete={handleDeleteUser}
            />
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-lg shadow-slate-950/40 backdrop-blur">
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-emerald-300" />
                <h3 className="text-lg font-semibold text-white">Invite teammate</h3>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                Send workspace access by email with appropriate role permissions.
              </p>
              <InviteForm onSubmit={handleCreateUser} />
            </div>
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-lg shadow-slate-950/40 backdrop-blur">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-sky-300" />
                <h3 className="text-lg font-semibold text-white">Role definitions</h3>
              </div>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                <li>
                  <span className="font-semibold text-white">Owner</span> – Full administrative access.
                </li>
                <li>
                  <span className="font-semibold text-white">Manager</span> – Manage inventory and teams.
                </li>
                <li>
                  <span className="font-semibold text-white">Staff</span> – Operate inventory workflows.
                </li>
                <li>
                  <span className="font-semibold text-white">Viewer</span> – Read-only analytics visibility.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {selectedUser && (
          <EditDrawer
            user={selectedUser}
            onClose={() => setSelectedUser(null)}
            onSubmit={(updates) => handleUpdateUser(selectedUser.id, updates)}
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

type SummaryStripProps = {
  stats: {
    total: number;
    roleCounts: Record<UserRole, number>;
    statusCounts: Record<UserStatus, number>;
  };
};

const SummaryStrip = ({ stats }: SummaryStripProps) => {
  const cards = [
    {
      title: "Total members",
      value: stats.total,
      icon: UsersIcon,
      accent: "from-sky-500/70 to-blue-500/70",
    },
    {
      title: "Active",
      value: stats.statusCounts.active ?? 0,
      icon: UserCircle2,
      accent: "from-emerald-500/60 to-green-500/70",
    },
    {
      title: "Pending invites",
      value: stats.statusCounts.invited ?? 0,
      icon: Mail,
      accent: "from-amber-500/60 to-orange-500/70",
    },
    {
      title: "Managers",
      value: stats.roleCounts.manager ?? 0,
      icon: Shield,
      accent: "from-purple-500/60 to-violet-500/70",
    },
  ] as const;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.title}
          className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 shadow-lg shadow-slate-950/40 backdrop-blur transition hover:border-slate-700"
        >
          <div className="absolute inset-0 opacity-60">
            <div
              className={clsx(
                "pointer-events-none absolute -top-24 right-0 h-36 w-36 rounded-full blur-3xl",
                `bg-gradient-to-br ${card.accent}`,
              )}
            />
          </div>
          <div className="relative flex items-center gap-4">
            <div className="rounded-xl bg-slate-900/70 p-3 ring-1 ring-slate-700/60">
              <card.icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm uppercase tracking-wide text-slate-400">{card.title}</p>
              <p className="mt-2 text-2xl font-semibold text-white">{card.value}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

type UserFiltersBarProps = {
  filters: UserFilters;
  setFilters: (filters: UserFilters) => void;
};

const UserFiltersBar = ({ filters, setFilters }: UserFiltersBarProps) => (
  <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:items-center">
    <div className="relative w-full md:w-56">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
      <input
        placeholder="Search name or email"
        className="w-full rounded-lg border border-slate-700 bg-slate-900/80 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
        value={filters.query ?? ""}
        onChange={(event) =>
          setFilters({
            ...filters,
            query: event.target.value,
          })
        }
      />
    </div>
    <select
      className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 md:w-44"
      value={filters.role ?? ""}
      onChange={(event) =>
        setFilters({
          ...filters,
          role: event.target.value as UserRole | "",
        })
      }
    >
      <option value="">All roles</option>
      {Object.entries(roleLabels).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
    <select
      className="w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 md:w-44"
      value={filters.status ?? ""}
      onChange={(event) =>
        setFilters({
          ...filters,
          status: event.target.value as UserStatus | "",
        })
      }
    >
      <option value="">All statuses</option>
      {Object.entries(statusLabels).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  </div>
);

type UsersTableProps = {
  users?: User[];
  loading: boolean;
  onEdit: (user: User) => void;
  onDelete: (id: string) => void;
};

const UsersTable = ({ users, loading, onEdit, onDelete }: UsersTableProps) => {
  if (loading && (!users || users.length === 0)) {
    return (
      <div className="flex h-40 items-center justify-center text-slate-400">
        Loading members…
      </div>
    );
  }

  if (!users || users.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-slate-400">
        No users match your filters.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800/80">
      <table className="min-w-full divide-y divide-slate-800 bg-slate-950/60 text-left text-sm text-slate-200">
        <thead className="bg-slate-950/60 uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3 font-medium">Name</th>
            <th className="px-4 py-3 font-medium">Contact</th>
            <th className="px-4 py-3 font-medium">Role</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium text-right">Last active</th>
            <th className="px-4 py-3 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-900">
          {users.map((user) => (
            <tr key={user.id} className="transition hover:bg-slate-900/60">
              <td className="px-4 py-3">
                <p className="font-semibold text-white">{user.fullName}</p>
                {user.title && <p className="text-xs text-slate-400">{user.title}</p>}
              </td>
              <td className="px-4 py-3 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <Mail className="h-3 w-3 opacity-60" />
                  <span>{user.email}</span>
                </div>
                {user.phone && (
                  <div className="mt-1 flex items-center gap-2">
                    <Phone className="h-3 w-3 opacity-60" />
                    <span>{user.phone}</span>
                  </div>
                )}
              </td>
              <td className="px-4 py-3">
                <span className="text-sm font-medium text-slate-200">
                  {roleLabels[user.role]}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className={clsx("inline-flex items-center rounded-full px-2 py-1 text-[11px] font-semibold uppercase tracking-wide", statusStyles[user.status])}>
                  {statusLabels[user.status]}
                </span>
              </td>
              <td className="px-4 py-3 text-right text-xs text-slate-400">
                {user.lastLoginAt
                  ? `${formatDistanceToNow(new Date(user.lastLoginAt), { addSuffix: true })}`
                  : "No activity"}
              </td>
              <td className="px-4 py-3 text-right text-xs">
                <button
                  type="button"
                  className="mr-2 rounded-md border border-slate-700 px-2 py-1 font-medium text-slate-200 transition hover:border-sky-500 hover:text-sky-300"
                  onClick={() => onEdit(user)}
                >
                  Manage
                </button>
                <button
                  type="button"
                  className="rounded-md border border-rose-700 px-2 py-1 font-medium text-rose-300 transition hover:bg-rose-600/20"
                  onClick={() => onDelete(user.id)}
                >
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

type InviteFormProps = {
  onSubmit: (payload: {
    fullName: string;
    email: string;
    role: UserRole;
    status?: UserStatus;
    title?: string;
    phone?: string;
  }) => Promise<void>;
};

const InviteForm = ({ onSubmit }: InviteFormProps) => {
  const [state, setState] = useState({
    fullName: "",
    email: "",
    role: "viewer" as UserRole,
    status: "invited" as UserStatus,
    title: "",
    phone: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(state);
      setState({
        fullName: "",
        email: "",
        role: "viewer",
        status: "invited",
        title: "",
        phone: "",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="mt-4 space-y-3 text-sm" onSubmit={handleSubmit}>
      <TextInput
        label="Full name"
        value={state.fullName}
        onChange={(value) => setState((prev) => ({ ...prev, fullName: value }))}
        required
      />
      <TextInput
        label="Email"
        value={state.email}
        onChange={(value) => setState((prev) => ({ ...prev, email: value }))}
        type="email"
        required
      />
      <div className="grid grid-cols-2 gap-3">
        <SelectInput
          label="Role"
          value={state.role}
          onChange={(value) =>
            setState((prev) => ({ ...prev, role: value as UserRole }))
          }
          options={Object.entries(roleLabels).map(([value, label]) => ({
            value,
            label,
          }))}
        />
        <SelectInput
          label="Status"
          value={state.status}
          onChange={(value) =>
            setState((prev) => ({ ...prev, status: value as UserStatus }))
          }
          options={Object.entries(statusLabels).map(([value, label]) => ({
            value,
            label,
          }))}
        />
      </div>
      <TextInput
        label="Title (optional)"
        value={state.title}
        onChange={(value) => setState((prev) => ({ ...prev, title: value }))}
      />
      <TextInput
        label="Phone (optional)"
        value={state.phone}
        onChange={(value) => setState((prev) => ({ ...prev, phone: value }))}
      />
      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-75"
      >
        {submitting ? "Sending…" : "Send invite"}
      </button>
    </form>
  );
};

type EditDrawerProps = {
  user: User;
  onClose: () => void;
  onSubmit: (updates: Partial<User>) => Promise<void>;
};

const EditDrawer = ({ user, onClose, onSubmit }: EditDrawerProps) => {
  const [state, setState] = useState({
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
    title: user.title ?? "",
    phone: user.phone ?? "",
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(state);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div className="h-full w-full max-w-md border-l border-slate-800 bg-slate-950/90 p-6 shadow-2xl shadow-black/70 md:rounded-l-3xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Manage member</h3>
            <p className="text-xs text-slate-400">{user.email}</p>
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
            label="Full name"
            value={state.fullName}
            onChange={(value) => setState((prev) => ({ ...prev, fullName: value }))}
            required
          />
          <TextInput
            label="Email"
            type="email"
            value={state.email}
            onChange={(value) => setState((prev) => ({ ...prev, email: value }))}
            required
          />
          <SelectInput
            label="Role"
            value={state.role}
            onChange={(value) => setState((prev) => ({ ...prev, role: value as UserRole }))}
            options={Object.entries(roleLabels).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <SelectInput
            label="Status"
            value={state.status}
            onChange={(value) =>
              setState((prev) => ({ ...prev, status: value as UserStatus }))
            }
            options={Object.entries(statusLabels).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <TextInput
            label="Job title"
            value={state.title}
            onChange={(value) => setState((prev) => ({ ...prev, title: value }))}
          />
          <TextInput
            label="Phone"
            value={state.phone}
            onChange={(value) => setState((prev) => ({ ...prev, phone: value }))}
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-75"
          >
            {submitting ? "Saving…" : "Save changes"}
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
  type?: string;
};

const TextInput = ({
  label,
  value,
  onChange,
  placeholder,
  required = false,
  type = "text",
}: TextInputProps) => (
  <label className="block">
    <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
      {label}
    </span>
    <input
      type={type}
      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      required={required}
    />
  </label>
);

type SelectInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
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

