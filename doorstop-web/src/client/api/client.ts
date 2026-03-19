const API_BASE = '/api/v1';

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    credentials: 'include',
    ...options,
  });

  if (!res.ok) {
    let errMessage = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      errMessage = body.error || errMessage;
    } catch {
      errMessage = res.statusText;
    }
    throw new ApiError(res.status, errMessage);
  }

  return res.json();
}

export interface Document {
  prefix: string;
  path: string;
  parent: string | null;
  count: number;
  sep?: string;
  digits?: number;
}

export interface Item {
  uid: string;
  level: string;
  text: string;
  header: string;
  active: boolean;
  derived: boolean;
  normative: boolean;
  reviewed: string | null;
  links: Array<{ uid: string; stamp: string | null }>;
  ref: string;
  extended: Record<string, unknown>;
}

export interface Baseline {
  id: string;
  name: string;
  description: string;
  created_at: string;
  created_by: string;
  git_commit: string;
  item_count: number;
}

export interface SearchResult {
  uid: string;
  prefix: string;
  header: string;
  text: string;
  extended: Record<string, unknown>;
}

export interface GitStatus {
  branch: string;
  modified: string[];
  created: string[];
  deleted: string[];
  renamed: string[];
  conflicted: string[];
  isClean: boolean;
}

// Documents
export const documentsApi = {
  list: () => request<Document[]>('/documents'),
  get: (prefix: string) => request<Document>(`/documents/${prefix}`),
  create: (data: { prefix: string; path: string; parent?: string; sep?: string; digits?: number }) =>
    request<Document>('/documents', { method: 'POST', body: JSON.stringify(data) }),
  getItems: (prefix: string, params?: Record<string, string>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return request<{ items: Item[]; total: number; page: number; limit: number }>(
      `/documents/${prefix}/items${qs}`
    );
  },
  addItem: (prefix: string, data: Partial<Item>) =>
    request<{ uid: string }>(`/documents/${prefix}/items`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  suggestKey: (prefix: string) =>
    request<{ suggested: string; next: number }>(`/documents/${prefix}/suggest-key`),
};

// Items
export const itemsApi = {
  get: (uid: string) => request<Item>(`/items/${uid}`),
  update: (uid: string, data: Partial<Item>) =>
    request<{ uid: string; status: string }>(`/items/${uid}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  delete: (uid: string) =>
    request<{ uid: string; status: string }>(`/items/${uid}`, { method: 'DELETE' }),
  review: (uid: string) =>
    request<{ uid: string; status: string }>(`/items/${uid}/review`, { method: 'POST' }),
  getLinks: (uid: string) => request<Array<{ uid: string; stamp: string | null }>>(`/items/${uid}/links`),
  getRlinks: (uid: string) =>
    request<Array<{ uid: string; prefix: string; header: string }>>(`/items/${uid}/rlinks`),
  addLink: (uid: string, parentUid: string) =>
    request<unknown>(`/items/${uid}/links`, {
      method: 'POST',
      body: JSON.stringify({ parentUid }),
    }),
  removeLink: (uid: string, parentUid: string) =>
    request<unknown>(`/items/${uid}/links/${parentUid}`, { method: 'DELETE' }),
};

// Traceability
export const traceabilityApi = {
  getMatrix: (parentPrefix: string, childPrefix: string) =>
    request<{
      parentItems: Array<{ uid: string; header: string }>;
      rows: Array<{ uid: string; header: string; links: Array<{ uid: string; stamp: string | null; reviewed: boolean }> }>;
      stats: {
        parentTotal: number; parentCovered: number; parentUncovered: number;
        childTotal: number; childLinked: number; childOrphans: number; coveragePercent: number;
      };
    }>(`/traceability/${parentPrefix}/${childPrefix}`),
  getTree: () => request<{ root: string; documents: Document[] }>('/traceability/tree'),
  getCoverage: (prefix: string) => request<unknown>(`/coverage/${prefix}`),
};

// Search
export const searchApi = {
  search: (params: Record<string, string>) =>
    request<{ results: SearchResult[]; total: number }>('/search?' + new URLSearchParams(params).toString()),
};

// Validation
export const validateApi = {
  validateAll: () => request<{ valid: boolean; issues: string[] }>('/validate'),
  validateDoc: (prefix: string) => request<{ valid: boolean; issues: string[] }>(`/validate/${prefix}`),
};

// Baselines
export const baselinesApi = {
  list: () => request<Baseline[]>('/baselines'),
  create: (data: { name: string; description?: string }) =>
    request<Baseline>('/baselines', { method: 'POST', body: JSON.stringify(data) }),
  get: (id: string) => request<Baseline>(`/baselines/${id}`),
  getItems: (id: string) => request<Item[]>(`/baselines/${id}/items`),
  diff: (id1: string, id2: string) => request<unknown>(`/baselines/${id1}/diff/${id2}`),
  delete: (id: string) =>
    request<{ status: string }>(`/baselines/${id}`, { method: 'DELETE' }),
};

// Git
export const gitApi = {
  status: () => request<GitStatus>('/git/status'),
  log: (limit?: number) => request<unknown[]>(`/git/log${limit ? '?limit=' + limit : ''}`),
  diff: () => request<{ diff: string }>('/git/diff'),
  commit: (message: string, files?: string[]) =>
    request<{ hash: string; message: string }>('/git/commit', {
      method: 'POST',
      body: JSON.stringify({ message, files }),
    }),
  branches: () => request<{ current: string; all: string[] }>('/git/branches'),
  checkout: (branch: string) =>
    request<{ branch: string }>('/git/checkout', {
      method: 'POST',
      body: JSON.stringify({ branch }),
    }),
};

// Auth
export const authApi = {
  login: (username: string, password: string) =>
    request<{ user: { username: string; role: string; display_name: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ status: string }>('/auth/logout', { method: 'POST' }),
  me: () => request<{ user: { username: string; role: string; display_name: string; email: string } }>('/auth/me'),
};

export { ApiError };
