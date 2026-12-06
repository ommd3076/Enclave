import type {
  AuditLogEntry,
  AvalancheMetric,
  DashboardMetrics,
  DealRoom,
  DhHandshakeRequest,
  DhHandshakeResult,
  EnvelopeDetail,
  IssueTicketInput,
  KerberosTicket,
  LatencyPoint,
  LegacyDesFile,
  ProtectionMixSlice,
  RecentAccessItem,
  SealFileInput,
  TimeframeOption,
  UnsealResult,
  VaultFile,
  VaultSearchResult,
  VerificationMatrixRow,
  X509Certificate,
} from '../types/vault';

interface VaultInternalState {
  rooms: DealRoom[];
  files: VaultFile[];
  envelopes: Record<string, EnvelopeDetail>;
  tickets: KerberosTicket[];
  certificates: X509Certificate[];
  auditLogs: AuditLogEntry[];
  legacyDesFiles: LegacyDesFile[];
  blockedThreatsCount: number;
  migratedDesCount: number;
  nextIdCounter: number;
}

function deterministicHex(seed: string, length: number): string {
  let hash = 2166136261;
  let out = '';
  for (let i = 0; i < length; i++) {
    const ch = seed.charCodeAt(i % seed.length);
    hash ^= ch + i * 31;
    hash = Math.imul(hash, 16777619) >>> 0;
    out += ((hash >>> ((i % 4) * 4)) & 0xf).toString(16);
  }
  return out;
}

function flipSingleHexBit(hex: string): string {
  if (!hex.length) return hex;
  const idx = Math.min(6, hex.length - 1);
  const nibble = parseInt(hex[idx], 16);
  const flipped = (nibble ^ 0x1).toString(16);
  return hex.slice(0, idx) + flipped + hex.slice(idx + 1);
}

function formatNowTimestamp(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `2026-12-05 ${hh}:${mm}:${ss} UTC`;
}

