import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import brandLogo from '@assets/MyLOGO_1789450386678_no_bg.png';
import { supabase, SUPABASE_URL } from '@/lib/supabase';
import * as XLSX from 'xlsx';
import { idbSaveDoc, idbSaveBulkDocs, idbGetAllDocs, idbDeleteDoc, idbGetDoc } from '@/lib/idbStorage';
import {
  type InternshipProgram,
  getInternshipPrograms,
  saveInternshipProgram,
  deleteInternshipProgram,
  toggleInternshipStatus,
  SUPABASE_INTERNSHIPS_SQL,
} from '@/lib/internshipsStorage';
import {
  moveToRecycleBin,
  getRecycleBinItems,
  permanentlyDeleteRecycleBinItem,
  emptyRecycleBin,
  type RecycleBinItem,
  type RecycleBinItemType,
  SUPABASE_RECYCLE_BIN_SQL,
} from '@/lib/recycleBinStorage';
import {
  getInquiries,
  updateInquiryStatus,
  deleteInquiry,
  checkClientInquiriesTableStatus,
  type ContactInquiryRecord,
} from '@/lib/inquiriesStorage';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Award,
  BookOpen,
  BriefcaseBusiness,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Copy,
  Database,
  Download,
  Edit,
  ExternalLink,
  Eye,
  FileCheck,
  FileSpreadsheet,
  FileText,
  FileType,
  FileUp,
  Filter,
  FolderOpen,
  GraduationCap,
  History,
  Layers,
  Lock,
  LogOut,
  KeyRound,
  Mail,
  MessageSquare,
  Phone,
  PhoneCall,
  Plus,
  Power,
  RefreshCw,
  Send,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  UploadCloud,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { type CertificateRecord } from '@/data/certificates';

function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <img
      src={brandLogo}
      alt="Bevarah Solutions Private Limited"
      className={`object-contain ${className}`}
    />
  );
}

interface ApplicationRecord {
  id: string | number;
  full_name: string;
  email: string;
  phone: string;
  college: string;
  degree: string;
  branch: string;
  year_semester: string;
  domain: string;
  duration: string;
  profile_link?: string;
  resume_object_path: string;
  resume_name: string;
  resume_data_url?: string;
  resume_content_type: string;
  resume_size: number;
  created_at: string;
}

export interface UploadedDocumentRecord {
  id?: number | string;
  unique_id: string; // Format: BHS-OFL-yeardatetime or BHS-COC-yeardatetime
  document_type?: string; // 'Internship Offer Letter' | 'Internship Certificate of Completion'
  file_name: string;
  file_type: string; // 'pdf' | 'docx' | 'xlsx' | 'csv' | string
  file_size: number;
  file_url: string;
  file_data_url?: string; // base64 cache for immediate preview/download
  full_name: string;
  email?: string;
  phone?: string;
  college: string;
  degree?: string;
  branch?: string;
  year_semester?: string;
  domain?: string;
  duration?: string;
  notes?: string;
  uploaded_by?: string;
  created_at: string;
}

interface AdminUser {
  id?: number;
  username: string;
  /** @deprecated Never store or compare plaintext passwords. Use password_hash. */
  password?: string;
  password_hash?: string;
  full_name: string;
  email: string;
  role: 'super_admin' | 'admin';
  status: 'active' | 'suspended';
  created_at?: string;
}

// NOTE: No plaintext passwords are stored here.
// Default admin accounts must be seeded in Supabase with bcrypt-hashed passwords.
// Use the SQL migration script (supabase_password_migration.sql) to set hashes.
const DEFAULT_ADMIN_USERS: AdminUser[] = [];

// ============================================================================
// PASSWORD SECURITY HELPERS
// Uses the browser's built-in SubtleCrypto (Web Crypto API) for PBKDF2-SHA256.
// No external dependencies needed. Compatible with all modern browsers.
// ============================================================================

/** Derives a fixed salt from a username so the same password gives the same hash per user. */
async function _deriveSalt(username: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw', enc.encode(username), { name: 'HKDF' }, false, ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('bevarah-admin-salt-v1'), info: new Uint8Array() },
    keyMaterial, 128
  );
  return new Uint8Array(bits);
}

/**
 * Hash a plaintext password using PBKDF2-SHA256 with 100k iterations.
 * Returns a hex string suitable for storing in Supabase `password_hash`.
 */
async function hashPassword(plaintext: string, username?: string): Promise<string> {
  const enc = new TextEncoder();
  const salt = username ? await _deriveSalt(username) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(plaintext), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as unknown as BufferSource, iterations: 100_000 },
    key, 256
  );
  const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');
  const hashHex = Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
  return `pbkdf2$${saltHex}$${hashHex}`;
}

/**
 * Compare a plaintext password against a stored hash produced by hashPassword().
 * Returns true if they match; false otherwise.
 * Also handles legacy plaintext hashes during transition (only accepts them for migration).
 */
async function verifyPasswordHash(plaintext: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  if (!storedHash.startsWith('pbkdf2$')) {
    // Legacy plaintext in DB — reject. Admins must re-hash via migration SQL.
    console.warn('[Auth] Rejecting plaintext password in DB. Run supabase_password_migration.sql.');
    return false;
  }
  const [, saltHex, expectedHashHex] = storedHash.split('$');
  const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map(h => parseInt(h, 16)));
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(plaintext), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as unknown as BufferSource, iterations: 100_000 },
    key, 256
  );
  const computedHex = Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
  return computedHex === expectedHashHex;
}

export type DocumentCategory = 'offer_letter' | 'completion_certificate';

// Generates Unique ID with document prefix:
// Offer Letter -> BHS-OFL-YYYYMMDDHHMMSS
// Completion Certificate -> BHS-COC-YYYYMMDDHHMMSS
function generateBHSUniqueId(
  typeOrCounter?: DocumentCategory | number,
  counter?: number
): string {
  const now = new Date();
  const year = now.getFullYear().toString();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const timestamp = `${year}${month}${day}${hours}${minutes}${seconds}`;
  
  const type: DocumentCategory = typeof typeOrCounter === 'string' ? typeOrCounter : 'offer_letter';
  const countNum = typeof typeOrCounter === 'number' ? typeOrCounter : counter;
  
  const prefix = type === 'offer_letter' ? 'BHS-OFL' : 'BHS-COC';
  const base = `${prefix}-${timestamp}`;
  if (countNum !== undefined) {
    return `${base}-${String(countNum).padStart(2, '0')}`;
  }
  return base;
}

export const MAX_DOC_SIZE_BYTES = 5 * 1024 * 1024; // 5MB limit

export const SUPABASE_CLIENT_INQUIRIES_SQL = `-- Run in Supabase SQL Editor to create the Client Inquiries Table:
CREATE TABLE IF NOT EXISTS client_inquiries (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_inquiries_created_at
  ON client_inquiries (created_at DESC);

ALTER TABLE client_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public insert for client inquiries" ON client_inquiries FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public read for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public read for client inquiries" ON client_inquiries FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public update for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public update for client inquiries" ON client_inquiries FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow public delete for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public delete for client inquiries" ON client_inquiries FOR DELETE USING (true);`;

