'use client';

import React, { useState, useEffect } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  Search, Plus, MessageCircle, Trash2, ArrowLeft, Send,
  X, Loader2, AlertCircle, CornerDownRight, MessagesSquare, RotateCcw,
} from 'lucide-react';

interface DUser { id: string; name: string; role: string; }
interface DReply {
  id: string; topicId: string; parentId: string | null;
  content: string; createdAt: string; user: DUser;
}
interface DTopic {
  id: string; title: string; content: string;
  createdAt: string; user: DUser; replies: DReply[];
}

function timeAgo(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'baru saja';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} hari lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function roleMeta(role: string) {
  switch (role) {
    case 'instructor':
      return { label: 'Instruktur', avatar: 'bg-blue-600', badge: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'tenant_admin':
      return { label: 'Tenant Admin', avatar: 'bg-amber-600', badge: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'super_admin':
      return { label: 'Super Admin', avatar: 'bg-violet-600', badge: 'bg-violet-50 text-violet-700 border-violet-200' };
    default:
      return { label: 'Learner', avatar: 'bg-emerald-600', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
}

function Avatar({ name, role, cls = 'w-8 h-8 text-xs' }: { name: string; role: string; cls?: string }) {
  const m = roleMeta(role);
  return (
    <span className={`${cls} ${m.avatar} rounded-full inline-flex items-center justify-center text-white font-extrabold flex-shrink-0`}>
      {(name || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}

function RoleBadge({ role }: { role: string }) {
  const m = roleMeta(role);
  return (
    <span className={`text-[10px] font-extrabold border rounded-full px-2 py-0.5 whitespace-nowrap ${m.badge}`}>
      {m.label}
    </span>
  );
}

export default function CourseDiscussion({ courseId, isDarkMode = false }: { courseId: string; isDarkMode?: boolean }) {
  const { user } = useAuth();
  const canModerate = user?.role === 'tenant_admin' || user?.role === 'super_admin';

  const [topics, setTopics] = useState<DTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyTo, setReplyTo] = useState<DReply | null>(null);
  const [replyBusy, setReplyBusy] = useState(false);

  const card = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80';
  const soft = isDarkMode ? 'bg-slate-800/70 border-slate-700/60' : 'bg-slate-50 border-slate-200/60';
  const heading = isDarkMode ? 'text-slate-100' : 'text-slate-900';
  const bodyTx = isDarkMode ? 'text-slate-300' : 'text-slate-600';
  const faint = isDarkMode ? 'text-slate-500' : 'text-slate-400';
  const inputCls = isDarkMode
    ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder-slate-500'
    : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400';

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/discussion/course/${courseId}`);
      setTopics(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Gagal memuat diskusi. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  /* Real-time via WebSocket — opsional; REST tetap sumber utama bila WS gagal */
  useEffect(() => {
    let sock: any = null;
    let dead = false;
    (async () => {
      try {
        const mod: any = await import('socket.io-client');
        const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
        if (!token || dead) return;
        const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
        sock = mod.io(`${base}/discussion`, { auth: { token } });
        sock.on('connect', () => {
          try { sock.emit('joinRoom', { courseId }); } catch { /* abaikan */ }
        });
        sock.on('topicReceived', (t: DTopic) => {
          setTopics(prev => (prev.some(x => x.id === t.id) ? prev : [{ ...t, replies: t.replies || [] }, ...prev]));
        });
        sock.on('replyReceived', (r: DReply) => {
          setTopics(prev => prev.map(t =>
            t.id === r.topicId && !(t.replies || []).some(x => x.id === r.id)
              ? { ...t, replies: [...(t.replies || []), r] }
              : t
          ));
        });
      } catch { /* tanpa WS, diskusi tetap jalan via REST */ }
    })();
    return () => { dead = true; try { sock?.disconnect(); } catch { /* abaikan */ } };
  }, [courseId]);
  const errMsg = (e: any, fallback: string) => e?.response?.data?.message || fallback;

  const handleCreateTopic = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!formTitle.trim() || !formContent.trim() || busy) return;
    setBusy(true);
    try {
      const { data } = await api.post('/discussion/topics', {
        courseId, title: formTitle.trim(), content: formContent.trim(),
      });
      const topic: DTopic = { ...data, replies: data.replies || [] };
      setTopics(prev => (prev.some(t => t.id === topic.id) ? prev : [topic, ...prev]));
      setFormTitle(''); setFormContent(''); setShowForm(false);
      setOpenId(topic.id);
    } catch (e: any) {
      alert(errMsg(e, 'Gagal membuat topik.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTopic = async (id: string) => {
    if (!confirm('Hapus topik ini beserta seluruh balasannya?')) return;
    try {
      await api.delete(`/discussion/topics/${id}`);
      setTopics(prev => prev.filter(t => t.id !== id));
      setOpenId(cur => (cur === id ? null : cur));
    } catch (e: any) {
      alert(errMsg(e, 'Gagal menghapus topik.'));
    }
  };

  const handleSendReply = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!openId || !replyText.trim() || replyBusy) return;
    setReplyBusy(true);
    try {
      const { data } = await api.post('/discussion/replies', {
        topicId: openId, content: replyText.trim(), parentId: replyTo?.id || undefined,
      });
      setTopics(prev => prev.map(t =>
        t.id === openId && !(t.replies || []).some(x => x.id === data.id)
          ? { ...t, replies: [...(t.replies || []), data] }
          : t
      ));
      setReplyText(''); setReplyTo(null);
    } catch (e: any) {
      alert(errMsg(e, 'Gagal mengirim balasan.'));
    } finally {
      setReplyBusy(false);
    }
  };

  const handleDeleteReply = async (topicId: string, replyId: string) => {
    if (!confirm('Hapus balasan ini?')) return;
    try {
      await api.delete(`/discussion/replies/${replyId}`);
      setTopics(prev => prev.map(t =>
        t.id === topicId ? { ...t, replies: (t.replies || []).filter(r => r.id !== replyId) } : t
      ));
    } catch (e: any) {
      alert(errMsg(e, 'Gagal menghapus balasan.'));
    }
  };

  const openTopic = topics.find(t => t.id === openId) || null;
  const filtered = topics.filter(t =>
    t.title.toLowerCase().includes(query.toLowerCase()) ||
    t.content.toLowerCase().includes(query.toLowerCase())
  );

  const delBtn = 'text-slate-400 hover:text-rose-600 transition-colors p-1.5 cursor-pointer flex-shrink-0';
  /* ---------- loading / error ---------- */
  if (loading) {
    return (
      <div className={`rounded-3xl border p-10 text-center ${card}`}>
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
        <p className={`mt-3 text-sm font-bold ${faint}`}>Memuat diskusi...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`rounded-3xl border p-10 text-center space-y-3 ${card}`}>
        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
          <AlertCircle size={22} />
        </div>
        <p className={`text-sm font-bold ${heading}`}>{error}</p>
        <button onClick={load}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold rounded-full shadow-md shadow-blue-500/25 transition-all cursor-pointer inline-flex items-center gap-2">
          <RotateCcw size={14} /> Coba lagi
        </button>
      </div>
    );
  }

  /* ---------- detail topik ---------- */
  if (openTopic) {
    const replies = openTopic.replies || [];
    const renderReplies = (parentId: string | null, depth: number): React.ReactNode =>
      replies
        .filter(r => r.parentId === parentId)
        .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
        .map(r => (
          <div key={r.id} className={depth > 0 ? 'ml-5 sm:ml-8 pl-4 border-l-2 border-blue-100' : ''}>
            <div className={`rounded-2xl border p-4 ${soft}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={r.user.name} role={r.user.role} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-extrabold truncate ${heading}`}>{r.user.name}</span>
                      <RoleBadge role={r.user.role} />
                    </div>
                    <p className={`text-[11px] ${faint}`}>{timeAgo(r.createdAt)}</p>
                  </div>
                </div>
                {canModerate && (
                  <button onClick={() => handleDeleteReply(openTopic.id, r.id)} title="Hapus balasan" className={delBtn}>
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
              <p className={`text-sm mt-2.5 whitespace-pre-wrap ${bodyTx}`}>{r.content}</p>
              <button onClick={() => setReplyTo(r)}
                className="mt-2 text-xs font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer">
                <CornerDownRight size={13} /> Balas
              </button>
            </div>
            <div className="mt-2.5 space-y-2.5">{renderReplies(r.id, depth + 1)}</div>
          </div>
        ));

    return (
      <div className="space-y-4">
        <button onClick={() => { setOpenId(null); setReplyTo(null); setReplyText(''); }}
          className={`px-4 py-2 rounded-full text-xs font-extrabold border transition-all cursor-pointer inline-flex items-center gap-2 ${inputCls} hover:opacity-80`}>
          <ArrowLeft size={14} /> Kembali ke daftar
        </button>

        <div className={`rounded-3xl border p-5 sm:p-6 ${card}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar name={openTopic.user.name} role={openTopic.user.role} cls="w-10 h-10 text-sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-sm font-extrabold truncate ${heading}`}>{openTopic.user.name}</span>
                  <RoleBadge role={openTopic.user.role} />
                </div>
                <p className={`text-[11px] ${faint}`}>{timeAgo(openTopic.createdAt)}</p>
              </div>
            </div>
            {canModerate && (
              <button onClick={() => handleDeleteTopic(openTopic.id)} title="Hapus topik"
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1.5 flex-shrink-0">
                <Trash2 size={14} /> Hapus topik
              </button>
            )}
          </div>
          <h3 className={`text-lg font-extrabold mt-3 tracking-tight ${heading}`}>{openTopic.title}</h3>
          <p className={`text-sm mt-1.5 whitespace-pre-wrap ${bodyTx}`}>{openTopic.content}</p>
        </div>

        <div className="space-y-2.5">{renderReplies(null, 0)}</div>
        {replies.length === 0 && (
          <p className={`text-center text-xs font-semibold py-4 ${faint}`}>Belum ada balasan. Jadilah yang pertama menjawab!</p>
        )}

        <form onSubmit={handleSendReply} className={`rounded-3xl border p-4 ${card}`}>
          {replyTo && (
            <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 mb-3 text-xs font-bold ${soft} ${bodyTx}`}>
              <span className="truncate">Membalas <b>{replyTo.user.name}</b>: &ldquo;{replyTo.content.slice(0, 60)}{replyTo.content.length > 60 ? '...' : ''}&rdquo;</span>
              <button type="button" onClick={() => setReplyTo(null)} className={`${faint} hover:text-rose-600 cursor-pointer flex-shrink-0`}>
                <X size={14} />
              </button>
            </div>
          )}
          <textarea value={replyText} onChange={e => setReplyText(e.target.value)} rows={3}
            placeholder="Tulis balasan..."
            className={`w-full rounded-2xl border px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 font-medium resize-y ${inputCls}`} />
          <div className="flex items-center justify-between mt-3">
            <span className={`text-[11px] ${faint}`}>Balasan terkirim real-time ke semua peserta.</span>
            <button type="submit" disabled={replyBusy || !replyText.trim()}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold rounded-full shadow-md shadow-blue-500/25 transition-all cursor-pointer inline-flex items-center gap-2">
              <Send size={14} /> {replyBusy ? 'Mengirim...' : 'Kirim Balasan'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  /* ---------- daftar topik ---------- */
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className={`flex-1 flex items-center gap-2 rounded-2xl border px-4 py-2.5 ${inputCls}`}>
          <Search size={16} className={faint} />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari topik diskusi..."
            className="bg-transparent outline-none flex-1 text-sm font-medium" />
        </div>
        <button onClick={() => setShowForm(true)}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold rounded-2xl shadow-md shadow-blue-500/25 transition-all cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap">
          <Plus size={16} /> Topik Baru
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className={`rounded-3xl border p-10 text-center space-y-2 ${card}`}>
          <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto border ${isDarkMode ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
            <MessagesSquare size={22} />
          </div>
          <h5 className={`text-sm font-bold ${heading}`}>{topics.length === 0 ? 'Belum ada topik diskusi' : 'Tidak ada topik yang cocok'}</h5>
          <p className={`text-xs max-w-sm mx-auto ${faint}`}>
            {topics.length === 0 ? 'Mulai diskusi pertama tentang materi kelas ini.' : 'Coba kata kunci lain.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(t => {
            const n = (t.replies || []).length;
            return (
              <div key={t.id} onClick={() => setOpenId(t.id)}
                className={`rounded-3xl border p-5 cursor-pointer transition-all hover:shadow-md ${card}`}>
                <div className="flex items-start justify-between gap-3">
                  <h4 className={`font-extrabold text-sm sm:text-base tracking-tight ${heading}`}>{t.title}</h4>
                  {canModerate && (
                    <button onClick={(e) => { e.stopPropagation(); handleDeleteTopic(t.id); }} title="Hapus topik" className={delBtn}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
                <p className={`text-xs sm:text-sm mt-1.5 line-clamp-2 ${bodyTx}`}>{t.content}</p>
                <div className="flex items-center gap-2.5 mt-3 flex-wrap">
                  <Avatar name={t.user.name} role={t.user.role} />
                  <span className={`text-xs font-extrabold ${heading}`}>{t.user.name}</span>
                  <RoleBadge role={t.user.role} />
                  <span className={`text-[11px] ${faint}`}>{timeAgo(t.createdAt)}</span>
                  <span className={`ml-auto text-xs font-extrabold inline-flex items-center gap-1.5 ${faint}`}>
                    <MessageCircle size={14} /> {n} balasan
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <div className={`w-full max-w-lg rounded-3xl border p-6 ${card}`} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className={`font-extrabold tracking-tight ${heading}`}>Topik Baru</h3>
              <button onClick={() => setShowForm(false)} className={`${faint} hover:text-rose-600 cursor-pointer`}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateTopic} className="space-y-3">
              <input value={formTitle} onChange={e => setFormTitle(e.target.value)} required maxLength={200}
                placeholder="Judul topik, mis. Error saat install Prisma"
                className={`w-full rounded-2xl border px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 font-semibold ${inputCls}`} />
              <textarea value={formContent} onChange={e => setFormContent(e.target.value)} required rows={4}
                placeholder="Jelaskan pertanyaan atau topik diskusinya..."
                className={`w-full rounded-2xl border px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 font-medium resize-y ${inputCls}`} />
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowForm(false)}
                  className={`px-5 py-2.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${inputCls}`}>
                  Batal
                </button>
                <button type="submit" disabled={busy}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold rounded-full shadow-md shadow-blue-500/25 transition-all cursor-pointer">
                  {busy ? 'Mengirim...' : 'Buat Topik'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
