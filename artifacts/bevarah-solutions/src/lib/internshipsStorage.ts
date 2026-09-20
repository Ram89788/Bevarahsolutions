import { supabase } from './supabase';

export interface InternshipProgram {
  id: string; // Unique identifier (e.g., 'bspl-int-java')
  title: string; // Program Name (e.g., 'Java Development')
  category: string; // Track/Domain (e.g., 'Software Engineering')
  duration: string; // e.g. '4 / 6 / 8 Weeks'
  mode: string; // 'Online / Offline', 'Online', 'Offline', 'Hybrid'
  skills: string; // Comma-separated or descriptive skills
  description?: string; // Overview description
  curriculum?: string; // Topics/curriculum breakdown
  project?: string; // Real-world project
  who_can_apply?: string; // Eligibility
  status: 'active' | 'inactive';
  featured?: boolean;
  order_index?: number;
  created_at?: string;
  updated_at?: string;
}

export const DEFAULT_INTERNSHIPS: InternshipProgram[] = [
  {
    id: 'bspl-int-java',
    title: 'Java Development',
    category: 'Software Engineering',
    duration: '4 / 6 / 8 Weeks',
    mode: 'Online / Offline',
    skills: 'Java, OOP, Collections, SQL, JDBC, Spring Basics',
    description: 'Hands-on Java internship focusing on object-oriented architecture, data structures, backend architecture, and relational databases with real-world enterprise project development.',
    curriculum: 'Core Java Fundamentals • OOP Architecture • Collections & Streams • JDBC & SQL Database Design • REST APIs with Spring Basics • Enterprise Project Implementation',
    project: 'Enterprise Banking & Transaction Management Portal',
    who_can_apply: 'B.Tech / B.E, MCA, BCA, BSc Computer Science students and recent graduates.',
    status: 'active',
    featured: true,
    order_index: 1,
  },
  {
    id: 'bspl-int-python',
    title: 'Python Development',
    category: 'Software Engineering',
    duration: '4 / 6 / 8 Weeks',
    mode: 'Online / Offline',
    skills: 'Python, Data Handling, APIs, OOP, Web Frameworks',
    description: 'Comprehensive Python training and internship covering modern Python 3, scripting, data automation, web development, and asynchronous task workflows.',
    curriculum: 'Python Core & Advanced Syntax • Data Handling & File I/O • Object-Oriented Design in Python • REST APIs with FastAPI / Flask • Database Integration with SQLite / PostgreSQL',
    project: 'Automated Real-Time Business Analytics & Reporting Pipeline',
    who_can_apply: 'Students and aspiring developers looking to master Python development for modern applications.',
    status: 'active',
    featured: true,
    order_index: 2,
  },
  {
    id: 'bspl-int-datascience',
    title: 'Data Science',
    category: 'Data & Artificial Intelligence',
    duration: '8 Weeks',
    mode: 'Online / Offline',
    skills: 'Python, Pandas, NumPy, Data Visualization, ML Basics',
    description: 'Practical data science internship with exploratory data analysis, statistical modeling, machine learning fundamentals, and predictive analytics.',
    curriculum: 'Data Wrangling with Pandas & NumPy • Data Visualization with Matplotlib & Seaborn • Statistical Analysis • Machine Learning Algorithms with Scikit-Learn • Model Evaluation',
    project: 'Customer Churn & Sales Performance Predictive Model',
    who_can_apply: 'Aspiring data analysts, data scientists, and engineers keen on real-world datasets.',
    status: 'active',
    featured: true,
    order_index: 3,
  },
  {
    id: 'bspl-int-fullstack',
    title: 'Full Stack Development',
    category: 'Software Engineering',
    duration: '8 / 12 Weeks',
    mode: 'Online / Offline',
    skills: 'HTML, CSS, JavaScript, React, Node.js, Database Systems',
    description: 'End-to-end full stack web engineering covering responsive frontend UI, server-side APIs, database modeling, authentication, and cloud deployment.',
    curriculum: 'Modern Frontend with React & Tailwind CSS • State Management • Node.js & Express REST APIs • Relational & NoSQL Databases • JWT Authentication • Cloud Deployment',
    project: 'SaaS Multi-Tenant Collaboration & Project Tracking Platform',
    who_can_apply: 'Computer science and engineering students passionate about end-to-end software building.',
    status: 'active',
    featured: true,
    order_index: 4,
  },
  {
    id: 'bspl-int-aws',
    title: 'AWS & Cloud Systems',
    category: 'Cloud & Infrastructure',
    duration: '6 / 8 Weeks',
    mode: 'Online / Offline',
    skills: 'AWS, EC2, S3, IAM, VPC, Cloud Architecture Basics',
    description: 'Cloud computing internship introducing Amazon Web Services architecture, compute instances, storage, VPC networking, security best practices, and scalable hosting.',
    curriculum: 'AWS Cloud Fundamentals • IAM Roles & Security Policies • EC2 & Elastic Load Balancing • S3 & Storage Tiers • VPC & Subnet Networking • Monitoring with CloudWatch',
    project: 'High-Availability Scalable Web Tier on AWS Infrastructure',
    who_can_apply: 'Students and engineers interested in cloud architecture, DevOps, and modern hosting.',
    status: 'active',
    featured: true,
    order_index: 5,
  },
  {
    id: 'bspl-int-devops',
    title: 'DevOps Automation',
    category: 'Cloud & Infrastructure',
    duration: '6 / 8 Weeks',
    mode: 'Online / Offline',
    skills: 'Linux, Git, Docker, CI/CD Pipelines, Cloud Deployment',
    description: 'Modern DevOps practices internship covering Linux systems, containerization with Docker, Git branch workflows, continuous integration pipelines, and automated deployments.',
    curriculum: 'Linux System Administration & Shell Scripting • Git Collaboration & Branching • Docker Containerization & Multi-stage Builds • GitHub Actions CI/CD Pipelines • Container Deployment',
    project: 'Automated CI/CD Pipeline for Microservice Deployment',
    who_can_apply: 'Engineers eager to automate software release lifecycles and infrastructure.',
    status: 'active',
    featured: true,
    order_index: 6,
  },
];

