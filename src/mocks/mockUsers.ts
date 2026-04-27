export interface MockUser {
  id: string;
  name: string;
  email: string;
  role: "manager" | "supervisor" | "employee" | "developer";
  password: string;
  initials: string;
}

export const mockUsers: MockUser[] = [
  {
    id: "mock-hadi-001",
    name: "هادي خبراني",
    email: "hadi@company.sa",
    role: "manager",
    password: "123456",
    initials: "هخ",
  },
  {
    id: "mock-majed-002",
    name: "ماجد العمري",
    email: "majed@company.sa",
    role: "supervisor",
    password: "123456",
    initials: "مع",
  },
  {
    id: "mock-abdulrahman-003",
    name: "عبدالرحمن باجبير",
    email: "abdulrahman@company.sa",
    role: "employee",
    password: "123456",
    initials: "عب",
  },
  {
    id: "mock-obaid-004",
    name: "عبيد مسلم",
    email: "obaid@company.sa",
    role: "employee",
    password: "123456",
    initials: "عم",
  },
  {
    id: "mock-hamad-005",
    name: "حمد الكاف",
    email: "hamad@company.sa",
    role: "developer",
    password: "123456",
    initials: "حك",
  },
];

export function findMockUser(email: string, password: string): MockUser | null {
  const user = mockUsers.find((u) => u.email === email);
  if (!user) return null;
  if (user.password !== password) return null;
  return user;
}

export function getMockUserByEmail(email: string): MockUser | null {
  return mockUsers.find((u) => u.email === email) ?? null;
}

const STORAGE_KEY = "mock_auth_user";

export function saveMockSession(user: MockUser): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
}

export function getMockSession(): MockUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MockUser;
  } catch {
    return null;
  }
}

export function clearMockSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}