import { supabase } from '@/lib/supabase';
import { idbGetAllDocs } from '@/lib/idbStorage';

export interface CertificateRecord {
  certificateId: string;
  recipientName: string;
  studentName?: string;
  email?: string;
  program: string;
  domain?: string;
  type?: string;
  documentType?: string; // e.g. "Internship Completion Certificate", "Internship Offer Letter", "Course Completion Certificate", "Experience Letter", "Employee Offer Letter"
  internshipId?: string;
  startDate?: string;
  endDate?: string;
  project?: string;
  issueDate: string;
  duration?: string;
  grade?: string;
  institution?: string;
  skills?: string;
  verificationHash?: string;
  status: 'valid' | 'revoked' | 'not_found' | 'verified' | 'pending';
  createdAt?: string;
}

export interface VerificationResponse {
  verified: boolean;
  statusText?: 'VALID' | 'REVOKED' | 'NOT FOUND' | string;
  source?: string;
  message?: string;
  certificate?: CertificateRecord;
}

export const SAMPLE_CERTIFICATES: Record<string, CertificateRecord> = {};

function mapSupabaseRow(row: Record<string, any>): CertificateRecord {
  return {
    certificateId: row.certificate_id || row.certificateId,
    recipientName: row.recipient_name || row.recipientName,
    studentName: row.student_name || row.recipient_name || row.recipientName,
    email: row.email,
    program: row.program,
    domain: row.domain,
    type: row.type || 'Internship & Project Certification',
    documentType: row.document_type || row.documentType || 'Internship Completion Certificate',
    internshipId: row.internship_id || row.internshipId,
    startDate: row.start_date || row.startDate,
    endDate: row.end_date || row.endDate,
    project: row.project,
    issueDate: row.issue_date || row.issueDate,
    duration: row.duration,
    grade: row.grade,
    institution: row.institution,
    skills: Array.isArray(row.skills) ? row.skills.join(', ') : (row.skills || ''),
    verificationHash: row.verification_hash || row.verificationHash,
    status: (row.status === 'valid' || row.status === 'verified') ? 'valid' : row.status,
    createdAt: row.created_at || row.createdAt,
  };
}

/**
 * Directly queries Supabase PostgreSQL from the browser.
 * Falls back to sample registry if database table is not yet seeded.
 */
export async function fetchCertificateVerification(id: string): Promise<VerificationResponse> {
  const cleanId = id.trim();
  if (!cleanId) {
    return {
      verified: false,
      statusText: 'NOT FOUND',
      message: 'Please enter a valid Certificate or Document ID.',
    };
  }

  // 1. Direct query to Supabase PostgreSQL (case-insensitive lookup)
  try {
    const { data, error } = await supabase
      .from('certificates')
      .select('*')
      .ilike('certificate_id', cleanId)
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      const record = mapSupabaseRow(data);
      const isRevoked = record.status === 'revoked';
      return {
        verified: !isRevoked,
        statusText: isRevoked ? 'REVOKED' : 'VALID',
        source: 'supabase_postgres',
        certificate: record,
      };
    }
  } catch (err) {
    console.warn('[Supabase] Query error, checking fallback registry:', err);
  }

  // 1b. Check uploaded_documents table in Supabase or IndexedDB (BHS Unique IDs)
  const mapDocToCertificate = (doc: any, source: string): VerificationResponse => {
    const uid = (doc.unique_id || '').toUpperCase();
    const docTypeRaw = (doc.document_type || '').toLowerCase();
    const fileNameRaw = (doc.file_name || '').toLowerCase();

    const isOffer =
      docTypeRaw.includes('offer') ||
      uid.startsWith('BHS-OFL') ||
      uid.includes('OFL') ||
      fileNameRaw.includes('offer');

    const resolvedType = isOffer ? 'Internship Offer Letter' : 'Internship Certificate of Completion';

    const record: CertificateRecord = {
      certificateId: doc.unique_id,
      recipientName: doc.full_name,
      studentName: doc.full_name,
      email: doc.email,
      program: doc.domain || (isOffer ? 'Internship Offer Program' : 'Internship Program'),
      domain: doc.domain,
      type: resolvedType,
      documentType: resolvedType,
      duration: doc.duration || '3 Months',
      institution: doc.college,
      skills: `${doc.degree || ''} ${doc.branch || ''}`.trim() || (isOffer ? 'Engineering & Technology Track' : undefined),
      issueDate: doc.created_at
        ? new Date(doc.created_at).toLocaleDateString('en-US', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })
        : 'Verified',
      status: 'valid',
    };

    return {
      verified: true,
      statusText: 'VALID',
      source,
      certificate: record,
    };
  };

  try {
    const { data: docData } = await supabase
      .from('uploaded_documents')
      .select('*')
      .ilike('unique_id', cleanId)
      .limit(1)
      .maybeSingle();

    if (docData) {
      return mapDocToCertificate(docData, 'supabase_uploaded_documents');
    }
  } catch {
    // ignore
  }

  // Also check IndexedDB for offline resilience
  try {
    const localDocs = await idbGetAllDocs();
    const localMatch = localDocs.find(
      (d) => d.unique_id.toLowerCase() === cleanId.toLowerCase()
    );
    if (localMatch) {
      return mapDocToCertificate(localMatch, 'local_storage_document');
    }
  } catch {
    // ignore
  }

  // 2. Client fallback matching against official samples
  const match = Object.entries(SAMPLE_CERTIFICATES).find(
    ([key]) => key.toLowerCase() === cleanId.toLowerCase()
  );

  if (match) {
    const cert = match[1];
    const isRevoked = cert.status === 'revoked';
    return {
      verified: !isRevoked,
      statusText: isRevoked ? 'REVOKED' : 'VALID',
      source: 'sample_registry',
      certificate: cert,
    };
  }

  return {
    verified: false,
    statusText: 'NOT FOUND',
    message: 'Document could not be verified. Please check the Document ID and try again.',
  };
}