const LOCAL_STORAGE_KEY = 'bevarah_internship_programs';

// Helper to load from LocalStorage
function getLocalInternships(): InternshipProgram[] {
  if (typeof window === 'undefined') return DEFAULT_INTERNSHIPS;
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not read internships from localStorage:', err);
  }
  // Initialize with defaults if empty
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(DEFAULT_INTERNSHIPS));
  } catch {
    // ignore
  }
  return DEFAULT_INTERNSHIPS;
}

// Helper to save to LocalStorage
function saveLocalInternships(list: InternshipProgram[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('Could not save internships to localStorage:', err);
  }
}

/**
 * Fetch all internship programs (merging Supabase database and local fallback)
 */
export async function getInternshipPrograms(includeInactive = false): Promise<InternshipProgram[]> {
  let programs: InternshipProgram[] = [];
  let fetchedFromSupabase = false;

  try {
    const { data, error } = await supabase
      .from('internships')
      .select('*')
      .order('order_index', { ascending: true });

    if (!error && Array.isArray(data) && data.length > 0) {
      programs = data.map((item: any) => ({
        id: item.id || `int-${Date.now()}`,
        title: item.title,
        category: item.category || 'Software Engineering',
        duration: item.duration || '4 / 8 Weeks',
        mode: item.mode || 'Online / Offline',
        skills: item.skills || '',
        description: item.description || '',
        curriculum: item.curriculum || '',
        project: item.project || '',
        who_can_apply: item.who_can_apply || '',
        status: item.status === 'inactive' ? 'inactive' : 'active',
        featured: item.featured !== false,
        order_index: item.order_index ?? 0,
        created_at: item.created_at,
        updated_at: item.updated_at,
      }));
      fetchedFromSupabase = true;
      saveLocalInternships(programs);
    }
  } catch (err) {
    console.warn('Supabase internships query note:', err);
  }

  if (!fetchedFromSupabase) {
    programs = getLocalInternships();
  }

  if (!includeInactive) {
    return programs.filter((p) => p.status === 'active');
  }

  return programs;
}