function createInitialState(): VaultInternalState {
  const rooms: DealRoom[] = [
    {
      id: 'room-04',
      code: 'ROOM-04',
      name: 'SERIES-A LEGAL DILIGENCE',
      classification: 'Restricted · Counsel Only',
      custodian: 'Dr. Elena Vance',
      cipherPolicy: 'AES-256-CBC + HMAC-SHA256 + ElGamal',
      fileCount: 5,
      activeTickets: 3,
      lastActivity: '2 mins ago',
    },
    {
      id: 'room-07',
      code: 'ROOM-07',
      name: 'M&A DUE DILIGENCE',
      classification: 'Confidential · Syndicate',
      custodian: 'Marcus Lindqvist',
      cipherPolicy: 'AES-256-CBC + Auth DH (2048-bit)',
      fileCount: 4,
      activeTickets: 2,
      lastActivity: '18 mins ago',
    },
    {
      id: 'room-12',
      code: 'ROOM-12',
      name: 'IP PATENT VAULT',
      classification: 'Top Secret · Hardware HSM',
      custodian: 'Dr. Elena Vance',
      cipherPolicy: 'AES-256-CBC + RSA-2048 + RSA-PRNG',
      fileCount: 3,
      activeTickets: 1,
      lastActivity: '1 hour ago',
    },
    {
      id: 'room-01',
      code: 'ROOM-01',
      name: 'BOARD AUDIT ARCHIVE',
      classification: 'Compliance · Immutable',
      custodian: 'Priya Subramanian',
      cipherPolicy: 'AES-256-CBC + X.509 Chain',
      fileCount: 3,
      activeTickets: 1,
      lastActivity: '3 hours ago',
    },
  ];

  const files: VaultFile[] = [
    {
      id: 'file-101',
      roomId: 'room-04',
      roomCode: 'ROOM-04',
      fileName: 'SeriesA_TermSheet_Final.evlt',
      sizeKb: 1420,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: '8f4c9a12b7e305d942f018c6ab732e5f1d90a4c7b2e6f113d8c4a092e71f4b02',
      elgamalSigStatus: 'Verified',
      activeTickets: 2,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: '2026-12-05 14:12 UTC',
      sealedBy: 'Dr. Elena Vance',
    },
    {
      id: 'file-102',
      roomId: 'room-04',
      roomCode: 'ROOM-04',
      fileName: 'CapTable_ProForma_Q4.evlt',
      sizeKb: 890,
      cipher: 'AES-256 + Auth DH',
      keyExchange: 'Auth DH',
      sha256: '3a7e19c4d0f82b615e9a34c20f8b67d1e42a9c50f18b73e2c64d09a81f3b5e11',
      elgamalSigStatus: 'Verified',
      activeTickets: 1,
      tampered: false,
      rsaPrngUsed: false,
      sealedAt: '2026-12-05 13:45 UTC',
      sealedBy: 'Dr. Elena Vance',
    },
    {
      id: 'file-103',
      roomId: 'room-04',
      roomCode: 'ROOM-04',
      fileName: 'IP_Assignment_ScheduleB.evlt',
      sizeKb: 2340,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: '9d2b74e8a1c603f58e2b79d4a0c16f83e5d2a9b74c10e8f3b6a2d50c91e4f73a',
      elgamalSigStatus: 'Verified',
      activeTickets: 2,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: '2026-12-04 19:20 UTC',
      sealedBy: 'Marcus Lindqvist',
    },
    {
      id: 'file-104',
      roomId: 'room-04',
      roomCode: 'ROOM-04',
      fileName: 'BoardConsent_PreferredShares.evlt',
      sizeKb: 512,
      cipher: 'AES-256 + Auth DH',
      keyExchange: 'Auth DH',
      sha256: '6c1f82a9b4d057e39c1a68f2b4d90e71c3a8f52d6b0e91a4c7f2d80e5b3a6c19',
      elgamalSigStatus: 'Verified',
      activeTickets: 1,
      tampered: false,
      rsaPrngUsed: false,
      sealedAt: '2026-12-04 16:08 UTC',
      sealedBy: 'Dr. Elena Vance',
    },
    {
      id: 'file-105',
      roomId: 'room-04',
      roomCode: 'ROOM-04',
      fileName: 'Disclosure_Litigation_Memo.evlt',
      sizeKb: 1185,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: '5e8a41d7c2b906f14e8d35a7c9b20f64d1e8a53c7b90f24e6a1d8c35b0f7e29a',
      elgamalSigStatus: 'Verified',
      activeTickets: 1,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: '2026-12-03 11:30 UTC',
      sealedBy: 'Priya Subramanian',
    },
    {
      id: 'file-201',
      roomId: 'room-07',
      roomCode: 'ROOM-07',
      fileName: 'Acquisition_LOI_Draft3.evlt',
      sizeKb: 1640,
      cipher: 'AES-256 + Auth DH',
      keyExchange: 'Auth DH',
      sha256: '1b4e93c7a8d205f61b4c89e3a7d02f56c1e4b89a3d70f26e5c1b8a49d30f6e27',
      elgamalSigStatus: 'Verified',
      activeTickets: 2,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: '2026-12-05 11:05 UTC',
      sealedBy: 'Marcus Lindqvist',
    },
    {
      id: 'file-202',
      roomId: 'room-07',
      roomCode: 'ROOM-07',
      fileName: 'QualityOfEarnings_FY26.evlt',
      sizeKb: 4120,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: '7d3c60a5f9e148b27d3a50c9f1e84b62d7a3c05e9f14b82d6a3c90e5f14b78c2',
      elgamalSigStatus: 'Verified',
      activeTickets: 1,
      tampered: false,
      rsaPrngUsed: false,
      sealedAt: '2026-12-04 15:40 UTC',
      sealedBy: 'Marcus Lindqvist',
    },
    {
      id: 'file-203',
      roomId: 'room-07',
      roomCode: 'ROOM-07',
      fileName: 'Escrow_Waterfall_Model.evlt',
      sizeKb: 960,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: '4a9f28b1c6d307e54a9b18f6c3d07e25a4b9f81c6d30e75a2b4f98c1d630e7a5',
      elgamalSigStatus: 'Verified',
      activeTickets: 1,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: '2026-12-03 18:10 UTC',
      sealedBy: 'Dr. Elena Vance',
    },
    {
      id: 'file-204',
      roomId: 'room-07',
      roomCode: 'ROOM-07',
      fileName: 'Antitrust_HSR_Filing.evlt',
      sizeKb: 2790,
      cipher: 'AES-256 + Auth DH',
      keyExchange: 'Auth DH',
      sha256: '2c8d57e4a1f930b62c8e47d1a9f30b56e2c8d74a1f93b06e5c2d87a4f193b0e6',
      elgamalSigStatus: 'Verified',
      activeTickets: 0,
      tampered: false,
      rsaPrngUsed: false,
      sealedAt: '2026-12-02 09:55 UTC',
      sealedBy: 'Priya Subramanian',
    },
    {
      id: 'file-301',
      roomId: 'room-12',
      roomCode: 'ROOM-12',
      fileName: 'ZeroKnowledge_Circuit_Patent.evlt',
      sizeKb: 3150,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: 'a6e219f4b8c305d7a6f291e8b3c05d47f6a2e91b8c30d57f4a6e29b1c830d5f7',
      elgamalSigStatus: 'Verified',
      activeTickets: 1,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: '2026-12-05 08:22 UTC',
      sealedBy: 'Dr. Elena Vance',
    },
    {
      id: 'file-302',
      roomId: 'room-12',
      roomCode: 'ROOM-12',
      fileName: 'HSM_KeyCeremony_Transcript.evlt',
      sizeKb: 740,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: 'c4b831d9e2a706f5c4d813b2e7a06f95d4c8b13e2a70f65d9c4b81e3a270f6d5',
      elgamalSigStatus: 'Verified',
      activeTickets: 1,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: '2026-12-04 10:15 UTC',
      sealedBy: 'Dr. Elena Vance',
    },
    {
      id: 'file-303',
      roomId: 'room-12',
      roomCode: 'ROOM-12',
      fileName: 'Silicon_Mask_License.evlt',
      sizeKb: 1850,
      cipher: 'AES-256 + Auth DH',
      keyExchange: 'Auth DH',
      sha256: 'e9f542a8c1b603d7e9a524f1c6b03d87a9e5f24c1b60d37a8e9f52c4b160d3a7',
      elgamalSigStatus: 'Verified',
      activeTickets: 0,
      tampered: false,
      rsaPrngUsed: false,
      sealedAt: '2026-12-01 17:44 UTC',
      sealedBy: 'Marcus Lindqvist',
    },
    {
      id: 'file-401',
      roomId: 'room-01',
      roomCode: 'ROOM-01',
      fileName: 'SOC2_TypeII_Attestation.evlt',
      sizeKb: 2100,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: 'f1d763b9a4e208c5f1b736d4a2e08c95b1f7d36a4e20c85b9f1d73a6e420c8b5',
      elgamalSigStatus: 'Verified',
      activeTickets: 1,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: '2026-12-03 14:00 UTC',
      sealedBy: 'Priya Subramanian',
    },
    {
      id: 'file-402',
      roomId: 'room-01',
      roomCode: 'ROOM-01',
      fileName: 'BoardMinutes_Q3_2026.evlt',
      sizeKb: 620,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: 'd8a254c7f1b903e6d8c245a1f9b03e76c8d2a45f1b90e36c7d8a24f5b190e3c6',
      elgamalSigStatus: 'Verified',
      activeTickets: 0,
      tampered: false,
      rsaPrngUsed: false,
      sealedAt: '2026-12-02 13:18 UTC',
      sealedBy: 'Priya Subramanian',
    },
    {
      id: 'file-403',
      roomId: 'room-01',
      roomCode: 'ROOM-01',
      fileName: 'Crypto_Audit_Trail_Nov.evlt',
      sizeKb: 1310,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256: 'b3e975a2d6c401f8b3a957e6d4c01f28a3b9e57d6c40f18a2b3e95d7c640f1a8',
      elgamalSigStatus: 'Verified',
      activeTickets: 1,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: '2026-11-30 22:00 UTC',
      sealedBy: 'Dr. Elena Vance',
    },
  ];

  const envelopes: Record<string, EnvelopeDetail> = {};
  for (const file of files) {
    envelopes[file.id] = buildEnvelopeFromFile(file);
  }

  const tickets: KerberosTicket[] = [
    {
      id: 'KBT-9041',
      guestName: 'Hannah Sterling',
      guestEmail: 'h.sterling@meridianlaw.com',
      roomId: 'room-04',
      roomCode: 'ROOM-04',
      ttlRemaining: '03h 42m',
      ttlMinutes: 222,
      downloadsUsed: 2,
      maxDownloads: 5,
      status: 'Active',
      issuedAt: '2026-12-05 11:30 UTC',
      sessionKeyFingerprint: 'a4:9c:7e:12:f0:8b:3d:51',
    },
    {
      id: 'KBT-9042',
      guestName: 'David Park',
      guestEmail: 'dpark@apexventures.io',
      roomId: 'room-04',
      roomCode: 'ROOM-04',
      ttlRemaining: '18h 15m',
      ttlMinutes: 1095,
      downloadsUsed: 1,
      maxDownloads: 3,
      status: 'Active',
      issuedAt: '2026-12-05 09:10 UTC',
      sessionKeyFingerprint: '7f:2d:c8:44:19:e5:0a:9b',
    },
    {
      id: 'KBT-9043',
      guestName: 'Claire Moreau',
      guestEmail: 'cmoreau@lazard-advisory.eu',
      roomId: 'room-07',
      roomCode: 'ROOM-07',
      ttlRemaining: '01h 12m',
      ttlMinutes: 72,
      downloadsUsed: 3,
      maxDownloads: 4,
      status: 'Active',
      issuedAt: '2026-12-05 13:00 UTC',
      sessionKeyFingerprint: 'c1:8e:3a:09:6b:d2:f4:77',
    },
    {
      id: 'KBT-9044',
      guestName: 'Kenji Takahashi',
      guestEmail: 'ktakahashi@nikkeipatent.jp',
      roomId: 'room-12',
      roomCode: 'ROOM-12',
      ttlRemaining: '41h 05m',
      ttlMinutes: 2465,
      downloadsUsed: 0,
      maxDownloads: 2,
      status: 'Active',
      issuedAt: '2026-12-04 21:40 UTC',
      sessionKeyFingerprint: '5b:0f:92:d6:3c:81:e7:20',
    },
    {
      id: 'KBT-9045',
      guestName: 'Samuel Okafor',
      guestEmail: 's.okafor@kpmg-audit.co.uk',
      roomId: 'room-01',
      roomCode: 'ROOM-01',
      ttlRemaining: '06h 50m',
      ttlMinutes: 410,
      downloadsUsed: 1,
      maxDownloads: 3,
      status: 'Active',
      issuedAt: '2026-12-05 07:20 UTC',
      sessionKeyFingerprint: 'e2:41:7b:a8:55:0c:9d:63',
    },
    {
      id: 'KBT-9038',
      guestName: 'Victor Alvarez',
      guestEmail: 'valvarez@external-counsel.net',
      roomId: 'room-04',
      roomCode: 'ROOM-04',
      ttlRemaining: '00h 00m',
      ttlMinutes: 0,
      downloadsUsed: 4,
      maxDownloads: 4,
      status: 'Revoked',
      issuedAt: '2026-12-03 15:10 UTC',
      sessionKeyFingerprint: '90:1a:f3:6c:2e:84:b1:0d',
    },
  ];

  const certificates: X509Certificate[] = [
    {
      id: 'cert-root',
      commonName: 'ENCLAVE Root CA G2',
      organization: 'ENCLAVE Zero-Trust Infrastructure',
      role: 'Root CA',
      serialNumber: '00:E4:9A:2F:18:C7:50:01',
      issuer: 'CN=ENCLAVE Root CA G2 (Self-Signed)',
      algorithm: 'RSA-4096 / SHA-384',
      validFrom: '2024-01-01',
      validTo: '2034-01-01',
      fingerprintSha256: '4b:91:e2:7c:08:d3:5a:f1:90:c4:2e:6b:81:3f:a5:d9',
      status: 'Verified',
      lastVerifiedAt: '2026-12-05 14:00 UTC',
    },
    {
      id: 'cert-elena',
      commonName: 'Dr. Elena Vance',
      organization: 'ENCLAVE Legal Custody',
      role: 'Custodian',
      serialNumber: '04:7B:11:D8:92:0A:3E:44',
      issuer: 'CN=ENCLAVE Root CA G2',
      algorithm: 'ElGamal-2048 + RSA-2048',
      validFrom: '2026-01-15',
      validTo: '2027-01-15',
      fingerprintSha256: 'a9:3d:67:f0:1c:84:e2:5b:73:0a:9f:41:c6:28:d1:8e',
      status: 'Valid',
    },
    {
      id: 'cert-marcus',
      commonName: 'Marcus Lindqvist',
      organization: 'Nordic M&A Syndicate',
      role: 'Custodian',
      serialNumber: '04:7B:11:D8:92:0A:3E:59',
      issuer: 'CN=ENCLAVE Root CA G2',
      algorithm: 'ElGamal-2048 + RSA-2048',
      validFrom: '2026-02-01',
      validTo: '2027-02-01',
      fingerprintSha256: 'c2:58:14:9a:7e:03:b6:4d:8f:21:6c:a0:35:e9:74:1b',
      status: 'Valid',
    },
    {
      id: 'cert-hannah',
      commonName: 'Hannah Sterling (Bob)',
      organization: 'Meridian Law LLP',
      role: 'Guest Counsel',
      serialNumber: '04:7B:11:D8:92:0A:41:12',
      issuer: 'CN=ENCLAVE Root CA G2',
      algorithm: 'ElGamal-2048 (Auth DH)',
      validFrom: '2026-11-01',
      validTo: '2027-05-01',
      fingerprintSha256: '71:e4:0b:39:c5:82:f7:16:a3:4e:d8:09:52:b1:6c:fa',
      status: 'Valid',
    },
    {
      id: 'cert-kdc',
      commonName: 'kdc.enclave.internal',
      organization: 'ENCLAVE Kerberos Ticket Service',
      role: 'Vault Service',
      serialNumber: '04:7B:11:D8:92:0A:3F:08',
      issuer: 'CN=ENCLAVE Root CA G2',
      algorithm: 'RSA-4096 / SHA-256',
      validFrom: '2026-03-10',
      validTo: '2027-03-10',
      fingerprintSha256: 'f8:12:6a:4c:9d:73:20:e5:1b:84:37:c9:0e:5a:d2:46',
      status: 'Valid',
    },
  ];

  const legacyDesFiles: LegacyDesFile[] = [
    {
      id: 'des-01',
      fileName: 'SeedRound_2021_SAFE_Archive.des',
      roomId: 'room-04',
      roomCode: 'ROOM-04',
      sizeKb: 418,
      currentCipher: 'DES-CBC (56-bit)',
      entropyBitsPerByte: 6.14,
      avalancheScorePct: 31.2,
      migrated: false,
    },
    {
      id: 'des-02',
      fileName: 'Legacy_Charter_2019_Scan.des',
      roomId: 'room-01',
      roomCode: 'ROOM-01',
      sizeKb: 1290,
      currentCipher: 'DES-CBC (56-bit)',
      entropyBitsPerByte: 6.08,
      avalancheScorePct: 30.8,
      migrated: false,
    },
    {
      id: 'des-03',
      fileName: 'Vendor_NDA_Batch_2020.des',
      roomId: 'room-07',
      roomCode: 'ROOM-07',
      sizeKb: 760,
      currentCipher: 'DES-CBC (56-bit)',
      entropyBitsPerByte: 6.19,
      avalancheScorePct: 32.1,
      migrated: false,
    },
    {
      id: 'des-04',
      fileName: 'Founders_IP_Transfer_2018.evlt',
      roomId: 'room-12',
      roomCode: 'ROOM-12',
      sizeKb: 950,
      currentCipher: 'AES-256-CBC (256-bit)',
      entropyBitsPerByte: 7.99,
      avalancheScorePct: 50.3,
      migrated: true,
      migratedAt: '2026-12-03 16:45 UTC',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'AUD-4409',
      timestamp: '2026-12-05 14:21:08 UTC',
      eventType: 'UNSEAL',
      actor: 'Hannah Sterling',
      roomCode: 'ROOM-04',
      target: 'SeriesA_TermSheet_Final.evlt',
      proofHash: '8f4c9a12...e71f4b02',
      outcome: 'Verified',
      severity: 'info',
      detail: 'ENC, HMAC-SHA256, ElGamal SIG, and X.509 chain verified (3.9 ms).',
    },
    {
      id: 'AUD-4408',
      timestamp: '2026-12-05 14:15:42 UTC',
      eventType: 'MITM_BLOCKED',
      actor: 'Mallory (Relay)',
      roomCode: 'ROOM-04',
      target: 'DH-2048 Session Handshake',
      proofHash: 'sig-reject-e92a10c4',
      outcome: 'Blocked',
      severity: 'critical',
      detail: 'Substituted DH public key failed ElGamal signature check against ENCLAVE Root CA G2.',
    },
    {
      id: 'AUD-4407',
      timestamp: '2026-12-05 13:45:19 UTC',
      eventType: 'SEAL',
      actor: 'Dr. Elena Vance',
      roomCode: 'ROOM-04',
      target: 'CapTable_ProForma_Q4.evlt',
      proofHash: '3a7e19c4...1f3b5e11',
      outcome: 'Completed',
      severity: 'info',
      detail: 'Sealed 890 KB envelope using AES-256-CBC + Auth DH key exchange.',
    },
    {
      id: 'AUD-4406',
      timestamp: '2026-12-05 12:04:55 UTC',
      eventType: 'TAMPER_BLOCKED',
      actor: 'Storage Integrity Guard',
      roomCode: 'ROOM-07',
      target: 'Escrow_Waterfall_Model.evlt',
      proofHash: 'hmac-err-4a9f28b1',
      outcome: 'Blocked',
      severity: 'critical',
      detail: '1-bit disk corruption detected on byte offset 0x004A; unseal rejected before decryption.',
    },
    {
      id: 'AUD-4405',
      timestamp: '2026-12-05 11:30:11 UTC',
      eventType: 'TICKET_ISSUED',
      actor: 'Dr. Elena Vance',
      roomCode: 'ROOM-04',
      target: 'KBT-9041 (Hannah Sterling)',
      proofHash: 'a4:9c:7e:12:f0:8b',
      outcome: 'Completed',
      severity: 'info',
      detail: 'Issued Kerberos session ticket with 4h TTL and 5 download quota.',
    },
    {
      id: 'AUD-4404',
      timestamp: '2026-12-05 10:12:03 UTC',
      eventType: 'MITM_BLOCKED',
      actor: 'Unknown Relay Node',
      roomCode: 'ROOM-12',
      target: 'Auth DH Channel',
      proofHash: 'x509-chain-mismatch',
      outcome: 'Blocked',
      severity: 'critical',
      detail: 'Intercepted unsigned DH exchange attempt on ROOM-12; terminated connection.',
    },
    {
      id: 'AUD-4403',
      timestamp: '2026-12-03 16:45:00 UTC',
      eventType: 'DES_UPGRADE',
      actor: 'Dr. Elena Vance',
      roomCode: 'ROOM-12',
      target: 'Founders_IP_Transfer_2018.evlt',
      proofHash: 'avalanche-31.4->50.3',
      outcome: 'Completed',
      severity: 'info',
      detail: 'Upgraded legacy 56-bit DES archive to AES-256-CBC + HMAC-SHA256.',
    },
  ];

  return {
    rooms,
    files,
    envelopes,
    tickets,
    certificates,
    auditLogs,
    legacyDesFiles,
    blockedThreatsCount: 3,
    migratedDesCount: 2,
    nextIdCounter: 500,
  };
}

