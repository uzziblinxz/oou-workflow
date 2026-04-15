import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Upload, 
  CheckCircle, 
  XCircle, 
  Clock, 
  LogOut, 
  User, 
  Shield, 
  History, 
  Bell,
  ChevronRight,
  Search,
  Filter,
  Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from './lib/api';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'login' | 'register' | 'dashboard'>('login');

  useEffect(() => {
    try {
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
        setView('dashboard');
      }
    } catch (err) {
      console.error('Auth initialization error:', err);
      localStorage.removeItem('user');
      localStorage.removeItem('token');
    }
    setLoading(false);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setView('login');
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-bg-main">Loading...</div>;

  return (
    <div className="min-h-screen bg-bg-main text-text-main font-sans">
      {view === 'dashboard' && user ? (
        <Dashboard user={user} onLogout={handleLogout} />
      ) : (
        <Auth view={view} setView={setView} setUser={setUser} />
      )}
    </div>
  );
}

function Auth({ view, setView, setUser }: any) {
  const [formData, setFormData] = useState({ email: '', password: '', name: '', student_id: '' });
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (view === 'login') {
        const res = await api.auth.login({ email: formData.email, password: formData.password });
        localStorage.setItem('token', res.token);
        localStorage.setItem('user', JSON.stringify(res.user));
        setUser(res.user);
        setView('dashboard');
      } else {
        await api.auth.register(formData);
        setView('login');
        alert('Registration successful! Please login.');
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white border border-border-subtle p-8 rounded-2xl shadow-xl"
      >
        <div className="mb-8 text-center">
          <div className="w-12 h-12 bg-primary-brand rounded-xl mx-auto mb-4 flex items-center justify-center text-white">
            <Shield size={24} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">ClearanceFlow</h1>
          <p className="text-sm text-text-muted mt-1">Automated Administrative Workflow</p>
        </div>

        {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 text-sm">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {view === 'register' && (
            <>
              <div>
                <label className="block text-xs font-mono uppercase opacity-50 mb-1">Full Name</label>
                <input 
                  type="text" 
                  required
                  className="w-full border border-border-subtle rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-primary-brand/20 focus:border-primary-brand transition-all"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">Student ID</label>
                <input 
                  type="text" 
                  required
                  className="w-full border border-border-subtle rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-primary-brand/20 focus:border-primary-brand transition-all"
                  value={formData.student_id}
                  onChange={e => setFormData({ ...formData, student_id: e.target.value })}
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">Email Address</label>
            <input 
              type="email" 
              required
              className="w-full border border-border-subtle rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-primary-brand/20 focus:border-primary-brand transition-all"
              value={formData.email}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5">Password</label>
            <input 
              type="password" 
              required
              className="w-full border border-border-subtle rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-primary-brand/20 focus:border-primary-brand transition-all"
              value={formData.password}
              onChange={e => setFormData({ ...formData, password: e.target.value })}
            />
          </div>
          <button 
            type="submit"
            className="w-full bg-primary-brand text-white p-3 rounded-lg font-bold hover:bg-blue-700 transition-all shadow-lg shadow-primary-brand/20"
          >
            {view === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button 
            onClick={() => setView(view === 'login' ? 'register' : 'login')}
            className="text-xs font-mono uppercase underline hover:opacity-70"
          >
            {view === 'login' ? "Don't have an account? Register" : "Already have an account? Login"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function Dashboard({ user, onLogout }: any) {
  const [activeTab, setActiveTab] = useState<'overview' | 'documents' | 'audit'>(user.role === 'admin' ? 'overview' : 'documents');
  const [documents, setDocuments] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (user.role === 'admin') {
        const [pending, logs] = await Promise.all([
          api.documents.getPending(),
          api.admin.getAuditTrail()
        ]);
        setDocuments(pending);
        setAuditLogs(logs);
      } else {
        const myDocs = await api.documents.getMy();
        setDocuments(myDocs);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <aside className="w-60 bg-sidebar-bg text-white flex flex-col">
        <div className="p-6 flex items-center gap-2">
          <div className="w-8 h-8 bg-primary-brand rounded-lg flex items-center justify-center">
            <Shield size={18} />
          </div>
          <h2 className="text-lg font-bold tracking-tight">ClearanceFlow</h2>
        </div>
        
        <nav className="flex-1 p-4 space-y-1">
          {user.role === 'admin' && (
            <SidebarLink 
              active={activeTab === 'overview'} 
              onClick={() => setActiveTab('overview')}
              icon={<Shield size={18} />}
              label="Admin Overview"
            />
          )}
          <SidebarLink 
            active={activeTab === 'documents'} 
            onClick={() => setActiveTab('documents')}
            icon={<FileText size={18} />}
            label={user.role === 'admin' ? 'Pending Approvals' : 'My Documents'}
          />
          {user.role === 'admin' && (
            <SidebarLink 
              active={activeTab === 'audit'} 
              onClick={() => setActiveTab('audit')}
              icon={<History size={18} />}
              label="Audit Trail"
            />
          )}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 mb-4 p-2">
            <div className="w-9 h-9 bg-slate-700 text-white flex items-center justify-center rounded-full border border-white/10">
              <User size={18} />
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">{user.role}</p>
            </div>
          </div>
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-2 text-xs font-semibold uppercase p-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-all"
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {activeTab === 'overview' ? 'System Status' : 
               activeTab === 'documents' ? (user.role === 'admin' ? 'Pending Approvals' : 'Clearance Status') : 
               'Audit Trail'}
            </h1>
            <p className="text-sm text-text-muted font-medium mt-1">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          
          <div className="flex gap-3">
            {user.role === 'student' && <UploadModal onUpload={fetchData} />}
            <div className="relative">
              <button className="p-2.5 rounded-xl border border-border-subtle bg-white text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
                <Bell size={20} />
              </button>
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'overview' && <AdminOverview stats={{ pending: documents.length, logs: auditLogs.length }} />}
            {activeTab === 'documents' && (
              user.role === 'admin' ? 
              <AdminDocumentList documents={documents} onRefresh={fetchData} /> : 
              <StudentDocumentList documents={documents} />
            )}
            {activeTab === 'audit' && <AuditTrail logs={auditLogs} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function SidebarLink({ active, onClick, icon, label }: any) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 p-3 text-sm font-medium rounded-lg transition-all",
        active ? "bg-primary-brand text-white shadow-lg shadow-primary-brand/20" : "text-slate-400 hover:text-white hover:bg-white/5"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function AdminOverview({ stats }: any) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <StatCard label="Pending Review" value={stats.pending} icon={<Clock className="text-warning-brand" />} delta="+12 since yesterday" deltaType="up" />
      <StatCard label="Approved Today" value={stats.logs} icon={<CheckCircle className="text-success-brand" />} delta="94% completion rate" />
      <StatCard label="Avg. Response Time" value="3.2h" icon={<History className="text-primary-brand" />} delta="-45m improvement" deltaType="up" />
      
      <div className="md:col-span-3 bg-white border border-border-subtle p-6 rounded-xl shadow-sm">
        <h3 className="text-sm font-bold text-text-main uppercase tracking-wider mb-4">System Notifications</h3>
        <div className="space-y-3">
          <NotificationItem 
            type="warning" 
            message="3 students have pending documents for more than 72 hours. Automated reminders sent." 
            time="2 hours ago"
          />
          <NotificationItem 
            type="info" 
            message="System audit trail backup completed successfully." 
            time="5 hours ago"
          />
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, delta, deltaType }: any) {
  return (
    <div className="bg-white border border-border-subtle p-6 rounded-xl shadow-sm">
      <div className="flex justify-between items-start mb-4">
        <span className="text-[10px] font-bold uppercase text-text-muted tracking-widest">{label}</span>
        <div className="p-2 bg-slate-50 rounded-lg">{icon}</div>
      </div>
      <div className="text-3xl font-bold text-slate-900">{value}</div>
      {delta && (
        <div className={cn(
          "text-[10px] font-semibold mt-2",
          deltaType === 'up' ? "text-success-brand" : "text-text-muted"
        )}>
          {delta}
        </div>
      )}
    </div>
  );
}

function NotificationItem({ type, message, time }: any) {
  return (
    <div className="flex gap-4 p-4 border-l-4 border-primary-brand bg-slate-50 rounded-r-lg">
      <div className="flex-1">
        <p className="text-sm font-medium text-slate-700">{message}</p>
        <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider mt-1.5">{time}</p>
      </div>
    </div>
  );
}

function StudentDocumentList({ documents }: any) {
  return (
    <div className="bg-white border border-border-subtle rounded-xl shadow-sm overflow-hidden">
      <div className="grid grid-cols-5 p-4 border-b border-border-subtle bg-slate-50 text-[10px] font-bold text-text-muted uppercase tracking-wider">
        <div className="col-span-2">Document Type</div>
        <div>Status</div>
        <div>Uploaded At</div>
        <div className="text-right">Action</div>
      </div>
      {documents.length === 0 ? (
        <div className="p-12 text-center text-text-muted font-medium italic">No documents uploaded yet.</div>
      ) : (
        documents.map((doc: any) => (
          <div key={doc.id} className="grid grid-cols-5 p-4 border-b border-border-subtle items-center hover:bg-slate-50 transition-colors">
            <div className="col-span-2 flex items-center gap-3">
              <div className="p-2 bg-slate-100 rounded-lg text-slate-500">
                <FileText size={18} />
              </div>
              <div>
                <p className="font-bold text-slate-900 text-sm">{doc.type}</p>
                <p className="text-[10px] text-text-muted font-medium truncate max-w-[200px]">{doc.file_name}</p>
              </div>
            </div>
            <div>
              <StatusBadge status={doc.status} />
            </div>
            <div className="text-xs font-semibold text-text-muted">
              {new Date(doc.uploaded_at).toLocaleDateString()}
            </div>
            <div className="text-right">
              <button className="p-2 text-slate-400 hover:text-primary-brand hover:bg-primary-brand/5 rounded-lg transition-all">
                <Eye size={18} />
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

function AdminDocumentList({ documents, onRefresh }: any) {
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [comment, setComment] = useState('');

  const handleApprove = async (id: number, status: 'approved' | 'rejected') => {
    try {
      await api.documents.approve(id, { status, comment });
      setSelectedDoc(null);
      setComment('');
      onRefresh();
    } catch (err) {
      alert('Error processing approval');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-border-subtle rounded-xl shadow-sm overflow-hidden">
        <div className="grid grid-cols-6 p-4 border-b border-border-subtle bg-slate-50 text-[10px] font-bold text-text-muted uppercase tracking-wider">
          <div className="col-span-2">Student / Document</div>
          <div>Reg ID</div>
          <div>Uploaded</div>
          <div>Status</div>
          <div className="text-right">Action</div>
        </div>
        {documents.length === 0 ? (
          <div className="p-12 text-center text-text-muted font-medium italic">No pending approvals.</div>
        ) : (
          documents.map((doc: any) => (
            <div key={doc.id} className="grid grid-cols-6 p-4 border-b border-border-subtle items-center hover:bg-slate-50 transition-colors">
              <div className="col-span-2 flex items-center gap-3">
                <div className="w-9 h-9 bg-slate-100 text-primary-brand flex items-center justify-center rounded-full text-xs font-bold border border-border-subtle">
                  {doc.student_name[0]}
                </div>
                <div>
                  <p className="font-bold text-slate-900 text-sm">{doc.student_name}</p>
                  <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">{doc.type}</p>
                </div>
              </div>
              <div className="text-xs font-semibold text-slate-600">{doc.student_reg_id}</div>
              <div className="text-xs font-medium text-text-muted">{new Date(doc.uploaded_at).toLocaleDateString()}</div>
              <div>
                <StatusBadge status={doc.status} />
              </div>
              <div className="text-right">
                <button 
                  onClick={() => setSelectedDoc(doc)}
                  className="bg-primary-brand text-white text-[10px] font-bold uppercase px-4 py-1.5 rounded-lg hover:bg-blue-700 transition-all shadow-md shadow-primary-brand/10"
                >
                  Review
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Review Modal */}
      {selectedDoc && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white border border-border-subtle p-8 max-w-2xl w-full rounded-2xl shadow-2xl"
          >
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Review Document</h3>
                <p className="text-xs font-semibold text-text-muted uppercase tracking-wider mt-1">Student: {selectedDoc.student_name} ({selectedDoc.student_reg_id})</p>
              </div>
              <button onClick={() => setSelectedDoc(null)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"><XCircle size={24} /></button>
            </div>

            <div className="mb-6 p-6 bg-slate-50 border border-dashed border-border-subtle rounded-xl flex flex-col items-center justify-center gap-4 min-h-[200px]">
              <div className="p-4 bg-white rounded-2xl shadow-sm border border-border-subtle">
                <FileText size={48} className="text-primary-brand" />
              </div>
              <p className="text-sm font-bold text-slate-900">{selectedDoc.file_name}</p>
              <a 
                href={`/api/files/${selectedDoc.file_path.split(/[\\/]/).pop()}`} 
                target="_blank" 
                rel="noreferrer"
                className="text-xs font-bold text-primary-brand uppercase tracking-wider hover:underline"
              >
                View Original File
              </a>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-2">Administrative Comments</label>
                <textarea 
                  className="w-full border border-border-subtle rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-primary-brand/20 focus:border-primary-brand transition-all min-h-[100px] text-sm"
                  placeholder="Enter reason for approval or rejection..."
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                />
              </div>
              <div className="flex gap-4">
                <button 
                  onClick={() => handleApprove(selectedDoc.id, 'rejected')}
                  className="flex-1 border border-border-subtle p-3 rounded-xl font-bold text-red-600 hover:bg-red-50 transition-all"
                >
                  Reject
                </button>
                <button 
                  onClick={() => handleApprove(selectedDoc.id, 'approved')}
                  className="flex-1 bg-primary-brand text-white p-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-primary-brand/20"
                >
                  Approve Digital Sign-off
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function AuditTrail({ logs }: any) {
  return (
    <div className="bg-white border border-border-subtle rounded-xl shadow-sm overflow-hidden">
      <div className="grid grid-cols-6 p-4 border-b border-border-subtle bg-slate-50 text-[10px] font-bold text-text-muted uppercase tracking-wider">
        <div className="col-span-2">Action / User</div>
        <div className="col-span-2">Details</div>
        <div>Timestamp</div>
        <div className="text-right">Status</div>
      </div>
      {logs.map((log: any) => (
        <div key={log.id} className="grid grid-cols-6 p-4 border-b border-border-subtle items-center hover:bg-slate-50 transition-colors">
          <div className="col-span-2">
            <p className="font-bold text-slate-900 text-xs uppercase tracking-tight">{log.action}</p>
            <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">{log.user_name} ({log.role})</p>
          </div>
          <div className="col-span-2 text-xs text-slate-600">{log.details}</div>
          <div className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">
            {new Date(log.timestamp).toLocaleString()}
          </div>
          <div className="text-right">
            <div className="inline-block w-2 h-2 rounded-full bg-success-brand shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles = {
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    rejected: "bg-rose-50 text-rose-700 border-rose-200",
  }[status] || "bg-slate-50 text-slate-700 border-slate-200";

  return (
    <span className={cn("text-[10px] font-bold uppercase px-2.5 py-1 border rounded-md tracking-wider", styles)}>
      {status}
    </span>
  );
}

function UploadModal({ onUpload }: any) {
  const [isOpen, setIsOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState('Academic Transcript');
  const [uploading, setUploading] = useState(false);

  const docTypes = [
    'Academic Transcript',
    'Financial Statement',
    'Library Clearance',
    'Departmental Clearance',
    'Sports Equipment Return',
    'Hostel Clearance'
  ];

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('document', file);
    formData.append('type', type);

    try {
      await api.documents.upload(formData);
      setIsOpen(false);
      setFile(null);
      onUpload();
    } catch (err) {
      alert('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 bg-primary-brand text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-blue-700 transition-all shadow-lg shadow-primary-brand/20"
      >
        <Upload size={18} />
        Upload Document
      </button>

      {isOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white border border-border-subtle p-8 max-w-md w-full rounded-2xl shadow-2xl"
          >
            <div className="flex justify-between items-start mb-6">
              <h3 className="text-xl font-bold text-slate-900">Upload Document</h3>
              <button onClick={() => setIsOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"><XCircle size={24} /></button>
            </div>

            <form onSubmit={handleUpload} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-text-muted uppercase tracking-wider mb-2">Clearance Type</label>
                <select 
                  className="w-full border border-border-subtle rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-primary-brand/20 focus:border-primary-brand transition-all bg-slate-50 text-sm font-medium"
                  value={type}
                  onChange={e => setType(e.target.value)}
                >
                  {docTypes.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              
              <div className="border-2 border-dashed border-border-subtle p-10 text-center bg-slate-50 hover:bg-slate-100 rounded-2xl transition-all cursor-pointer relative group">
                <input 
                  type="file" 
                  className="absolute inset-0 opacity-0 cursor-pointer" 
                  onChange={e => setFile(e.target.files?.[0] || null)}
                  required
                />
                <div className="w-12 h-12 bg-white rounded-xl shadow-sm border border-border-subtle flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                  <Upload className="text-primary-brand" size={24} />
                </div>
                <p className="text-sm font-bold text-slate-900">{file ? file.name : 'Click to select file'}</p>
                <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider mt-2">PDF, JPG, PNG (Max 5MB)</p>
              </div>

              <button 
                type="submit"
                disabled={uploading}
                className="w-full bg-primary-brand text-white p-4 rounded-xl font-bold tracking-wide hover:bg-blue-700 transition-all shadow-lg shadow-primary-brand/20 disabled:opacity-50"
              >
                {uploading ? 'Uploading...' : 'Submit for Clearance'}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </>
  );
}