export default function Admin() {
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<'applications' | 'documents' | 'inquiries' | 'users' | 'recycle_bin' | 'certificates' | 'internships'>('applications');
  const [inquiriesList, setInquiriesList] = useState<ContactInquiryRecord[]>([]);
  const [supabaseInquiriesTableLive, setSupabaseInquiriesTableLive] = useState<boolean | null>(null);
  const [copiedInquirySql, setCopiedInquirySql] = useState(false);
  const [inquirySearchTerm, setInquirySearchTerm] = useState('');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'all' | 'new' | 'contacted' | 'resolved'>('all');
  const [selectedInquiryDetail, setSelectedInquiryDetail] = useState<ContactInquiryRecord | null>(null);
  const [inquiryActionMsg, setInquiryActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [inquiryNotesInput, setInquiryNotesInput] = useState('');
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocumentRecord[]>([]);
  const [internshipProgramsList, setInternshipProgramsList] = useState<InternshipProgram[]>([]);
  const [recycleBinList, setRecycleBinList] = useState<RecycleBinItem[]>([]);
  const [recycleSearchTerm, setRecycleSearchTerm] = useState('');
  const [recycleTypeFilter, setRecycleTypeFilter] = useState<'all' | RecycleBinItemType>('all');
  const [recycleActionMsg, setRecycleActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [domainFilter, setDomainFilter] = useState('all');
  const [appDurationFilter, setAppDurationFilter] = useState('all');
  const [appDateFilter, setAppDateFilter] = useState('all');
  const [appDateFrom, setAppDateFrom] = useState('');
  const [appDateTo, setAppDateTo] = useState('');

  // Documents Table Filter and Search
  const [docSearchTerm, setDocSearchTerm] = useState('');
  const [docCategoryFilter, setDocCategoryFilter] = useState<'all' | 'offer_letter' | 'completion_certificate'>('all');
  const [docTypeFilter, setDocTypeFilter] = useState('all');
  const [docDomainFilter, setDocDomainFilter] = useState('all');
  const [docDurationFilter, setDocDurationFilter] = useState('all');
  const [docDateFilter, setDocDateFilter] = useState('all');
  const [docDateFrom, setDocDateFrom] = useState('');
  const [docDateTo, setDocDateTo] = useState('');
  const [copiedDocId, setCopiedDocId] = useState<string | null>(null);

  // Upload Modal State
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadMode, setUploadMode] = useState<'single' | 'excel'>('single');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);
  const [uploadErrorMsg, setUploadErrorMsg] = useState<string | null>(null);

  // Single File Upload Form State
  const [singleDocCategory, setSingleDocCategory] = useState<DocumentCategory>('offer_letter');
  const [singleFile, setSingleFile] = useState<File | null>(null);
  const [singleFullName, setSingleFullName] = useState('');
  const [singleEmail, setSingleEmail] = useState('');
  const [singlePhone, setSinglePhone] = useState('');
  const [singleCollege, setSingleCollege] = useState('');
  const [singleDegree, setSingleDegree] = useState('B.Tech / B.E.');
  const [singleBranch, setSingleBranch] = useState('Computer Science & Engineering (CSE)');
  const [singleYearSemester, setSingleYearSemester] = useState('3rd Year / 6th Sem');
  const [singleDomain, setSingleDomain] = useState('Full Stack Web Development');
  const [singleDuration, setSingleDuration] = useState('3 Months');
  const [singleNotes, setSingleNotes] = useState('');
  const [justCreatedId, setJustCreatedId] = useState<string | null>(null);

  // Bulk Excel Upload Form State
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [parsedExcelRows, setParsedExcelRows] = useState<any[]>([]);
  const [excelFileError, setExcelFileError] = useState<string | null>(null);
  const [isParsingExcel, setIsParsingExcel] = useState(false);

  // Supabase Table Status State
  const [supabaseConnected, setSupabaseConnected] = useState<boolean | null>(null);
  const [supabaseDocsConnected, setSupabaseDocsConnected] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Super Admin Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('bevarah_super_admin_auth') === 'true';
  });
  const [currentAdmin, setCurrentAdmin] = useState<AdminUser | null>(() => {
    const cached = sessionStorage.getItem('bevarah_current_admin');
    return cached ? JSON.parse(cached) : null;
  });
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // New User Form State
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'super_admin' | 'admin'>('admin');
  const [userActionMessage, setUserActionMessage] = useState<string | null>(null);
  const [addingUser, setAddingUser] = useState(false);

  // Edit User State (Password & Status changes)
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRole, setEditRole] = useState<'super_admin' | 'admin'>('admin');
  const [editStatus, setEditStatus] = useState<'active' | 'suspended'>('active');
  const [savingUserEdit, setSavingUserEdit] = useState(false);

  // Internships Management State
  const [internshipSearchTerm, setInternshipSearchTerm] = useState('');
  const [internshipStatusFilter, setInternshipStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [internshipCategoryFilter, setInternshipCategoryFilter] = useState<string>('all');
  const [showInternshipModal, setShowInternshipModal] = useState(false);
  const [editingInternship, setEditingInternship] = useState<InternshipProgram | null>(null);

  // Internship Form Fields
  const [intTitle, setIntTitle] = useState('');
  const [intCategory, setIntCategory] = useState('Software Engineering');
  const [intDuration, setIntDuration] = useState('4 / 6 / 8 Weeks');
  const [intMode, setIntMode] = useState('Online / Offline');
  const [intSkills, setIntSkills] = useState('');
  const [intDescription, setIntDescription] = useState('');
  const [intCurriculum, setIntCurriculum] = useState('');
  const [intProject, setIntProject] = useState('');
  const [intWhoCanApply, setIntWhoCanApply] = useState('');
  const [intStatus, setIntStatus] = useState<'active' | 'inactive'>('active');
  const [intFeatured, setIntFeatured] = useState(true);
  const [intOrderIndex, setIntOrderIndex] = useState(0);
  const [savingInternship, setSavingInternship] = useState(false);
  const [internshipActionMsg, setInternshipActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);

    const inputUser = usernameInput.trim().toLowerCase();
    const inputPass = passwordInput.trim();

    // 1. Check Supabase admin_users table (including checking for suspended status)
    try {
      const { data: dbUsers, error: dbError } = await supabase
        .from('admin_users')
        .select('*');

      if (!dbError && dbUsers && dbUsers.length > 0) {
        const foundUser = dbUsers.find(
          (u: any) => u.username.toLowerCase() === inputUser
        );
        if (foundUser) {
          if (foundUser.status === 'suspended' || foundUser.status === 'inactive') {
            setLoginError(`Account "${foundUser.username}" is suspended/inactive. Access denied by Super Administrator.`);
            setLoginLoading(false);
            return;
          }
          // Verify password against bcrypt hash stored in DB.
          // password_hash column stores the bcrypt hash; password column must not hold plaintext.
          const storedHash: string = (foundUser as any).password_hash || foundUser.password || '';
          const passwordMatches = await verifyPasswordHash(inputPass, storedHash);
          if (passwordMatches) {
            // Strip any credential field before storing the session
            const userObj: AdminUser = {
              id: foundUser.id,
              username: foundUser.username,
              full_name: foundUser.full_name,
              email: foundUser.email,
              role: foundUser.role,
              status: foundUser.status,
              created_at: foundUser.created_at,
            };
            sessionStorage.setItem('bevarah_super_admin_auth', 'true');
            sessionStorage.setItem('bevarah_current_admin', JSON.stringify(userObj));
            setCurrentAdmin(userObj);
            setIsAuthenticated(true);
            setLoginLoading(false);
            return;
          }
        }
      }
    } catch {
      // ignore
    }

    // 2. Check locally cached admin users (no plaintext passwords stored locally)
    try {
      const storedUsers: AdminUser[] = JSON.parse(
        localStorage.getItem('bevarah_admin_users') || '[]'
      );
      const foundUser = storedUsers.find(
        (u) => u.username.toLowerCase() === inputUser
      );
      if (foundUser) {
        if (foundUser.status === 'suspended' || (foundUser.status as string) === 'inactive') {
          setLoginError(`Account "${foundUser.username}" is suspended/inactive. Access denied by Super Administrator.`);
          setLoginLoading(false);
          return;
        }
        // Local cache never holds a password — if found here with no hash, deny and
        // ask the user to connect to Supabase for a proper auth check.
      }
    } catch {
      // ignore
    }

    setLoginError('Invalid username or password. Please check your credentials.');
    setLoginLoading(false);
  };

  const handleAdminLogout = () => {
    sessionStorage.removeItem('bevarah_super_admin_auth');
    sessionStorage.removeItem('bevarah_current_admin');
    setCurrentAdmin(null);
    setIsAuthenticated(false);
  };

  // Direct In-Browser File/PDF Viewing Modal
  const [viewingPdf, setViewingPdf] = useState<{
    url: string;
    name: string;
    candidate: string;
    dateFormatted: string;
    fallbackPath?: string;
    dataUrl?: string;
    fileType?: string;
    cleanup?: () => void;
  } | null>(null);

  // Format Date and Time
  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return 'Recently uploaded';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return dateStr;
    }
  };

  // Load submissions from Supabase and merge with local backup
  const loadData = async () => {
    setLoading(true);
    let appList: ApplicationRecord[] = [];
    let isDbWorking = false;

    // 1. Try querying Supabase Table
    try {
      const { data, error } = await supabase
        .from('internship_applications')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error) {
        isDbWorking = true;
        setSupabaseConnected(true);
        if (data && data.length > 0) {
          appList = data as ApplicationRecord[];
        }
      } else {
        setSupabaseConnected(false);
        console.warn('Supabase table query notice:', error.message);
      }
    } catch (err) {
      setSupabaseConnected(false);
      console.warn('Supabase connection note:', err);
    }

    // 2. Merge with local backup and restore resume_data_url if available
    try {
      const localApps: ApplicationRecord[] = JSON.parse(
        localStorage.getItem('bevarah_applications') || '[]'
      );
      const localMap = new Map<string, ApplicationRecord>();
      localApps.forEach((item) => {
        if (item.email && item.resume_name) {
          localMap.set(`${item.email.trim().toLowerCase()}_${item.resume_name}`, item);
        }
        if (item.resume_object_path) {
          localMap.set(item.resume_object_path, item);
        }
        if (item.id) {
          localMap.set(String(item.id), item);
        }
      });

      // Enrich Supabase apps with local resume_data_url
      appList = appList.map((app) => {
        const match =
          localMap.get(`${(app.email || '').trim().toLowerCase()}_${app.resume_name}`) ||
          localMap.get(app.resume_object_path) ||
          localMap.get(String(app.id));
        return {
          ...app,
          resume_data_url: app.resume_data_url || match?.resume_data_url,
        };
      });

      if (!isDbWorking) {
        const existingKeys = new Set(
          appList.map((a) => `${(a.email || '').trim().toLowerCase()}_${a.resume_name}`)
        );
        localApps.forEach((item) => {
          const key = `${(item.email || '').trim().toLowerCase()}_${item.resume_name}`;
          if (!existingKeys.has(key)) {
            appList.push(item);
            existingKeys.add(key);
          }
        });
      }
    } catch {
      // ignore
    }

    setApplications(appList);

    // 3. Certificates (legacy - default to empty)
    setCertificates([]);

    // 4. Load Admin Users from Supabase or local backup
    try {
      const { data: dbUsers, error: usersErr } = await supabase
        .from('admin_users')
        .select('*')
        .order('created_at', { ascending: false });

      if (!usersErr && dbUsers && dbUsers.length > 0) {
        // Strip password / password_hash before putting into component state
        const safeUsers = (dbUsers as any[]).map(({ password, password_hash, ...safe }) => safe as AdminUser);
        setAdminUsers(safeUsers);
      } else {
        const localUsers: AdminUser[] = JSON.parse(
          localStorage.getItem('bevarah_admin_users') || '[]'
        );
        setAdminUsers(localUsers);
      }
    } catch {
      const localUsers: AdminUser[] = JSON.parse(
        localStorage.getItem('bevarah_admin_users') || '[]'
      );
      setAdminUsers(localUsers);
    }

    // 5. Load Uploaded Documents from Supabase or IndexedDB, preserving file_data_url
    try {
      const idbDocs = await idbGetAllDocs();
      const idbMap = new Map(idbDocs.map((d: any) => [d.unique_id, d]));

      const { data: dbDocs, error: docsErr } = await supabase
        .from('uploaded_documents')
        .select('*')
        .order('created_at', { ascending: false });

      if (!docsErr && dbDocs) {
        setSupabaseDocsConnected(true);
        const mergedDocs = dbDocs.map((doc: any) => {
          const local = idbMap.get(doc.unique_id);
          return {
            ...doc,
            file_data_url: doc.file_data_url || local?.file_data_url,
          };
        });

        setUploadedDocs(mergedDocs as UploadedDocumentRecord[]);
      } else {
        setSupabaseDocsConnected(false);
        setUploadedDocs(idbDocs);
      }
    } catch {
      setSupabaseDocsConnected(false);
      const idbDocs = await idbGetAllDocs();
      setUploadedDocs(idbDocs);
    }

    // 6. Load Internship Programs from Supabase / localStorage
    try {
      const programs = await getInternshipPrograms(true);
      setInternshipProgramsList(programs);
    } catch (e) {
      console.warn('Failed to load internships in admin loadData:', e);
    }

    // 7. Load Recycle Bin Items
    try {
      const rbItems = await getRecycleBinItems();
      setRecycleBinList(rbItems);
    } catch (e) {
      console.warn('Failed to load recycle bin items:', e);
    }

    // 8. Load Client Inquiries from Supabase / localStorage
    try {
      const inqs = await getInquiries();
      setInquiriesList(inqs);
      const tableStatus = await checkClientInquiriesTableStatus();
      setSupabaseInquiriesTableLive(tableStatus.exists);
    } catch (e) {
      console.warn('Failed to load inquiries in admin loadData:', e);
      setSupabaseInquiriesTableLive(false);
    }

    setLoading(false);
  };

  useEffect(() => {
    document.title = 'Admin Console — Bevarah Solutions';
    loadData();
  }, []);

  // Create new user (save to Supabase and fallback locally)
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingUser(true);
    setUserActionMessage(null);

    const rawPassword = newPassword.trim();
    const passwordHash = await hashPassword(rawPassword);

    // Store hash, NEVER the plaintext password
    const newUserObj: AdminUser = {
      username: newUsername.trim().toLowerCase(),
      password_hash: passwordHash,
      full_name: newFullName.trim(),
      email: newEmail.trim().toLowerCase(),
      role: newRole,
      status: 'active',
      created_at: new Date().toISOString(),
    };

    // 1. Try saving to Supabase admin_users table
    let savedToSupabase = false;
    try {
      const { error } = await supabase.from('admin_users').insert([newUserObj]);
      if (!error) {
        savedToSupabase = true;
      } else {
        console.warn('Supabase admin_users insert note:', error.message);
      }
    } catch (err) {
      console.warn('Supabase admin_users insert error:', err);
    }

    // 2. Cache user metadata locally — NEVER store password or hash locally
    try {
      const storedUsers: AdminUser[] = JSON.parse(
        localStorage.getItem('bevarah_admin_users') || '[]'
      );
      // Strip any credential fields before caching locally
      const safeUser: AdminUser = {
        username: newUserObj.username,
        full_name: newUserObj.full_name,
        email: newUserObj.email,
        role: newUserObj.role,
        status: newUserObj.status,
        created_at: newUserObj.created_at,
      };
      const filtered = storedUsers.filter(
        (u) => u.username.toLowerCase() !== safeUser.username
      );
      filtered.unshift(safeUser);
      localStorage.setItem('bevarah_admin_users', JSON.stringify(filtered));
    } catch {
      // ignore
    }

    setUserActionMessage(
      savedToSupabase
        ? `Successfully created user "${newUserObj.username}" in Supabase!`
        : `Created user "${newUserObj.username}" (saved locally & will sync with Supabase).`
    );

    // Reset form
    setNewUsername('');
    setNewPassword('');
    setNewFullName('');
    setNewEmail('');
    setNewRole('admin');
    setAddingUser(false);
    setShowAddUserModal(false);

    // Refresh user list
    loadData();
  };

  // Delete user (Move to recycle bin, delete from Supabase and local storage)
  const handleDeleteUser = async (usernameToDelete: string) => {
    if (usernameToDelete === 'admin') {
      alert('The root super admin account cannot be deleted.');
      return;
    }
    if (!window.confirm(`Are you sure you want to delete user "${usernameToDelete}"? It will be moved to the Recycle Bin.`)) {
      return;
    }

    const targetUser = adminUsers.find((u) => u.username.toLowerCase() === usernameToDelete.toLowerCase());

    // 1. Move to Recycle Bin
    try {
      await moveToRecycleBin({
        item_type: 'user',
        original_id: usernameToDelete,
        title: `Admin User: @${usernameToDelete}`,
        subtitle: `Name: ${targetUser?.full_name || usernameToDelete} • Role: ${targetUser?.role || 'admin'} • Email: ${targetUser?.email || '—'}`,
        data: targetUser || { username: usernameToDelete },
        deleted_by: currentAdmin?.full_name || 'Admin',
      });
      const rb = await getRecycleBinItems();
      setRecycleBinList(rb);
    } catch (rbErr) {
      console.warn('Recycle bin user archive note:', rbErr);
    }

    // 2. Delete from Supabase
    try {
      await supabase.from('admin_users').delete().eq('username', usernameToDelete);
    } catch {
      // ignore
    }

    // 3. Delete from local storage
    try {
      const storedUsers: AdminUser[] = JSON.parse(
        localStorage.getItem('bevarah_admin_users') || '[]'
      );
      const updated = storedUsers.filter((u) => u.username.toLowerCase() !== usernameToDelete.toLowerCase());
      localStorage.setItem('bevarah_admin_users', JSON.stringify(updated));
    } catch {
      // ignore
    }

    loadData();
  };

  // Open Edit User Modal — never pre-populate the password field
  const handleStartEditUser = (user: AdminUser) => {
    setEditingUser(user);
    setEditFullName(user.full_name);
    setEditPassword('');
    setEditRole(user.role);
    setEditStatus(user.status);
  };

  // Save User Edits (Password, Status, Full Name, Role)
  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUserEdit(true);
    setUserActionMessage(null);

    // Hash new password if provided, otherwise omit from update payload
    const rawEditPassword = editPassword.trim();
    const updatedData: Record<string, string> = {
      full_name: editFullName.trim(),
      role: editRole,
      status: editStatus,
    };
    if (rawEditPassword) {
      updatedData.password_hash = await hashPassword(rawEditPassword);
    }

    // 1. Update in Supabase
    let updatedInSupabase = false;
    try {
      const { error } = await supabase
        .from('admin_users')
        .update(updatedData)
        .eq('username', editingUser.username);

      if (!error) {
        updatedInSupabase = true;
      } else {
        console.warn('Supabase user update note:', error.message);
      }
    } catch (err) {
      console.warn('Supabase user update error:', err);
    }

    // 2. Update local cache — strip credential fields before persisting
    try {
      const storedUsers: AdminUser[] = JSON.parse(
        localStorage.getItem('bevarah_admin_users') || '[]'
      );
      const updatedList = storedUsers.map((u) => {
        if (u.username.toLowerCase() === editingUser.username.toLowerCase()) {
          // Only update non-credential metadata in local cache
          return {
            ...u,
            full_name: updatedData.full_name,
            role: updatedData.role as AdminUser['role'],
            status: updatedData.status as AdminUser['status'],
          };
        }
        return u;
      });
      localStorage.setItem('bevarah_admin_users', JSON.stringify(updatedList));
    } catch {
      // ignore
    }

    // If current logged in admin updated their own info, update sessionStorage
    if (currentAdmin && currentAdmin.username.toLowerCase() === editingUser.username.toLowerCase()) {
      const updatedSelf: AdminUser = {
        ...currentAdmin,
        ...updatedData,
      };
      sessionStorage.setItem('bevarah_current_admin', JSON.stringify(updatedSelf));
      setCurrentAdmin(updatedSelf);
    }

    setUserActionMessage(
      updatedInSupabase
        ? `Successfully updated @${editingUser.username} in Supabase!`
        : `Updated @${editingUser.username} (saved locally & will sync with Supabase).`
    );

    setSavingUserEdit(false);
    setEditingUser(null);
    loadData();
  };

  // Quick Toggle Status between active and suspended
  const handleToggleUserStatus = async (user: AdminUser) => {
    if (user.username === 'admin') {
      alert('The root super admin account cannot be deactivated.');
      return;
    }

    const nextStatus: 'active' | 'suspended' = user.status === 'active' ? 'suspended' : 'active';

    // 1. Update in Supabase
    try {
      await supabase
        .from('admin_users')
        .update({ status: nextStatus })
        .eq('username', user.username);
    } catch {
      // ignore
    }

    // 2. Update in Local Storage
    try {
      const storedUsers: AdminUser[] = JSON.parse(
        localStorage.getItem('bevarah_admin_users') || '[]'
      );
      const updatedList = storedUsers.map((u) => {
        if (u.username.toLowerCase() === user.username.toLowerCase()) {
          return { ...u, status: nextStatus };
        }
        return u;
      });
      localStorage.setItem('bevarah_admin_users', JSON.stringify(updatedList));
    } catch {
      // ignore
    }

    setUserActionMessage(`User @${user.username} is now ${nextStatus.toUpperCase()}.`);
    loadData();
  };

  // Sync locally stored applications to Supabase
  const syncLocalToSupabase = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const localApps: ApplicationRecord[] = JSON.parse(
        localStorage.getItem('bevarah_applications') || '[]'
      );
      if (localApps.length === 0) {
        setSyncMessage('No local applications found to sync.');
        setSyncing(false);
        return;
      }

      let insertedCount = 0;
      let lastErrorMsg = '';
      for (const app of localApps) {
        const payload = {
          full_name: app.full_name,
          email: app.email,
          phone: app.phone,
          college: app.college,
          degree: app.degree,
          branch: app.branch,
          year_semester: app.year_semester,
          domain: app.domain,
          duration: app.duration,
          profile_link: app.profile_link || null,
          resume_object_path: app.resume_object_path,
          resume_name: app.resume_name,
          resume_content_type: app.resume_content_type,
          resume_size: app.resume_size,
        };
        const { error } = await supabase.from('internship_applications').insert([payload]);
        if (!error) {
          insertedCount++;
        } else {
          lastErrorMsg = error.message;
          console.error('Supabase insert error:', error);
        }
      }

      // 2. Sync local uploaded documents from IndexedDB if any
      const localDocs = await idbGetAllDocs();
      if (localDocs && localDocs.length > 0) {
        for (const doc of localDocs) {
          const docPayload = {
            unique_id: doc.unique_id,
            file_name: doc.file_name,
            file_type: doc.file_type,
            file_size: doc.file_size,
            file_url: doc.file_url,
            full_name: doc.full_name,
            email: doc.email || null,
            phone: doc.phone || null,
            college: doc.college,
            degree: doc.degree || null,
            branch: doc.branch || null,
            year_semester: doc.year_semester || null,
            domain: doc.domain || null,
            duration: doc.duration || null,
            notes: doc.notes || null,
            uploaded_by: doc.uploaded_by || 'Admin',
          };
          const { error: dErr } = await supabase.from('uploaded_documents').insert([docPayload]);
          if (!dErr) {
            insertedCount++;
            setSupabaseDocsConnected(true);
          }
        }
      }

      if (insertedCount > 0) {
        setSyncMessage(`Successfully pushed ${insertedCount} record(s) to Supabase tables!`);
        setSupabaseConnected(true);
        loadData();
      } else {
        setSyncMessage(`Could not push to Supabase: ${lastErrorMsg || 'Please run setup SQL script in Supabase'}`);
      }
    } catch (e: any) {
      setSyncMessage('Sync error: ' + e.message);
    } finally {
      setSyncing(false);
    }
  };

  // Helper: Filter by date (presets or custom range)
  const matchesDateFilter = (
    dateStr?: string,
    filterType: string = 'all',
    customFrom?: string,
    customTo?: string
  ): boolean => {
    if (filterType === 'all') return true;
    if (!dateStr) return false;
    try {
      const itemDate = new Date(dateStr);
      if (isNaN(itemDate.getTime())) return true;

      const now = new Date();
      const itemDay = new Date(itemDate.getFullYear(), itemDate.getMonth(), itemDate.getDate()).getTime();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const oneDayMs = 24 * 60 * 60 * 1000;

      if (filterType === 'today') {
        return itemDay === today;
      }
      if (filterType === 'yesterday') {
        return itemDay === today - oneDayMs;
      }
      if (filterType === '7days') {
        return itemDay >= today - 7 * oneDayMs && itemDay <= today;
      }
      if (filterType === '30days') {
        return itemDay >= today - 30 * oneDayMs && itemDay <= today;
      }
      if (filterType === 'this_month') {
        return (
          itemDate.getFullYear() === now.getFullYear() &&
          itemDate.getMonth() === now.getMonth()
        );
      }
      if (filterType === 'custom') {
        if (customFrom) {
          const fromDate = new Date(customFrom);
          const fromDay = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate()).getTime();
          if (itemDay < fromDay) return false;
        }
        if (customTo) {
          const toDate = new Date(customTo);
          const toDay = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate()).getTime();
          if (itemDay > toDay) return false;
        }
        return true;
      }
      return true;
    } catch {
      return true;
    }
  };

  // Helper: Filter by domain track
  const matchesDomainFilter = (itemDomain?: string, selectedDomain: string = 'all'): boolean => {
    if (selectedDomain === 'all') return true;
    if (!itemDomain) return false;
    const d = itemDomain.toLowerCase().trim();
    const s = selectedDomain.toLowerCase().trim();
    if (d === s) return true;
    if (s.includes('web') && d.includes('web')) return true;
    if (s.includes('data') && d.includes('data')) return true;
    if (s.includes('ai') && (d.includes('ai') || d.includes('artificial'))) return true;
    if (s.includes('cloud') && d.includes('cloud')) return true;
    if (s.includes('mobile') && d.includes('mobile')) return true;
    if (s.includes('ui') && (d.includes('ui') || d.includes('ux'))) return true;
    if (s.includes('cyber') && d.includes('cyber')) return true;
    if (s.includes('market') && d.includes('market')) return true;
    return d.includes(s) || s.includes(d);
  };

  // Helper: Filter by duration
  const matchesDurationFilter = (itemDuration?: string, selectedDuration: string = 'all'): boolean => {
    if (selectedDuration === 'all') return true;
    if (!itemDuration) return false;
    const dur = itemDuration.toLowerCase().trim();
    const sel = selectedDuration.toLowerCase().trim();
    if (dur === sel) return true;
    if (sel.startsWith('1') && dur.startsWith('1')) return true;
    if (sel.startsWith('2') && dur.startsWith('2')) return true;
    if (sel.startsWith('3') && dur.startsWith('3')) return true;
    if (sel.startsWith('6') && dur.startsWith('6')) return true;
    return dur.includes(sel);
  };

  const filteredApps = applications.filter((app) => {
    const term = searchTerm.toLowerCase().trim();
    const matchSearch =
      !term ||
      app.full_name?.toLowerCase().includes(term) ||
      app.email?.toLowerCase().includes(term) ||
      app.phone?.toLowerCase().includes(term) ||
      app.college?.toLowerCase().includes(term) ||
      app.branch?.toLowerCase().includes(term) ||
      app.degree?.toLowerCase().includes(term);

    const matchDomain = matchesDomainFilter(app.domain, domainFilter);
    const matchDuration = matchesDurationFilter(app.duration, appDurationFilter);
    const matchDate = matchesDateFilter(app.created_at, appDateFilter, appDateFrom, appDateTo);

    return matchSearch && matchDomain && matchDuration && matchDate;
  });

  // Convert Data URL to standard Blob
  const dataUrlToBlob = (dataUrl: string): Blob => {
    try {
      const arr = dataUrl.split(',');
      const mimeMatch = arr[0].match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      return new Blob([u8arr], { type: mime });
    } catch (e) {
      console.warn('dataUrlToBlob fallback:', e);
      return new Blob([dataUrl], { type: 'application/octet-stream' });
    }
  };

  // Safe viewable URL resolver (creates same-origin Blob URLs to prevent iframe & window.open blocking)
  const resolveViewableUrl = async (
    preferredDataUrl?: string,
    objectPathOrUrl?: string,
    bucket: 'resumes' | 'documents' = 'resumes'
  ): Promise<{ url: string; isBlob: boolean; cleanup?: () => void }> => {
    // 1. Convert Data URL to Blob URL (avoids Chrome "Not allowed to navigate top frame to data URL" & iframe block)
    if (preferredDataUrl && preferredDataUrl.startsWith('data:')) {
      const blob = dataUrlToBlob(preferredDataUrl);
      const blobUrl = URL.createObjectURL(blob);
      return { url: blobUrl, isBlob: true, cleanup: () => URL.revokeObjectURL(blobUrl) };
    }
    if (objectPathOrUrl && objectPathOrUrl.startsWith('data:')) {
      const blob = dataUrlToBlob(objectPathOrUrl);
      const blobUrl = URL.createObjectURL(blob);
      return { url: blobUrl, isBlob: true, cleanup: () => URL.revokeObjectURL(blobUrl) };
    }
    if (objectPathOrUrl && objectPathOrUrl.startsWith('blob:')) {
      return { url: objectPathOrUrl, isBlob: true };
    }

    // 2. Fetch HTTP/HTTPS URLs to same-origin Blob URL if possible (allows iframe embedding & clean download)
    if (objectPathOrUrl && objectPathOrUrl.startsWith('http')) {
      try {
        const res = await fetch(objectPathOrUrl);
        if (res.ok) {
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          return { url: blobUrl, isBlob: true, cleanup: () => URL.revokeObjectURL(blobUrl) };
        }
      } catch {
        // Fall through to storage SDK
      }
    }

    // 3. Download via Supabase Storage SDK
    const rawPath = objectPathOrUrl || '';
    if (rawPath) {
      const cleanPath = rawPath
        .replace(/^https?:\/\/[^/]+\/storage\/v1\/object\/public\/(resumes|documents)\//, '')
        .replace(/^(resumes|documents)\//, '')
        .replace(/^\/+/, '');

      if (cleanPath && cleanPath !== '#') {
        try {
          let { data, error } = await supabase.storage.from(bucket).download(cleanPath);
          if ((error || !data) && bucket === 'resumes') {
            const docRes = await supabase.storage.from('documents').download(cleanPath);
            data = docRes.data;
          } else if ((error || !data) && bucket === 'documents') {
            const resRes = await supabase.storage.from('resumes').download(cleanPath);
            data = resRes.data;
          }
          if (data) {
            const blobUrl = URL.createObjectURL(data);
            return { url: blobUrl, isBlob: true, cleanup: () => URL.revokeObjectURL(blobUrl) };
          }
        } catch (err) {
          console.warn('Supabase download warning:', err);
        }
      }
    }

    // 4. Fallback to public URL
    if (rawPath && !rawPath.startsWith('http') && rawPath !== '#') {
      const cleanPath = rawPath.replace(/^(resumes|documents)\//, '').replace(/^\/+/, '');
      const { data: pubData } = supabase.storage.from(bucket).getPublicUrl(cleanPath);
      if (pubData?.publicUrl) {
        return { url: pubData.publicUrl, isBlob: false };
      }
    }

    return { url: objectPathOrUrl || '#', isBlob: false };
  };

  // Safe file downloader (works for Data URLs, Blob URLs, cross-origin Supabase URLs, and storage paths)
  const downloadFileDirectly = async (
    preferredDataUrl?: string,
    objectPathOrUrl?: string,
    fileName: string = 'download',
    bucket: 'resumes' | 'documents' = 'resumes'
  ): Promise<void> => {
    const dataUrl = preferredDataUrl?.startsWith('data:')
      ? preferredDataUrl
      : objectPathOrUrl?.startsWith('data:')
      ? objectPathOrUrl
      : null;

    // 1. Data URL -> Blob URL download
    if (dataUrl) {
      const blob = dataUrlToBlob(dataUrl);
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      return;
    }

    // 2. Blob URL
    if (objectPathOrUrl && objectPathOrUrl.startsWith('blob:')) {
      const a = document.createElement('a');
      a.href = objectPathOrUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    // 3. HTTP URL -> Fetch as Blob (bypasses cross-origin 'download' attribute block)
    if (objectPathOrUrl && objectPathOrUrl.startsWith('http')) {
      try {
        const res = await fetch(objectPathOrUrl);
        if (res.ok) {
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
          return;
        }
      } catch {
        // Fallback to Supabase SDK
      }
    }

    // 4. Supabase Storage SDK download
    const rawPath = objectPathOrUrl || '';
    if (rawPath) {
      const cleanPath = rawPath
        .replace(/^https?:\/\/[^/]+\/storage\/v1\/object\/public\/(resumes|documents)\//, '')
        .replace(/^(resumes|documents)\//, '')
        .replace(/^\/+/, '');

      if (cleanPath && cleanPath !== '#') {
        try {
          let { data, error } = await supabase.storage.from(bucket).download(cleanPath);
          if ((error || !data) && bucket === 'resumes') {
            const docRes = await supabase.storage.from('documents').download(cleanPath);
            data = docRes.data;
          } else if ((error || !data) && bucket === 'documents') {
            const resRes = await supabase.storage.from('resumes').download(cleanPath);
            data = resRes.data;
          }
          if (data) {
            const blobUrl = URL.createObjectURL(data);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
            return;
          }
        } catch (err) {
          console.warn('Storage download error:', err);
        }
      }
    }

    // 5. Final fallback
    if (objectPathOrUrl && objectPathOrUrl !== '#') {
      const a = document.createElement('a');
      a.href = objectPathOrUrl;
      a.target = '_blank';
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    alert(`File "${fileName}" could not be downloaded. The file content is not available.`);
  };

  const getResumeUrl = (path: string) => {
    if (!path) return '#';
    if (path.startsWith('http') || path.startsWith('data:')) {
      return path;
    }
    const { data } = supabase.storage.from('resumes').getPublicUrl(path);
    return data?.publicUrl || '#';
  };

  // Direct In-Browser PDF View Handler
  const handleViewPdf = async (app: ApplicationRecord) => {
    let dataUrl = app.resume_data_url;
    if (!dataUrl) {
      try {
        const localApps = JSON.parse(localStorage.getItem('bevarah_applications') || '[]');
        const match = localApps.find(
          (a: any) =>
            (a.email && a.email.toLowerCase() === app.email?.toLowerCase()) ||
            a.resume_name === app.resume_name ||
            a.resume_object_path === app.resume_object_path
        );
        if (match?.resume_data_url) {
          dataUrl = match.resume_data_url;
        }
      } catch {}
    }

    const { url, cleanup } = await resolveViewableUrl(dataUrl, app.resume_object_path, 'resumes');
    setViewingPdf({
      url,
      name: app.resume_name || 'Resume.pdf',
      candidate: app.full_name,
      dateFormatted: formatDateTime(app.created_at),
      fallbackPath: app.resume_object_path,
      dataUrl,
      cleanup,
    });
  };

  // Download Resume PDF Handler
  const handleDownloadResume = async (app: ApplicationRecord) => {
    let dataUrl = app.resume_data_url;
    if (!dataUrl) {
      try {
        const localApps = JSON.parse(localStorage.getItem('bevarah_applications') || '[]');
        const match = localApps.find(
          (a: any) =>
            (a.email && a.email.toLowerCase() === app.email?.toLowerCase()) ||
            a.resume_name === app.resume_name ||
            a.resume_object_path === app.resume_object_path
        );
        if (match?.resume_data_url) {
          dataUrl = match.resume_data_url;
        }
      } catch {}
    }
    await downloadFileDirectly(
      dataUrl,
      app.resume_object_path,
      app.resume_name || `${app.full_name.replace(/\s+/g, '_')}_Resume.pdf`,
      'resumes'
    );
  };

  // Export Internship Applications to CSV
  const exportAppsToCsv = () => {
    if (applications.length === 0) {
      alert('No internship applications to export.');
      return;
    }
    const headers = [
      'App ID',
      'Candidate Name',
      'Email',
      'Phone',
      'College',
      'Degree',
      'Branch',
      'Year/Semester',
      'Domain',
      'Duration',
      'Profile Link',
      'Resume Name',
      'Resume Size (KB)',
      'Applied Date',
    ];
    const rows = applications.map((app, idx) => [
      app.id ? `APP-${app.id}` : `APP-${idx + 1}`,
      `"${(app.full_name || '').replace(/"/g, '""')}"`,
      app.email || '',
      app.phone || '',
      `"${(app.college || '').replace(/"/g, '""')}"`,
      `"${(app.degree || '').replace(/"/g, '""')}"`,
      `"${(app.branch || '').replace(/"/g, '""')}"`,
      `"${(app.year_semester || '').replace(/"/g, '""')}"`,
      `"${(app.domain || '').replace(/"/g, '""')}"`,
      `"${(app.duration || '').replace(/"/g, '""')}"`,
      `"${(app.profile_link || '').replace(/"/g, '""')}"`,
      `"${(app.resume_name || '').replace(/"/g, '""')}"`,
      app.resume_size ? (app.resume_size / 1024).toFixed(1) : '',
      app.created_at || '',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `bevarah_internship_applications_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Delete Internship Application (Move to Recycle Bin)
  const handleDeleteApp = async (appToDelete: ApplicationRecord) => {
    if (
      !window.confirm(
        `Are you sure you want to delete the application record for "${appToDelete.full_name}"? It will be moved to the Recycle Bin.`
      )
    ) {
      return;
    }

    // 1. Move to Recycle Bin
    try {
      await moveToRecycleBin({
        item_type: 'application',
        original_id: String(appToDelete.id || appToDelete.email),
        title: `Candidate: ${appToDelete.full_name} (${appToDelete.domain})`,
        subtitle: `Email: ${appToDelete.email} • College: ${appToDelete.college} • Branch: ${appToDelete.branch} • Duration: ${appToDelete.duration}`,
        data: appToDelete,
        deleted_by: currentAdmin?.full_name || 'Admin',
      });
      const rb = await getRecycleBinItems();
      setRecycleBinList(rb);
    } catch (rbErr) {
      console.warn('Recycle bin application archive note:', rbErr);
    }

    // 2. Delete from Supabase
    try {
      if (appToDelete.id) {
        await supabase
          .from('internship_applications')
          .delete()
          .eq('id', appToDelete.id);
      }
    } catch (err) {
      console.warn('Supabase delete application error:', err);
    }

    // 3. Update state
    setApplications((prev) =>
      prev.filter(
        (a) =>
          a.id !== appToDelete.id &&
          !(a.email === appToDelete.email && a.created_at === appToDelete.created_at)
      )
    );

    // 4. Update local backup
    try {
      const localApps: ApplicationRecord[] = JSON.parse(
        localStorage.getItem('bevarah_applications') || '[]'
      );
      const updated = localApps.filter(
        (a) =>
          a.id !== appToDelete.id &&
          !(a.email === appToDelete.email && a.created_at === appToDelete.created_at)
      );
      localStorage.setItem('bevarah_applications', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  // -------------------------------------------------------------
  // DOCUMENT & EXCEL UPLOAD HANDLERS
  // -------------------------------------------------------------
  const normalizeExcelKey = (key: string): string => {
    return key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  };

  const fileToDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleSingleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setUploadErrorMsg(null);
    setUploadSuccessMsg(null);
    if (!file) {
      setSingleFile(null);
      return;
    }

    if (file.size > MAX_DOC_SIZE_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      setUploadErrorMsg(`File "${file.name}" is ${mb}MB. Maximum allowed size is 5MB. Upload was rejected.`);
      e.target.value = '';
      setSingleFile(null);
      return;
    }

    setSingleFile(file);
    setJustCreatedId(null);
  };

  const handleSingleDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadErrorMsg(null);
    setUploadSuccessMsg(null);
    setJustCreatedId(null);

    if (!singleFile) {
      setUploadErrorMsg('Please select a file to upload (PDF, Word, Excel, etc. <= 5MB).');
      return;
    }

    if (singleFile.size > MAX_DOC_SIZE_BYTES) {
      setUploadErrorMsg(`File "${singleFile.name}" exceeds 5MB limit. Please choose a file <= 5MB.`);
      return;
    }

    if (!singleFullName.trim() || !singleCollege.trim()) {
      setUploadErrorMsg('Candidate Full Name and College are required.');
      return;
    }

    setUploadingDoc(true);

    try {
      // Generate Unique ID strictly after filling fields and uploading file with chosen type
      const docTypeResolved =
        singleDocCategory === 'offer_letter'
          ? 'Internship Offer Letter'
          : 'Internship Certificate of Completion';
      const uniqueId = generateBHSUniqueId(singleDocCategory);
      const ext = singleFile.name.split('.').pop()?.toLowerCase() || 'bin';
      const fileDataUrl = await fileToDataUrl(singleFile);

      // 1. Upload to Supabase Storage Bucket
      let publicFileUrl = '';
      const cleanFileName = singleFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${uniqueId}_${cleanFileName}`;
      try {
        const { error: resumeErr } = await supabase.storage
          .from('resumes')
          .upload(storagePath, singleFile, {
            upsert: true,
            contentType: singleFile.type,
          });

        if (!resumeErr) {
          const { data: urlData } = supabase.storage.from('resumes').getPublicUrl(storagePath);
          publicFileUrl = urlData?.publicUrl || '';
        } else {
          // Try documents bucket
          const { error: docErr } = await supabase.storage
            .from('documents')
            .upload(storagePath, singleFile, { upsert: true });
          if (!docErr) {
            const { data: urlData } = supabase.storage.from('documents').getPublicUrl(storagePath);
            publicFileUrl = urlData?.publicUrl || '';
          }
        }
      } catch (err) {
        console.warn('Storage upload note:', err);
      }

      if (!publicFileUrl) {
        publicFileUrl = fileDataUrl;
      }

      const docRecord: UploadedDocumentRecord = {
        unique_id: uniqueId,
        document_type: docTypeResolved,
        file_name: singleFile.name,
        file_type: ext,
        file_size: singleFile.size,
        file_url: publicFileUrl,
        file_data_url: fileDataUrl,
        full_name: singleFullName.trim(),
        email: singleEmail.trim().toLowerCase() || undefined,
        phone: singlePhone.trim() || undefined,
        college: singleCollege.trim(),
        degree: singleDegree.trim() || undefined,
        branch: singleBranch.trim() || undefined,
        year_semester: singleYearSemester.trim() || undefined,
        domain: singleDomain.trim() || undefined,
        duration: singleDuration.trim() || undefined,
        notes: singleNotes.trim() || undefined,
        uploaded_by: currentAdmin?.full_name || 'Admin',
        created_at: new Date().toISOString(),
      };

      // 2. Insert into Supabase table
      let savedToDb = false;
      try {
        const dbPayload: any = {
          unique_id: docRecord.unique_id,
          document_type: docRecord.document_type,
          file_name: docRecord.file_name,
          file_type: docRecord.file_type,
          file_size: docRecord.file_size,
          file_url: docRecord.file_url,
          full_name: docRecord.full_name,
          email: docRecord.email || null,
          phone: docRecord.phone || null,
          college: docRecord.college,
          degree: docRecord.degree || null,
          branch: docRecord.branch || null,
          year_semester: docRecord.year_semester || null,
          domain: docRecord.domain || null,
          duration: docRecord.duration || null,
          notes: docRecord.notes || null,
          uploaded_by: docRecord.uploaded_by,
        };

        let { error: dbErr } = await supabase.from('uploaded_documents').insert([dbPayload]);
        if (dbErr && dbErr.message?.includes('document_type')) {
          // Graceful fallback if column not yet added to table
          const { document_type, ...fallbackPayload } = dbPayload;
          const retry = await supabase.from('uploaded_documents').insert([fallbackPayload]);
          dbErr = retry.error;
        }

        if (!dbErr) {
          savedToDb = true;
          setSupabaseDocsConnected(true);
        } else {
          setSupabaseDocsConnected(false);
          console.warn('Supabase document insert note:', dbErr.message);
        }
      } catch (err) {
        setSupabaseDocsConnected(false);
        console.warn('Supabase document save note:', err);
      }

      // 3. Save into IndexedDB (Unlimited storage, ZERO QuotaExceededError!)
      await idbSaveDoc(docRecord);

      // 4. Update in-memory state right away
      setUploadedDocs((prev) => [docRecord, ...prev.filter((d) => d.unique_id !== docRecord.unique_id)]);

      // 5. Store generated unique ID for post-upload display
      setJustCreatedId(uniqueId);
      setUploadSuccessMsg(`Document successfully uploaded and saved with Unique ID: ${uniqueId}`);

      // Reset form fields
      setSingleFile(null);
      setSingleFullName('');
      setSingleEmail('');
      setSinglePhone('');
      setSingleCollege('');
      setSingleNotes('');
    } catch (err: any) {
      setUploadErrorMsg(`Upload failed: ${err.message || 'Unknown error'}`);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setExcelFileError(null);
    setParsedExcelRows([]);
    setUploadSuccessMsg(null);
    setUploadErrorMsg(null);

    if (!file) {
      setExcelFile(null);
      return;
    }

    if (file.size > MAX_DOC_SIZE_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      setExcelFileError(`File "${file.name}" is ${mb}MB. Sheet size must be less than or equal to 5MB.`);
      e.target.value = '';
      setExcelFile(null);
      return;
    }

    setExcelFile(file);
    setIsParsingExcel(true);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (rawRows.length === 0) {
        setExcelFileError('Uploaded Excel file contains no data rows.');
        setIsParsingExcel(false);
        return;
      }

      const mapped = rawRows.map((row, index) => {
        let fullName = '';
        let email = '';
        let phone = '';
        let college = '';
        let degree = '';
        let branch = '';
        let yearSemester = '';
        let domain = '';
        let duration = '';
        let notes = '';
        let existingId = '';

        for (const [key, value] of Object.entries(row)) {
          const norm = normalizeExcelKey(key);
          const valStr = String(value || '').trim();

          if (['id', 'uniqueid', 'applicationid', 'bhsid'].includes(norm)) {
            existingId = valStr;
          } else if (['fullname', 'name', 'candidatename', 'studentname', 'applicantname'].some((k) => norm.includes(k))) {
            fullName = valStr;
          } else if (norm.includes('email') || norm.includes('mail')) {
            email = valStr;
          } else if (norm.includes('phone') || norm.includes('mobile') || norm.includes('contact')) {
            phone = valStr;
          } else if (
            norm.includes('college') ||
            norm.includes('collage') ||
            norm.includes('institution') ||
            norm.includes('university') ||
            norm.includes('school')
          ) {
            college = valStr;
          } else if (norm.includes('degree') || norm.includes('course') || norm.includes('qualification')) {
            degree = valStr;
          } else if (norm.includes('branch') || norm.includes('dept') || norm.includes('department') || norm.includes('stream')) {
            branch = valStr;
          } else if (norm.includes('year') || norm.includes('semester') || norm.includes('sem') || norm.includes('batch')) {
            yearSemester = valStr;
          } else if (norm.includes('domain') || norm.includes('program') || norm.includes('role') || norm.includes('track')) {
            domain = valStr;
          } else if (norm.includes('duration') || norm.includes('period') || norm.includes('months')) {
            duration = valStr;
          } else if (norm.includes('notes') || norm.includes('remarks') || norm.includes('comment')) {
            notes = valStr;
          }
        }

        if (!fullName) {
          const values = Object.values(row).map((v) => String(v).trim()).filter(Boolean);
          if (values.length > 0) fullName = values[0];
        }
        if (!college && Object.values(row).length > 2) {
          const values = Object.values(row).map((v) => String(v).trim()).filter(Boolean);
          if (values.length > 2) college = values[2];
        }

        const uniqueId = existingId && existingId.startsWith('BHS')
          ? existingId
          : generateBHSUniqueId(index + 1);

        return {
          unique_id: uniqueId,
          full_name: fullName || `Candidate #${index + 1}`,
          email: email || '',
          phone: phone || '',
          college: college || 'Specified in Sheet',
          degree: degree || 'B.Tech / B.E.',
          branch: branch || 'Engineering',
          year_semester: yearSemester || '3rd Year',
          domain: domain || 'Internship Track',
          duration: duration || '3 Months',
          notes: notes || '',
        };
      });

      setParsedExcelRows(mapped);
    } catch (err: any) {
      setExcelFileError(`Could not parse Excel/CSV: ${err.message || 'Invalid format'}`);
    } finally {
      setIsParsingExcel(false);
    }
  };

  const handleImportExcelRows = async () => {
    if (!excelFile || parsedExcelRows.length === 0) return;
    setUploadingDoc(true);
    setUploadErrorMsg(null);
    setUploadSuccessMsg(null);

    try {
      const ext = excelFile.name.split('.').pop()?.toLowerCase() || 'xlsx';
      const fileDataUrl = await fileToDataUrl(excelFile);

      let publicFileUrl = '';
      const cleanFileName = excelFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${generateBHSUniqueId()}_${cleanFileName}`;
      try {
        const { error: resumeErr } = await supabase.storage
          .from('resumes')
          .upload(storagePath, excelFile, { upsert: true });
        if (!resumeErr) {
          const { data: urlData } = supabase.storage.from('resumes').getPublicUrl(storagePath);
          publicFileUrl = urlData?.publicUrl || '';
        } else {
          const { error: docErr } = await supabase.storage
            .from('documents')
            .upload(storagePath, excelFile, { upsert: true });
          if (!docErr) {
            const { data: urlData } = supabase.storage.from('documents').getPublicUrl(storagePath);
            publicFileUrl = urlData?.publicUrl || '';
          }
        }
      } catch (err) {
        console.warn('Storage upload note:', err);
      }
      if (!publicFileUrl) publicFileUrl = fileDataUrl;

      const newRecords: UploadedDocumentRecord[] = parsedExcelRows.map((r) => ({
        unique_id: r.unique_id,
        file_name: excelFile.name,
        file_type: ext,
        file_size: excelFile.size,
        file_url: publicFileUrl,
        file_data_url: fileDataUrl,
        full_name: r.full_name,
        email: r.email || undefined,
        phone: r.phone || undefined,
        college: r.college,
        degree: r.degree,
        branch: r.branch,
        year_semester: r.year_semester,
        domain: r.domain,
        duration: r.duration,
        notes: r.notes || `Imported from Excel: ${excelFile.name}`,
        uploaded_by: currentAdmin?.full_name || 'Admin',
        created_at: new Date().toISOString(),
      }));

      // 1. Insert into Supabase table
      let insertedCount = 0;
      try {
        const payload = newRecords.map((r) => ({
          unique_id: r.unique_id,
          file_name: r.file_name,
          file_type: r.file_type,
          file_size: r.file_size,
          file_url: r.file_url,
          full_name: r.full_name,
          email: r.email || null,
          phone: r.phone || null,
          college: r.college,
          degree: r.degree || null,
          branch: r.branch || null,
          year_semester: r.year_semester || null,
          domain: r.domain || null,
          duration: r.duration || null,
          notes: r.notes || null,
          uploaded_by: r.uploaded_by,
        }));

        const { error: insertErr } = await supabase.from('uploaded_documents').insert(payload);
        if (!insertErr) {
          insertedCount = payload.length;
          setSupabaseDocsConnected(true);
        } else {
          setSupabaseDocsConnected(false);
          console.warn('Supabase bulk insert note:', insertErr.message);
        }
      } catch (dbErr) {
        setSupabaseDocsConnected(false);
        console.warn('Supabase bulk insert error:', dbErr);
      }

      // 2. Persist to IndexedDB (No quota limits!)
      await idbSaveBulkDocs(newRecords);

      // 3. Update in-memory state
      setUploadedDocs((prev) => [...newRecords, ...prev]);

      setUploadSuccessMsg(
        insertedCount > 0
          ? `Successfully imported ${newRecords.length} records from Excel with unique BHS IDs into Supabase!`
          : `✅ Imported ${newRecords.length} records with unique BHS IDs into local storage! (Run SQL setup in Supabase to sync to cloud).`
      );

      setExcelFile(null);
      setParsedExcelRows([]);
    } catch (err: any) {
      setUploadErrorMsg(`Excel import error: ${err.message || 'Unknown error'}`);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDoc = async (doc: UploadedDocumentRecord) => {
    if (!confirm(`Are you sure you want to delete record ${doc.unique_id} (${doc.full_name})? It will be moved to the Recycle Bin.`)) {
      return;
    }

    try {
      // Archive full document data including any IndexedDB payload
      let fullDocData = { ...doc };
      if (!fullDocData.file_data_url) {
        const idbDoc = await idbGetDoc(doc.unique_id);
        if (idbDoc?.file_data_url) {
          fullDocData.file_data_url = idbDoc.file_data_url;
        }
      }

      await moveToRecycleBin({
        item_type: 'document',
        original_id: doc.unique_id,
        title: `${doc.full_name} (${doc.unique_id})`,
        subtitle: `${doc.domain || 'Document'} • ${doc.degree || ''} ${doc.branch || ''} • ${doc.file_name || 'File'}`,
        data: fullDocData,
        deleted_by: currentAdmin?.full_name || 'Admin',
      });

      const updatedBin = await getRecycleBinItems();
      setRecycleBinList(updatedBin);
    } catch (binErr) {
      console.warn('Recycle bin archive note for document:', binErr);
    }

    try {
      await supabase.from('uploaded_documents').delete().eq('unique_id', doc.unique_id);
    } catch (err) {
      console.warn('Supabase delete note:', err);
    }

    await idbDeleteDoc(doc.unique_id);
    setUploadedDocs((prev) => prev.filter((d) => d.unique_id !== doc.unique_id));
  };

  const handleCopyDocId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedDocId(id);
    setTimeout(() => setCopiedDocId(null), 2000);
  };

  const handleViewDoc = async (doc: UploadedDocumentRecord) => {
    let dataUrl = doc.file_data_url;
    if (!dataUrl) {
      const idbDoc = await idbGetDoc(doc.unique_id);
      if (idbDoc?.file_data_url) {
        dataUrl = idbDoc.file_data_url;
      }
    }

    const isPdf =
      doc.file_type?.toLowerCase() === 'pdf' ||
      doc.file_name?.toLowerCase().endsWith('.pdf');
    const isImage =
      ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(doc.file_type?.toLowerCase()) ||
      /\.(png|jpe?g|webp|svg|gif)$/i.test(doc.file_name || '');

    const { url, cleanup } = await resolveViewableUrl(dataUrl, doc.file_url, 'documents');

    if (isPdf || isImage) {
      setViewingPdf({
        url,
        name: doc.file_name || `${doc.unique_id}.${doc.file_type}`,
        candidate: doc.full_name,
        dateFormatted: formatDateTime(doc.created_at),
        fallbackPath: doc.file_url,
        dataUrl,
        fileType: doc.file_type,
        cleanup,
      });
      return;
    }

    // For other formats (e.g. Word, Excel, text), open or trigger download
    if (url.startsWith('blob:') || url.startsWith('http')) {
      window.open(url, '_blank');
    } else {
      await downloadFileDirectly(
        dataUrl,
        doc.file_url,
        doc.file_name || `${doc.unique_id}.${doc.file_type}`,
        'documents'
      );
    }
  };

  const handleDownloadDoc = async (doc: UploadedDocumentRecord) => {
    let dataUrl = doc.file_data_url;
    if (!dataUrl) {
      const idbDoc = await idbGetDoc(doc.unique_id);
      if (idbDoc?.file_data_url) {
        dataUrl = idbDoc.file_data_url;
      }
    }
    await downloadFileDirectly(
      dataUrl,
      doc.file_url,
      doc.file_name || `${doc.unique_id}.${doc.file_type || 'dat'}`,
      'documents'
    );
  };

  const exportDocsToCsv = () => {
    if (uploadedDocs.length === 0) {
      alert('No documents to export.');
      return;
    }
    const headers = [
      'Unique ID',
      'Candidate Name',
      'College',
      'Degree',
      'Branch',
      'Year/Semester',
      'Domain',
      'Duration',
      'Email',
      'Phone',
      'File Name',
      'File Type',
      'File Size (KB)',
      'Created At',
    ];
    const rows = uploadedDocs.map((d) => [
      d.unique_id,
      `"${(d.full_name || '').replace(/"/g, '""')}"`,
      `"${(d.college || '').replace(/"/g, '""')}"`,
      `"${(d.degree || '').replace(/"/g, '""')}"`,
      `"${(d.branch || '').replace(/"/g, '""')}"`,
      `"${(d.year_semester || '').replace(/"/g, '""')}"`,
      `"${(d.domain || '').replace(/"/g, '""')}"`,
      `"${(d.duration || '').replace(/"/g, '""')}"`,
      d.email || '',
      d.phone || '',
      `"${(d.file_name || '').replace(/"/g, '""')}"`,
      d.file_type,
      (d.file_size / 1024).toFixed(1),
      d.created_at,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `bevarah_uploaded_documents_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Internship Management Handlers
  const handleOpenAddInternship = () => {
    setEditingInternship(null);
    setIntTitle('');
    setIntCategory('Software Engineering');
    setIntDuration('4 / 6 / 8 Weeks');
    setIntMode('Online / Offline');
    setIntSkills('');
    setIntDescription('');
    setIntCurriculum('');
    setIntProject('');
    setIntWhoCanApply('');
    setIntStatus('active');
    setIntFeatured(true);
    setIntOrderIndex(internshipProgramsList.length + 1);
    setInternshipActionMsg(null);
    setShowInternshipModal(true);
  };

  const handleOpenEditInternship = (prog: InternshipProgram) => {
    setEditingInternship(prog);
    setIntTitle(prog.title);
    setIntCategory(prog.category || 'Software Engineering');
    setIntDuration(prog.duration || '4 / 6 / 8 Weeks');
    setIntMode(prog.mode || 'Online / Offline');
    setIntSkills(prog.skills || '');
    setIntDescription(prog.description || '');
    setIntCurriculum(prog.curriculum || '');
    setIntProject(prog.project || '');
    setIntWhoCanApply(prog.who_can_apply || '');
    setIntStatus(prog.status);
    setIntFeatured(prog.featured !== false);
    setIntOrderIndex(prog.order_index ?? 0);
    setInternshipActionMsg(null);
    setShowInternshipModal(true);
  };

  const handleSaveInternship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!intTitle.trim() || !intSkills.trim()) {
      setInternshipActionMsg({ type: 'error', text: 'Title and Skills are required.' });
      return;
    }

    setSavingInternship(true);
    setInternshipActionMsg(null);

    const progId =
      editingInternship?.id ||
      `bspl-int-${intTitle.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-')}-${Date.now().toString().slice(-4)}`;

    const progToSave: InternshipProgram = {
      id: progId,
      title: intTitle.trim(),
      category: intCategory.trim() || 'Software Engineering',
      duration: intDuration.trim() || '4 / 8 Weeks',
      mode: intMode.trim() || 'Online / Offline',
      skills: intSkills.trim(),
      description: intDescription.trim(),
      curriculum: intCurriculum.trim(),
      project: intProject.trim(),
      who_can_apply: intWhoCanApply.trim(),
      status: intStatus,
      featured: intFeatured,
      order_index: intOrderIndex,
      created_at: editingInternship?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const res = await saveInternshipProgram(progToSave);
    setSavingInternship(false);

    if (res.success) {
      const updated = await getInternshipPrograms(true);
      setInternshipProgramsList(updated);
      setInternshipActionMsg({
        type: 'success',
        text: editingInternship
          ? `Internship "${progToSave.title}" successfully updated!${res.savedToSupabase ? ' (Synced with Supabase)' : ''}`
          : `New Internship "${progToSave.title}" added to the website!${res.savedToSupabase ? ' (Synced with Supabase)' : ''}`,
      });
      setTimeout(() => {
        setShowInternshipModal(false);
      }, 1200);
    } else {
      setInternshipActionMsg({
        type: 'error',
        text: res.error || 'Failed to save internship program.',
      });
    }
  };

  const handleToggleInternship = async (prog: InternshipProgram) => {
    const nextStatus = prog.status === 'active' ? 'inactive' : 'active';
    await toggleInternshipStatus(prog.id, nextStatus);
    setInternshipProgramsList((prev) =>
      prev.map((item) => (item.id === prog.id ? { ...item, status: nextStatus } : item))
    );
  };

  const handleDeleteInternship = async (prog: InternshipProgram) => {
    const confirmed = window.confirm(
      `Are you sure you want to remove "${prog.title}"? It will be moved to the Recycle Bin and can be restored anytime.`
    );
    if (!confirmed) return;

    try {
      await moveToRecycleBin({
        item_type: 'internship',
        original_id: prog.id,
        title: prog.title,
        subtitle: `${prog.category || 'Track'} • ${prog.duration} • ${prog.mode || 'Online/Offline'}`,
        data: prog,
        deleted_by: currentAdmin?.full_name || 'Admin',
      });
      const updatedBin = await getRecycleBinItems();
      setRecycleBinList(updatedBin);
    } catch (binErr) {
      console.warn('Recycle bin archive note for internship:', binErr);
    }

    await deleteInternshipProgram(prog.id);
    setInternshipProgramsList((prev) => prev.filter((item) => item.id !== prog.id));
  };

  // Filtered internships for admin table/cards
  const filteredInternships = internshipProgramsList.filter((p) => {
    const term = internshipSearchTerm.toLowerCase().trim();
    const matchesSearch =
      !term ||
      p.title.toLowerCase().includes(term) ||
      p.skills.toLowerCase().includes(term) ||
      p.category.toLowerCase().includes(term) ||
      p.project?.toLowerCase().includes(term);

    const matchesStatus =
      internshipStatusFilter === 'all' || p.status === internshipStatusFilter;

    const matchesCategory =
      internshipCategoryFilter === 'all' || p.category === internshipCategoryFilter;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  const filteredDocs = uploadedDocs.filter((doc) => {
    const search = docSearchTerm.toLowerCase().trim();
    const matchesSearch =
      !search ||
      doc.unique_id?.toLowerCase().includes(search) ||
      doc.full_name?.toLowerCase().includes(search) ||
      doc.college?.toLowerCase().includes(search) ||
      doc.email?.toLowerCase().includes(search) ||
      doc.phone?.toLowerCase().includes(search) ||
      doc.file_name?.toLowerCase().includes(search);

    const isDocOffer =
      doc.unique_id?.toUpperCase().includes('OFL') ||
      doc.unique_id?.toUpperCase().includes('OFC') ||
      doc.document_type?.toLowerCase().includes('offer') ||
      doc.file_name?.toLowerCase().includes('offer');

    const matchesCategory =
      docCategoryFilter === 'all' ||
      (docCategoryFilter === 'offer_letter' && isDocOffer) ||
      (docCategoryFilter === 'completion_certificate' && !isDocOffer);

    const matchesType =
      docTypeFilter === 'all' ||
      (docTypeFilter === 'pdf' && doc.file_type?.toLowerCase() === 'pdf') ||
      (docTypeFilter === 'word' && ['doc', 'docx'].includes(doc.file_type?.toLowerCase())) ||
      (docTypeFilter === 'excel' && ['xls', 'xlsx', 'csv'].includes(doc.file_type?.toLowerCase())) ||
      (docTypeFilter === 'other' && !['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv'].includes(doc.file_type?.toLowerCase()));

    const matchesDomain =
      docDomainFilter === 'all' ||
      doc.domain?.toLowerCase().includes(docDomainFilter.toLowerCase());

    const matchesDuration =
      docDurationFilter === 'all' ||
      doc.duration?.toLowerCase().includes(docDurationFilter.toLowerCase());

    let matchesDate = true;
    if (docDateFilter === 'custom') {
      if (docDateFrom && new Date(doc.created_at) < new Date(docDateFrom)) {
        matchesDate = false;
      }
      if (docDateTo) {
        const toEnd = new Date(docDateTo);
        toEnd.setHours(23, 59, 59, 999);
        if (new Date(doc.created_at) > toEnd) {
          matchesDate = false;
        }
      }
    } else if (docDateFilter === 'today') {
      const today = new Date().toISOString().slice(0, 10);
      matchesDate = doc.created_at?.startsWith(today);
    } else if (docDateFilter === '7days') {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 7);
      matchesDate = new Date(doc.created_at) >= cutoff;
    } else if (docDateFilter === '30days') {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 30);
      matchesDate = new Date(doc.created_at) >= cutoff;
    }

    return matchesSearch && matchesCategory && matchesType && matchesDomain && matchesDuration && matchesDate;
  });

  const countAllDocs = uploadedDocs.length;
  const countOfferLetters = uploadedDocs.filter((d) => {
    return (
      d.unique_id?.toUpperCase().includes('OFL') ||
      d.unique_id?.toUpperCase().includes('OFC') ||
      d.document_type?.toLowerCase().includes('offer') ||
      d.file_name?.toLowerCase().includes('offer')
    );
  }).length;
  const countCompletionCerts = countAllDocs - countOfferLetters;

  // Recycle Bin Action Handlers
  const handleRestoreItem = async (item: RecycleBinItem) => {
    try {
      if (item.item_type === 'application') {
        const appData = item.data as ApplicationRecord;
        // Re-insert into Supabase
        try {
          await supabase.from('internship_applications').upsert([appData]);
        } catch (supaErr) {
          console.warn('Restore application supa note:', supaErr);
        }
        // Restore in state
        setApplications((prev) => [appData, ...prev.filter((a) => a.id !== appData.id)]);
        // Restore in localStorage
        try {
          const raw = localStorage.getItem('bevarah_applications') || '[]';
          const localApps = JSON.parse(raw);
          const filtered = localApps.filter((a: any) => a.id !== appData.id);
          localStorage.setItem('bevarah_applications', JSON.stringify([appData, ...filtered]));
        } catch (_) {}
      } else if (item.item_type === 'document') {
        const docData = item.data as UploadedDocumentRecord;
        // Re-insert into Supabase
        try {
          await supabase.from('uploaded_documents').upsert([docData]);
        } catch (supaErr) {
          console.warn('Restore document supa note:', supaErr);
        }
        // Restore in IndexedDB
        try {
          await idbSaveDoc(docData);
        } catch (_) {}
        // Restore in state
        setUploadedDocs((prev) => [docData, ...prev.filter((d) => d.unique_id !== docData.unique_id)]);
      } else if (item.item_type === 'internship') {
        const progData = item.data as InternshipProgram;
        await saveInternshipProgram(progData);
        const updated = await getInternshipPrograms(true);
        setInternshipProgramsList(updated);
      } else if (item.item_type === 'user') {
        const userData = item.data as AdminUser;
        try {
          await supabase.from('admin_users').upsert([userData]);
        } catch (supaErr) {
          console.warn('Restore user supa note:', supaErr);
        }
        setAdminUsers((prev) => [userData, ...prev.filter((u) => u.id !== userData.id)]);
        try {
          const raw = localStorage.getItem('bevarah_admin_users') || '[]';
          const localUsers = JSON.parse(raw);
          const filtered = localUsers.filter((u: any) => u.id !== userData.id);
          localStorage.setItem('bevarah_admin_users', JSON.stringify([userData, ...filtered]));
        } catch (_) {}
      } else if (item.item_type === 'inquiry') {
        const inqData = item.data as ContactInquiryRecord;
        try {
          await supabase.from('contact_inquiries').upsert([inqData]);
        } catch (supaErr) {
          console.warn('Restore inquiry supa note:', supaErr);
        }
        setInquiriesList((prev) => [inqData, ...prev.filter((i) => i.id !== inqData.id)]);
        try {
          const raw = localStorage.getItem('bevarah_inquiries') || '[]';
          const localInqs = JSON.parse(raw);
          const filtered = localInqs.filter((i: any) => i.id !== inqData.id);
          localStorage.setItem('bevarah_inquiries', JSON.stringify([inqData, ...filtered]));
        } catch (_) {}
      }

      // Remove from Recycle Bin
      await permanentlyDeleteRecycleBinItem(item.id);
      const updatedBin = await getRecycleBinItems();
      setRecycleBinList(updatedBin);

      setRecycleActionMsg({
        type: 'success',
        text: `Successfully restored "${item.title}" to active records!`,
      });
      setTimeout(() => setRecycleActionMsg(null), 4000);
    } catch (err: any) {
      console.error('Error restoring item:', err);
      setRecycleActionMsg({
        type: 'error',
        text: `Failed to restore: ${err.message || 'Unknown error'}`,
      });
      setTimeout(() => setRecycleActionMsg(null), 4000);
    }
  };

  const handlePermanentDeleteItem = async (item: RecycleBinItem) => {
    const ok = window.confirm(
      `PERMANENT DELETION WARNING:\n\nAre you completely sure you want to permanently destroy "${item.title}"?\n\nThis record CANNOT be recovered after this action.`
    );
    if (!ok) return;

    try {
      await permanentlyDeleteRecycleBinItem(item.id);
      const updatedBin = await getRecycleBinItems();
      setRecycleBinList(updatedBin);
      setRecycleActionMsg({
        type: 'success',
        text: `Permanently removed "${item.title}" from Recycle Bin.`,
      });
      setTimeout(() => setRecycleActionMsg(null), 3000);
    } catch (err: any) {
      setRecycleActionMsg({
        type: 'error',
        text: `Failed to delete: ${err.message || 'Unknown error'}`,
      });
      setTimeout(() => setRecycleActionMsg(null), 4000);
    }
  };

  const handleEmptyRecycleBin = async () => {
    if (recycleBinList.length === 0) return;
    const ok = window.confirm(
      `EMPTY RECYCLE BIN WARNING:\n\nAre you sure you want to permanently delete ALL ${recycleBinList.length} items in the Recycle Bin?\n\nThis action is irreversible.`
    );
    if (!ok) return;

    try {
      await emptyRecycleBin();
      setRecycleBinList([]);
      setRecycleActionMsg({
        type: 'success',
        text: 'Recycle Bin has been completely emptied.',
      });
      setTimeout(() => setRecycleActionMsg(null), 3000);
    } catch (err: any) {
      setRecycleActionMsg({
        type: 'error',
        text: `Failed to empty recycle bin: ${err.message || 'Unknown error'}`,
      });
      setTimeout(() => setRecycleActionMsg(null), 4000);
    }
  };

  // Filtered Recycle Bin Items
  const filteredRecycleBin = recycleBinList.filter((item) => {
    const term = recycleSearchTerm.toLowerCase().trim();
    const matchesSearch =
      !term ||
      item.title?.toLowerCase().includes(term) ||
      item.subtitle?.toLowerCase().includes(term) ||
      item.original_id?.toLowerCase().includes(term) ||
      item.deleted_by?.toLowerCase().includes(term);

    const matchesType = recycleTypeFilter === 'all' || item.item_type === recycleTypeFilter;
    return matchesSearch && matchesType;
  });

  // Client Inquiries Handlers
  const handleUpdateInquiryStatus = async (
    id: number | string,
    status: 'new' | 'contacted' | 'resolved' | 'archived',
    notes?: string
  ) => {
    try {
      await updateInquiryStatus(id, status, notes);
      setInquiriesList((prev) =>
        prev.map((i) =>
          String(i.id) === String(id)
            ? { ...i, status, ...(notes !== undefined ? { notes } : {}) }
            : i
        )
      );
      if (selectedInquiryDetail && String(selectedInquiryDetail.id) === String(id)) {
        setSelectedInquiryDetail((prev) =>
          prev
            ? { ...prev, status, ...(notes !== undefined ? { notes } : {}) }
            : null
        );
      }
      setInquiryActionMsg({
        type: 'success',
        text: `Inquiry status updated to "${status}".`,
      });
      setTimeout(() => setInquiryActionMsg(null), 3000);
    } catch (err) {
      console.error('Failed to update inquiry status:', err);
      setInquiryActionMsg({
        type: 'error',
        text: 'Failed to update inquiry status.',
      });
      setTimeout(() => setInquiryActionMsg(null), 3000);
    }
  };

  const handleDeleteInquiry = async (inquiry: ContactInquiryRecord) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete inquiry from "${inquiry.name}"?\nIt will be moved to the Recycle Bin and can be restored anytime.`
    );
    if (!confirmed) return;

    try {
      await moveToRecycleBin({
        item_type: 'inquiry',
        original_id: String(inquiry.id),
        title: inquiry.name,
        subtitle: `${inquiry.phone} • ${inquiry.email}`,
        data: inquiry,
        deleted_by: currentAdmin?.full_name || 'Admin',
      });

      await deleteInquiry(inquiry.id);
      setInquiriesList((prev) => prev.filter((i) => i.id !== inquiry.id));
      if (selectedInquiryDetail && selectedInquiryDetail.id === inquiry.id) {
        setSelectedInquiryDetail(null);
      }

      const updatedBin = await getRecycleBinItems();
      setRecycleBinList(updatedBin);

      setInquiryActionMsg({
        type: 'success',
        text: `Inquiry from "${inquiry.name}" moved to Recycle Bin.`,
      });
      setTimeout(() => setInquiryActionMsg(null), 3000);
    } catch (err) {
      console.error('Failed to delete inquiry:', err);
      setInquiryActionMsg({
        type: 'error',
        text: 'Failed to delete inquiry.',
      });
      setTimeout(() => setInquiryActionMsg(null), 3000);
    }
  };

  const handleExportInquiriesCSV = () => {
    if (inquiriesList.length === 0) {
      alert('No inquiries to export.');
      return;
    }

    const headers = [
      'ID',
      'Client Name',
      'Work Email',
      'Phone Number',
      'Message / Challenge',
      'Status',
      'Admin Notes',
      'Date Submitted',
    ];
    const rows = inquiriesList.map((item) => [
      `"${String(item.id).replace(/"/g, '""')}"`,
      `"${item.name.replace(/"/g, '""')}"`,
      `"${item.email.replace(/"/g, '""')}"`,
      `"${item.phone.replace(/"/g, '""')}"`,
      `"${item.message.replace(/"/g, '""')}"`,
      `"${item.status.toUpperCase()}"`,
      `"${(item.notes || '').replace(/"/g, '""')}"`,
      `"${new Date(item.created_at).toLocaleString('en-US').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `bevarah_client_inquiries_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredInquiries = inquiriesList.filter((inquiry) => {
    const term = inquirySearchTerm.toLowerCase().trim();
    const matchesSearch =
      !term ||
      inquiry.name.toLowerCase().includes(term) ||
      inquiry.email.toLowerCase().includes(term) ||
      inquiry.phone.toLowerCase().includes(term) ||
      inquiry.message.toLowerCase().includes(term) ||
      (inquiry.notes && inquiry.notes.toLowerCase().includes(term));

    const matchesStatus =
      inquiryStatusFilter === 'all' || inquiry.status === inquiryStatusFilter;

    return matchesSearch && matchesStatus;
  });

  const copySqlScript = () => {
    const sql = `-- 1. Create Certificates Table
CREATE TABLE IF NOT EXISTS certificates (
  id SERIAL PRIMARY KEY,
  certificate_id TEXT NOT NULL UNIQUE,
  recipient_name TEXT NOT NULL,
  email TEXT,
  program TEXT NOT NULL,
  domain TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Internship & Project Certification',
  issue_date TEXT NOT NULL,
  duration TEXT NOT NULL,
  grade TEXT NOT NULL,
  institution TEXT NOT NULL,
  skills TEXT NOT NULL,
  verification_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Create Internship Applications Table
CREATE TABLE IF NOT EXISTS internship_applications (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  college TEXT NOT NULL,
  degree TEXT NOT NULL,
  branch TEXT NOT NULL,
  year_semester TEXT NOT NULL,
  domain TEXT NOT NULL,
  duration TEXT NOT NULL,
  profile_link TEXT,
  resume_object_path TEXT NOT NULL,
  resume_name TEXT NOT NULL,
  resume_content_type TEXT NOT NULL,
  resume_size INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Create Uploaded Documents & Internship Table
CREATE TABLE IF NOT EXISTS uploaded_documents (
  id SERIAL PRIMARY KEY,
  unique_id TEXT NOT NULL UNIQUE, -- Format: BHSyeardatetime (e.g., BHS20260916105306)
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL, -- 'pdf', 'docx', 'xlsx', 'csv', etc.
  file_size INTEGER NOT NULL, -- in bytes (<= 5242880 = 5MB)
  file_url TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  college TEXT NOT NULL,
  degree TEXT,
  branch TEXT,
  year_semester TEXT,
  domain TEXT,
  duration TEXT,
  notes TEXT,
  uploaded_by TEXT DEFAULT 'Admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Create Internships Table (For dynamic corporate website management)
CREATE TABLE IF NOT EXISTS internships (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'Software Engineering',
  duration TEXT NOT NULL,
  mode TEXT DEFAULT 'Online / Offline',
  skills TEXT NOT NULL,
  description TEXT,
  curriculum TEXT,
  project TEXT,
  who_can_apply TEXT,
  status TEXT DEFAULT 'active',
  featured BOOLEAN DEFAULT true,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_documents_unique_id ON uploaded_documents (unique_id);
CREATE INDEX IF NOT EXISTS idx_internships_id ON internships (id);

-- 5. Enable RLS
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE internship_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploaded_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read for certificates" ON certificates FOR SELECT USING (true);
CREATE POLICY "Allow public insert for internship applications" ON internship_applications FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public read for internship applications" ON internship_applications FOR SELECT USING (true);
CREATE POLICY "Allow public read for uploaded documents" ON uploaded_documents FOR SELECT USING (true);
CREATE POLICY "Allow public insert for uploaded documents" ON uploaded_documents FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete for uploaded documents" ON uploaded_documents FOR DELETE USING (true);

-- 5. Enable Storage Policies for 'resumes' & 'documents' Buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('resumes', 'resumes', true) ON CONFLICT (id) DO UPDATE SET public = true;
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', true) ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Allow public uploads to resumes" ON storage.objects;
CREATE POLICY "Allow public uploads to resumes" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'resumes');
DROP POLICY IF EXISTS "Allow public read access to resumes" ON storage.objects;
CREATE POLICY "Allow public read access to resumes" ON storage.objects FOR SELECT TO public USING (bucket_id = 'resumes');

DROP POLICY IF EXISTS "Allow public uploads to documents" ON storage.objects;
CREATE POLICY "Allow public uploads to documents" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'documents');
DROP POLICY IF EXISTS "Allow public read access to documents" ON storage.objects;
CREATE POLICY "Allow public read access to documents" ON storage.objects FOR SELECT TO public USING (bucket_id = 'documents');

-- 6. Create Admin Users Table
CREATE TABLE IF NOT EXISTS admin_users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- IMPORTANT: Run supabase_password_migration.sql separately to insert admin users
-- with properly bcrypt-hashed passwords. Do NOT insert plaintext passwords here.

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public read for admin_users" ON admin_users;
CREATE POLICY "Allow public read for admin_users" ON admin_users FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public insert for admin_users" ON admin_users;
CREATE POLICY "Allow public insert for admin_users" ON admin_users FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow public update for admin_users" ON admin_users;
CREATE POLICY "Allow public update for admin_users" ON admin_users FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete for admin_users" ON admin_users;
CREATE POLICY "Allow public delete for admin_users" ON admin_users FOR DELETE USING (true);

-- 7. Create Recycle Bin Table (For soft-delete, archive & restore)
CREATE TABLE IF NOT EXISTS recycle_bin (
  id TEXT PRIMARY KEY,
  item_type TEXT NOT NULL, -- 'application' | 'document' | 'internship' | 'user'
  original_id TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  data JSONB NOT NULL,
  deleted_by TEXT DEFAULT 'Admin',
  deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recycle_bin_item_type ON recycle_bin (item_type);
CREATE INDEX IF NOT EXISTS idx_recycle_bin_deleted_at ON recycle_bin (deleted_at DESC);

ALTER TABLE recycle_bin ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public read for recycle_bin" ON recycle_bin;
CREATE POLICY "Allow public read for recycle_bin" ON recycle_bin FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public insert for recycle_bin" ON recycle_bin;
CREATE POLICY "Allow public insert for recycle_bin" ON recycle_bin FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow public update for recycle_bin" ON recycle_bin;
CREATE POLICY "Allow public update for recycle_bin" ON recycle_bin FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete for recycle_bin" ON recycle_bin;
CREATE POLICY "Allow public delete for recycle_bin" ON recycle_bin FOR DELETE USING (true);

-- 8. Create Client Inquiries Table (Website: Client Inquiries)
CREATE TABLE IF NOT EXISTS client_inquiries (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_inquiries_created_at ON client_inquiries (created_at DESC);
ALTER TABLE client_inquiries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public insert for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public insert for client inquiries" ON client_inquiries FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow public read for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public read for client inquiries" ON client_inquiries FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public update for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public update for client inquiries" ON client_inquiries FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public delete for client inquiries" ON client_inquiries FOR DELETE USING (true);`;

    navigator.clipboard.writeText(sql);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  // If not authenticated, render Super Admin Login Screen
  if (!isAuthenticated) {
    return (
      <main className="grain flex min-h-[100dvh] flex-col items-center justify-center bg-[#fbfaf6] px-5 py-12 text-[#202642]">
        <div className="w-full max-w-[430px]">
          {/* Brand & Heading: Centered logo and clean badge */}
          <div className="mb-8 flex flex-col items-center text-center">
            <button
              type="button"
              onClick={() => setLocation('/')}
              className="focus-ring mx-auto flex items-center justify-center rounded-2xl p-2 transition-transform hover:scale-105"
              aria-label="Back to home"
            >
              <img
                src={brandLogo}
                alt="Bevarah Solutions Private Limited"
                className="h-[70px] w-auto max-w-[130px] object-contain"
              />
            </button>

            <div className="mt-3 flex items-center justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#202642] px-3.5 py-1 font-mono-app text-[11px] font-bold tracking-wide text-[#85e7e5] shadow-sm">
                <Lock size={12} className="text-[#85e7e5]" /> SUPER ADMIN PORTAL
              </span>
            </div>

            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#202642]">
              Administrative Sign-In
            </h1>
            <p className="mt-1.5 max-w-[360px] text-[12.5px] leading-relaxed text-[#202642]/65">
              Secure authorization is required to access candidate resumes, verify submissions, and manage system users.
            </p>
          </div>

          {/* Login Card */}
          <div className="relative overflow-hidden rounded-[2rem] border border-[#202642]/10 bg-white/85 p-7 shadow-[0_20px_60px_rgba(32,38,66,0.08)] backdrop-blur-xl sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-16 h-36 w-36 rounded-full bg-[#20b9c9]/15 blur-2xl" />

            <form onSubmit={handleAdminLogin} className="space-y-4">
              {loginError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[12px] font-medium text-red-700">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Admin Username / ID
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="e.g. admin or bevarah"
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-3 text-[13px] text-[#202642] outline-none transition-colors focus:border-[#20b9c9] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Super Admin Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••••••"
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-3 text-[13px] text-[#202642] outline-none transition-colors focus:border-[#20b9c9] focus:bg-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="focus-ring mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#202642] py-3.5 text-[13px] font-bold text-white shadow-sm transition-all hover:bg-[#30385b] active:scale-[0.99]"
              >
                <KeyRound size={15} className="text-[#85e7e5]" /> Sign In as Super Admin
              </button>
            </form>

            <div className="mt-5 rounded-xl border border-[#19a7b6]/20 bg-[#eefaf4]/60 p-3 text-center text-[11.5px] text-[#156f50]">
              <span className="font-semibold">Security Note:</span> Authorized Bevarah Solutions executives only. All access sessions are logged.
            </div>
          </div>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => setLocation('/')}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#202642]/65 hover:text-[#202642] hover:underline"
            >
              <ArrowLeft size={13} /> Return to Bevarah Solutions Home
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="grain min-h-[100dvh] bg-[#fbfaf6] text-[#202642]">
      {/* Header */}
      <header className="border-b border-[#202642]/10 bg-[#fbfaf6]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1240px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLocation('/')}
              className="focus-ring"
              aria-label="Back to home"
            >
              <BrandLogo className="h-[52px] w-[80px]" />
            </button>
            <span className="rounded-full bg-[#202642] px-3 py-1 font-mono-app text-[11px] font-bold text-[#85e7e5]">
              ADMIN CONSOLE
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={syncing}
              onClick={syncLocalToSupabase}
              className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-[#19a7b6] px-4 py-2 text-[12px] font-bold text-white shadow-sm hover:bg-[#158995] disabled:opacity-60 transition-all"
            >
              <UploadCloud size={14} className={syncing ? 'animate-bounce' : ''} />
              {syncing ? 'Syncing...' : 'Sync to Supabase'}
            </button>
            <button
              type="button"
              onClick={loadData}
              className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-[#202642]/15 bg-white px-3.5 py-2 text-[12px] font-bold text-[#202642] hover:bg-[#202642]/5"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh Data
            </button>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50/80 px-3.5 py-2 text-[12px] font-bold text-red-700 hover:bg-red-100 transition-colors"
              title="Sign Out of Super Admin"
            >
              <LogOut size={13} /> Logout
            </button>
            <button
              type="button"
              onClick={() => setLocation('/')}
              className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-[#202642] px-4 py-2 text-[12px] font-bold text-white hover:bg-[#30385b]"
            >
              <ArrowLeft size={14} /> Back to Website
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="mx-auto max-w-[1240px] px-5 py-8 sm:px-8 lg:px-10">
        {/* Supabase Notice Banner if Tables not yet created in Supabase */}
        {(supabaseConnected === false || supabaseDocsConnected === false) && (
          <div className="mb-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#eab308]/40 bg-[#fefce8] p-5 text-[#854d0e] sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#eab308] text-white">
                <AlertCircle size={22} />
              </div>
              <div>
                <h3 className="font-display text-[15px] font-bold">
                  Supabase Tables Need to Be Created (1-Time Setup)
                </h3>
                <p className="text-[12.5px] text-[#854d0e]/85">
                  Applications and uploaded documents are currently saved securely in browser storage. To store and sync them in your Supabase cloud database, copy the setup SQL and execute it in your Supabase SQL Editor.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSqlModal(true)}
                className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#854d0e]/30 bg-white px-3.5 py-2 text-[12px] font-bold text-[#854d0e] hover:bg-[#fef9c3]"
              >
                <FileText size={13} /> View SQL Script
              </button>
              <a
                href="https://supabase.com/dashboard/project/xvkxieibogajqfkiqfnz/sql/new"
                target="_blank"
                rel="noreferrer"
                className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-[#854d0e] px-4 py-2 text-[12px] font-bold text-white hover:bg-[#713f12]"
              >
                Open Supabase SQL Editor <ExternalLink size={13} />
              </a>
              <button
                type="button"
                disabled={syncing}
                onClick={syncLocalToSupabase}
                className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-[#202642] px-4 py-2 text-[12px] font-bold text-white hover:bg-[#30385b] disabled:opacity-60"
              >
                <UploadCloud size={14} className={syncing ? 'animate-bounce' : ''} />
                {syncing ? 'Syncing...' : 'Sync to Supabase'}
              </button>
            </div>
          </div>
        )}

        {syncMessage && (
          <div className="mb-6 rounded-xl border border-[#19a7b6]/30 bg-[#eefaf4] p-4 text-[13px] font-semibold text-[#156f50]">
            {syncMessage}
          </div>
        )}

        {/* Supabase Quick Status Cards */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#202642]/10 bg-white/75 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono-app text-[11px] uppercase tracking-wider text-[#202642]/50">
                Total Applications
              </span>
              <Users size={18} className="text-[#19a7b6]" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold">{applications.length}</p>
            <p className="mt-1 text-[12px] text-[#202642]/55">
              Table: <code className="font-bold text-[#19a7b6]">internship_applications</code>
            </p>
          </div>

          <div className="rounded-2xl border border-[#202642]/10 bg-white/75 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono-app text-[11px] uppercase tracking-wider text-[#202642]/50">
                Uploaded Documents
              </span>
              <FileSpreadsheet size={18} className="text-[#19a7b6]" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold">{uploadedDocs.length}</p>
            <p className="mt-1 text-[12px] text-[#202642]/55">
              Table: <code className="font-bold text-[#19a7b6]">uploaded_documents</code>
            </p>
          </div>

          <div className="rounded-2xl border border-[#202642]/10 bg-white/75 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono-app text-[11px] uppercase tracking-wider text-[#202642]/50">
                Client Inquiries
              </span>
              <Mail size={18} className="text-[#19a7b6]" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold">
              {inquiriesList.length}
              {inquiriesList.filter((i) => i.status === 'new').length > 0 && (
                <span className="ml-2 text-[14px] font-semibold text-[#19a7b6]">
                  ({inquiriesList.filter((i) => i.status === 'new').length} new)
                </span>
              )}
            </p>
            <p className="mt-1 text-[12px] text-[#202642]/55">
              Table: <code className="font-bold text-[#19a7b6]">client_inquiries</code>
            </p>
          </div>

          <div className="rounded-2xl border border-[#202642]/10 bg-white/75 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono-app text-[11px] uppercase tracking-wider text-[#202642]/50">
                Admin Users
              </span>
              <UserCheck size={18} className="text-[#23b789]" />
            </div>
            <p className="mt-2 font-display text-3xl font-bold">{adminUsers.length}</p>
            <p className="mt-1 text-[12px] text-[#202642]/55">
              Table: <code className="font-bold text-[#23b789]">admin_users</code>
            </p>
          </div>
        </div>

        {/* Tab Selector & Upload Action Button */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#202642]/10 pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTab('applications')}
              className={`focus-ring rounded-xl px-4 py-2.5 font-display text-[13.5px] font-bold transition-all ${
                tab === 'applications'
                  ? 'bg-[#202642] text-white shadow-sm'
                  : 'border border-[#202642]/10 bg-white/60 text-[#202642]/70 hover:bg-white'
              }`}
            >
              Internship Applications ({applications.length})
            </button>

            <button
              type="button"
              onClick={() => setTab('documents')}
              className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-display text-[13.5px] font-bold transition-all ${
                tab === 'documents'
                  ? 'bg-[#202642] text-white shadow-sm'
                  : 'border border-[#202642]/10 bg-white/60 text-[#202642]/70 hover:bg-white'
              }`}
            >
              <FileSpreadsheet size={15} className="text-[#19a7b6]" /> Uploaded Documents ({uploadedDocs.length})
            </button>

            {/* Client Inquiries Tab */}
            <button
              type="button"
              onClick={() => setTab('inquiries')}
              className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-display text-[13.5px] font-bold transition-all ${
                tab === 'inquiries'
                  ? 'bg-[#202642] text-white shadow-sm'
                  : 'border border-[#202642]/10 bg-white/60 text-[#202642]/70 hover:bg-white'
              }`}
            >
              <Mail size={15} className={tab === 'inquiries' ? 'text-[#85e7e5]' : 'text-[#19a7b6]'} />
              Client Inquiries ({inquiriesList.length})
              {inquiriesList.filter((i) => i.status === 'new').length > 0 && (
                <span className="rounded-full bg-[#19a7b6] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {inquiriesList.filter((i) => i.status === 'new').length} new
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab('users')}
              className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-display text-[13.5px] font-bold transition-all ${
                tab === 'users'
                  ? 'bg-[#202642] text-white shadow-sm'
                  : 'border border-[#202642]/10 bg-white/60 text-[#202642]/70 hover:bg-white'
              }`}
            >
              <Users size={15} /> Admin Users ({adminUsers.length})
            </button>

            {/* Recycle Bin Tab */}
            <button
              type="button"
              onClick={() => setTab('recycle_bin')}
              className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-display text-[13.5px] font-bold transition-all ${
                tab === 'recycle_bin'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'border border-[#202642]/10 bg-white/60 text-[#202642]/70 hover:bg-white hover:text-red-600'
              }`}
            >
              <RotateCcw size={15} className={tab === 'recycle_bin' ? 'text-white' : 'text-red-500'} />
              Recycle Bin ({recycleBinList.length})
            </button>
          </div>

          {/* Upload Button beside Admin Users */}
          <button
            type="button"
            onClick={() => {
              setUploadErrorMsg(null);
              setUploadSuccessMsg(null);
              setJustCreatedId(null);
              setShowUploadModal(true);
            }}
            className="focus-ring inline-flex items-center gap-2 rounded-xl bg-[#19a7b6] px-4 py-2.5 font-display text-[13px] font-bold text-white shadow-sm hover:bg-[#158995] active:scale-[0.98] transition-all"
            title="Upload PDF, Word, Excel files (<= 5MB) with auto BHS ID generation"
          >
            <UploadCloud size={16} /> Upload Document / Excel
          </button>
        </div>

        {/* TAB 1: APPLICATIONS */}
        {tab === 'applications' && (
          <div>
            {/* Search, Filter & Quick Action Bar */}
            <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#202642]/10 bg-white/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#202642]/40" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search applications by student name, college, email, phone, or branch..."
                  className="w-full rounded-xl border border-[#202642]/12 bg-[#fbfaf6] py-2.5 pl-10 pr-4 text-[13px] outline-none transition-colors focus:border-[#19a7b6]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Domain Filter */}
                <div className="flex items-center gap-1.5 rounded-xl border border-[#202642]/12 bg-[#fbfaf6] px-3 py-2 text-[12px] font-semibold text-[#202642]">
                  <Filter size={14} className="text-[#202642]/50" />
                  <select
                    value={domainFilter}
                    onChange={(e) => setDomainFilter(e.target.value)}
                    className="bg-transparent font-medium text-[#202642] outline-none cursor-pointer"
                  >
                    <option value="all">All Domains ({applications.length})</option>
                    <option value="Full Stack Web Development">Web Development</option>
                    <option value="Data and AI">Data & AI</option>
                    <option value="Cloud & DevOps">Cloud & DevOps</option>
                    <option value="Mobile app development">Mobile Apps</option>
                    <option value="UI / UX design">UI / UX Design</option>
                    <option value="Cyber Security">Cyber Security</option>
                    <option value="Digital marketing">Digital Marketing</option>
                  </select>
                </div>

                {/* Duration Filter */}
                <div className="flex items-center gap-1.5 rounded-xl border border-[#202642]/12 bg-[#fbfaf6] px-3 py-2 text-[12px] font-semibold text-[#202642]">
                  <Clock size={14} className="text-[#202642]/50" />
                  <select
                    value={appDurationFilter}
                    onChange={(e) => setAppDurationFilter(e.target.value)}
                    className="bg-transparent font-medium text-[#202642] outline-none cursor-pointer"
                  >
                    <option value="all">All Durations</option>
                    <option value="1 Month">1 Month</option>
                    <option value="2 Months">2 Months</option>
                    <option value="3 Months">3 Months</option>
                    <option value="6 Months">6 Months</option>
                  </select>
                </div>

                {/* Date Filter */}
                <div className="flex items-center gap-1.5 rounded-xl border border-[#202642]/12 bg-[#fbfaf6] px-3 py-2 text-[12px] font-semibold text-[#202642]">
                  <Calendar size={14} className="text-[#202642]/50" />
                  <select
                    value={appDateFilter}
                    onChange={(e) => setAppDateFilter(e.target.value)}
                    className="bg-transparent font-medium text-[#202642] outline-none cursor-pointer"
                  >
                    <option value="all">All Dates</option>
                    <option value="today">Today</option>
                    <option value="yesterday">Yesterday</option>
                    <option value="7days">Last 7 Days</option>
                    <option value="30days">Last 30 Days</option>
                    <option value="this_month">This Month</option>
                    <option value="custom">Custom Date...</option>
                  </select>
                </div>

                {/* Custom Date Range Picker */}
                {appDateFilter === 'custom' && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-[#19a7b6]/30 bg-[#19a7b6]/5 px-2.5 py-1.5 text-[11.5px]">
                    <span className="font-bold text-[#158995]">From:</span>
                    <input
                      type="date"
                      value={appDateFrom}
                      onChange={(e) => setAppDateFrom(e.target.value)}
                      className="rounded-lg border border-[#202642]/12 bg-white px-2 py-0.5 text-[11px] outline-none focus:border-[#19a7b6]"
                    />
                    <span className="font-bold text-[#158995]">To:</span>
                    <input
                      type="date"
                      value={appDateTo}
                      onChange={(e) => setAppDateTo(e.target.value)}
                      className="rounded-lg border border-[#202642]/12 bg-white px-2 py-0.5 text-[11px] outline-none focus:border-[#19a7b6]"
                    />
                  </div>
                )}

                {/* Reset Filters Button */}
                {(domainFilter !== 'all' || appDurationFilter !== 'all' || appDateFilter !== 'all' || searchTerm.trim() !== '') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setDomainFilter('all');
                      setAppDurationFilter('all');
                      setAppDateFilter('all');
                      setAppDateFrom('');
                      setAppDateTo('');
                    }}
                    className="focus-ring inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                    title="Reset all application filters"
                  >
                    <RefreshCw size={12} /> Reset
                  </button>
                )}

                <button
                  type="button"
                  onClick={exportAppsToCsv}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#202642]/15 bg-white px-3.5 py-2 text-[12px] font-bold text-[#202642] hover:bg-[#202642]/5 transition-colors shadow-xs"
                  title="Export all applications to CSV file"
                >
                  <Download size={13} /> Export CSV
                </button>
              </div>
            </div>

            {/* Applications Table with Constant Sticky Header */}
            {filteredApps.length === 0 ? (
              <div className="rounded-[1.8rem] border border-[#202642]/10 bg-white/60 p-12 text-center">
                <FileText size={40} className="mx-auto text-[#202642]/30" />
                <h3 className="mt-4 font-display text-xl font-bold">No applications match your search</h3>
                <p className="mt-1 text-[13px] text-[#202642]/55">
                  Submissions submitted via /internships will automatically appear here and in your Supabase table.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#202642]/10 bg-white/90 shadow-sm backdrop-blur-sm">
                <div className="overflow-x-auto max-h-[720px] overflow-y-auto">
                  <table className="w-full text-left text-[12.5px] border-collapse">
                    {/* Constant Sticky Header */}
                    <thead className="sticky top-0 z-10 border-b border-[#202642]/10 bg-[#fbfaf6] font-mono-app text-[11px] uppercase tracking-wider text-[#202642]/70 shadow-xs">
                      <tr>
                        <th className="px-4 py-3.5 whitespace-nowrap bg-[#fbfaf6]">App ID</th>
                        <th className="px-4 py-3.5 whitespace-nowrap bg-[#fbfaf6]">Candidate / Student</th>
                        <th className="px-4 py-3.5 whitespace-nowrap bg-[#fbfaf6]">College & Education</th>
                        <th className="px-4 py-3.5 whitespace-nowrap bg-[#fbfaf6]">Domain & Duration</th>
                        <th className="px-4 py-3.5 whitespace-nowrap bg-[#fbfaf6]">Resume / Document</th>
                        <th className="px-4 py-3.5 whitespace-nowrap bg-[#fbfaf6]">Applied Date</th>
                        <th className="px-4 py-3.5 text-right whitespace-nowrap bg-[#fbfaf6]">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202642]/8">
                      {filteredApps.map((app, index) => {
                        const appId = app.id ? `#APP-${app.id}` : `#APP-${index + 1}`;
                        const isPdf =
                          app.resume_name?.toLowerCase().endsWith('.pdf') ||
                          app.resume_content_type?.includes('pdf');
                        const isWord =
                          app.resume_name?.toLowerCase().endsWith('.docx') ||
                          app.resume_name?.toLowerCase().endsWith('.doc');

                        return (
                          <tr key={app.id || index} className="transition-colors hover:bg-[#202642]/[0.02]">
                            {/* App ID Badge */}
                            <td className="px-4 py-3.5 align-middle">
                              <span className="inline-flex items-center rounded-md bg-[#19a7b6]/10 px-2 py-0.5 font-mono-app text-[11px] font-bold text-[#158995]">
                                {appId}
                              </span>
                            </td>

                            {/* Candidate Info */}
                            <td className="px-4 py-3.5 align-middle">
                              <div className="font-bold text-[#202642] text-[13px]">{app.full_name}</div>
                              <div className="mt-0.5 flex flex-col gap-0.5 text-[11px] text-[#202642]/65">
                                <span className="flex items-center gap-1">
                                  <Mail size={11} className="text-[#19a7b6] shrink-0" />
                                  <a href={`mailto:${app.email}`} className="hover:text-[#19a7b6] hover:underline">
                                    {app.email}
                                  </a>
                                </span>
                                {app.phone && (
                                  <span className="flex items-center gap-1">
                                    <Phone size={11} className="text-[#19a7b6] shrink-0" />
                                    <a href={`tel:${app.phone}`} className="hover:text-[#19a7b6]">
                                      {app.phone}
                                    </a>
                                  </span>
                                )}
                                {app.profile_link && (
                                  <a
                                    href={app.profile_link}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#19a7b6] hover:underline"
                                  >
                                    Portfolio / Profile <ExternalLink size={10} />
                                  </a>
                                )}
                              </div>
                            </td>

                            {/* College & Education */}
                            <td className="px-4 py-3.5 align-middle">
                              <div className="font-semibold text-[#202642] text-[12.5px] max-w-[200px]" title={app.college}>
                                {app.college}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#202642]/60">
                                {[app.degree, app.branch].filter(Boolean).join(' • ')}
                              </div>
                              {app.year_semester && (
                                <div className="text-[10.5px] text-[#202642]/50 font-mono-app mt-0.5">
                                  {app.year_semester}
                                </div>
                              )}
                            </td>

                            {/* Domain & Duration */}
                            <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                              <span className="inline-block rounded-md bg-[#19a7b6]/12 px-2.5 py-0.5 font-semibold text-[11.5px] text-[#158995]">
                                {app.domain}
                              </span>
                              <div className="mt-1 text-[11px] text-[#202642]/60">
                                {app.duration}
                              </div>
                            </td>

                            {/* Resume File */}
                            <td className="px-4 py-3.5 align-middle">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white font-bold text-[10px] uppercase ${
                                    isPdf ? 'bg-rose-500' : isWord ? 'bg-blue-600' : 'bg-[#19a7b6]'
                                  }`}
                                >
                                  {isPdf ? 'PDF' : isWord ? 'DOC' : 'RES'}
                                </span>
                                <div className="max-w-[140px] truncate" title={app.resume_name || 'Resume.pdf'}>
                                  <div className="truncate font-medium text-[#202642] text-[12px]">
                                    {app.resume_name || 'Resume.pdf'}
                                  </div>
                                  {app.resume_size ? (
                                    <span className="text-[10.5px] text-[#202642]/50">
                                      {(app.resume_size / 1024).toFixed(1)} KB
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            </td>

                            {/* Applied Date */}
                            <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                              <div className="text-[11.5px] text-[#202642]/80">
                                {formatDateTime(app.created_at)}
                              </div>
                            </td>

                            {/* Actions */}
                            <td className="px-4 py-3.5 align-middle text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleViewPdf(app)}
                                  className="focus-ring inline-flex items-center gap-1 rounded-lg border border-[#202642]/15 bg-white px-2.5 py-1 text-[11px] font-bold text-[#202642] hover:bg-[#202642]/5 shadow-xs transition-colors cursor-pointer"
                                  title="View resume PDF directly in browser"
                                >
                                  <Eye size={12} className="text-[#19a7b6]" /> View
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadResume(app)}
                                  className="focus-ring inline-flex items-center gap-1 rounded-lg bg-[#202642] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#30385b] shadow-xs transition-colors cursor-pointer"
                                  title="Download resume file"
                                >
                                  <Download size={12} /> Download
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteApp(app)}
                                  className="focus-ring grid h-6 w-6 place-items-center rounded-lg text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                  title="Delete application record"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Table Footer Summary */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#202642]/10 bg-[#fbfaf6] px-4 py-3 text-[12px] text-[#202642]/65 font-medium">
                  <div>
                    Showing <strong className="text-[#202642]">{filteredApps.length}</strong> of{' '}
                    <strong className="text-[#202642]">{applications.length}</strong> total applications
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={exportAppsToCsv}
                      className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#19a7b6] hover:underline cursor-pointer"
                    >
                      <Download size={12} /> Export Current View to CSV
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: ADMIN USERS MANAGEMENT */}
        {tab === 'users' && (
          <div className="grid gap-6">
            {/* Header & Add User Action */}
            <div className="flex flex-col gap-4 rounded-2xl border border-[#202642]/10 bg-white/70 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#202642]">
                  Super Admin & Staff Accounts
                </h3>
                <p className="text-[12.5px] text-[#202642]/65">
                  Manage administrative credentials for Bevarah Solutions. Accounts can be created, configured, and synced to Supabase.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddUserModal(true)}
                className="focus-ring inline-flex items-center gap-2 rounded-xl bg-[#202642] px-4 py-2.5 text-[12.5px] font-bold text-white shadow-sm hover:bg-[#30385b] transition-all"
              >
                <UserPlus size={15} className="text-[#85e7e5]" /> Add New Admin User
              </button>
            </div>

            {userActionMessage && (
              <div className="rounded-xl border border-[#19a7b6]/30 bg-[#eefaf4] p-4 text-[13px] font-semibold text-[#156f50]">
                {userActionMessage}
              </div>
            )}

            {/* Users Cards Grid */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {adminUsers.map((user) => (
                <div
                  key={user.username}
                  className="relative overflow-hidden rounded-[1.6rem] border border-[#202642]/10 bg-white/85 p-6 shadow-sm transition-all hover:shadow-md"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-bold text-[#202642]">
                          {user.full_name}
                        </span>
                      </div>
                      <p className="font-mono-app text-[12px] font-semibold text-[#19a7b6]">
                        @{user.username}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono-app text-[10px] font-bold ${user.role === 'super_admin'
                          ? 'bg-[#202642] text-[#85e7e5]'
                          : 'bg-[#19a7b6]/15 text-[#158995]'
                        }`}
                    >
                      {user.role === 'super_admin' ? 'SUPER ADMIN' : 'STAFF ADMIN'}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 border-t border-[#202642]/10 pt-3 text-[12px] text-[#202642]/70">
                    <p className="flex items-center gap-2">
                      <Mail size={13} className="text-[#19a7b6]" /> {user.email}
                    </p>
                    <p className="flex items-center gap-2">
                      <KeyRound size={13} className="text-[#19a7b6]" />
                      <span>
                        Password:{' '}
                        <strong className="font-mono-app font-bold text-[#202642]">
                          ••••••••
                        </strong>
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock size={13} className="text-[#19a7b6]" />
                      <span className="flex items-center gap-1.5">
                        Status:{' '}
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${user.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                            }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${user.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500'
                              }`}
                          />
                          {user.status === 'active' ? 'Active' : 'Suspended / Inactive'}
                        </span>
                      </span>
                    </p>
                  </div>

                  {/* Actions: Edit Password & Status / Remove */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#202642]/10 pt-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEditUser(user)}
                        className="focus-ring inline-flex items-center gap-1 rounded-lg border border-[#202642]/15 bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#202642] hover:bg-[#202642]/5 transition-colors"
                        title="Edit Password, Role, or Details"
                      >
                        <Edit size={12} className="text-[#19a7b6]" /> Edit User
                      </button>

                      {user.username !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(user)}
                          className={`focus-ring inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition-colors ${user.status === 'active'
                              ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            }`}
                          title="Toggle user active or inactive status"
                        >
                          <Power size={11} />
                          {user.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </div>

                    {user.username !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(user.username)}
                        className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 transition-colors"
                        title="Delete User Account"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: UPLOADED DOCUMENTS & EXCEL RECORDS */}
        {tab === 'documents' && (
          <div>
            {/* Category Filter Pills: All Documents vs Offer Letters (OFL/OFC) vs Completion Certificates (COC) */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDocCategoryFilter('all')}
                  className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[12.5px] font-bold transition-all cursor-pointer ${
                    docCategoryFilter === 'all'
                      ? 'bg-[#202642] text-white shadow-sm'
                      : 'border border-[#202642]/12 bg-white/80 text-[#202642]/70 hover:border-[#202642]/30 hover:bg-white hover:text-[#202642]'
                  }`}
                >
                  <FolderOpen size={15} /> All Documents
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-mono-app ${
                      docCategoryFilter === 'all' ? 'bg-white/20 text-white' : 'bg-[#202642]/10 text-[#202642]'
                    }`}
                  >
                    {countAllDocs}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDocCategoryFilter('offer_letter')}
                  className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[12.5px] font-bold transition-all cursor-pointer ${
                    docCategoryFilter === 'offer_letter'
                      ? 'bg-[#19a7b6] text-white shadow-sm ring-2 ring-[#19a7b6]/30'
                      : 'border border-[#19a7b6]/30 bg-white/80 text-[#19a7b6] hover:border-[#19a7b6] hover:bg-[#19a7b6]/10'
                  }`}
                >
                  <BriefcaseBusiness size={15} /> Internship Offer Letters (OFL / OFC)
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-mono-app ${
                      docCategoryFilter === 'offer_letter' ? 'bg-white/25 text-white' : 'bg-[#19a7b6]/15 text-[#19a7b6]'
                    }`}
                  >
                    {countOfferLetters}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDocCategoryFilter('completion_certificate')}
                  className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[12.5px] font-bold transition-all cursor-pointer ${
                    docCategoryFilter === 'completion_certificate'
                      ? 'bg-[#156f50] text-white shadow-sm ring-2 ring-[#156f50]/30'
                      : 'border border-[#156f50]/30 bg-white/80 text-[#156f50] hover:border-[#156f50] hover:bg-[#156f50]/10'
                  }`}
                >
                  <Award size={15} /> Completion Certificates (COC)
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-mono-app ${
                      docCategoryFilter === 'completion_certificate' ? 'bg-white/25 text-white' : 'bg-[#156f50]/15 text-[#156f50]'
                    }`}
                  >
                    {countCompletionCerts}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-[12px] text-[#202642]/60 font-mono-app">
                Showing <strong className="text-[#202642]">{filteredDocs.length}</strong> of {uploadedDocs.length} records
              </div>
            </div>

            {/* Tier 1: Search Bar & Primary Actions */}
            <div className="mb-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#202642]/45 pointer-events-none" />
                <input
                  type="text"
                  value={docSearchTerm}
                  onChange={(e) => setDocSearchTerm(e.target.value)}
                  placeholder="Search by Unique ID (BHS-OFL / BHS-COC), Candidate Name, College, Domain, or File..."
                  className="w-full rounded-xl border border-[#202642]/15 bg-white py-2.5 pl-10 pr-9 text-[13px] shadow-xs outline-none transition-all focus:border-[#19a7b6] focus:ring-2 focus:ring-[#19a7b6]/20 placeholder:text-[#202642]/40"
                />
                {docSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setDocSearchTerm('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#202642]/40 hover:text-[#202642] p-0.5 rounded-md transition-colors"
                    title="Clear search"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={exportDocsToCsv}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#202642]/15 bg-white px-3.5 py-2.5 text-[12px] font-bold text-[#202642] hover:bg-[#202642]/5 transition-all shadow-xs cursor-pointer"
                  title="Export all uploaded records to CSV"
                >
                  <Download size={14} /> Export CSV
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUploadErrorMsg(null);
                    setUploadSuccessMsg(null);
                    setJustCreatedId(null);
                    setShowUploadModal(true);
                  }}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-[#202642] px-4 py-2.5 text-[12px] font-bold text-white shadow-sm hover:bg-[#30385b] transition-all cursor-pointer"
                >
                  <Plus size={15} /> Upload New Document
                </button>
              </div>
            </div>

            {/* Tier 2: Filter Toolbar */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#202642]/10 bg-white/75 p-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 px-2 text-[11.5px] font-bold uppercase tracking-wider text-[#202642]/55">
                  <Filter size={13} className="text-[#19a7b6]" /> Filters:
                </div>

                {/* Document Type Category Dropdown */}
                <div className="flex items-center gap-1.5 rounded-xl border border-[#202642]/12 bg-[#fbfaf6] px-3 py-1.5 text-[12px] font-semibold text-[#202642]">
                  <Tag size={13} className="text-[#202642]/50" />
                  <select
                    value={docCategoryFilter}
                    onChange={(e) => setDocCategoryFilter(e.target.value as any)}
                    className="bg-transparent font-medium text-[#202642] outline-none cursor-pointer text-[12px]"
                  >
                    <option value="all">All Document Types</option>
                    <option value="offer_letter">Offer Letters (OFL/OFC)</option>
                    <option value="completion_certificate">Completion Certificates (COC)</option>
                  </select>
                </div>

                {/* Format Filter */}
                <div className="flex items-center gap-1.5 rounded-xl border border-[#202642]/12 bg-[#fbfaf6] px-3 py-1.5 text-[12px] font-semibold text-[#202642]">
                  <FileType size={13} className="text-[#202642]/50" />
                  <select
                    value={docTypeFilter}
                    onChange={(e) => setDocTypeFilter(e.target.value)}
                    className="bg-transparent font-medium text-[#202642] outline-none cursor-pointer text-[12px]"
                  >
                    <option value="all">All Formats</option>
                    <option value="pdf">PDF (.pdf)</option>
                    <option value="word">Word (.docx, .doc)</option>
                    <option value="excel">Excel (.xlsx, .csv)</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                {/* Domain Filter */}
                <div className="flex items-center gap-1.5 rounded-xl border border-[#202642]/12 bg-[#fbfaf6] px-3 py-1.5 text-[12px] font-semibold text-[#202642]">
                  <Layers size={13} className="text-[#202642]/50" />
                  <select
                    value={docDomainFilter}
                    onChange={(e) => setDocDomainFilter(e.target.value)}
                    className="bg-transparent font-medium text-[#202642] outline-none cursor-pointer text-[12px]"
                  >
                    <option value="all">All Domains ({uploadedDocs.length})</option>
                    <option value="Full Stack Web Development">Web Development</option>
                    <option value="Data and AI">Data & AI</option>
                    <option value="Cloud & DevOps">Cloud & DevOps</option>
                    <option value="Mobile app development">Mobile Apps</option>
                    <option value="UI / UX design">UI / UX Design</option>
                    <option value="Cyber Security">Cyber Security</option>
                    <option value="Digital marketing">Digital Marketing</option>
                  </select>
                </div>

                {/* Duration Filter */}
                <div className="flex items-center gap-1.5 rounded-xl border border-[#202642]/12 bg-[#fbfaf6] px-3 py-1.5 text-[12px] font-semibold text-[#202642]">
                  <Clock size={13} className="text-[#202642]/50" />
                  <select
                    value={docDurationFilter}
                    onChange={(e) => setDocDurationFilter(e.target.value)}
                    className="bg-transparent font-medium text-[#202642] outline-none cursor-pointer text-[12px]"
                  >
                    <option value="all">All Durations</option>
                    <option value="1 Month">1 Month</option>
                    <option value="2 Months">2 Months</option>
                    <option value="3 Months">3 Months</option>
                    <option value="6 Months">6 Months</option>
                  </select>
                </div>

                {/* Date Filter */}
                <div className="flex items-center gap-1.5 rounded-xl border border-[#202642]/12 bg-[#fbfaf6] px-3 py-1.5 text-[12px] font-semibold text-[#202642]">
                  <Calendar size={13} className="text-[#202642]/50" />
                  <select
                    value={docDateFilter}
                    onChange={(e) => setDocDateFilter(e.target.value)}
                    className="bg-transparent font-medium text-[#202642] outline-none cursor-pointer text-[12px]"
                  >
                    <option value="all">All Dates</option>
                    <option value="today">Today</option>
                    <option value="yesterday">Yesterday</option>
                    <option value="7days">Last 7 Days</option>
                    <option value="30days">Last 30 Days</option>
                    <option value="this_month">This Month</option>
                    <option value="custom">Custom Date...</option>
                  </select>
                </div>

                {/* Custom Date Range Picker */}
                {docDateFilter === 'custom' && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-[#19a7b6]/30 bg-[#19a7b6]/5 px-2.5 py-1 text-[11.5px]">
                    <span className="font-bold text-[#158995]">From:</span>
                    <input
                      type="date"
                      value={docDateFrom}
                      onChange={(e) => setDocDateFrom(e.target.value)}
                      className="rounded-lg border border-[#202642]/12 bg-white px-2 py-0.5 text-[11px] outline-none focus:border-[#19a7b6]"
                    />
                    <span className="font-bold text-[#158995]">To:</span>
                    <input
                      type="date"
                      value={docDateTo}
                      onChange={(e) => setDocDateTo(e.target.value)}
                      className="rounded-lg border border-[#202642]/12 bg-white px-2 py-0.5 text-[11px] outline-none focus:border-[#19a7b6]"
                    />
                  </div>
                )}
              </div>

              {/* Reset Filters Button */}
              {(docCategoryFilter !== 'all' || docTypeFilter !== 'all' || docDomainFilter !== 'all' || docDurationFilter !== 'all' || docDateFilter !== 'all' || docSearchTerm.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setDocSearchTerm('');
                    setDocCategoryFilter('all');
                    setDocTypeFilter('all');
                    setDocDomainFilter('all');
                    setDocDurationFilter('all');
                    setDocDateFilter('all');
                    setDocDateFrom('');
                    setDocDateTo('');
                  }}
                  className="focus-ring inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-[12px] font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                  title="Reset all document filters"
                >
                  <RefreshCw size={12} /> Reset
                </button>
              )}
            </div>

            {/* Documents Table */}
            {filteredDocs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#202642]/20 bg-white/50 p-12 text-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#19a7b6]/10 text-[#19a7b6] mb-4">
                  <FileSpreadsheet size={32} />
                </div>
                <h3 className="font-display text-lg font-bold text-[#202642]">
                  {uploadedDocs.length === 0
                    ? 'No Documents Uploaded Yet'
                    : `No ${
                        docCategoryFilter === 'offer_letter'
                          ? 'Offer Letters (OFL/OFC)'
                          : docCategoryFilter === 'completion_certificate'
                          ? 'Completion Certificates (COC)'
                          : 'Documents'
                      } Match Your Search`}
                </h3>
                <p className="mt-1 max-w-[440px] text-[13px] text-[#202642]/65">
                  {uploadedDocs.length === 0
                    ? 'Upload PDF, Word, or Excel candidate documents (≤ 5MB). Each file receives an automatically generated BHS Unique ID.'
                    : 'Try clearing the search query or switching the category filter above.'}
                </p>
                {uploadedDocs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDocSearchTerm('');
                      setDocCategoryFilter('all');
                      setDocTypeFilter('all');
                      setDocDomainFilter('all');
                    }}
                    className="focus-ring mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#202642]/15 bg-white px-4 py-2 text-[12px] font-bold text-[#202642] hover:bg-[#202642]/5 transition-colors cursor-pointer"
                  >
                    <RefreshCw size={12} /> Show All Documents ({uploadedDocs.length})
                  </button>
                )}
                {uploadedDocs.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadErrorMsg(null);
                      setUploadSuccessMsg(null);
                      setJustCreatedId(null);
                      setShowUploadModal(true);
                    }}
                    className="focus-ring mt-5 inline-flex items-center gap-2 rounded-xl bg-[#19a7b6] px-5 py-2.5 text-[13px] font-bold text-white shadow-sm hover:bg-[#158995]"
                  >
                    <UploadCloud size={16} /> Upload First Document
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#202642]/10 bg-white/80 shadow-sm backdrop-blur-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12.5px]">
                    <thead className="border-b border-[#202642]/10 bg-[#fbfaf6] font-mono-app text-[11px] uppercase tracking-wider text-[#202642]/60">
                      <tr>
                        <th className="px-4 py-3.5">Unique ID (BHS)</th>
                        <th className="px-4 py-3.5">Candidate / Student</th>
                        <th className="px-4 py-3.5">College & Education</th>
                        <th className="px-4 py-3.5">Domain & Duration</th>
                        <th className="px-4 py-3.5">Uploaded File</th>
                        <th className="px-4 py-3.5">Date & Admin</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202642]/8">
                      {filteredDocs.map((doc) => {
                        const isPdf =
                          doc.file_type?.toLowerCase() === 'pdf' ||
                          doc.file_name?.toLowerCase().endsWith('.pdf');
                        const isImage =
                          ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(doc.file_type?.toLowerCase()) ||
                          /\.(png|jpe?g|webp|svg|gif)$/i.test(doc.file_name || '');
                        const isExcel =
                          ['xls', 'xlsx', 'csv'].includes(doc.file_type?.toLowerCase()) ||
                          /\.(xlsx?|csv)$/i.test(doc.file_name || '');
                        const isWord =
                          ['doc', 'docx'].includes(doc.file_type?.toLowerCase()) ||
                          /\.(docx?)$/i.test(doc.file_name || '');
                        const canPreview = isPdf || isImage;

                        return (
                          <tr key={doc.unique_id} className="transition-colors hover:bg-[#202642]/[0.02]">
                            {/* Unique ID with Copy & Document Type Badge */}
                            <td className="px-4 py-3.5">
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-1.5">
                                  <span className={`inline-flex items-center font-mono-app text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                    doc.unique_id.includes('OFL') || doc.document_type?.includes('Offer')
                                      ? 'text-[#19a7b6] bg-[#19a7b6]/10'
                                      : 'text-[#156f50] bg-[#156f50]/10'
                                  }`}>
                                    {doc.unique_id}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyDocId(doc.unique_id)}
                                    className="focus-ring grid h-6 w-6 place-items-center rounded-md text-[#202642]/40 hover:bg-[#202642]/10 hover:text-[#202642]"
                                    title="Copy Unique BHS ID"
                                  >
                                    {copiedDocId === doc.unique_id ? (
                                      <Check size={12} className="text-emerald-600" />
                                    ) : (
                                      <Copy size={12} />
                                    )}
                                  </button>
                                </div>
                                <span className={`inline-block text-[9.5px] font-bold uppercase tracking-wider ${
                                  doc.unique_id.includes('OFL') || doc.document_type?.includes('Offer')
                                    ? 'text-[#19a7b6]'
                                    : 'text-[#156f50]'
                                }`}>
                                  {doc.unique_id.includes('OFL') || doc.document_type?.includes('Offer')
                                    ? 'Internship Offer Letter'
                                    : 'Completion Certificate'}
                                </span>
                              </div>
                            </td>

                            {/* Candidate Info */}
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-[#202642]">{doc.full_name}</div>
                              <div className="flex flex-col text-[11px] text-[#202642]/60 mt-0.5">
                                {doc.email && <span>{doc.email}</span>}
                                {doc.phone && <span>{doc.phone}</span>}
                              </div>
                            </td>

                            {/* College & Education */}
                            <td className="px-4 py-3.5">
                              <div className="font-medium text-[#202642]">{doc.college}</div>
                              <div className="text-[11px] text-[#202642]/55">
                                {[doc.degree, doc.branch, doc.year_semester].filter(Boolean).join(' • ') || '—'}
                              </div>
                            </td>

                            {/* Domain & Duration */}
                            <td className="px-4 py-3.5">
                              <span className="inline-block rounded-md bg-[#202642]/5 px-2 py-0.5 text-[11.5px] font-medium text-[#202642]">
                                {doc.domain || 'Internship Track'}
                              </span>
                              {doc.duration && (
                                <span className="mt-1 block text-[11px] text-[#202642]/55">
                                  {doc.duration}
                                </span>
                              )}
                            </td>

                            {/* Uploaded File Badge & Size */}
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white font-bold text-[10px] uppercase ${
                                    isPdf
                                      ? 'bg-rose-500'
                                      : isExcel
                                      ? 'bg-emerald-600'
                                      : isWord
                                      ? 'bg-blue-600'
                                      : 'bg-[#202642]'
                                  }`}
                                >
                                  {doc.file_type?.slice(0, 3) || 'DOC'}
                                </span>
                                <div className="max-w-[150px] truncate" title={doc.file_name}>
                                  <div className="truncate font-medium text-[#202642] text-[12px]">
                                    {doc.file_name}
                                  </div>
                                  <span className="text-[10.5px] text-[#202642]/50">
                                    {(doc.file_size / 1024).toFixed(1)} KB (≤ 5MB)
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Date & Admin */}
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <div className="text-[11.5px] text-[#202642]/80">
                                {formatDateTime(doc.created_at)}
                              </div>
                              <div className="text-[10.5px] text-[#202642]/50">
                                By {doc.uploaded_by || 'Admin'}
                              </div>
                            </td>

                            {/* Actions */}
                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <a
                                  href={`/verify?id=${doc.unique_id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="focus-ring inline-flex items-center gap-1 rounded-lg border border-[#19a7b6]/30 bg-[#19a7b6]/10 px-2.5 py-1 text-[11px] font-bold text-[#19a7b6] hover:bg-[#19a7b6]/20 shadow-xs transition-colors cursor-pointer"
                                  title="Verify Live on Website"
                                >
                                  <ShieldCheck size={12} /> Verify
                                </a>
                                {canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => handleViewDoc(doc)}
                                    className="focus-ring inline-flex items-center gap-1 rounded-lg border border-[#202642]/15 bg-white px-2.5 py-1 text-[11px] font-bold text-[#202642] hover:bg-[#202642]/5 shadow-xs transition-colors cursor-pointer"
                                    title="Preview in browser"
                                  >
                                    <Eye size={12} className="text-[#19a7b6]" /> View
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDownloadDoc(doc)}
                                  className="focus-ring inline-flex items-center gap-1 rounded-lg bg-[#202642] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#30385b] shadow-xs transition-colors cursor-pointer"
                                  title="Download original file"
                                >
                                  <Download size={12} /> Download
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDoc(doc)}
                                  className="focus-ring grid h-6 w-6 place-items-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                                  title="Delete document record"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between border-t border-[#202642]/10 bg-[#fbfaf6] px-5 py-3 text-[11.5px] text-[#202642]/60 font-mono-app">
                  <span>Showing {filteredDocs.length} of {uploadedDocs.length} records</span>
                  <span>Max file upload limit: 5MB • IDs formatted as BHSyeardatetime</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: CLIENT INQUIRIES & CONTACT NOTES */}
        {tab === 'inquiries' && (
          <div>
            {/* Database Table Notice / Setup Banner */}
            {supabaseInquiriesTableLive === false && (
              <div className="mb-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-amber-900 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500 text-white">
                    <Database size={18} />
                  </div>
                  <div>
                    <h4 className="font-display text-[14px] font-bold text-amber-950">
                      Table <code className="rounded bg-amber-200/80 px-1.5 py-0.5 text-[12px] font-bold text-amber-900">client_inquiries</code> not yet created in Supabase
                    </h4>
                    <p className="text-[12px] text-amber-800/90 mt-0.5">
                      Client inquiries are safely stored in browser storage. Copy the SQL script below and run it in Supabase to sync them directly to your cloud PostgreSQL database.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(SUPABASE_CLIENT_INQUIRIES_SQL);
                      setCopiedInquirySql(true);
                      setTimeout(() => setCopiedInquirySql(false), 3000);
                    }}
                    className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-[12px] font-bold text-white shadow-xs hover:bg-amber-700 transition-colors cursor-pointer"
                  >
                    {copiedInquirySql ? <Check size={14} /> : <Copy size={14} />}
                    {copiedInquirySql ? 'SQL Copied!' : 'Copy SQL for client_inquiries Table'}
                  </button>
                  <a
                    href="https://supabase.com/dashboard/project/xvkxieibogajqfkiqfnz/sql/new"
                    target="_blank"
                    rel="noreferrer"
                    className="focus-ring inline-flex items-center gap-1 rounded-xl border border-amber-400 bg-white px-3 py-2 text-[12px] font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
                  >
                    Open Supabase SQL Editor <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            )}

            {/* Action Feedback Banner */}
            {inquiryActionMsg && (
              <div
                className={`mb-6 flex items-center justify-between rounded-2xl p-4 transition-all ${
                  inquiryActionMsg.type === 'success'
                    ? 'border border-emerald-200 bg-emerald-50/90 text-emerald-800'
                    : 'border border-red-200 bg-red-50/90 text-red-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={18} className={inquiryActionMsg.type === 'success' ? 'text-emerald-600' : 'text-red-600'} />
                  <span className="text-[13px] font-semibold">{inquiryActionMsg.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setInquiryActionMsg(null)}
                  className="rounded-lg p-1 text-[#202642]/40 hover:text-[#202642] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* KPI Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
              <div className="rounded-2xl border border-[#202642]/10 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono-app text-[11px] font-bold uppercase tracking-wider text-[#202642]/50">
                    Total Inquiries
                  </span>
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#202642]/5 text-[#202642]">
                    <Mail size={16} />
                  </div>
                </div>
                <div className="mt-3 font-display text-3xl font-bold text-[#202642]">
                  {inquiriesList.length}
                </div>
                <p className="mt-1 text-[11.5px] text-[#202642]/50">Client notes received from website</p>
              </div>

              <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono-app text-[11px] font-bold uppercase tracking-wider text-sky-700">
                    New / Unread
                  </span>
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-500 text-white shadow-xs">
                    <AlertCircle size={16} />
                  </div>
                </div>
                <div className="mt-3 font-display text-3xl font-bold text-sky-900">
                  {inquiriesList.filter((i) => i.status === 'new').length}
                </div>
                <p className="mt-1 text-[11.5px] text-sky-700/75">Require review & follow-up</p>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono-app text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Contacted / In Progress
                  </span>
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-white shadow-xs">
                    <PhoneCall size={16} />
                  </div>
                </div>
                <div className="mt-3 font-display text-3xl font-bold text-emerald-900">
                  {inquiriesList.filter((i) => i.status === 'contacted').length}
                </div>
                <p className="mt-1 text-[11.5px] text-emerald-700/75">Follow-up initiated with client</p>
              </div>

              <div className="rounded-2xl border border-[#202642]/10 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono-app text-[11px] font-bold uppercase tracking-wider text-[#202642]/50">
                    Resolved / Completed
                  </span>
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-purple-50 text-purple-700">
                    <CheckCircle2 size={16} />
                  </div>
                </div>
                <div className="mt-3 font-display text-3xl font-bold text-[#202642]">
                  {inquiriesList.filter((i) => i.status === 'resolved').length}
                </div>
                <p className="mt-1 text-[11.5px] text-[#202642]/50">Closed inquiries & proposals</p>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-[#202642]/10 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                {/* Search */}
                <div className="relative flex-1 min-w-[240px]">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#202642]/35" />
                  <input
                    type="text"
                    value={inquirySearchTerm}
                    onChange={(e) => setInquirySearchTerm(e.target.value)}
                    placeholder="Search by name, email, phone, or message content..."
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] py-2.5 pl-10 pr-8 text-[13px] text-[#202642] placeholder:text-[#202642]/35 outline-none focus:border-[#19a7b6] transition-colors"
                  />
                  {inquirySearchTerm && (
                    <button
                      type="button"
                      onClick={() => setInquirySearchTerm('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#202642]/40 hover:text-[#202642]"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Status Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'new', 'contacted', 'resolved'] as const).map((statusKey) => {
                    const count =
                      statusKey === 'all'
                        ? inquiriesList.length
                        : inquiriesList.filter((i) => i.status === statusKey).length;
                    const labels: Record<string, string> = {
                      all: 'All',
                      new: 'New',
                      contacted: 'Contacted',
                      resolved: 'Resolved',
                    };
                    return (
                      <button
                        key={statusKey}
                        type="button"
                        onClick={() => setInquiryStatusFilter(statusKey)}
                        className={`focus-ring rounded-xl px-3 py-1.5 text-[12px] font-bold transition-all cursor-pointer ${
                          inquiryStatusFilter === statusKey
                            ? 'bg-[#202642] text-white shadow-xs'
                            : 'border border-[#202642]/10 bg-white text-[#202642]/70 hover:bg-[#202642]/5'
                        }`}
                      >
                        {labels[statusKey]} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleExportInquiriesCSV}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#202642]/15 bg-white px-3.5 py-2 text-[12px] font-bold text-[#202642] hover:bg-[#202642]/5 shadow-xs transition-colors cursor-pointer"
                  title="Download all client inquiries as CSV/Excel"
                >
                  <Download size={14} className="text-[#19a7b6]" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => loadData()}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#202642]/15 bg-white px-3.5 py-2 text-[12px] font-bold text-[#202642] hover:bg-[#202642]/5 shadow-xs transition-colors cursor-pointer"
                  title="Refresh Inquiries"
                >
                  <RefreshCw size={13} className="text-[#202642]/60" />
                </button>
              </div>
            </div>

            {/* Inquiries Data Table */}
            {filteredInquiries.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#202642]/20 bg-white/50 py-16 text-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#202642]/5 text-[#202642]/50 mb-3 shadow-xs">
                  <Mail size={28} />
                </div>
                <h3 className="font-display text-base font-bold text-[#202642]">
                  {inquiriesList.length === 0 ? 'No Client Inquiries Yet' : 'No Matching Inquiries Found'}
                </h3>
                <p className="mt-1 max-w-sm text-[13px] text-[#202642]/50">
                  {inquiriesList.length === 0
                    ? 'When clients submit the "Your starting point" form on the website, their message and phone number will appear here.'
                    : 'Try changing your search term or status filter to find inquiries.'}
                </p>
                {inquirySearchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setInquirySearchTerm('');
                      setInquiryStatusFilter('all');
                    }}
                    className="focus-ring mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#202642] px-4 py-2 text-[12px] font-bold text-white shadow-xs cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-hidden rounded-3xl border border-[#202642]/10 bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#202642]/10 bg-[#fbfaf6] text-[11px] font-bold uppercase tracking-wider text-[#202642]/50">
                        <th className="px-5 py-3.5">Client & Date</th>
                        <th className="px-5 py-3.5">Contact Details</th>
                        <th className="px-5 py-3.5">Inquiry / Challenge</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#202642]/5">
                      {filteredInquiries.map((inquiry) => {
                        const cleanPhone = inquiry.phone.replace(/[^0-9]/g, '');
                        return (
                          <tr
                            key={inquiry.id}
                            className="transition-colors hover:bg-[#fbfaf6]/70 group"
                          >
                            {/* Client & Date */}
                            <td className="px-5 py-4 align-top">
                              <div className="flex items-center gap-2">
                                <span className="font-display font-bold text-[#202642] text-[14px]">
                                  {inquiry.name}
                                </span>
                                {inquiry.status === 'new' && (
                                  <span className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-sky-800">
                                    NEW
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex items-center gap-1.5 font-mono-app text-[11px] text-[#202642]/45">
                                <Clock size={11} />
                                {formatDateTime(inquiry.created_at)}
                              </div>
                            </td>

                            {/* Contact Details */}
                            <td className="px-5 py-4 align-top">
                              <div className="flex flex-col gap-1.5">
                                {/* Email */}
                                <div className="flex items-center gap-1.5">
                                  <Mail size={13} className="text-[#19a7b6] shrink-0" />
                                  <a
                                    href={`mailto:${inquiry.email}?subject=Regarding your inquiry at Bevarah Solutions`}
                                    className="font-mono-app text-[12px] text-[#202642] hover:text-[#19a7b6] hover:underline"
                                    title="Click to send email"
                                  >
                                    {inquiry.email}
                                  </a>
                                </div>
                                {/* Phone Number */}
                                <div className="flex items-center gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <Phone size={13} className="text-emerald-600 shrink-0" />
                                    <a
                                      href={`tel:${inquiry.phone}`}
                                      className="font-mono-app text-[12px] font-bold text-[#202642] hover:text-emerald-700"
                                      title="Click to call"
                                    >
                                      {inquiry.phone}
                                    </a>
                                  </div>
                                  {cleanPhone && (
                                    <a
                                      href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Hello ${inquiry.name}, thank you for contacting Bevarah Solutions.`)}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                                      title="Open WhatsApp chat"
                                    >
                                      WhatsApp
                                    </a>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Message / Challenge */}
                            <td className="px-5 py-4 align-top max-w-[340px]">
                              <p
                                onClick={() => {
                                  setSelectedInquiryDetail(inquiry);
                                  setInquiryNotesInput(inquiry.notes || '');
                                }}
                                className="line-clamp-2 cursor-pointer text-[12.5px] leading-relaxed text-[#202642]/80 hover:text-[#19a7b6] transition-colors"
                                title="Click to view full message and follow-up notes"
                              >
                                {inquiry.message}
                              </p>
                              {inquiry.notes && (
                                <div className="mt-1.5 flex items-center gap-1 font-mono-app text-[10.5px] text-[#19a7b6]">
                                  <FileText size={10} />
                                  <span className="truncate max-w-[260px]">Note: {inquiry.notes}</span>
                                </div>
                              )}
                            </td>

                            {/* Status Selector */}
                            <td className="px-5 py-4 align-top">
                              <select
                                value={inquiry.status}
                                onChange={(e) =>
                                  handleUpdateInquiryStatus(
                                    inquiry.id,
                                    e.target.value as any
                                  )
                                }
                                className={`focus-ring rounded-xl border px-2.5 py-1.5 font-mono-app text-[11px] font-bold outline-none transition-colors cursor-pointer ${
                                  inquiry.status === 'new'
                                    ? 'border-sky-300 bg-sky-50 text-sky-800'
                                    : inquiry.status === 'contacted'
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    : 'border-purple-200 bg-purple-50 text-purple-800'
                                }`}
                              >
                                <option value="new">New / Unread</option>
                                <option value="contacted">Contacted</option>
                                <option value="resolved">Resolved</option>
                              </select>
                            </td>

                            {/* Actions */}
                            <td className="px-5 py-4 align-top text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedInquiryDetail(inquiry);
                                    setInquiryNotesInput(inquiry.notes || '');
                                  }}
                                  className="focus-ring grid h-8 w-8 place-items-center rounded-xl text-[#202642]/60 hover:bg-[#202642]/5 hover:text-[#202642] transition-colors cursor-pointer"
                                  title="View full inquiry details"
                                >
                                  <Eye size={14} />
                                </button>
                                <a
                                  href={`mailto:${inquiry.email}?subject=Re: Your Inquiry with Bevarah Solutions&body=Dear ${inquiry.name},%0D%0A%0D%0AThank you for reaching out to Bevarah Solutions regarding: "${inquiry.message.slice(0, 80)}..."`}
                                  className="focus-ring grid h-8 w-8 place-items-center rounded-xl text-[#19a7b6] hover:bg-[#19a7b6]/10 transition-colors"
                                  title="Send Email Reply"
                                >
                                  <Mail size={14} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteInquiry(inquiry)}
                                  className="focus-ring grid h-8 w-8 place-items-center rounded-xl text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                  title="Delete & Move to Recycle Bin"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 7: RECYCLE BIN */}
        {tab === 'recycle_bin' && (
          <div>
            {/* Action Feedback Banner */}
            {recycleActionMsg && (
              <div
                className={`mb-6 flex items-center justify-between rounded-2xl p-4 transition-all ${
                  recycleActionMsg.type === 'success'
                    ? 'border border-emerald-200 bg-emerald-50/90 text-emerald-800'
                    : 'border border-red-200 bg-red-50/90 text-red-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={18} className={recycleActionMsg.type === 'success' ? 'text-emerald-600' : 'text-red-600'} />
                  <span className="text-[13px] font-semibold">{recycleActionMsg.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRecycleActionMsg(null)}
                  className="rounded-lg p-1 text-[#202642]/40 hover:text-[#202642]"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Recycle Bin Top Bar: Search, Category Filter & Empty Button */}
            <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-[#202642]/10 bg-white/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#202642]/40" />
                <input
                  type="text"
                  placeholder="Search deleted applications, documents, internships, users..."
                  value={recycleSearchTerm}
                  onChange={(e) => setRecycleSearchTerm(e.target.value)}
                  className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-white py-2.5 pl-10 pr-4 text-[13px] text-[#202642] placeholder-[#202642]/40"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Type Filter Pills */}
                {(['all', 'application', 'document', 'internship', 'user', 'inquiry'] as const).map((type) => {
                  const count =
                    type === 'all'
                      ? recycleBinList.length
                      : recycleBinList.filter((item) => item.item_type === type).length;
                  const labelMap: Record<string, string> = {
                    all: 'All',
                    application: 'Applications',
                    document: 'Documents',
                    internship: 'Internships',
                    user: 'Admin Users',
                    inquiry: 'Inquiries',
                  };

                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setRecycleTypeFilter(type)}
                      className={`focus-ring rounded-xl px-3 py-1.5 text-[12px] font-bold transition-all ${
                        recycleTypeFilter === type
                          ? 'bg-[#202642] text-white shadow-xs'
                          : 'border border-[#202642]/10 bg-white text-[#202642]/70 hover:bg-[#202642]/5'
                      }`}
                    >
                      {labelMap[type]} ({count})
                    </button>
                  );
                })}

                {/* Empty Recycle Bin Button */}
                {recycleBinList.length > 0 && (
                  <button
                    type="button"
                    onClick={handleEmptyRecycleBin}
                    className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-1.5 text-[12px] font-bold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                    title="Permanently remove all items in the Recycle Bin"
                  >
                    <Trash2 size={13} /> Empty Recycle Bin
                  </button>
                )}
              </div>
            </div>

            {/* Recycle Bin Items List */}
            {filteredRecycleBin.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#202642]/20 bg-white/50 py-16 text-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 mb-3 shadow-xs">
                  <RotateCcw size={28} />
                </div>
                <h3 className="font-display text-base font-bold text-[#202642]">
                  {recycleBinList.length === 0
                    ? 'Recycle Bin is Empty'
                    : 'No deleted items match the selected filter'}
                </h3>
                <p className="mt-1 max-w-sm text-[12.5px] text-[#202642]/60">
                  {recycleBinList.length === 0
                    ? 'When you delete candidate applications, uploaded documents, internships, or admin accounts, they are safely archived here before permanent removal.'
                    : 'Try changing your search term or select "All" to view all archived items.'}
                </p>
              </div>
            ) : (
              <div className="grid gap-3">
                {filteredRecycleBin.map((item) => {
                  const typeStyles: Record<string, { label: string; badge: string; icon: any }> = {
                    application: {
                      label: 'Application',
                      badge: 'bg-blue-50 text-blue-700 border-blue-200',
                      icon: Users,
                    },
                    document: {
                      label: 'Document / Excel',
                      badge: 'bg-teal-50 text-teal-700 border-teal-200',
                      icon: FileSpreadsheet,
                    },
                    internship: {
                      label: 'Internship Track',
                      badge: 'bg-purple-50 text-purple-700 border-purple-200',
                      icon: BriefcaseBusiness,
                    },
                    user: {
                      label: 'Admin Account',
                      badge: 'bg-amber-50 text-amber-800 border-amber-200',
                      icon: ShieldAlert,
                    },
                  };

                  const currentStyle = typeStyles[item.item_type] || {
                    label: item.item_type,
                    badge: 'bg-gray-50 text-gray-700 border-gray-200',
                    icon: Archive,
                  };
                  const IconComp = currentStyle.icon;

                  return (
                    <div
                      key={item.id}
                      className="group flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#202642]/10 bg-white/80 p-4.5 shadow-xs hover:border-[#202642]/20 hover:shadow-md transition-all sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#202642]/5 text-[#202642]">
                          <IconComp size={18} />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-display text-[14.5px] font-bold text-[#202642]">
                              {item.title}
                            </h4>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${currentStyle.badge}`}
                            >
                              {currentStyle.label}
                            </span>
                            <span className="font-mono-app text-[11px] text-[#202642]/45">
                              ID: {item.original_id}
                            </span>
                          </div>

                          {item.subtitle && (
                            <p className="mt-1 text-[12.5px] text-[#202642]/65">
                              {item.subtitle}
                            </p>
                          )}

                          <div className="mt-2 flex flex-wrap items-center gap-3 text-[11.5px] text-[#202642]/50">
                            <span className="inline-flex items-center gap-1">
                              <History size={12} />
                              Deleted: {new Date(item.deleted_at).toLocaleString()}
                            </span>
                            <span>•</span>
                            <span>Deleted By: {item.deleted_by || 'Admin'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                        {/* Restore Button */}
                        <button
                          type="button"
                          onClick={() => handleRestoreItem(item)}
                          className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-[12.5px] font-bold text-emerald-800 hover:bg-emerald-100 active:scale-[0.98] transition-all cursor-pointer shadow-xs"
                          title="Restore item back to active database & storage"
                        >
                          <RotateCcw size={14} /> Restore
                        </button>

                        {/* Permanent Delete Button */}
                        <button
                          type="button"
                          onClick={() => handlePermanentDeleteItem(item)}
                          className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-[12.5px] font-bold text-red-600 hover:bg-red-50 active:scale-[0.98] transition-all cursor-pointer"
                          title="Permanently remove from Recycle Bin"
                        >
                          <Trash2 size={14} /> Delete Permanently
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* EDIT USER MODAL (Change Password, Status, Role, Name) */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202642]/75 p-4 backdrop-blur-md">
          <div className="flex w-full max-w-[500px] flex-col overflow-hidden rounded-[2rem] border border-white/20 bg-white shadow-[0_30px_90px_rgba(0,0,0,.35)]">
            <div className="flex items-center justify-between border-b border-[#202642]/10 bg-[#fbfaf6] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#202642] text-white">
                  <Edit size={16} className="text-[#85e7e5]" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#202642]">
                    Edit Account: @{editingUser.username}
                  </h3>
                  <p className="text-[11.5px] text-[#202642]/60">
                    Update password and active/inactive status in Supabase database
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="focus-ring grid h-8 w-8 place-items-center rounded-full border border-[#202642]/15 text-[#202642]"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="p-6 space-y-4">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Change Password
                </label>
                <input
                  type="text"
                  required
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white font-mono-app"
                />
                <p className="mt-1 text-[11px] text-[#202642]/50">
                  Updating this password will immediately apply to Supabase and browser session.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Account Status
                  </label>
                  <select
                    value={editStatus}
                    disabled={editingUser.username === 'admin'}
                    onChange={(e) => setEditStatus(e.target.value as any)}
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  >
                    <option value="active">Active (Can Login)</option>
                    <option value="suspended">Suspended / Inactive (Login Blocked)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Role
                  </label>
                  <select
                    value={editRole}
                    disabled={editingUser.username === 'admin'}
                    onChange={(e) => setEditRole(e.target.value as any)}
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  >
                    <option value="admin">Staff Administrator</option>
                    <option value="super_admin">Super Administrator</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="focus-ring rounded-xl border border-[#202642]/15 px-4 py-2.5 text-[12.5px] font-bold text-[#202642] hover:bg-[#202642]/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUserEdit}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-[#202642] px-5 py-2.5 text-[12.5px] font-bold text-white shadow-sm hover:bg-[#30385b] disabled:opacity-60 transition-all"
                >
                  <CheckCircle2 size={15} className="text-[#85e7e5]" />
                  {savingUserEdit ? 'Saving Changes...' : 'Save & Update in DB'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD NEW USER MODAL */}
      {showAddUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202642]/75 p-4 backdrop-blur-md">
          <div className="flex w-full max-w-[500px] flex-col overflow-hidden rounded-[2rem] border border-white/20 bg-white shadow-[0_30px_90px_rgba(0,0,0,.35)]">
            <div className="flex items-center justify-between border-b border-[#202642]/10 bg-[#fbfaf6] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#202642] text-white">
                  <UserPlus size={16} className="text-[#85e7e5]" />
                </div>
                <h3 className="font-display text-base font-bold text-[#202642]">
                  Create New Administrator
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="focus-ring grid h-8 w-8 place-items-center rounded-full border border-[#202642]/15 text-[#202642]"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="e.g. Ramesh Chandra"
                  className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="e.g. ramesh"
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Password
                  </label>
                  <input
                    type="text"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="e.g. secretPass@2025"
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Official Email
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g. ramesh@bevarahsolutions.com"
                  className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Role
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                >
                  <option value="admin">Staff Administrator (Standard Access)</option>
                  <option value="super_admin">Super Administrator (Full System Control)</option>
                </select>
              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  disabled={addingUser}
                  className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-[#202642] py-3 text-[13px] font-bold text-white shadow-sm hover:bg-[#30385b] disabled:opacity-60 transition-all"
                >
                  <CheckCircle2 size={16} className="text-[#85e7e5]" />
                  {addingUser ? 'Creating User...' : 'Create & Authorize User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIRECT IN-BROWSER FILE / PDF VIEWER MODAL */}
      {viewingPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202642]/75 p-4 backdrop-blur-md">
          <div className="flex h-[92vh] w-full max-w-[1000px] flex-col overflow-hidden rounded-[2rem] border border-white/20 bg-white shadow-[0_30px_90px_rgba(0,0,0,.35)]">
            {/* Modal Top Bar */}
            <div className="flex items-center justify-between border-b border-[#202642]/10 bg-[#fbfaf6] px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#202642] text-white">
                  <FileText size={20} />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#202642]">
                    {viewingPdf.candidate ? `${viewingPdf.candidate} — ` : ''}
                    {viewingPdf.name}
                  </h3>
                  <p className="font-mono-app text-[11px] text-[#202642]/60">
                    Uploaded on {viewingPdf.dateFormatted}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {viewingPdf.url && viewingPdf.url !== '#' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (viewingPdf.url && viewingPdf.url !== '#') {
                        window.open(viewingPdf.url, '_blank');
                      }
                    }}
                    className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#202642]/15 bg-white px-3 py-1.5 text-[12px] font-bold text-[#202642] hover:bg-[#202642]/5 cursor-pointer"
                  >
                    <ExternalLink size={13} /> Open in New Tab
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    downloadFileDirectly(
                      viewingPdf.dataUrl,
                      viewingPdf.fallbackPath || viewingPdf.url,
                      viewingPdf.name,
                      'resumes'
                    )
                  }
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-[#202642] px-3.5 py-1.5 text-[12px] font-bold text-white hover:bg-[#30385b] cursor-pointer"
                >
                  <Download size={13} /> Download
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (viewingPdf?.cleanup) viewingPdf.cleanup();
                    setViewingPdf(null);
                  }}
                  className="focus-ring grid h-9 w-9 place-items-center rounded-full border border-[#202642]/15 text-[#202642] hover:bg-[#202642]/10 cursor-pointer"
                  aria-label="Close viewer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Embedded Viewer Frame */}
            <div className="relative flex-1 overflow-hidden bg-[#525659] p-2">
              {/\.(png|jpe?g|webp|svg|gif)$/i.test(viewingPdf.name || '') ||
              ['png', 'jpg', 'jpeg', 'webp', 'svg', 'gif'].includes(
                viewingPdf.fileType?.toLowerCase() || ''
              ) ? (
                <div className="flex h-full w-full items-center justify-center overflow-auto bg-[#1a1c23] p-4">
                  <img
                    src={viewingPdf.url}
                    alt={viewingPdf.name}
                    className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
                  />
                </div>
              ) : viewingPdf.url && viewingPdf.url !== '#' ? (
                <iframe
                  src={viewingPdf.url}
                  title={viewingPdf.name}
                  className="h-full w-full rounded-lg border-0 bg-white"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-white p-8 text-center">
                  <AlertCircle size={36} className="text-amber-500" />
                  <p className="font-semibold text-[#202642]">Preview not directly embeddable</p>
                  <p className="text-[12px] text-[#202642]/60">
                    Click the Download button above to save and view this document on your device.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SQL Script Viewer Modal */}
      {showSqlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202642]/75 p-4 backdrop-blur-md">
          <div className="flex max-h-[90vh] w-full max-w-[800px] flex-col overflow-hidden rounded-[2rem] border border-white/20 bg-white shadow-[0_30px_90px_rgba(0,0,0,.35)]">
            <div className="flex items-center justify-between border-b border-[#202642]/10 bg-[#fbfaf6] px-6 py-4">
              <div>
                <h3 className="font-display text-lg font-bold">Supabase PostgreSQL Setup Script</h3>
                <p className="text-[12px] text-[#202642]/60">
                  Run this once in your Supabase SQL Editor to create the tables and storage policies.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSqlModal(false)}
                className="focus-ring grid h-8 w-8 place-items-center rounded-full border border-[#202642]/15 text-[#202642]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 font-mono-app text-[12px]">
              <pre className="overflow-x-auto rounded-xl bg-[#202642] p-4 text-[#85e7e5]">
                {`-- Run in Supabase SQL Editor:
-- 1. Certificates Table
CREATE TABLE IF NOT EXISTS certificates (
  id SERIAL PRIMARY KEY,
  certificate_id TEXT NOT NULL UNIQUE,
  recipient_name TEXT NOT NULL,
  email TEXT,
  program TEXT NOT NULL,
  domain TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Internship & Project Certification',
  issue_date TEXT NOT NULL,
  duration TEXT NOT NULL,
  grade TEXT NOT NULL,
  institution TEXT NOT NULL,
  skills TEXT NOT NULL,
  verification_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Internship Applications Table
CREATE TABLE IF NOT EXISTS internship_applications (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  college TEXT NOT NULL,
  degree TEXT NOT NULL,
  branch TEXT NOT NULL,
  year_semester TEXT NOT NULL,
  domain TEXT NOT NULL,
  duration TEXT NOT NULL,
  profile_link TEXT,
  resume_object_path TEXT NOT NULL,
  resume_name TEXT NOT NULL,
  resume_content_type TEXT NOT NULL,
  resume_size INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Uploaded Documents Table (PDF, Word, Excel <= 5MB with Unique BHS IDs)
CREATE TABLE IF NOT EXISTS uploaded_documents (
  id SERIAL PRIMARY KEY,
  unique_id TEXT NOT NULL UNIQUE, -- Format: BHSyeardatetime (e.g., BHS20260916105306)
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER NOT NULL, -- in bytes (<= 5242880)
  file_url TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  college TEXT NOT NULL,
  degree TEXT,
  branch TEXT,
  year_semester TEXT,
  domain TEXT,
  duration TEXT,
  notes TEXT,
  uploaded_by TEXT DEFAULT 'Admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_documents_unique_id ON uploaded_documents (unique_id);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE internship_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploaded_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read for certificates" ON certificates FOR SELECT USING (true);
CREATE POLICY "Allow public insert for internship applications" ON internship_applications FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public read for internship applications" ON internship_applications FOR SELECT USING (true);
CREATE POLICY "Allow public read for uploaded documents" ON uploaded_documents FOR SELECT USING (true);
CREATE POLICY "Allow public insert for uploaded documents" ON uploaded_documents FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete for uploaded documents" ON uploaded_documents FOR DELETE USING (true);

-- 4. Create Internships Table (For dynamic corporate website management)
CREATE TABLE IF NOT EXISTS internships (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'Software Engineering',
  duration TEXT NOT NULL,
  mode TEXT DEFAULT 'Online / Offline',
  skills TEXT NOT NULL,
  description TEXT,
  curriculum TEXT,
  project TEXT,
  who_can_apply TEXT,
  status TEXT DEFAULT 'active',
  featured BOOLEAN DEFAULT true,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE internships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public read for internships" ON internships;
CREATE POLICY "Allow public read for internships" ON internships FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public insert for internships" ON internships;
CREATE POLICY "Allow public insert for internships" ON internships FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow public update for internships" ON internships;
CREATE POLICY "Allow public update for internships" ON internships FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete for internships" ON internships;
CREATE POLICY "Allow public delete for internships" ON internships FOR DELETE USING (true);

-- 5. Create Admin Users Table
CREATE TABLE IF NOT EXISTS admin_users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- IMPORTANT: Run supabase_password_migration.sql separately to insert admin users
-- with properly bcrypt-hashed passwords. Do NOT insert plaintext passwords here.

ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public read for admin_users" ON admin_users;
CREATE POLICY "Allow public read for admin_users" ON admin_users FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public insert for admin_users" ON admin_users;
CREATE POLICY "Allow public insert for admin_users" ON admin_users FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow public update for admin_users" ON admin_users;
CREATE POLICY "Allow public update for admin_users" ON admin_users FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete for admin_users" ON admin_users;
CREATE POLICY "Allow public delete for admin_users" ON admin_users FOR DELETE USING (true);

-- 6. Storage Buckets (resumes & documents)
INSERT INTO storage.buckets (id, name, public) VALUES ('resumes', 'resumes', true) ON CONFLICT (id) DO UPDATE SET public = true;
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', true) ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Allow public uploads to documents" ON storage.objects;
CREATE POLICY "Allow public uploads to documents" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'documents');
DROP POLICY IF EXISTS "Allow public read access to documents" ON storage.objects;
CREATE POLICY "Allow public read access to documents" ON storage.objects FOR SELECT TO public USING (bucket_id = 'documents');

-- 7. Recycle Bin Table (For soft-delete, archive & restore)
CREATE TABLE IF NOT EXISTS recycle_bin (
  id TEXT PRIMARY KEY,
  item_type TEXT NOT NULL, -- 'application' | 'document' | 'internship' | 'user'
  original_id TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  data JSONB NOT NULL,
  deleted_by TEXT DEFAULT 'Admin',
  deleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recycle_bin_item_type ON recycle_bin (item_type);
CREATE INDEX IF NOT EXISTS idx_recycle_bin_deleted_at ON recycle_bin (deleted_at DESC);

ALTER TABLE recycle_bin ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public read for recycle_bin" ON recycle_bin;
CREATE POLICY "Allow public read for recycle_bin" ON recycle_bin FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public insert for recycle_bin" ON recycle_bin;
CREATE POLICY "Allow public insert for recycle_bin" ON recycle_bin FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow public update for recycle_bin" ON recycle_bin;
CREATE POLICY "Allow public update for recycle_bin" ON recycle_bin FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete for recycle_bin" ON recycle_bin;
CREATE POLICY "Allow public delete for recycle_bin" ON recycle_bin FOR DELETE USING (true);

-- 8. Create Client Inquiries Table (Website: Client Inquiries)
CREATE TABLE IF NOT EXISTS client_inquiries (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_client_inquiries_created_at ON client_inquiries (created_at DESC);
ALTER TABLE client_inquiries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow public insert for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public insert for client inquiries" ON client_inquiries FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow public read for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public read for client inquiries" ON client_inquiries FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow public update for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public update for client inquiries" ON client_inquiries FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow public delete for client inquiries" ON client_inquiries;
CREATE POLICY "Allow public delete for client inquiries" ON client_inquiries FOR DELETE USING (true);`}
              </pre>
            </div>

            <div className="flex items-center justify-between border-t border-[#202642]/10 bg-[#fbfaf6] px-6 py-4">
              <button
                type="button"
                onClick={copySqlScript}
                className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-[#202642] px-4 py-2 text-[12px] font-bold text-white hover:bg-[#30385b]"
              >
                {copiedSql ? <Check size={14} /> : <Copy size={14} />}
                {copiedSql ? 'SQL Copied!' : 'Copy SQL to Clipboard'}
              </button>
              <a
                href="https://supabase.com/dashboard/project/xvkxieibogajqfkiqfnz/sql/new"
                target="_blank"
                rel="noreferrer"
                className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#202642]/15 bg-white px-4 py-2 text-[12px] font-bold text-[#202642]"
              >
                Go to Supabase SQL Editor <ExternalLink size={13} />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* DOCUMENT & EXCEL UPLOAD MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202642]/75 p-4 backdrop-blur-md">
          <div className="flex max-h-[92vh] w-full max-w-[680px] flex-col overflow-hidden rounded-[2rem] border border-white/20 bg-white shadow-[0_30px_90px_rgba(0,0,0,.35)]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#202642]/10 bg-[#fbfaf6] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#19a7b6] text-white">
                  <UploadCloud size={18} />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#202642]">
                    Upload Document or Excel Sheet
                  </h3>
                  <p className="font-mono-app text-[11px] text-[#202642]/60">
                    File size limit: ≤ 5MB • Unique ID format: BHSyeardatetime
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowUploadModal(false);
                  setUploadErrorMsg(null);
                  setUploadSuccessMsg(null);
                  setExcelFileError(null);
                  setJustCreatedId(null);
                }}
                className="focus-ring grid h-8 w-8 place-items-center rounded-full border border-[#202642]/15 text-[#202642] hover:bg-[#202642]/10"
              >
                <X size={16} />
              </button>
            </div>

            {/* Mode Selector Tabs */}
            <div className="flex border-b border-[#202642]/10 bg-[#fbfaf6]/60 px-6 pt-2">
              <button
                type="button"
                onClick={() => {
                  setUploadMode('single');
                  setUploadErrorMsg(null);
                  setUploadSuccessMsg(null);
                }}
                className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-bold transition-all ${
                  uploadMode === 'single'
                    ? 'border-[#19a7b6] text-[#19a7b6]'
                    : 'border-transparent text-[#202642]/60 hover:text-[#202642]'
                }`}
              >
                <FileText size={15} /> Single Document (PDF / Word / Excel)
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadMode('excel');
                  setUploadErrorMsg(null);
                  setUploadSuccessMsg(null);
                }}
                className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-bold transition-all ${
                  uploadMode === 'excel'
                    ? 'border-[#19a7b6] text-[#19a7b6]'
                    : 'border-transparent text-[#202642]/60 hover:text-[#202642]'
                }`}
              >
                <FileSpreadsheet size={15} /> Bulk Excel / CSV Import
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* Success Alert */}
              {uploadSuccessMsg && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-[12.5px] font-medium text-emerald-800">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
                  <div className="flex-1">
                    <span>{uploadSuccessMsg}</span>
                  </div>
                </div>
              )}

              {/* Error Alert */}
              {uploadErrorMsg && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-[12.5px] font-medium text-red-700">
                  <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
                  <div className="flex-1">
                    <span>{uploadErrorMsg}</span>
                  </div>
                </div>
              )}

              {/* MODE 1: SINGLE DOCUMENT UPLOAD */}
              {uploadMode === 'single' && (
                <form onSubmit={handleSingleDocSubmit} className="space-y-4">
                  {/* Generated BHS ID Banner - Displayed strictly after successful submission */}
                  {justCreatedId ? (
                    <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3.5 shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-100 text-emerald-700 font-bold shrink-0">
                          <CheckCircle2 size={20} />
                        </div>
                        <div>
                          <div className="text-[12px] font-bold text-emerald-900">
                            Document Successfully Uploaded!
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11.5px] text-emerald-800">Generated Unique ID:</span>
                            <span className="font-mono-app text-[13px] font-bold text-[#156f50] bg-white px-2 py-0.5 rounded border border-emerald-200">
                              {justCreatedId}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyDocId(justCreatedId)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 shadow-sm transition-colors cursor-pointer"
                      >
                        {copiedDocId === justCreatedId ? (
                          <>
                            <Check size={12} /> Copied!
                          </>
                        ) : (
                          <>
                            <Copy size={12} /> Copy ID
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl border border-[#19a7b6]/20 bg-[#f4fafb] px-4 py-2.5 text-[12px] text-[#202642]/75">
                      <div className="flex items-center gap-2">
                        <FileText size={15} className="text-[#19a7b6] shrink-0" />
                        <span>
                          <strong className="text-[#202642]">Automatic Unique ID:</strong> A unique ID (format: <span className="font-mono-app text-[11px] font-bold text-[#19a7b6] bg-white px-1.5 py-0.5 rounded border border-[#19a7b6]/30">BHSYYYYMMDDHHmmss</span>) will be automatically generated once you upload the document and submit all fields.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* File Upload Drop Area */}
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                      Select Document File <span className="text-red-500">* (Max 5MB)</span>
                    </label>
                    <div className="relative rounded-2xl border-2 border-dashed border-[#202642]/20 bg-[#fbfaf6] p-4 text-center transition-colors hover:border-[#19a7b6]">
                      <input
                        type="file"
                        required
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,image/*"
                        onChange={handleSingleFileChange}
                        className="absolute inset-0 cursor-pointer opacity-0"
                      />
                      <div className="flex flex-col items-center">
                        <UploadCloud size={28} className="text-[#19a7b6] mb-1.5" />
                        <p className="text-[13px] font-bold text-[#202642]">
                          {singleFile ? singleFile.name : 'Click to Browse or Drag File Here'}
                        </p>
                        <p className="mt-1 text-[11.5px] text-[#202642]/55">
                          PDF, Word (.docx, .doc), Excel (.xlsx, .xls), or CSV • Strictly ≤ 5MB
                        </p>
                        {singleFile && (
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 font-mono-app text-[11px] font-bold text-emerald-800">
                            <Check size={12} /> Size: {(singleFile.size / (1024 * 1024)).toFixed(2)} MB / 5MB
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Document Category Selection: Offer Letter vs Completion Certificate */}
                  <div className="rounded-2xl border-2 border-[#19a7b6]/25 bg-[#19a7b6]/5 p-4">
                    <label className="mb-2 block font-display text-[12px] font-bold uppercase tracking-wider text-[#202642]">
                      Select Document Type to Issue & Verify <span className="text-red-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setSingleDocCategory('offer_letter')}
                        className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                          singleDocCategory === 'offer_letter'
                            ? 'border-[#19a7b6] bg-white shadow-sm ring-1 ring-[#19a7b6]/30'
                            : 'border-[#202642]/10 bg-white/60 hover:border-[#19a7b6]/40'
                        }`}
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                            singleDocCategory === 'offer_letter'
                              ? 'bg-[#19a7b6] text-white'
                              : 'bg-[#202642]/5 text-[#202642]/60'
                          }`}
                        >
                          <BriefcaseBusiness size={20} />
                        </div>
                        <div>
                          <span className="block font-display text-[13px] font-bold text-[#202642]">
                            Internship Offer Letter
                          </span>
                          <span className="font-mono-app text-[11px] font-semibold text-[#19a7b6]">
                            Prefix: BHS-OFL-
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSingleDocCategory('completion_certificate')}
                        className={`flex items-center gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                          singleDocCategory === 'completion_certificate'
                            ? 'border-[#156f50] bg-white shadow-sm ring-1 ring-[#156f50]/30'
                            : 'border-[#202642]/10 bg-white/60 hover:border-[#156f50]/40'
                        }`}
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                            singleDocCategory === 'completion_certificate'
                              ? 'bg-[#156f50] text-white'
                              : 'bg-[#202642]/5 text-[#202642]/60'
                          }`}
                        >
                          <Award size={20} />
                        </div>
                        <div>
                          <span className="block font-display text-[13px] font-bold text-[#202642]">
                            Certificate of Completion
                          </span>
                          <span className="font-mono-app text-[11px] font-semibold text-[#156f50]">
                            Prefix: BHS-COC-
                          </span>
                        </div>
                      </button>
                    </div>

                    <div className="mt-3 flex items-center gap-2 font-mono-app text-[11.5px] text-[#202642]/75">
                      <span className="font-bold text-[#202642]">Assigned ID Pattern:</span>
                      <code className="rounded bg-white px-2 py-0.5 font-bold text-[#19a7b6] border border-[#202642]/15 shadow-xs">
                        {singleDocCategory === 'offer_letter' ? 'BHS-OFL-YYYYMMDDHHMMSS' : 'BHS-COC-YYYYMMDDHHMMSS'}
                      </code>
                    </div>
                  </div>

                  {/* Candidate Details Fields (Matching Internship Headers) */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                        Student / Candidate Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={singleFullName}
                        onChange={(e) => setSingleFullName(e.target.value)}
                        placeholder="e.g. Ramesh Chandra"
                        className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-3.5 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#19a7b6] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                        College / Institution <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={singleCollege}
                        onChange={(e) => setSingleCollege(e.target.value)}
                        placeholder="e.g. Andhra University"
                        className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-3.5 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#19a7b6] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={singleEmail}
                        onChange={(e) => setSingleEmail(e.target.value)}
                        placeholder="e.g. candidate@example.com"
                        className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-3.5 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#19a7b6] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={singlePhone}
                        onChange={(e) => setSinglePhone(e.target.value)}
                        placeholder="e.g. +91 9876543210"
                        className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-3.5 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#19a7b6] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                        Degree
                      </label>
                      <input
                        type="text"
                        value={singleDegree}
                        onChange={(e) => setSingleDegree(e.target.value)}
                        placeholder="e.g. B.Tech / B.E."
                        className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-3.5 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#19a7b6] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                        Branch / Specialization
                      </label>
                      <input
                        type="text"
                        value={singleBranch}
                        onChange={(e) => setSingleBranch(e.target.value)}
                        placeholder="e.g. Computer Science (CSE)"
                        className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-3.5 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#19a7b6] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                        Domain / Internship Area
                      </label>
                      <select
                        value={singleDomain}
                        onChange={(e) => setSingleDomain(e.target.value)}
                        className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-3.5 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#19a7b6] focus:bg-white"
                      >
                        <option value="Full Stack Web Development">Full Stack Web Development</option>
                        <option value="Data and AI">Artificial Intelligence & Data</option>
                        <option value="Cloud & DevOps">Cloud & DevOps Automation</option>
                        <option value="Mobile app development">Mobile App Development</option>
                        <option value="UI / UX design">Enterprise UI/UX Design</option>
                        <option value="Cyber Security">Cyber Security</option>
                        <option value="Other Technical Domain">Other Technical Domain</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                        Duration
                      </label>
                      <select
                        value={singleDuration}
                        onChange={(e) => setSingleDuration(e.target.value)}
                        className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-3.5 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#19a7b6] focus:bg-white"
                      >
                        <option value="1 Month">1 Month</option>
                        <option value="2 Months">2 Months</option>
                        <option value="3 Months">3 Months</option>
                        <option value="6 Months">6 Months</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                      Notes / Remarks
                    </label>
                    <input
                      type="text"
                      value={singleNotes}
                      onChange={(e) => setSingleNotes(e.target.value)}
                      placeholder="Optional notes or remarks regarding this document..."
                      className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-3.5 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#19a7b6] focus:bg-white"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={uploadingDoc || !singleFile || (singleFile && singleFile.size > MAX_DOC_SIZE_BYTES)}
                      className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-[#19a7b6] py-3 text-[13px] font-bold text-white shadow-sm hover:bg-[#158995] disabled:opacity-50 transition-all active:scale-[0.99]"
                    >
                      <UploadCloud size={16} className={uploadingDoc ? 'animate-bounce' : ''} />
                      {uploadingDoc
                        ? 'Uploading & Saving in Supabase...'
                        : 'Upload Document'}
                    </button>
                  </div>
                </form>
              )}

              {/* MODE 2: BULK EXCEL / SHEET IMPORT */}
              {uploadMode === 'excel' && (
                <div className="space-y-4">
                  {/* File Upload Zone */}
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                      Select Excel or CSV File <span className="text-red-500">* (Max 5MB)</span>
                    </label>
                    <div className="relative rounded-2xl border-2 border-dashed border-[#202642]/20 bg-[#fbfaf6] p-4 text-center transition-colors hover:border-[#19a7b6]">
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                        onChange={handleExcelFileChange}
                        className="absolute inset-0 cursor-pointer opacity-0"
                      />
                      <div className="flex flex-col items-center">
                        <FileSpreadsheet size={32} className="text-emerald-600 mb-1.5" />
                        <p className="text-[13px] font-bold text-[#202642]">
                          {excelFile ? excelFile.name : 'Upload Candidate Excel / CSV Sheet'}
                        </p>
                        <p className="mt-1 text-[11.5px] text-[#202642]/55">
                          Headers supported: ID, Name, College/Collage, Email, Phone, Degree, Branch, Domain, Duration (≤ 5MB)
                        </p>
                        {excelFile && (
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 font-mono-app text-[11px] font-bold text-emerald-800">
                            <Check size={12} /> Size: {(excelFile.size / (1024 * 1024)).toFixed(2)} MB
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {excelFileError && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-[12px] font-medium text-red-700">
                      <AlertCircle size={15} className="mt-0.5 shrink-0" />
                      <span>{excelFileError}</span>
                    </div>
                  )}

                  {isParsingExcel && (
                    <div className="flex items-center justify-center gap-2 py-4 text-[13px] font-bold text-[#19a7b6]">
                      <RefreshCw size={15} className="animate-spin" /> Parsing Excel data rows...
                    </div>
                  )}

                  {/* Parsed Rows Preview */}
                  {parsedExcelRows.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-display text-[13px] font-bold text-[#202642]">
                          Parsed {parsedExcelRows.length} Candidate Records
                        </span>
                        <span className="font-mono-app text-[11px] text-[#19a7b6] font-bold">
                          Unique BHS IDs Assigned
                        </span>
                      </div>

                      <div className="max-h-[220px] overflow-x-auto overflow-y-auto rounded-xl border border-[#202642]/10 bg-[#fbfaf6]">
                        <table className="w-full text-left text-[11.5px]">
                          <thead className="border-b border-[#202642]/10 bg-white font-mono-app text-[10px] uppercase tracking-wider text-[#202642]/60 sticky top-0">
                            <tr>
                              <th className="px-3 py-2">Assigned BHS ID</th>
                              <th className="px-3 py-2">Name</th>
                              <th className="px-3 py-2">College</th>
                              <th className="px-3 py-2">Domain</th>
                              <th className="px-3 py-2">Email</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#202642]/5">
                            {parsedExcelRows.slice(0, 10).map((r, i) => (
                              <tr key={i} className="hover:bg-white/60">
                                <td className="px-3 py-2 font-mono-app text-[#19a7b6] font-bold">{r.unique_id}</td>
                                <td className="px-3 py-2 font-medium text-[#202642]">{r.full_name}</td>
                                <td className="px-3 py-2 text-[#202642]/70">{r.college}</td>
                                <td className="px-3 py-2 text-[#202642]/70">{r.domain}</td>
                                <td className="px-3 py-2 text-[#202642]/60">{r.email || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {parsedExcelRows.length > 10 && (
                        <p className="text-[11px] text-[#202642]/50 text-right">
                          + {parsedExcelRows.length - 10} more rows ready to be imported
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={handleImportExcelRows}
                        disabled={uploadingDoc}
                        className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-[#202642] py-3 text-[13px] font-bold text-white shadow-sm hover:bg-[#30385b] disabled:opacity-50 transition-all active:scale-[0.99]"
                      >
                        <CheckCircle2 size={16} className="text-[#85e7e5]" />
                        {uploadingDoc
                          ? 'Importing & Saving Records...'
                          : `Confirm Import of ${parsedExcelRows.length} Records to Supabase`}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT INTERNSHIP TRACK MODAL */}
      {showInternshipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202642]/75 p-4 backdrop-blur-md">
          <div className="flex max-h-[92vh] w-full max-w-[620px] flex-col overflow-hidden rounded-[2rem] border border-white/20 bg-white shadow-[0_30px_90px_rgba(0,0,0,.35)]">
            <div className="flex items-center justify-between border-b border-[#202642]/10 bg-[#fbfaf6] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#202642] text-[#85e7e5]">
                  <BriefcaseBusiness size={18} />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#202642]">
                    {editingInternship ? `Edit: ${editingInternship.title}` : 'Add New Internship Track'}
                  </h3>
                  <p className="text-[11.5px] text-[#202642]/60">
                    Updates will immediately reflect on the website and synchronize with database storage.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInternshipModal(false)}
                className="focus-ring grid h-8 w-8 place-items-center rounded-full border border-[#202642]/15 text-[#202642] hover:bg-[#202642]/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveInternship} className="flex-1 overflow-y-auto p-6 space-y-4">
              {internshipActionMsg && (
                <div
                  className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-[12px] font-medium ${
                    internshipActionMsg.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {internshipActionMsg.type === 'success' ? (
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-600" />
                  )}
                  <span>{internshipActionMsg.text}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Program Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={intTitle}
                    onChange={(e) => setIntTitle(e.target.value)}
                    placeholder="e.g. Java Development or AI & ML"
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Category / Track
                  </label>
                  <input
                    type="text"
                    required
                    value={intCategory}
                    onChange={(e) => setIntCategory(e.target.value)}
                    placeholder="e.g. Software Engineering or Cloud & DevOps"
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Duration *
                  </label>
                  <input
                    type="text"
                    required
                    value={intDuration}
                    onChange={(e) => setIntDuration(e.target.value)}
                    placeholder="e.g. 4 / 6 / 8 Weeks"
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Learning Mode *
                  </label>
                  <select
                    value={intMode}
                    onChange={(e) => setIntMode(e.target.value)}
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  >
                    <option value="Online / Offline">Online / Offline</option>
                    <option value="Online">Online Only</option>
                    <option value="Offline">Offline / Classroom</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Core Skills & Technologies *
                </label>
                <input
                  type="text"
                  required
                  value={intSkills}
                  onChange={(e) => setIntSkills(e.target.value)}
                  placeholder="e.g. Java, OOP, Collections, SQL, JDBC, Spring Basics"
                  className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Program Overview
                </label>
                <textarea
                  rows={2}
                  value={intDescription}
                  onChange={(e) => setIntDescription(e.target.value)}
                  placeholder="Brief description of the internship goals and practical exposure..."
                  className="focus-ring w-full resize-none rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                  Curriculum & Topics Breakdown
                </label>
                <textarea
                  rows={2}
                  value={intCurriculum}
                  onChange={(e) => setIntCurriculum(e.target.value)}
                  placeholder="e.g. Module 1: Core Fundamentals • Module 2: Advanced OOP • Module 3: DB Systems"
                  className="focus-ring w-full resize-none rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Capstone Project
                  </label>
                  <input
                    type="text"
                    value={intProject}
                    onChange={(e) => setIntProject(e.target.value)}
                    placeholder="e.g. Enterprise Banking & Transaction Portal"
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Eligibility / Who Can Apply
                  </label>
                  <input
                    type="text"
                    value={intWhoCanApply}
                    onChange={(e) => setIntWhoCanApply(e.target.value)}
                    placeholder="e.g. B.Tech, MCA, BCA, BSc students"
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#202642]/60">
                    Publication Status
                  </label>
                  <select
                    value={intStatus}
                    onChange={(e) => setIntStatus(e.target.value as any)}
                    className="focus-ring w-full rounded-xl border border-[#202642]/15 bg-[#fbfaf6] px-4 py-2.5 text-[13px] text-[#202642] outline-none focus:border-[#20b9c9] focus:bg-white"
                  >
                    <option value="active">Active (Visible on Website)</option>
                    <option value="inactive">Inactive / Draft (Hidden from Public)</option>
                  </select>
                </div>

                <div className="flex items-center gap-3 pt-6">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-[12.5px] font-semibold text-[#202642]">
                    <input
                      type="checkbox"
                      checked={intFeatured}
                      onChange={(e) => setIntFeatured(e.target.checked)}
                      className="h-4 w-4 rounded border-[#202642]/20 text-[#19a7b6] focus:ring-[#19a7b6]"
                    />
                    Feature on Homepage Grid
                  </label>
                </div>
              </div>

              <div className="border-t border-[#202642]/10 pt-4">
                <button
                  type="submit"
                  disabled={savingInternship}
                  className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-[#202642] py-3.5 text-[13px] font-bold text-white shadow-sm hover:bg-[#30385b] disabled:opacity-50 transition-all active:scale-[0.99] cursor-pointer"
                >
                  <CheckCircle2 size={16} className="text-[#85e7e5]" />
                  {savingInternship
                    ? 'Saving Track...'
                    : editingInternship
                    ? 'Update Internship Track'
                    : 'Publish New Internship Track'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INQUIRY DETAIL & NOTES MODAL */}
      {selectedInquiryDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#202642]/70 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-[620px] flex-col overflow-hidden rounded-[2rem] border border-white/20 bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#202642]/10 bg-[#fbfaf6] px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#202642] text-[#85e7e5]">
                  <Mail size={18} />
                </div>
                <div>
                  <h3 className="font-display text-[17px] font-bold text-[#202642]">
                    Client Inquiry Details
                  </h3>
                  <p className="font-mono-app text-[11px] text-[#202642]/50">
                    Received: {formatDateTime(selectedInquiryDetail.created_at)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInquiryDetail(null)}
                className="focus-ring grid h-8 w-8 place-items-center rounded-full border border-[#202642]/15 text-[#202642]/60 hover:bg-[#202642]/5 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Client Info Card */}
              <div className="rounded-2xl border border-[#202642]/10 bg-[#fbfaf6] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono-app text-[10px] font-bold uppercase tracking-wider text-[#202642]/45">
                      Client Name
                    </span>
                    <h4 className="font-display text-lg font-bold text-[#202642]">
                      {selectedInquiryDetail.name}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-app text-[11px] text-[#202642]/50">Status:</span>
                    <select
                      value={selectedInquiryDetail.status}
                      onChange={(e) =>
                        handleUpdateInquiryStatus(
                          selectedInquiryDetail.id,
                          e.target.value as any,
                          selectedInquiryDetail.notes
                        )
                      }
                      className={`focus-ring rounded-xl border px-3 py-1 font-mono-app text-[11px] font-bold outline-none cursor-pointer ${
                        selectedInquiryDetail.status === 'new'
                          ? 'border-sky-300 bg-sky-50 text-sky-800'
                          : selectedInquiryDetail.status === 'contacted'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-purple-200 bg-purple-50 text-purple-800'
                      }`}
                    >
                      <option value="new">New / Unread</option>
                      <option value="contacted">Contacted</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 pt-3 border-t border-[#202642]/10">
                  <div>
                    <span className="block font-mono-app text-[10px] font-bold uppercase tracking-wider text-[#202642]/45">
                      Work Email
                    </span>
                    <a
                      href={`mailto:${selectedInquiryDetail.email}`}
                      className="font-mono-app text-[13px] font-semibold text-[#19a7b6] hover:underline"
                    >
                      {selectedInquiryDetail.email}
                    </a>
                  </div>
                  <div>
                    <span className="block font-mono-app text-[10px] font-bold uppercase tracking-wider text-[#202642]/45">
                      Phone Number
                    </span>
                    <a
                      href={`tel:${selectedInquiryDetail.phone}`}
                      className="font-mono-app text-[13px] font-bold text-emerald-700 hover:underline"
                    >
                      {selectedInquiryDetail.phone}
                    </a>
                  </div>
                </div>

                {/* Quick Connect Actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-[#202642]/10">
                  <a
                    href={`mailto:${selectedInquiryDetail.email}?subject=Regarding your inquiry at Bevarah Solutions`}
                    className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-[#202642] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#30385b] transition-colors"
                  >
                    <Mail size={13} /> Send Email
                  </a>
                  <a
                    href={`tel:${selectedInquiryDetail.phone}`}
                    className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#202642]/20 bg-white px-3.5 py-2 text-[12px] font-bold text-[#202642] hover:bg-[#202642]/5 transition-colors"
                  >
                    <Phone size={13} /> Call Phone
                  </a>
                  {selectedInquiryDetail.phone.replace(/[^0-9]/g, '') && (
                    <a
                      href={`https://wa.me/${selectedInquiryDetail.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello ${selectedInquiryDetail.name}, regarding your note to Bevarah Solutions...`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-[12px] font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
                    >
                      WhatsApp Chat
                    </a>
                  )}
                </div>
              </div>

              {/* Inquiry Message */}
              <div>
                <span className="block font-mono-app text-[11px] font-bold uppercase tracking-wider text-[#202642]/50 mb-2">
                  What are you working through? (Client Message)
                </span>
                <div className="rounded-2xl border border-[#202642]/10 bg-[#fbfaf6] p-4 text-[13.5px] leading-relaxed text-[#202642] whitespace-pre-wrap">
                  {selectedInquiryDetail.message}
                </div>
              </div>

              {/* Internal Admin Notes */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono-app text-[11px] font-bold uppercase tracking-wider text-[#202642]/50">
                    Internal Admin Follow-up Notes
                  </span>
                  <span className="text-[11px] text-[#202642]/40">Only visible to administrators</span>
                </div>
                <textarea
                  value={inquiryNotesInput}
                  onChange={(e) => setInquiryNotesInput(e.target.value)}
                  rows={3}
                  placeholder="Record call notes, proposal status, or next actions here..."
                  className="focus-ring w-full rounded-2xl border border-[#202642]/15 bg-white p-3.5 text-[13px] text-[#202642] placeholder:text-[#202642]/35 outline-none focus:border-[#19a7b6] transition-colors"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateInquiryStatus(
                      selectedInquiryDetail.id,
                      selectedInquiryDetail.status,
                      inquiryNotesInput
                    )
                  }
                  className="focus-ring mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#19a7b6] px-4 py-2 text-[12px] font-bold text-white shadow-xs hover:bg-[#158995] transition-colors cursor-pointer"
                >
                  <FileCheck size={13} /> Save Internal Note
                </button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-[#202642]/10 bg-[#fbfaf6] px-6 py-4">
              <button
                type="button"
                onClick={() => handleDeleteInquiry(selectedInquiryDetail)}
                className="focus-ring inline-flex items-center gap-1.5 text-[12px] font-bold text-red-600 hover:underline cursor-pointer"
              >
                <Trash2 size={13} /> Move to Recycle Bin
              </button>
              <button
                type="button"
                onClick={() => setSelectedInquiryDetail(null)}
                className="focus-ring rounded-xl bg-[#202642] px-5 py-2.5 text-[12.5px] font-bold text-white hover:bg-[#30385b] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