function buildEnvelopeFromFile(file: VaultFile): EnvelopeDetail {
  const ivHex = deterministicHex(`${file.id}-iv-${file.fileName}`, 32);
  const wrappedDekHex = deterministicHex(`${file.id}-dek-${file.keyExchange}`, 64);
  const storedHmacHex = deterministicHex(`${file.id}-hmac-${file.sha256}`, 64);
  const rHex = deterministicHex(`${file.id}-elgamal-r`, 48);
  const sHex = deterministicHex(`${file.id}-elgamal-s`, 48);

  return {
    fileId: file.id,
    fileName: file.fileName,
    roomCode: file.roomCode,
    tampered: file.tampered,
    tamperBitOffset: file.tampered ? 0x004a : null,
    header: {
      magic: 'EVLT\\x01\\x00',
      version: 'v2.4-ZeroTrust',
      cipherSuite: 'AES-256-CBC + HMAC-SHA256',
      keyExchange: file.keyExchange,
      prngSource: file.rsaPrngUsed ? 'RSA-PRNG (Blum-Micali CSPRNG)' : 'OS-CSPRNG (/dev/urandom)',
      timestamp: file.sealedAt,
    },
    ivHex,
    wrappedDekHex,
    wrappedDekAlgo:
      file.keyExchange === 'RSA-2048 Wrap'
        ? 'RSA-OAEP-2048 (SHA-256 MGF1)'
        : 'Authenticated DH-2048 + HKDF-SHA256',
    storedHmacHex,
    computedHmacHex: file.tampered ? flipSingleHexBit(storedHmacHex) : storedHmacHex,
    hmacValid: !file.tampered,
    elgamalSig: {
      rHex,
      sHex,
      signerCn: file.sealedBy,
      valid: !file.tampered,
    },
    x509Valid: true,
    plaintextPreview: `[DECRYPTED ENVELOPE · ${file.fileName}]\nRoom: ${file.roomCode} | Custodian: ${file.sealedBy}\nDigest: ${file.sha256.slice(0, 24)}...\n\nCONFIDENTIAL TRANSACTION SCHEDULE — SECTION 4.2\nAll equity tranches, escrow release conditions, and intellectual property assignments have been verified against ENCLAVE Root CA G2 prior to closing execution.`,
  };
}

