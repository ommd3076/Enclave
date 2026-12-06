import { useEffect, useState } from 'react';
import { Award, CheckCircle2, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { getCertificates, verifyCertificate } from '../../services/vaultApi';
import type { X509Certificate } from '../../types/vault';

interface X509PkiViewProps {
  searchQuery: string;
  refreshToken: number;
  onVaultChanged: () => void;
}

export function X509PkiView({
  searchQuery,
  refreshToken,
  onVaultChanged,
}: X509PkiViewProps) {
  const [certs, setCerts] = useState<X509Certificate[]>([]);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifiedBanner, setVerifiedBanner] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCertificates().then((data) => {
      if (active) setCerts(data);
    });
    return () => {
      active = false;
    };
  }, [refreshToken]);

  const rootCa = certs.find((c) => c.role === 'Root CA');
  const q = searchQuery.trim().toLowerCase();
  const leafCerts = certs.filter((c) => {
    if (c.role === 'Root CA') return false;
    if (!q) return true;
    return (
      c.commonName.toLowerCase().includes(q) ||
      c.organization.toLowerCase().includes(q) ||
      c.serialNumber.toLowerCase().includes(q)
    );
  });

  const handleVerify = async (certId: string) => {
    setVerifyingId(certId);
    try {
      const updated = await verifyCertificate(certId);
      setCerts(await getCertificates());
      setVerifiedBanner(
        `Verified X.509 chain for ${updated.commonName} (Serial ${updated.serialNumber}) against ENCLAVE Root CA G2.`
      );
      onVaultChanged();
    } finally {
      setVerifyingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Root CA Trust Anchor Card */}
      {rootCa && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className="overflow-hidden rounded-[12px] border border-[#EAECEF] bg-white dark:border-[#171B24] dark:bg-[#0B0D11]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F2F5] bg-[#FAFAFB] px-4 py-3 dark:border-[#151821] dark:bg-[#090B0F]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
              <Award className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
              <span>ROOT CERTIFICATE AUTHORITY (TRUST ANCHOR)</span>
            </div>
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.95 }}
              disabled={verifyingId === rootCa.id}
              onClick={() => handleVerify(rootCa.id)}
              className="flex h-7 items-center gap-1.5 rounded-[7px] border border-[#E6E8EC] bg-white px-2.5 text-[11.5px] font-semibold text-[#181A1F] transition-colors hover:bg-[#F3F4F6] disabled:opacity-50 dark:border-[#1E232E] dark:bg-[#0F1219] dark:text-[#F4F5F7] dark:hover:bg-[#171C26]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
              <span>Verify Root Chain</span>
            </motion.button>
          </div>

          <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
            <div>
              <div className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">Common Name</div>
              <div className="mt-0.5 text-[14px] font-bold text-[#14161A] dark:text-[#F4F5F7]">
                {rootCa.commonName}
              </div>
              <div className="text-[11.5px] text-[#6B7280] dark:text-[#8E95A5]">
                {rootCa.organization}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
                Serial &amp; Algorithm
              </div>
              <div className="mt-0.5 font-mono text-[12px] font-semibold text-[#181A1F] dark:text-[#E5E7EB]">
                {rootCa.serialNumber}
              </div>
              <div className="font-mono text-[11px] text-[#6B7280] dark:text-[#8E95A5]">
                {rootCa.algorithm} · Valid {rootCa.validFrom} → {rootCa.validTo}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
                SHA-256 Fingerprint
              </div>
              <div className="mt-0.5 break-all font-mono text-[11px] text-[#181A1F] dark:text-[#CBD5E1]">
                {rootCa.fingerprintSha256}
              </div>
            </div>
          </div>
        </motion.section>
      )}

      <AnimatePresence>
        {verifiedBanner && (
          <motion.div
            key={verifiedBanner}
            role="status"
            initial={{ opacity: 0, y: -6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="flex items-center gap-2 rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-[12px] font-medium text-[#14532D] dark:border-[#14532D] dark:bg-[#0B2216] dark:text-[#6EE7B7]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#34D399]" />
            <span>{verifiedBanner}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Issued User & Service Certificates Table */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.06 }}
        className="overflow-hidden rounded-[12px] border border-[#EAECEF] bg-white dark:border-[#171B24] dark:bg-[#0B0D11]"
      >
        <div className="flex items-center justify-between border-b border-[#F1F2F5] bg-[#FAFAFB] px-4 py-3 dark:border-[#151821] dark:bg-[#090B0F]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.04em] text-[#4B5563] dark:text-[#A1A7B5]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#6B7280] dark:text-[#7C8496]" />
            <span>ISSUED USER &amp; SERVICE CERTIFICATES ({leafCerts.length})</span>
          </div>
          <span className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
            Signed by ENCLAVE Root CA G2
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#F1F2F5] text-[10.5px] font-semibold tracking-[0.04em] text-[#8E939D] dark:border-[#151821] dark:text-[#6F7685]">
                <th className="px-4 py-2.5">SUBJECT CN</th>
                <th className="px-3 py-2.5">ROLE</th>
                <th className="px-3 py-2.5">SERIAL</th>
                <th className="px-3 py-2.5">ALGORITHM</th>
                <th className="px-3 py-2.5">VALID UNTIL</th>
                <th className="px-3 py-2.5">STATUS</th>
                <th className="px-4 py-2.5 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6] text-[12px] dark:divide-[#151821]">
              {leafCerts.map((cert, idx) => (
                <motion.tr
                  key={cert.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.035, duration: 0.2 }}
                  className="transition-colors hover:bg-[#FAFAFB] dark:hover:bg-[#0F1219]"
                >
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#14161A] dark:text-[#F4F5F7]">
                      {cert.commonName}
                    </div>
                    <div className="text-[11px] text-[#8E939D] dark:text-[#6F7685]">
                      {cert.organization}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-[#4B5563] dark:text-[#A1A7B5]">
                    {cert.role}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-[#6B7280] dark:text-[#8E95A5]">
                    {cert.serialNumber}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11px] text-[#374151] dark:text-[#CBD5E1]">
                    {cert.algorithm}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-mono text-[11.5px] tabular-nums text-[#374151] dark:text-[#CBD5E1]">
                    {cert.validTo}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <motion.span
                      key={`${cert.id}-${cert.status}-${cert.lastVerifiedAt ?? ''}`}
                      initial={{ scale: 0.88 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                      className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#15803D] dark:text-[#34D399]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {cert.status}
                    </motion.span>
                    {cert.lastVerifiedAt && (
                      <div className="font-mono text-[10px] text-[#8E939D] dark:text-[#6F7685]">
                        Checked {cert.lastVerifiedAt.slice(11, 19)}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      disabled={verifyingId === cert.id}
                      onClick={() => handleVerify(cert.id)}
                      aria-label={`Verify certificate for ${cert.commonName}`}
                      className="rounded-[7px] border border-[#E2E4EA] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#181A1F] transition-colors hover:bg-[#1E2025] hover:text-white disabled:opacity-50 dark:border-[#1E232E] dark:bg-[#0F1219] dark:text-[#F4F5F7] dark:hover:border-[#F4F5F7] dark:hover:bg-[#F4F5F7] dark:hover:text-[#08090C]"
                    >
                      {verifyingId === cert.id ? 'Verifying...' : 'Verify'}
                    </motion.button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.section>
    </div>
  );
}
