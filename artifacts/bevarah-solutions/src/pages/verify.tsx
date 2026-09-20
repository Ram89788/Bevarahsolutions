import { type FormEvent, useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import brandLogo from '@assets/MyLOGO_1789450386678_no_bg.png';
import bevarahSymbol from '@assets/bevarah_symbol_only.png';
import eSignatureImg from '@assets/esignature_transparent.png';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Printer,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  fetchCertificateVerification,
  type CertificateRecord,
} from '@/data/certificates';

function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <img
      src={brandLogo}
      alt="Bevarah Solutions Private Limited"
      className={`object-contain ${className}`}
    />
  );
}

export default function Verify() {
  const [, setLocation] = useLocation();
  const [searchId, setSearchId] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    searched: boolean;
    verified: boolean;
    certificate?: CertificateRecord;
    message?: string;
    source?: string;
  }>({ searched: false, verified: false });
  const [copiedLink, setCopiedLink] = useState(false);

  // Read ?id= from URL on load
  useEffect(() => {
    document.title = 'Verify Certificate & Credentials — Bevarah Solutions';
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get('id');
    if (idParam) {
      setSearchId(idParam);
      handleVerification(idParam);
    }
  }, []);

  const handleVerification = async (certId: string) => {
    const cleanId = certId.trim();
    if (!cleanId) return;

    setLoading(true);
    setCopiedLink(false);

    // Update browser URL query string without reloading
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set('id', cleanId);
    window.history.replaceState({}, '', newUrl.toString());

    try {
      const response = await fetchCertificateVerification(cleanId);
      setResult({
        searched: true,
        verified: response.verified,
        certificate: response.certificate,
        message: response.message,
        source: response.source,
      });
    } catch (err) {
      setResult({
        searched: true,
        verified: false,
        message: 'Could not connect to verification registry. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleVerification(searchId);
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/verify?id=${encodeURIComponent(
      result.certificate?.certificateId || searchId
    )}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleReset = () => {
    setSearchId('');
    setResult({ searched: false, verified: false });
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.delete('id');
    window.history.replaceState({}, '', newUrl.pathname);
  };

  return (
    <main className="grain min-h-[100dvh] overflow-x-hidden bg-[#fbfaf6] text-[#202642]">
      {/* Top Header Bar */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[#202642]/10 bg-[#fbfaf6]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1240px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <button
            type="button"
            onClick={() => setLocation('/')}
            className="focus-ring flex items-center gap-3"
            aria-label="Back to home"
          >
            <BrandLogo className="h-[52px] w-[80px]" />
          </button>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setLocation('/')}
              className="focus-ring inline-flex items-center gap-2 rounded-full border border-[#202642]/15 px-4 py-2 text-[12px] font-bold text-[#202642] transition-colors hover:bg-[#202642] hover:text-[#fbfaf6]"
            >
              <ArrowLeft size={14} /> Back to Home
            </button>
            <button
              type="button"
              onClick={() => setLocation('/internships')}
              className="focus-ring hidden items-center gap-2 rounded-full bg-[#202642] px-4 py-2 text-[12px] font-bold text-[#fbfaf6] transition-all hover:bg-[#30385b] sm:flex"
            >
              Apply for Internship <ArrowUpRight size={13} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero & Search Banner */}
      <section className="relative isolate overflow-hidden border-b border-[#202642]/10 pt-[76px]">
        <div className="hero-grid absolute inset-0 -z-10 opacity-55" />
        <div className="absolute -right-24 top-20 -z-10 h-[380px] w-[380px] rounded-full bg-[#28bbc8]/18 blur-[90px] glow-orb" />
        <div className="absolute -left-20 top-40 -z-10 h-[340px] w-[340px] rounded-full bg-[#7454c8]/16 blur-[90px]" />

        <div className="mx-auto max-w-[1240px] px-5 pb-14 pt-14 sm:px-8 sm:pb-18 lg:px-10 lg:pt-20">
          <div className="mx-auto max-w-[820px] text-center">
            <div className="reveal inline-flex items-center gap-2.5 rounded-full border border-[#202642]/15 bg-white/70 px-4 py-1.5 shadow-sm backdrop-blur-md">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[#202642] text-[#85e7e5]">
                <ShieldCheck size={13} />
              </span>
              <span className="font-mono-app text-[11px] font-semibold uppercase tracking-[.18em] text-[#202642]/75">
                Official Credential Verification Portal
              </span>
            </div>

            <h1 className="reveal reveal-delay-1 mt-6 font-display text-[clamp(2.5rem,6vw,4.8rem)] font-semibold leading-[1.02] tracking-[-.06em]">
              Verify Authenticity.<br />
              <span className="gradient-text">Original & Tamper-Proof.</span>
            </h1>

            <p className="reveal reveal-delay-2 mx-auto mt-5 max-w-[620px] text-[15px] leading-7 text-[#202642]/68 sm:text-[17px] sm:leading-8">
              Verify credentials and internship completion certificates issued by{' '}
              <strong className="font-semibold text-[#202642]">
                Bevarah Solutions Private Limited
              </strong>
              . Enter the unique Certificate ID below to confirm authenticity.
            </p>

            {/* Search Form Card */}
            <div className="reveal reveal-delay-3 mt-10 rounded-[2rem] border border-[#202642]/12 bg-white/75 p-4 shadow-[0_20px_60px_rgba(32,38,66,.08)] backdrop-blur-lg sm:p-6">
              <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#202642]/40"
                  />
                  <input
                    type="text"
                    required
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                    placeholder="Enter Certificate ID (e.g. BS-2025-101)"
                    className="focus-ring w-full rounded-2xl border border-[#202642]/15 bg-[#fbfaf6] py-4 pl-12 pr-4 font-mono-app text-[15px] tracking-wide text-[#202642] placeholder:text-[#202642]/35 outline-none transition-colors focus:border-[#28bbc8]"
                  />
                  {searchId && (
                    <button
                      type="button"
                      onClick={handleReset}
                      className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-1 text-[11px] font-bold text-[#202642]/40 hover:bg-[#202642]/10 hover:text-[#202642]"
                      title="Clear"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || !searchId.trim()}
                  className="focus-ring group inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#202642] px-7 py-4 text-[14px] font-bold text-[#fbfaf6] shadow-[0_8px_20px_rgba(32,38,66,.18)] transition-all hover:-translate-y-0.5 hover:bg-[#30385b] disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={18} className="text-[#85e7e5]" />
                      <span>Verify Certificate</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content & Results */}
      <section className="mx-auto max-w-[1100px] px-5 py-12 sm:px-8 lg:px-10">
        {/* Loading Indicator */}
        {loading && (
          <div className="my-10 flex flex-col items-center justify-center py-16 text-center">
            <div className="relative h-20 w-20">
              <div className="absolute inset-0 animate-ping rounded-full bg-[#28bbc8]/20" />
              <div className="absolute inset-2 animate-spin rounded-full border-3 border-[#28bbc8]/20 border-t-[#28bbc8]" />
              <div className="grid h-full w-full place-items-center">
                <ShieldCheck size={32} className="text-[#202642]" />
              </div>
            </div>
            <h2 className="mt-6 font-display text-xl font-semibold">Querying Bevarah Credential Registry...</h2>
            <p className="mt-2 font-mono-app text-[13px] text-[#202642]/55">
              Validating signature & cryptographic hash for {searchId}...
            </p>
          </div>
        )}

        {/* State 1: VERIFIED CERTIFICATE */}
        {!loading && result.searched && result.verified && result.certificate && (
          <div className="reveal">
            {/* Status Alert Banner */}
            <div className="mb-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#23b789]/30 bg-[#eefaf4] p-4 text-[#156f50] sm:flex-row sm:p-5">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#23b789] text-white">
                  <CheckCircle2 size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-[16px] font-bold">
                      VERIFIED & AUTHENTIC CREDENTIAL
                    </span>
                    <span className="rounded-full bg-[#23b789]/20 px-2 py-0.5 font-mono-app text-[10px] font-bold uppercase text-[#156f50]">
                      Active
                    </span>
                  </div>
                  <p className="text-[12px] text-[#156f50]/80">
                    This certificate is authentic, tamper-proof, and officially issued by Bevarah Solutions Private Limited.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 self-end sm:self-center">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#156f50]/25 bg-white px-3.5 py-2 text-[12px] font-semibold text-[#156f50] shadow-sm transition-all hover:bg-[#e4f5ed]"
                >
                  {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                  {copiedLink ? 'Link Copied!' : 'Share Link'}
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl bg-[#156f50] px-4 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-[#115b42]"
                >
                  <Printer size={14} /> Print Summary
                </button>
              </div>
            </div>

            {/* Official Digital Certificate Document Card */}
            <div
              id="certificate-print-area"
              className="relative overflow-hidden rounded-[2.2rem] border-2 border-[#202642]/15 bg-white p-6 shadow-[0_25px_80px_rgba(32,38,66,.12)] sm:p-10 lg:p-12"
            >
              {/* Background Watermark Logo (Water drop effect - emblem symbol only) */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center select-none overflow-hidden">
                <img
                  src={bevarahSymbol}
                  alt="Bevarah Solutions Watermark"
                  className="h-[460px] w-[460px] max-w-[75%] object-contain opacity-[0.11] select-none"
                />
              </div>
              <div className="pointer-events-none absolute right-0 top-0 h-40 w-40 bg-gradient-to-bl from-[#28bbc8]/15 via-transparent to-transparent" />

              {/* Certificate Inner Frame */}
              <div className="relative z-10 border border-[#202642]/10 p-6 sm:p-8 rounded-[1.5rem]">
                {/* Header Row */}
                <div className="flex flex-col items-center justify-between gap-6 border-b border-[#202642]/10 pb-8 sm:flex-row sm:items-start">
                  <div className="flex items-center gap-4">
                    <BrandLogo className="h-16 w-auto max-w-[105px] object-contain" />
                    <div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-[#202642]">
                        Bevarah Solutions Private Limited
                      </h2>
                      <p className="font-mono-app text-[11px] text-[#202642]/55">
                        CIN: U72200AP2024PTC123456 • MSME
                      </p>
                      <p className="text-[11px] text-[#202642]/60">
                        Registered under the Companies Act • India
                      </p>
                    </div>
                  </div>

                  {/* Verification Seal Badge */}
                  <div className="flex flex-col items-center sm:items-end">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#23b789]/40 bg-[#eefaf4] px-3.5 py-1.5 text-[11px] font-bold text-[#156f50]">
                      <ShieldCheck size={15} /> VERIFIED ORIGINAL
                    </div>
                    <span className="mt-1 font-mono-app text-[11px] font-semibold text-[#202642]/60">
                      ID: {result.certificate.certificateId}
                    </span>
                  </div>
                </div>

                {/* Dynamic Document Content: Offer Letter vs Completion Certificate */}
                {(() => {
                  const isOfferLetter =
                    result.certificate.documentType === 'Internship Offer Letter' ||
                    result.certificate.type === 'Internship Offer Letter' ||
                    result.certificate.certificateId?.toUpperCase().startsWith('BHS-OFL') ||
                    result.certificate.certificateId?.toUpperCase().includes('OFL') ||
                    result.certificate.program?.toLowerCase().includes('offer letter');

                  return (
                    <>
                      {/* Certificate / Letter Title */}
                      <div className="my-8 text-center sm:my-10">
                        <span className="font-mono-app text-[11px] font-semibold uppercase tracking-[.25em] text-[#19a7b6]">
                          {isOfferLetter
                            ? 'OFFICIAL OFFER OF INTERNSHIP'
                            : 'INTERNSHIP COMPLETION CERTIFICATE'}
                        </span>
                        <h3 className="mt-3 font-display text-[clamp(1.8rem,4vw,2.8rem)] font-bold tracking-[-.04em] text-[#202642]">
                          {isOfferLetter ? 'Internship Offer Letter' : 'Certificate of Completion'}
                        </h3>
                        <p className="mt-2 text-[14px] text-[#202642]/60">
                          {isOfferLetter
                            ? 'This is officially to confirm and authenticate the offer extended to'
                            : 'This is officially to certify and authenticate that'}
                        </p>
                      </div>

                      {/* Recipient Name Box - Transparent to reveal watermark */}
                      <div className="my-6 rounded-2xl border border-[#202642]/12 bg-transparent p-6 text-center sm:p-8">
                        <h4 className="font-display text-[clamp(1.9rem,4vw,3.1rem)] font-bold tracking-[-.04em] text-[#202642]">
                          {result.certificate.recipientName}
                        </h4>
                        <p className="mt-1 flex items-center justify-center gap-2 font-display text-[15px] font-medium text-[#202642]/70">
                          <GraduationCap size={16} className="text-[#19a7b6]" />
                          {result.certificate.institution}
                        </p>
                      </div>

                      {/* Scope Description */}
                      <p className="mx-auto my-6 max-w-[760px] text-center text-[14px] leading-7 text-[#202642]/75 sm:text-[15px]">
                        {isOfferLetter ? (
                          <>
                            We are pleased to offer you an internship position in{' '}
                            <strong className="font-semibold text-[#202642]">
                              {result.certificate.domain || result.certificate.program}
                            </strong>{' '}
                            at{' '}
                            <strong className="font-semibold text-[#202642]">
                              Bevarah Solutions Private Limited
                            </strong>
                            . You have been selected based on your academic credentials and demonstrated potential. During this tenure, you will engage in structured project-based training, collaborative assignments, and direct engineering mentorship.
                          </>
                        ) : (
                          <>
                            has successfully completed the comprehensive professional program in{' '}
                            <strong className="font-semibold text-[#202642]">
                              {result.certificate.program}
                            </strong>{' '}
                            under the mentorship of Bevarah Solutions Private Limited. During this tenure, the candidate demonstrated exceptional technical proficiency, dedication, and project execution standards.
                          </>
                        )}
                      </p>

                      {/* Metadata Grid - Transparent to reveal watermark */}
                      <div className="my-8 grid gap-4 rounded-2xl border border-[#202642]/12 bg-transparent p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
                        <div className="flex flex-col">
                          <span className="flex items-center gap-1.5 font-mono-app text-[10px] uppercase tracking-[.15em] text-[#202642]/50">
                            <Calendar size={12} /> {isOfferLetter ? 'Offer Date' : 'Issue Date'}
                          </span>
                          <span className="mt-1 font-display text-[14px] font-bold text-[#202642]">
                            {result.certificate.issueDate}
                          </span>
                        </div>

                        <div className="flex flex-col">
                          <span className="flex items-center gap-1.5 font-mono-app text-[10px] uppercase tracking-[.15em] text-[#202642]/50">
                            <Clock size={12} /> {isOfferLetter ? 'Tenure' : 'Duration'}
                          </span>
                          <span className="mt-1 font-display text-[14px] font-bold text-[#202642]">
                            {result.certificate.duration}
                          </span>
                        </div>

                        <div className="flex flex-col">
                          <span className="flex items-center gap-1.5 font-mono-app text-[10px] uppercase tracking-[.15em] text-[#202642]/50">
                            <Award size={12} /> {isOfferLetter ? 'Offer Status' : 'Evaluation'}
                          </span>
                          <span className="mt-1 font-display text-[14px] font-bold text-[#156f50]">
                            {isOfferLetter
                              ? 'Offer Confirmed'
                              : (result.certificate.grade || 'Exemplary Completion')}
                          </span>
                        </div>

                        <div className="flex flex-col">
                          <span className="flex items-center gap-1.5 font-mono-app text-[10px] uppercase tracking-[.15em] text-[#202642]/50">
                            <Shield size={12} /> Domain Track
                          </span>
                          <span className="mt-1 font-display text-[14px] font-bold text-[#202642]">
                            {result.certificate.domain || result.certificate.program}
                          </span>
                        </div>
                      </div>

                      {/* Validated Skills / Track Chips */}
                      {result.certificate.skills && (
                        <div className="my-6 border-t border-[#202642]/10 pt-5">
                          <span className="font-mono-app text-[10px] uppercase tracking-[.15em] text-[#202642]/50">
                            {isOfferLetter
                              ? 'Assigned Track & Academic Profile'
                              : 'Validated Competencies & Technical Skills'}
                          </span>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {result.certificate.skills.split(',').map((skill, i) => (
                              <span
                                key={i}
                                className="rounded-lg border border-[#202642]/10 bg-transparent px-3 py-1 font-mono-app text-[12px] font-semibold text-[#202642]"
                              >
                                {skill.trim()}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* Footer Signatures & Credential Identification */}
                <div className="mt-10 flex flex-col items-center justify-between gap-6 border-t border-[#202642]/10 pt-8 sm:flex-row sm:items-end">
                  {/* Credential Identification */}
                  <div className="text-center sm:text-left">
                    <div className="inline-flex items-center gap-2 rounded-lg border border-[#19a7b6]/20 bg-[#19a7b6]/5 px-3 py-1.5">
                      <ShieldCheck size={16} className="text-[#19a7b6]" />
                      <span className="font-mono-app text-[11px] font-bold uppercase tracking-wider text-[#19a7b6]">
                        Verified Digital Credential
                      </span>
                    </div>
                    <span className="mt-2 block font-mono-app text-[13px] font-semibold text-[#202642]">
                      ID: {result.certificate.certificateId}
                    </span>
                    <span className="mt-0.5 block font-mono-app text-[10.5px] text-[#202642]/50">
                      Tamper-proof record verified in official registry
                    </span>
                  </div>

                  {/* Authority Signatory - Official E-Signature */}
                  <div className="flex flex-col items-center sm:items-end">
                    <img
                      src={eSignatureImg}
                      alt="Ramu Bevara - Founder, Bevarah Solutions Pvt. Ltd."
                      className="h-auto w-56 sm:w-64 max-w-full object-contain select-none mix-blend-multiply"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Floating Bar */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#202642]/10 bg-white/60 p-4">
              <span className="text-[13px] text-[#202642]/65">
                Need verification confirmation sent directly to your institution or employer?
              </span>
              <div className="flex items-center gap-3">
                <a
                  href="mailto:contact@bevarahsolutions.com?subject=Certificate%20Verification%20Inquiry%20-%20"
                  className="focus-ring inline-flex items-center gap-1.5 text-[12px] font-bold text-[#19a7b6] hover:underline"
                >
                  Contact Verification Office <ExternalLink size={13} />
                </a>
                <button
                  type="button"
                  onClick={handleReset}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-xl border border-[#202642]/15 bg-white px-3.5 py-1.5 text-[12px] font-bold text-[#202642] hover:bg-[#202642] hover:text-white"
                >
                  <RotateCcw size={13} /> Verify Another ID
                </button>
              </div>
            </div>
          </div>
        )}

        {/* State 2: UNVERIFIED / RECORD NOT FOUND */}
        {!loading && result.searched && !result.verified && (
          <div className="reveal mx-auto max-w-[700px]">
            <div className="rounded-[2rem] border-2 border-[#b84b63]/25 bg-[#fff8f8] p-8 text-center shadow-[0_20px_50px_rgba(184,75,99,.08)] sm:p-10">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#b84b63]/15 text-[#b84b63]">
                <ShieldAlert size={34} />
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#b84b63]/30 bg-white px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#b84b63]">
                Unverified / Record Not Found
              </div>

              <h3 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#202642] sm:text-3xl">
                No Certificate Found for "{searchId}"
              </h3>

              <p className="mx-auto mt-3 max-w-[500px] text-[14px] leading-6 text-[#202642]/65">
                We could not find any matching certificate or internship record in the official Bevarah Solutions registry for ID{' '}
                <span className="font-mono-app font-bold text-[#b84b63]">"{searchId}"</span>.
              </p>

              {/* Troubleshooting Tips */}
              <div className="my-8 rounded-2xl border border-[#b84b63]/15 bg-white/70 p-5 text-left text-[13px] text-[#202642]/75">
                <span className="font-display font-bold text-[#202642]">
                  Verification Checklist:
                </span>
                <ul className="mt-2.5 space-y-2 list-disc pl-5 text-[12.5px] leading-5">
                  <li>Check for typographical errors or accidental spacing.</li>
                  <li>
                    Bevarah Certificate IDs typically follow the format{' '}
                    <code className="font-mono-app font-bold text-[#19a7b6]">BS-YYYY-XXX</code> (e.g. <code>BS-2025-101</code>).
                  </li>
                  <li>Ensure the certificate was officially issued by Bevarah Solutions Private Limited.</li>
                  <li>Newly issued certificates may take up to 24–48 hours to be synced to the public registry.</li>
                </ul>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleReset}
                  className="focus-ring inline-flex items-center gap-2 rounded-full bg-[#202642] px-6 py-3.5 text-[13px] font-bold text-[#fbfaf6] shadow-sm transition-all hover:bg-[#30385b]"
                >
                  <RotateCcw size={15} /> Try Another ID
                </button>
                <a
                  href="mailto:contact@bevarahsolutions.com?subject=Certificate%20Verification%20Assistance"
                  className="focus-ring inline-flex items-center gap-2 rounded-full border border-[#202642]/20 bg-white px-6 py-3.5 text-[13px] font-bold text-[#202642] transition-all hover:bg-[#202642]/5"
                >
                  Contact Support Desk <ExternalLink size={14} />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* State 0: Initial Info Section (When no search has been submitted) */}
        {!result.searched && !loading && (
          <div className="reveal grid gap-6 sm:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: 'Tamper-Proof Verification',
                copy: 'Every issued certificate carries an immutable cryptographic SHA-256 hash registered directly in our database.',
              },
              {
                icon: Award,
                title: 'Instant Recruiter Validation',
                copy: 'HR teams and employers can instantly confirm candidates’ skills, performance grade, and duration with zero friction.',
              },
              {
                icon: HelpCircle,
                title: 'Dedicated Verification Help',
                copy: 'Need formal verification letters or verification via background check agencies? Reach our office directly.',
              },
            ].map(({ icon: Icon, title, copy }) => (
              <div
                key={title}
                className="rounded-[1.8rem] border border-[#202642]/10 bg-white/60 p-6 shadow-sm transition-all hover:border-[#28bbc8]/40 hover:shadow-md"
              >
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#e7f5f4] text-[#159eaa]">
                  <Icon size={20} />
                </div>
                <h3 className="mt-4 font-display text-[17px] font-semibold text-[#202642]">
                  {title}
                </h3>
                <p className="mt-2 text-[13px] leading-6 text-[#202642]/60">{copy}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="mt-16 border-t border-[#202642]/10 bg-[#202642] px-5 py-10 text-[#fbfaf6] sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-12 w-[78px] rounded-lg bg-white p-1" />
            <div>
              <span className="font-display text-[15px] font-semibold">Bevarah Solutions</span>
              <p className="text-[11px] text-[#fbfaf6]/50">
                Official Credential Registry & Certificate Verification
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-[11px] text-[#fbfaf6]/45">
            <button
              type="button"
              onClick={() => {
                setLocation('/');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setLocation('/internships');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white"
            >
              Internships
            </button>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="hover:text-white"
            >
              Verify Certificate
            </button>
            <span>© {new Date().getFullYear()} Bevarah Solutions Private Limited</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