let state: VaultInternalState = createInitialState();

function syncRoomCounts() {
  for (const room of state.rooms) {
    room.fileCount = state.files.filter((f) => f.roomId === room.id).length;
    room.activeTickets = state.tickets.filter(
      (t) => t.roomId === room.id && t.status === 'Active'
    ).length;
  }
}

export function resetVaultState(): void {
  state = createInitialState();
  syncRoomCounts();
}

// BACKEND_HOOK: replace with FastAPI fetch -> GET /api/v1/dashboard/metrics
export async function getDashboardMetrics(
  timeframe: TimeframeOption = '30d',
  roomFilter: string = 'all'
): Promise<DashboardMetrics> {
  syncRoomCounts();

  const filteredFiles =
    roomFilter === 'all' ? state.files : state.files.filter((f) => f.roomCode === roomFilter);
  const activeTicketsCount = state.tickets.filter((t) => t.status === 'Active').length;
  const tamperedCount = state.files.filter((f) => f.tampered).length;

  const aesRsaFiles = filteredFiles.filter((f) => f.cipher === 'AES-256 + RSA');
  const aesDhFiles = filteredFiles.filter((f) => f.cipher === 'AES-256 + Auth DH');
  const desMigratedCount =
    state.legacyDesFiles.filter((d) => d.migrated).length + state.migratedDesCount;

  const totalEnvelopes = aesRsaFiles.length + aesDhFiles.length + desMigratedCount;
  const safeTotal = Math.max(totalEnvelopes, 1);

  const protectionMix: ProtectionMixSlice[] = [
    {
      id: 'aes_rsa',
      label: 'AES-256 + RSA',
      count: aesRsaFiles.length,
      percentage: Number(((aesRsaFiles.length / safeTotal) * 100).toFixed(1)),
      deltaLabel: '+4.2%',
      deltaPositive: true,
      totalSizeMb: Number(
        (aesRsaFiles.reduce((acc, f) => acc + f.sizeKb, 0) / 1024).toFixed(1)
      ),
      color: '#22252A',
    },
    {
      id: 'aes_dh',
      label: 'AES-256 + Auth DH',
      count: aesDhFiles.length,
      percentage: Number(((aesDhFiles.length / safeTotal) * 100).toFixed(1)),
      deltaLabel: '+2.8%',
      deltaPositive: true,
      totalSizeMb: Number(
        (aesDhFiles.reduce((acc, f) => acc + f.sizeKb, 0) / 1024).toFixed(1)
      ),
      color: '#9EA3AE',
    },
    {
      id: 'des_migrated',
      label: 'DES Migrated',
      count: desMigratedCount,
      percentage: Number(((desMigratedCount / safeTotal) * 100).toFixed(1)),
      deltaLabel: state.legacyDesFiles.some((d) => !d.migrated)
        ? `${state.legacyDesFiles.filter((d) => !d.migrated).length} left`
        : '100% done',
      deltaPositive: !state.legacyDesFiles.some((d) => !d.migrated),
      totalSizeMb: Number(
        (
          state.legacyDesFiles
            .filter((d) => d.migrated)
            .reduce((acc, f) => acc + f.sizeKb, 0) / 1024
        ).toFixed(1)
      ),
      color: '#D5D8DF',
    },
  ];

  const latencyByTimeframe: Record<TimeframeOption, LatencyPoint[]> = {
    '7d': [
      { period: 'Mon', aes256Ms: 3.8, authDhMs: 7.4 },
      { period: 'Tue', aes256Ms: 4.1, authDhMs: 7.9 },
      { period: 'Wed', aes256Ms: 3.6, authDhMs: 7.1 },
      { period: 'Thu', aes256Ms: 4.5, authDhMs: 8.6 },
      { period: 'Fri', aes256Ms: 4.0, authDhMs: 7.8 },
      { period: 'Sat', aes256Ms: 3.5, authDhMs: 6.9 },
      { period: 'Sun', aes256Ms: 3.9, authDhMs: 7.3 },
    ],
    '30d': [
      { period: 'Jan', aes256Ms: 4.9, authDhMs: 8.1 },
      { period: 'Feb', aes256Ms: 3.7, authDhMs: 8.6 },
      { period: 'Mar', aes256Ms: 4.2, authDhMs: 8.4 },
      { period: 'Apr', aes256Ms: 5.8, authDhMs: 9.2 },
      { period: 'May', aes256Ms: 4.4, authDhMs: 8.0 },
      { period: 'Jun', aes256Ms: 4.1, authDhMs: 8.5 },
      { period: 'Jul', aes256Ms: 3.4, authDhMs: 9.0 },
    ],
    '90d': [
      { period: 'W1', aes256Ms: 5.2, authDhMs: 9.4 },
      { period: 'W3', aes256Ms: 4.8, authDhMs: 8.9 },
      { period: 'W5', aes256Ms: 4.5, authDhMs: 8.6 },
      { period: 'W7', aes256Ms: 4.9, authDhMs: 8.8 },
      { period: 'W9', aes256Ms: 4.1, authDhMs: 8.1 },
      { period: 'W11', aes256Ms: 3.8, authDhMs: 7.7 },
      { period: 'W12', aes256Ms: 3.6, authDhMs: 7.5 },
    ],
  };

  const latencySeries = latencyByTimeframe[timeframe];
  const avgLatencyMs = Number(
    (
      latencySeries.reduce((sum, pt) => sum + pt.aes256Ms, 0) / latencySeries.length
    ).toFixed(2)
  );
  const peakP95Ms = Math.max(...latencySeries.map((pt) => pt.authDhMs));

  const avalancheMetrics: AvalancheMetric[] = [
    {
      algorithm: 'AES-256',
      score: 50.2,
      bitFlipsPer128: 64.3,
      entropyBitsPerByte: 7.99,
      grade: 'Optimal',
    },
    {
      algorithm: 'SHA-256',
      score: 49.9,
      bitFlipsPer128: 63.9,
      entropyBitsPerByte: 7.98,
      grade: 'Optimal',
    },
    {
      algorithm: 'DES',
      score: 31.4,
      bitFlipsPer128: 40.2,
      entropyBitsPerByte: 6.14,
      grade: 'Deprecated',
    },
  ];

  const matrixRooms = state.rooms.slice(0, 3);
  const verificationMatrix: VerificationMatrixRow[] = matrixRooms.map((room) => {
    const roomFiles = state.files.filter((f) => f.roomId === room.id);
    const total = roomFiles.length;
    const tamperedInRoom = roomFiles.filter((f) => f.tampered).length;
    const intact = total - tamperedInRoom;

    return {
      roomCode: room.code,
      roomLabel: room.name.split(' ')[0],
      enc: { passed: total, total, status: 'pass' },
      hmac: {
        passed: intact,
        total,
        status: tamperedInRoom > 0 ? 'fail' : 'pass',
      },
      sig: {
        passed: intact,
        total,
        status: tamperedInRoom > 0 ? 'warn' : 'pass',
      },
      x509: { passed: total, total, status: 'pass' },
    };
  });

  const totalFilesAll = state.files.length;
  const intactAll = totalFilesAll - tamperedCount;
  const totalChecks = totalFilesAll * 4;
  const passedChecks = totalFilesAll * 2 + intactAll * 2;
  const verificationPassRate = Number(((passedChecks / Math.max(totalChecks, 1)) * 100).toFixed(1));

  const recentAccess: RecentAccessItem[] = state.auditLogs.slice(0, 4).map((log, idx) => ({
    id: log.id,
    category: log.outcome === 'Blocked' ? 'blocked' : 'verified',
    documentName: log.target,
    roomCode: log.roomCode,
    actor: log.actor,
    timeAgo: idx === 0 ? 'Just now' : `${(idx + 1) * 6} mins ago`,
    badgeText:
      log.eventType === 'MITM_BLOCKED'
        ? 'MITM Blocked'
        : log.eventType === 'TAMPER_BLOCKED'
          ? 'HMAC Fail'
          : log.eventType === 'DES_UPGRADE'
            ? 'AES-256'
            : 'Verified',
    status: log.outcome === 'Blocked' ? 'alert' : 'ok',
  }));

  return {
    kpis: [
      {
        id: 'rooms',
        label: 'ACTIVE DEAL ROOMS',
        value: state.rooms.length,
        unit: 'Isolated',
        deltaLabel: '+1 room',
        deltaPositive: true,
        caption: 'HSM-backed vaults',
        targetNav: 'deal-rooms',
      },
      {
        id: 'documents',
        label: 'SEALED DOCUMENTS',
        value: state.files.length,
        unit: '.evlt files',
        deltaLabel: '+12%',
        deltaPositive: true,
        caption: 'AES-256 verified',
        targetNav: 'deal-rooms',
      },
      {
        id: 'tickets',
        label: 'ACTIVE KERBEROS TICKETS',
        value: activeTicketsCount,
        unit: 'Sessions',
        deltaLabel: `${state.tickets.filter((t) => t.status === 'Revoked').length} revoked`,
        deltaPositive: true,
        caption: 'Time-bound TTL',
        targetNav: 'access-tickets',
      },
      {
        id: 'threats',
        label: 'BLOCKED THREATS',
        value: state.blockedThreatsCount,
        unit: 'MITM/Tamper',
        deltaLabel: tamperedCount > 0 ? `${tamperedCount} active tamper` : '100% blocked',
        deltaPositive: tamperedCount === 0,
        caption: 'Zero unauthorized reads',
        targetNav: 'audit-ledger',
      },
    ],
    totalEnvelopes,
    protectionMix,
    avgLatencyMs,
    latencyDeltaPct: '-8.4%',
    peakP95Ms,
    latencySeries,
    avalancheMetrics,
    avgAvalanchePct: 50.1,
    verificationPassRate,
    verificationDeltaPct: tamperedCount > 0 ? '-4.2%' : '+1.8%',
    verificationCounts: {
      enc: totalFilesAll,
      hmac: intactAll,
      sigX509: intactAll,
      hmacFailures: tamperedCount,
    },
    verificationMatrix,
    recentAccess,
  };
}