/**
 * Save or update an internship program in both Supabase and local storage
 */
export async function saveInternshipProgram(
  program: InternshipProgram
): Promise<{ success: boolean; savedToSupabase: boolean; error?: string }> {
  let savedToSupabase = false;
  let supabaseError: string | undefined;

  const toSave: InternshipProgram = {
    ...program,
    id: program.id || `bspl-int-${Date.now()}`,
    updated_at: new Date().toISOString(),
    created_at: program.created_at || new Date().toISOString(),
  };

  // 1. Try saving to Supabase
  try {
    const { error } = await supabase.from('internships').upsert([
      {
        id: toSave.id,
        title: toSave.title,
        category: toSave.category,
        duration: toSave.duration,
        mode: toSave.mode,
        skills: toSave.skills,
        description: toSave.description,
        curriculum: toSave.curriculum,
        project: toSave.project,
        who_can_apply: toSave.who_can_apply,
        status: toSave.status,
        featured: toSave.featured,
        order_index: toSave.order_index ?? 0,
        updated_at: toSave.updated_at,
      },
    ]);

    if (!error) {
      savedToSupabase = true;
    } else {
      supabaseError = error.message;
      console.warn('Supabase internships upsert note:', error.message);
    }
  } catch (err: any) {
    supabaseError = err?.message || String(err);
    console.warn('Supabase internships upsert exception:', err);
  }

  // 2. Always persist to local storage
  const current = getLocalInternships();
  const idx = current.findIndex((p) => p.id === toSave.id);
  if (idx >= 0) {
    current[idx] = toSave;
  } else {
    current.push(toSave);
  }
  saveLocalInternships(current);

  return {
    success: true,
    savedToSupabase,
    error: supabaseError,
  };
}

/**
 * Delete an internship program from Supabase and local storage
 */
export async function deleteInternshipProgram(
  id: string
): Promise<{ success: boolean; deletedFromSupabase: boolean; error?: string }> {
  let deletedFromSupabase = false;
  let supabaseError: string | undefined;

  try {
    const { error } = await supabase.from('internships').delete().eq('id', id);
    if (!error) {
      deletedFromSupabase = true;
    } else {
      supabaseError = error.message;
    }
  } catch (err: any) {
    supabaseError = err?.message || String(err);
  }

  const current = getLocalInternships();
  const updated = current.filter((p) => p.id !== id);
  saveLocalInternships(updated);

  return {
    success: true,
    deletedFromSupabase,
    error: supabaseError,
  };
}

/**
 * Quick toggle of active/inactive status
 */
export async function toggleInternshipStatus(
  id: string,
  newStatus: 'active' | 'inactive'
): Promise<{ success: boolean; savedToSupabase: boolean }> {
  const current = getLocalInternships();
  const target = current.find((p) => p.id === id);
  if (!target) return { success: false, savedToSupabase: false };

  target.status = newStatus;
  target.updated_at = new Date().toISOString();
  saveLocalInternships(current);

  let savedToSupabase = false;
  try {
    const { error } = await supabase
      .from('internships')
      .update({ status: newStatus, updated_at: target.updated_at })
      .eq('id', id);
    if (!error) savedToSupabase = true;
  } catch {
    // ignore
  }

  return { success: true, savedToSupabase };
}

/**
 * SQL snippet to create the table in Supabase
 */
export const SUPABASE_INTERNSHIPS_SQL = `
-- Create Internships Table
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
  status TEXT DEFAULT 'active', -- 'active' | 'inactive'
  featured BOOLEAN DEFAULT true,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Public Read and Admin Management
ALTER TABLE internships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read internships" ON internships FOR SELECT USING (true);
CREATE POLICY "Allow all actions on internships" ON internships FOR ALL USING (true);
`.trim();
