'use client';

import { useState, useEffect, useCallback } from 'react';

interface BroadcastItem {
  id: string;
  channel_id: string;
  label: string;
  author: string;
  message_text: string;
  is_active: boolean;
  created_at: string;
}

const STORAGE_KEY = 'templates_admin_secret';

export default function ChannelTemplateDashboard() {
  const [adminSecret, setAdminSecret] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState('');

  const [items, setItems] = useState<BroadcastItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [channelId, setChannelId] = useState('');
  const [label, setLabel] = useState('');
  const [author, setAuthor] = useState('');
  const [messageText, setMessageText] = useState('');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchItems = useCallback(async (secret: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/spam', {
        cache: 'no-store',
        headers: {
          'x-admin-key': secret,
        },
      });
      const result = await res.json();

      if (!res.ok || !result.success) {
        setIsAuthenticated(false);
        sessionStorage.removeItem(STORAGE_KEY);
        setAuthError(result.message || 'Admin key tidak valid.');
        return;
      }

      setIsAuthenticated(true);
      setAuthError('');
      setItems(result.data || []);
    } catch {
      setAuthError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      setAdminSecret(saved);
      fetchItems(saved);
    }
  }, [fetchItems]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminSecret.trim()) return;
    const trimmed = adminSecret.trim();
    sessionStorage.setItem(STORAGE_KEY, trimmed);
    fetchItems(trimmed);
  };

  const handleLogout = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    setIsAuthenticated(false);
    setAdminSecret('');
    setItems([]);
  };

  const resetForm = () => {
    setChannelId('');
    setLabel('');
    setAuthor('');
    setMessageText('');
    setEditingId(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelId.trim() || !messageText.trim()) return;

    setSubmitting(true);
    try {
      if (editingId) {
        const res = await fetch('/api/spam', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-key': adminSecret,
          },
          body: JSON.stringify({
            id: editingId,
            channel_id: channelId.trim(),
            label: label.trim() || 'Tanpa Label',
            author: author.trim() || 'Admin',
            message_text: messageText.trim(),
          }),
        });
        const result = await res.json();
        if (res.status === 401) {
          handleLogout();
          return;
        }
        if (res.ok && result.success) {
          setItems((prev) =>
            prev.map((item) => (item.id === editingId ? result.data : item))
          );
          resetForm();
        }
      } else {
        const res = await fetch('/api/spam', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-key': adminSecret,
          },
          body: JSON.stringify({
            channel_id: channelId.trim(),
            label: label.trim() || 'Tanpa Label',
            author: author.trim() || 'Admin',
            message_text: messageText.trim(),
          }),
        });
        const result = await res.json();
        if (res.status === 401) {
          handleLogout();
          return;
        }
        if (res.ok && result.success) {
          setItems((prev) => [result.data, ...prev]);
          resetForm();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (item: BroadcastItem) => {
    setEditingId(item.id);
    setChannelId(item.channel_id);
    setLabel(item.label);
    setAuthor(item.author || '');
    setMessageText(item.message_text);
  };

  const handleToggleActive = async (item: BroadcastItem) => {
    const res = await fetch('/api/spam', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-key': adminSecret,
      },
      body: JSON.stringify({
        id: item.id,
        is_active: !item.is_active,
      }),
    });
    const result = await res.json();
    if (res.status === 401) {
      handleLogout();
      return;
    }
    if (res.ok && result.success) {
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? result.data : row))
      );
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/spam?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        'x-admin-key': adminSecret,
      },
    });
    const result = await res.json();
    if (res.status === 401) {
      handleLogout();
      return;
    }
    if (res.ok && result.success) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) {
        resetForm();
      }
    }
  };

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-zinc-100 flex items-center justify-center px-6">
        <div className="w-full max-w-sm p-6 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-6">
          <div className="space-y-1.5 text-center">
            <div className="w-9 h-9 mx-auto rounded-lg bg-white text-black flex items-center justify-center font-bold">
              T
            </div>
            <h1 className="text-xl font-bold text-white pt-2">Admin Access</h1>
            <p className="text-xs text-zinc-400">
              Masukkan <code className="text-zinc-200">ADMIN_API_KEY</code> untuk membuka dashboard.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              value={adminSecret}
              onChange={(e) => setAdminSecret(e.target.value)}
              placeholder="••••••••••••"
              className="w-full bg-black border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white transition"
            />

            {authError && (
              <p className="text-xs text-red-400 text-center">{authError}</p>
            )}

            <button
              type="submit"
              disabled={loading || !adminSecret.trim()}
              className="w-full bg-white hover:bg-zinc-200 text-black font-semibold py-3 rounded-xl text-sm transition disabled:opacity-40 cursor-pointer"
            >
              {loading ? 'Memverifikasi...' : 'Masuk Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const totalItems = items.length;
  const activeItems = items.filter((i) => i.is_active).length;
  const uniqueChannels = new Set(items.map((i) => i.channel_id)).size;

  const filteredItems = items.filter(
    (i) =>
      i.channel_id.toLowerCase().includes(search.toLowerCase()) ||
      i.label.toLowerCase().includes(search.toLowerCase()) ||
      (i.author && i.author.toLowerCase().includes(search.toLowerCase())) ||
      i.message_text.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <header className="border-b border-zinc-900 bg-zinc-950/60 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-md bg-white text-black flex items-center justify-center font-bold text-sm">
              T
            </div>
            <span className="font-semibold text-white">Channel & Text Manager</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchItems(adminSecret)}
              className="text-xs px-3 py-1.5 rounded-lg border border-zinc-800 hover:bg-zinc-900 text-zinc-300 transition cursor-pointer"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="text-xs px-3 py-1.5 rounded-lg border border-zinc-800 hover:bg-zinc-900 text-zinc-300 transition cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800/80">
            <p className="text-xs text-zinc-500">Total Template</p>
            <p className="text-2xl font-bold text-white mt-1">{totalItems}</p>
          </div>
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800/80">
            <p className="text-xs text-zinc-500">Status Aktif</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">{activeItems}</p>
          </div>
          <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800/80">
            <p className="text-xs text-zinc-500">Channel Unik</p>
            <p className="text-2xl font-bold text-white mt-1">{uniqueChannels}</p>
          </div>
        </div>

        <section className="p-6 rounded-2xl bg-zinc-950 border border-zinc-800/80">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">
              {editingId ? 'Edit Channel & Text' : 'Tambah Channel ID & Text'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Batal edit
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-zinc-400">Channel ID</label>
                <input
                  type="text"
                  required
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  placeholder="Contoh: C0123456789 atau @channel_resmi"
                  className="w-full bg-black border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-zinc-400">Label / Judul</label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Contoh: Info Maintenance"
                  className="w-full bg-black border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-zinc-400">Author</label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Contoh: Budi / Tim Ops"
                  className="w-full bg-black border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-zinc-400">Isi Text</label>
              <textarea
                required
                rows={3}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Tulis teks pesan atau template di sini..."
                className="w-full bg-black border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="bg-white hover:bg-zinc-200 text-black font-semibold px-6 py-2.5 rounded-xl text-sm transition disabled:opacity-40 cursor-pointer"
            >
              {submitting
                ? 'Menyimpan...'
                : editingId
                  ? 'Simpan Perubahan'
                  : '+ Tambah Data'}
            </button>
          </form>
        </section>

        <section className="rounded-2xl bg-zinc-950 border border-zinc-800/80 overflow-hidden">
          <div className="p-5 border-b border-zinc-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-white">Daftar Channel & Text</h2>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari channel ID, label, author, atau text..."
              className="bg-black border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white w-full sm:w-80"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-900/50 text-zinc-400 border-b border-zinc-900">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Channel ID</th>
                  <th className="py-3.5 px-4 font-medium">Label</th>
                  <th className="py-3.5 px-4 font-medium">Author</th>
                  <th className="py-3.5 px-4 font-medium">Text</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-zinc-500">
                      Memuat data dari Supabase...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-zinc-500">
                      Belum ada data channel dan text.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-900/30 transition">
                      <td className="py-3.5 px-4 font-mono font-semibold text-white whitespace-nowrap">
                        {item.channel_id}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">
                        {item.label}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-400 whitespace-nowrap">
                        {item.author || 'Admin'}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-300 max-w-md">
                        <p className="line-clamp-2">{item.message_text}</p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] cursor-pointer ${
                            item.is_active
                              ? 'bg-emerald-950/50 text-emerald-400 border border-emerald-500/20'
                              : 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                          }`}
                        >
                          {item.is_active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyText(item.id, item.message_text)}
                            className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition cursor-pointer"
                          >
                            {copiedId === item.id ? 'Copied' : 'Copy Text'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEdit(item)}
                            className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-950/40 hover:bg-red-950/80 border border-red-500/20 text-red-400 transition cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}