// BACKEND_HOOK: replace with FastAPI fetch -> GET /api/v1/rooms
export async function getRooms(): Promise<DealRoom[]> {
  syncRoomCounts();
  return state.rooms.map((r) => ({ ...r }));
}

// BACKEND_HOOK: replace with FastAPI fetch -> GET /api/v1/rooms/{roomId}/files
export async function getRoomFiles(roomId: string): Promise<VaultFile[]> {
  return state.files.filter((f) => f.roomId === roomId).map((f) => ({ ...f }));
}

// BACKEND_HOOK: replace with FastAPI fetch -> POST /api/v1/rooms/{roomId}/seal
export async function sealFile(input: SealFileInput): Promise<VaultFile> {
  const room = state.rooms.find((r) => r.id === input.roomId);
  if (!room) {
    throw new Error(`Deal room not found: ${input.roomId}`);
  }

  const trimmedName = input.fileName.trim();
  if (!trimmedName) {
    throw new Error('Document name is required.');
  }

  const normalizedName = trimmedName.endsWith('.evlt')
    ? trimmedName
    : `${trimmedName.replace(/\.[^.]+$/, '')}.evlt`;

  state.nextIdCounter += 1;
  const newId = `file-${state.nextIdCounter}`;
  const cipher = input.keyExchange === 'RSA-2048 Wrap' ? 'AES-256 + RSA' : 'AES-256 + Auth DH';
  const sha256 = deterministicHex(`${newId}-${normalizedName}-${Date.now()}`, 64);

  const newFile: VaultFile = {
    id: newId,
    roomId: room.id,
    roomCode: room.code,
    fileName: normalizedName,
    sizeKb: Math.max(12, Math.round(input.sizeKb || 640)),
    cipher,
    keyExchange: input.keyExchange,
    sha256,
    elgamalSigStatus: 'Verified',
    activeTickets: room.activeTickets,
    tampered: false,
    rsaPrngUsed: input.useRsaPrng,
    sealedAt: formatNowTimestamp(),
    sealedBy: 'Dr. Elena Vance',
  };

  state.files.unshift(newFile);
  state.envelopes[newFile.id] = buildEnvelopeFromFile(newFile);
  syncRoomCounts();

  state.auditLogs.unshift({
    id: `AUD-${4400 + state.nextIdCounter}`,
    timestamp: formatNowTimestamp(),
    eventType: 'SEAL',
    actor: 'Dr. Elena Vance',
    roomCode: room.code,
    target: normalizedName,
    proofHash: `${sha256.slice(0, 8)}...${sha256.slice(-8)}`,
    outcome: 'Completed',
    severity: 'info',
    detail: `Sealed ${newFile.sizeKb} KB envelope using ${cipher}${input.useRsaPrng ? ' with RSA-PRNG IV' : ''}.`,
  });

  return { ...newFile };
}

// BACKEND_HOOK: replace with FastAPI fetch -> GET /api/v1/files/{fileId}/envelope
export async function getEnvelope(fileId: string): Promise<EnvelopeDetail> {
  const existing = state.envelopes[fileId];
  if (!existing) {
    throw new Error(`Envelope not found for file ${fileId}`);
  }
  return {
    ...existing,
    header: { ...existing.header },
    elgamalSig: { ...existing.elgamalSig },
  };
}

