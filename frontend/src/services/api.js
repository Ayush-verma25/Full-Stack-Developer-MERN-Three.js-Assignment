const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function resolveUrl(path) {
  if (!path) return '';
  if (/^(https?:|blob:|data:)/i.test(path)) return path;
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
}

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const hasBody = options.body !== undefined && options.body !== null;
  const res = await fetch(resolveUrl(path), {
    ...options,
    headers: {
      ...(hasBody && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  resolveUrl,

  async getHealth() {
    return request('/api/health');
  },

  async listModels() {
    const res = await request('/api/models');
    return (res.data || []).map((m) => ({
      ...m,
      fileUrl: resolveUrl(m.relativePath || m.fileUrl),
    }));
  },

  async uploadModel(file, metadata = {}) {
    const formData = new FormData();
    formData.append('model', file);
    if (metadata.name) formData.append('name', metadata.name);
    if (metadata.category) formData.append('category', metadata.category);
    if (metadata.description) formData.append('description', metadata.description);

    const res = await request('/api/models/upload', {
      method: 'POST',
      body: formData,
    });
    const model = res.data;
    return {
      ...model,
      fileUrl: resolveUrl(model.relativePath || model.fileUrl),
    };
  },

  async deleteModel(id) {
    return request(`/api/models/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async listSettings() {
    const res = await request('/api/settings');
    return res.data || [];
  },

  async saveSettings(payload) {
    const res = await request('/api/settings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },

  async deleteSettings(id) {
    return request(`/api/settings/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