// BACKEND_HOOK: replace with FastAPI fetch -> POST /api/v1/files/{fileId}/tamper
export async function tamperFile(fileId: string): Promise<EnvelopeDetail> {
  const file = state.files.find((f) => f.id === fileId);
  const env = state.envelopes[fileId];
  if (!file || !env) {
    throw new Error(`File not found: ${fileId}`);
  }

  if (!file.tampered) {
    file.tampered = true;
    file.elgamalSigStatus = 'Invalid';
    env.tampered = true;
    env.tamperBitOffset = 0x004a;
    env.computedHmacHex = flipSingleHexBit(env.storedHmacHex);
    env.hmacValid = false;
    env.elgamalSig.valid = false;
    state.blockedThreatsCount += 1;
    state.nextIdCounter += 1;

    state.auditLogs.unshift({
      id: `AUD-${4400 + state.nextIdCounter}`,
      timestamp: formatNowTimestamp(),
      eventType: 'TAMPER_BLOCKED',
      actor: 'Disk Integrity Monitor',
      roomCode: file.roomCode,
      target: file.fileName,
      proofHash: `hmac-diff-${env.computedHmacHex.slice(0, 8)}`,
      outcome: 'Blocked',
      severity: 'critical',
      detail: 'Simulated 1-bit disk mutation at offset 0x004A invalidated HMAC-SHA256 & ElGamal signature.',
    });
  }

  return getEnvelope(fileId);
}

// BACKEND_HOOK: replace with FastAPI fetch -> POST /api/v1/files/{fileId}/restore
export async function restoreFile(fileId: string): Promise<EnvelopeDetail> {
  const file = state.files.find((f) => f.id === fileId);
  const env = state.envelopes[fileId];
  if (!file || !env) {
    throw new Error(`File not found: ${fileId}`);
  }

  file.tampered = false;
  file.elgamalSigStatus = 'Verified';
  env.tampered = false;
  env.tamperBitOffset = null;
  env.computedHmacHex = env.storedHmacHex;
  env.hmacValid = true;
  env.elgamalSig.valid = true;

  state.nextIdCounter += 1;
  state.auditLogs.unshift({
    id: `AUD-${4400 + state.nextIdCounter}`,
    timestamp: formatNowTimestamp(),
    eventType: 'PKI_VERIFY',
    actor: 'Dr. Elena Vance',
    roomCode: file.roomCode,
    target: file.fileName,
    proofHash: `${env.storedHmacHex.slice(0, 8)}...restored`,
    outcome: 'Verified',
    severity: 'info',
    detail: 'Restored clean cryptographic replica from HSM-signed backup snapshot.',
  });

  return getEnvelope(fileId);
}

// BACKEND_HOOK: replace with FastAPI fetch -> POST /api/v1/files/{fileId}/unseal
export async function unsealFile(fileId: string): Promise<UnsealResult> {
  const file = state.files.find((f) => f.id === fileId);
  const env = state.envelopes[fileId];
  if (!file || !env) {
    throw new Error(`File not found: ${fileId}`);
  }

  const timestamp = formatNowTimestamp();
  state.nextIdCounter += 1;

  if (file.tampered || !env.hmacValid) {
    state.auditLogs.unshift({
      id: `AUD-${4400 + state.nextIdCounter}`,
      timestamp,
      eventType: 'TAMPER_BLOCKED',
      actor: 'Dr. Elena Vance',
      roomCode: file.roomCode,
      target: file.fileName,
      proofHash: `hmac-reject-${env.computedHmacHex.slice(0, 8)}`,
      outcome: 'Blocked',
      severity: 'critical',
      detail: 'Encrypt-then-MAC pre-check failed during Verify & Unseal; decryption aborted.',
    });

    return {
      success: false,
      fileId: file.id,
      fileName: file.fileName,
      timestamp,
      errorMessage:
        'HMAC-SHA256 integrity mismatch at ciphertext offset 0x004A. Decryption aborted before AES-256-CBC unsealing.',
      steps: [
        {
          label: 'X.509 Certificate Chain',
          code: 'X.509',
          passed: true,
          detail: 'Signer verified against ENCLAVE Root CA G2',
        },
        {
          label: 'HMAC-SHA256 Tag Check',
          code: 'HMAC',
          passed: false,
          detail: `Computed ${env.computedHmacHex.slice(0, 12)} ≠ Stored ${env.storedHmacHex.slice(0, 12)}`,
        },
        {
          label: 'ElGamal Signature',
          code: 'SIG',
          passed: false,
          detail: 'Signature invalid over altered ciphertext digest',
        },
        {
          label: 'AES-256-CBC Unseal',
          code: 'ENC',
          passed: false,
          detail: 'Halted (Encrypt-then-MAC policy forbids decrypting tampered blocks)',
        },
      ],
    };
  }

  state.auditLogs.unshift({
    id: `AUD-${4400 + state.nextIdCounter}`,
    timestamp,
    eventType: 'UNSEAL',
    actor: 'Dr. Elena Vance',
    roomCode: file.roomCode,
    target: file.fileName,
    proofHash: `${file.sha256.slice(0, 8)}...${file.sha256.slice(-8)}`,
    outcome: 'Verified',
    severity: 'info',
    detail: 'All 4 cryptographic checks (X.509, HMAC, ElGamal SIG, AES-256) passed; envelope unsealed.',
  });

  return {
    success: true,
    fileId: file.id,
    fileName: file.fileName,
    timestamp,
    plaintextPreview: env.plaintextPreview,
    steps: [
      {
        label: 'X.509 Certificate Chain',
        code: 'X.509',
        passed: true,
        detail: 'Signer verified against ENCLAVE Root CA G2',
      },
      {
        label: 'HMAC-SHA256 Tag Check',
        code: 'HMAC',
        passed: true,
        detail: `Constant-time match (${env.storedHmacHex.slice(0, 12)}...)`,
      },
      {
        label: 'ElGamal Signature',
        code: 'SIG',
        passed: true,
        detail: `Valid signature by ${env.elgamalSig.signerCn}`,
      },
      {
        label: 'AES-256-CBC Unseal',
        code: 'ENC',
        passed: true,
        detail: `Unwrapped DEK via ${file.keyExchange} & decrypted cleanly`,
      },
    ],
  };
}

// BACKEND_HOOK: replace with FastAPI fetch -> POST /api/v1/crypto/dh-handshake
export async function runDhHandshake(request: DhHandshakeRequest): Promise<DhHandshakeResult> {
  const { mitmEnabled, authEnabled } = request;
  const alicePublicHex = '9f4a21c8e73b05d4a61e8c20f93b47a1';
  const bobPublicHex = '5c8e02b4d91a73f6e20c4b85a17d39e2';
  const malloryPublicHex = mitmEnabled ? 'deadbeef4040a1b2c3d4e5f678901234' : null;

  if (mitmEnabled && authEnabled) {
    state.blockedThreatsCount += 1;
    state.nextIdCounter += 1;
    state.auditLogs.unshift({
      id: `AUD-${4400 + state.nextIdCounter}`,
      timestamp: formatNowTimestamp(),
      eventType: 'MITM_BLOCKED',
      actor: 'Mallory (MITM Relay)',
      roomCode: 'ROOM-04',
      target: 'Authenticated DH-2048 Handshake',
      proofHash: 'elgamal-sig-rejected',
      outcome: 'Blocked',
      severity: 'critical',
      detail: 'Mallory substituted g^m mod p but could not forge Root CA X.509 + ElGamal signature; handshake terminated.',
    });

    return {
      mitmEnabled,
      authEnabled,
      status: 'mitm_blocked',
      headline: 'MITM Intercept Blocked — X.509 + ElGamal Signature Invalid',
      summary:
        'Mallory attempted to substitute her public key g^m mod p, but failed ElGamal signature verification anchored to ENCLAVE Root CA G2. Session terminated before key derivation.',
      primeBits: 2048,
      generator: 2,
      alicePublicHex,
      bobPublicHex,
      malloryPublicHex,
      aliceSharedSecretHex: 'ABORTED — NO KEY DERIVED',
      bobSharedSecretHex: 'ABORTED — NO KEY DERIVED',
      secretsMatch: false,
      aliceSignatureValid: true,
      bobSignatureValid: false,
      mallorySignatureRejected: true,
      latencyMs: 6.4,
      steps: [
        {
          id: 'step-1',
          from: 'Alice',
          to: 'Mallory',
          label: 'g^a mod p + ElGamal_Sign(A) + X.509',
          payload: `A=${alicePublicHex.slice(0, 12)}... [Signed]`,
          state: 'intercepted',
        },
        {
          id: 'step-2',
          from: 'Mallory',
          to: 'Bob',
          label: 'Injected g^m mod p (Forged Sig)',
          payload: `M=${malloryPublicHex?.slice(0, 12)}... [Invalid Sig]`,
          state: 'blocked',
        },
        {
          id: 'step-3',
          from: 'Bob',
          to: 'Alice',
          label: 'ALERT: X.509 + ElGamal Verify Failed',
          payload: 'Handshake aborted · Threat logged to Audit Ledger',
          state: 'blocked',
        },
      ],
    };
  }

  if (mitmEnabled && !authEnabled) {
    return {
      mitmEnabled,
      authEnabled,
      status: 'compromised',
      headline: 'Channel Compromised — Active MITM Relay Succeeded',
      summary:
        'Without X.509 + ElGamal authentication, Mallory split the channel into two independent secrets (K_AM and K_MB) and can decrypt and re-encrypt all deal room traffic undetected.',
      primeBits: 2048,
      generator: 2,
      alicePublicHex,
      bobPublicHex,
      malloryPublicHex,
      aliceSharedSecretHex: 'K_AM: e812c4f97a305b16d28e4c9a103f7b24',
      bobSharedSecretHex: 'K_MB: 419ab03c8f621d7e5a04b9c23e816f50',
      secretsMatch: false,
      aliceSignatureValid: null,
      bobSignatureValid: null,
      mallorySignatureRejected: false,
      latencyMs: 5.1,
      steps: [
        {
          id: 'step-1',
          from: 'Alice',
          to: 'Mallory',
          label: 'Unsigned g^a mod p',
          payload: `A=${alicePublicHex.slice(0, 12)}... (No Auth)`,
          state: 'intercepted',
        },
        {
          id: 'step-2',
          from: 'Mallory',
          to: 'Bob',
          label: 'Relayed g^m mod p as Alice',
          payload: `M=${malloryPublicHex?.slice(0, 12)}... (Split Key)`,
          state: 'intercepted',
        },
        {
          id: 'step-3',
          from: 'Bob',
          to: 'Mallory',
          label: 'Unsigned g^b mod p -> Mallory derives K_AM & K_MB',
          payload: 'Plaintext exposed to Mallory relay',
          state: 'intercepted',
        },
      ],
    };
  }

  if (!mitmEnabled && authEnabled) {
    return {
      mitmEnabled,
      authEnabled,
      status: 'verified',
      headline: 'Zero-Trust Session Verified — Mutual X.509 + ElGamal Auth',
      summary:
        'Alice and Bob mutually verified X.509 certificates and ElGamal signatures over ephemeral DH public keys, establishing a forward-secret AES-256 session key.',
      primeBits: 2048,
      generator: 2,
      alicePublicHex,
      bobPublicHex,
      malloryPublicHex: null,
      aliceSharedSecretHex: 'K_AB: 7c3f90b2e1846a5d0c9f2a41b7e83d65',
      bobSharedSecretHex: 'K_AB: 7c3f90b2e1846a5d0c9f2a41b7e83d65',
      secretsMatch: true,
      aliceSignatureValid: true,
      bobSignatureValid: true,
      mallorySignatureRejected: false,
      latencyMs: 7.8,
      steps: [
        {
          id: 'step-1',
          from: 'Alice',
          to: 'Bob',
          label: 'g^a mod p + ElGamal_Sign(A) + X.509',
          payload: `A=${alicePublicHex.slice(0, 12)}... [Root CA Verified]`,
          state: 'ok',
        },
        {
          id: 'step-2',
          from: 'Bob',
          to: 'Alice',
          label: 'g^b mod p + ElGamal_Sign(B) + X.509',
          payload: `B=${bobPublicHex.slice(0, 12)}... [Root CA Verified]`,
          state: 'ok',
        },
        {
          id: 'step-3',
          from: 'Alice',
          to: 'Bob',
          label: 'HKDF-SHA256(g^ab mod p) -> AES-256 Session Key',
          payload: 'K_AB Match Confirmed · Perfect Forward Secrecy',
          state: 'ok',
        },
      ],
    };
  }

  return {
    mitmEnabled,
    authEnabled,
    status: 'unauthenticated',
    headline: 'Unauthenticated DH Established — Vulnerable to MITM',
    summary:
      'Alice and Bob derived matching shared secret K_AB over a clean link, but without X.509 + ElGamal signatures any network relay can silently hijack the key exchange.',
    primeBits: 2048,
    generator: 2,
    alicePublicHex,
    bobPublicHex,
    malloryPublicHex: null,
    aliceSharedSecretHex: 'K_AB: 7c3f90b2e1846a5d0c9f2a41b7e83d65',
    bobSharedSecretHex: 'K_AB: 7c3f90b2e1846a5d0c9f2a41b7e83d65',
    secretsMatch: true,
    aliceSignatureValid: null,
    bobSignatureValid: null,
    mallorySignatureRejected: false,
    latencyMs: 4.1,
    steps: [
      {
        id: 'step-1',
        from: 'Alice',
        to: 'Bob',
        label: 'Unsigned g^a mod p',
        payload: `A=${alicePublicHex.slice(0, 12)}...`,
        state: 'ok',
      },
      {
        id: 'step-2',
        from: 'Bob',
        to: 'Alice',
        label: 'Unsigned g^b mod p',
        payload: `B=${bobPublicHex.slice(0, 12)}...`,
        state: 'ok',
      },
      {
        id: 'step-3',
        from: 'Alice',
        to: 'Bob',
        label: 'Shared Secret Derived (Unverified Peer Identity)',
        payload: 'Enable X.509 + ElGamal Auth to block MITM',
        state: 'ok',
      },
    ],
  };
}

// BACKEND_HOOK: replace with FastAPI fetch -> GET /api/v1/tickets
export async function getTickets(): Promise<KerberosTicket[]> {
  return state.tickets.map((t) => ({ ...t }));
}

// BACKEND_HOOK: replace with FastAPI fetch -> POST /api/v1/tickets
export async function issueTicket(input: IssueTicketInput): Promise<KerberosTicket> {
  const guestName = input.guestName.trim();
  const guestEmail = input.guestEmail.trim();
  if (!guestName) {
    throw new Error('Guest name is required.');
  }
  if (!guestEmail || !guestEmail.includes('@')) {
    throw new Error('A valid guest email address is required.');
  }

  const room = state.rooms.find((r) => r.id === input.roomId);
  if (!room) {
    throw new Error(`Deal room not found: ${input.roomId}`);
  }

  state.nextIdCounter += 1;
  const ticketId = `KBT-${9000 + state.nextIdCounter}`;
  const ttlHours = Math.max(1, Math.min(168, Math.round(input.ttlHours || 4)));
  const maxDownloads = Math.max(1, Math.min(50, Math.round(input.maxDownloads || 3)));
  const rawFp = deterministicHex(`${ticketId}-${guestEmail}`, 16);
  const fingerprint = rawFp.match(/.{1,2}/g)?.join(':') ?? rawFp;

  const newTicket: KerberosTicket = {
    id: ticketId,
    guestName,
    guestEmail,
    roomId: room.id,
    roomCode: room.code,
    ttlRemaining: `${String(ttlHours).padStart(2, '0')}h 00m`,
    ttlMinutes: ttlHours * 60,
    downloadsUsed: 0,
    maxDownloads,
    status: 'Active',
    issuedAt: formatNowTimestamp(),
    sessionKeyFingerprint: fingerprint,
  };

  state.tickets.unshift(newTicket);
  syncRoomCounts();

  state.auditLogs.unshift({
    id: `AUD-${4400 + state.nextIdCounter}`,
    timestamp: formatNowTimestamp(),
    eventType: 'TICKET_ISSUED',
    actor: 'Dr. Elena Vance',
    roomCode: room.code,
    target: `${ticketId} (${guestName})`,
    proofHash: fingerprint,
    outcome: 'Completed',
    severity: 'info',
    detail: `Issued Kerberos session ticket for ${guestEmail} (${ttlHours}h TTL, max ${maxDownloads} downloads).`,
  });

  return { ...newTicket };
}

// BACKEND_HOOK: replace with FastAPI fetch -> POST /api/v1/tickets/{ticketId}/revoke
export async function revokeTicket(ticketId: string): Promise<KerberosTicket> {
  const ticket = state.tickets.find((t) => t.id === ticketId);
  if (!ticket) {
    throw new Error(`Ticket not found: ${ticketId}`);
  }

  ticket.status = 'Revoked';
  ticket.ttlRemaining = '00h 00m';
  ticket.ttlMinutes = 0;
  syncRoomCounts();

  state.nextIdCounter += 1;
  state.auditLogs.unshift({
    id: `AUD-${4400 + state.nextIdCounter}`,
    timestamp: formatNowTimestamp(),
    eventType: 'TICKET_REVOKED',
    actor: 'Dr. Elena Vance',
    roomCode: ticket.roomCode,
    target: `${ticket.id} (${ticket.guestName})`,
    proofHash: ticket.sessionKeyFingerprint,
    outcome: 'Completed',
    severity: 'warning',
    detail: `Revoked Kerberos access ticket for ${ticket.guestEmail}; KDC session key invalidated immediately.`,
  });

  return { ...ticket };
}

// BACKEND_HOOK: replace with FastAPI fetch -> GET /api/v1/pki/certificates
export async function getCertificates(): Promise<X509Certificate[]> {
  return state.certificates.map((c) => ({ ...c }));
}

// BACKEND_HOOK: replace with FastAPI fetch -> POST /api/v1/pki/certificates/{certId}/verify
export async function verifyCertificate(certId: string): Promise<X509Certificate> {
  const cert = state.certificates.find((c) => c.id === certId);
  if (!cert) {
    throw new Error(`Certificate not found: ${certId}`);
  }

  const verifiedAt = formatNowTimestamp();
  cert.status = 'Verified';
  cert.lastVerifiedAt = verifiedAt;

  state.nextIdCounter += 1;
  state.auditLogs.unshift({
    id: `AUD-${4400 + state.nextIdCounter}`,
    timestamp: verifiedAt,
    eventType: 'PKI_VERIFY',
    actor: 'Dr. Elena Vance',
    roomCode: 'PKI',
    target: cert.commonName,
    proofHash: cert.fingerprintSha256.slice(0, 17),
    outcome: 'Verified',
    severity: 'info',
    detail: `Verified X.509 certificate chain (${cert.serialNumber}) against ENCLAVE Root CA G2 and OCSP responder.`,
  });

  return { ...cert };
}

// BACKEND_HOOK: replace with FastAPI fetch -> GET /api/v1/audit/logs
export async function getAuditLogs(): Promise<AuditLogEntry[]> {
  return state.auditLogs.map((l) => ({ ...l }));
}

// BACKEND_HOOK: replace with FastAPI fetch -> GET /api/v1/migration/des-files
export async function getLegacyDesFiles(): Promise<LegacyDesFile[]> {
  return state.legacyDesFiles.map((f) => ({ ...f }));
}

// BACKEND_HOOK: replace with FastAPI fetch -> POST /api/v1/migration/des-files/{fileId}/upgrade
export async function upgradeDesFile(fileId: string): Promise<LegacyDesFile> {
  const item = state.legacyDesFiles.find((f) => f.id === fileId);
  if (!item) {
    throw new Error(`Legacy DES file not found: ${fileId}`);
  }

  if (!item.migrated) {
    item.migrated = true;
    item.fileName = item.fileName.replace(/\.des$/i, '.evlt');
    item.currentCipher = 'AES-256-CBC (256-bit)';
    item.entropyBitsPerByte = 7.99;
    item.avalancheScorePct = 50.2;
    item.migratedAt = formatNowTimestamp();

    // Also add the upgraded envelope to the room's sealed files so Dashboard & Deal Rooms stay synced
    const room = state.rooms.find((r) => r.id === item.roomId) ?? state.rooms[0];
    state.nextIdCounter += 1;
    const sha256 = deterministicHex(`${item.id}-upgraded-${item.fileName}`, 64);
    const upgradedVaultFile: VaultFile = {
      id: `file-${state.nextIdCounter}`,
      roomId: room.id,
      roomCode: room.code,
      fileName: item.fileName,
      sizeKb: item.sizeKb,
      cipher: 'AES-256 + RSA',
      keyExchange: 'RSA-2048 Wrap',
      sha256,
      elgamalSigStatus: 'Verified',
      activeTickets: room.activeTickets,
      tampered: false,
      rsaPrngUsed: true,
      sealedAt: item.migratedAt,
      sealedBy: 'Dr. Elena Vance',
    };
    state.files.unshift(upgradedVaultFile);
    state.envelopes[upgradedVaultFile.id] = buildEnvelopeFromFile(upgradedVaultFile);
    syncRoomCounts();

    state.auditLogs.unshift({
      id: `AUD-${4400 + state.nextIdCounter}`,
      timestamp: item.migratedAt,
      eventType: 'DES_UPGRADE',
      actor: 'Dr. Elena Vance',
      roomCode: item.roomCode,
      target: item.fileName,
      proofHash: `entropy-7.99-aval-50.2`,
      outcome: 'Completed',
      severity: 'info',
      detail: `Upgraded legacy 56-bit DES file to AES-256-CBC + HMAC-SHA256 (Avalanche 31.2% -> 50.2%, Entropy 6.14 -> 7.99 bits/byte).`,
    });
  }

  return { ...item };
}

// BACKEND_HOOK: replace with FastAPI fetch -> GET /api/v1/search?q={query}
export async function searchVault(query: string): Promise<VaultSearchResult[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: VaultSearchResult[] = [];

  for (const room of state.rooms) {
    if (
      room.code.toLowerCase().includes(q) ||
      room.name.toLowerCase().includes(q) ||
      room.custodian.toLowerCase().includes(q)
    ) {
      results.push({
        id: `room-${room.id}`,
        kind: 'room',
        title: `${room.name} [${room.code}]`,
        subtitle: `${room.fileCount} envelopes · ${room.custodian}`,
        roomId: room.id,
        targetNav: 'deal-rooms',
      });
    }
  }

  for (const file of state.files) {
    if (
      file.fileName.toLowerCase().includes(q) ||
      file.sha256.toLowerCase().includes(q) ||
      file.cipher.toLowerCase().includes(q) ||
      file.roomCode.toLowerCase().includes(q)
    ) {
      results.push({
        id: `file-${file.id}`,
        kind: 'file',
        title: file.fileName,
        subtitle: `${file.roomCode} · ${file.cipher} · ${file.sha256.slice(0, 10)}...`,
        roomId: file.roomId,
        targetNav: 'deal-rooms',
      });
    }
  }

  for (const ticket of state.tickets) {
    if (
      ticket.id.toLowerCase().includes(q) ||
      ticket.guestName.toLowerCase().includes(q) ||
      ticket.guestEmail.toLowerCase().includes(q)
    ) {
      results.push({
        id: `ticket-${ticket.id}`,
        kind: 'ticket',
        title: `${ticket.id} · ${ticket.guestName}`,
        subtitle: `${ticket.roomCode} · ${ticket.status} (${ticket.ttlRemaining})`,
        targetNav: 'access-tickets',
      });
    }
  }

  for (const log of state.auditLogs) {
    if (
      log.id.toLowerCase().includes(q) ||
      log.target.toLowerCase().includes(q) ||
      log.eventType.toLowerCase().includes(q)
    ) {
      results.push({
        id: `audit-${log.id}`,
        kind: 'audit',
        title: `${log.eventType} · ${log.target}`,
        subtitle: `${log.roomCode} · ${log.outcome} · ${log.timestamp}`,
        targetNav: 'audit-ledger',
      });
    }
  }

  return results.slice(0, 8);
}

