export type NavSection =
  | 'dashboard'
  | 'deal-rooms'
  | 'dh-handshake'
  | 'access-tickets'
  | 'x509-pki'
  | 'audit-ledger'
  | 'des-migration';

export type KeyExchangeMethod = 'RSA-2048 Wrap' | 'Auth DH';

export type CipherSuite = 'AES-256 + RSA' | 'AES-256 + Auth DH' | 'DES-CBC (Legacy)';

export type TimeframeOption = '7d' | '30d' | '90d';

export interface KpiStat {
  id: 'rooms' | 'documents' | 'tickets' | 'threats';
  label: string;
  value: number;
  unit: string;
  deltaLabel: string;
  deltaPositive: boolean;
  caption: string;
  targetNav: NavSection;
}

export interface ProtectionMixSlice {
  id: 'aes_rsa' | 'aes_dh' | 'des_migrated';
  label: string;
  count: number;
  percentage: number;
  deltaLabel: string;
  deltaPositive: boolean;
  totalSizeMb: number;
  color: string;
}

export interface LatencyPoint {
  period: string;
  aes256Ms: number;
  authDhMs: number;
}

export interface AvalancheMetric {
  algorithm: 'AES-256' | 'SHA-256' | 'DES';
  score: number;
  bitFlipsPer128: number;
  entropyBitsPerByte: number;
  grade: 'Optimal' | 'Strong' | 'Deprecated';
}

export interface VerificationMatrixRow {
  roomCode: string;
  roomLabel: string;
  enc: { passed: number; total: number; status: 'pass' | 'warn' | 'fail' };
  hmac: { passed: number; total: number; status: 'pass' | 'warn' | 'fail' };
  sig: { passed: number; total: number; status: 'pass' | 'warn' | 'fail' };
  x509: { passed: number; total: number; status: 'pass' | 'warn' | 'fail' };
}

export interface RecentAccessItem {
  id: string;
  category: 'verified' | 'blocked';
  documentName: string;
  roomCode: string;
  actor: string;
  timeAgo: string;
  badgeText: string;
  status: 'ok' | 'alert';
}

export interface DashboardMetrics {
  kpis: KpiStat[];
  totalEnvelopes: number;
  protectionMix: ProtectionMixSlice[];
  avgLatencyMs: number;
  latencyDeltaPct: string;
  peakP95Ms: number;
  latencySeries: LatencyPoint[];
  avalancheMetrics: AvalancheMetric[];
  avgAvalanchePct: number;
  verificationPassRate: number;
  verificationDeltaPct: string;
  verificationCounts: {
    enc: number;
    hmac: number;
    sigX509: number;
    hmacFailures: number;
  };
  verificationMatrix: VerificationMatrixRow[];
  recentAccess: RecentAccessItem[];
}

export interface DealRoom {
  id: string;
  code: string;
  name: string;
  classification: string;
  custodian: string;
  cipherPolicy: string;
  fileCount: number;
  activeTickets: number;
  lastActivity: string;
}

export interface VaultFile {
  id: string;
  roomId: string;
  roomCode: string;
  fileName: string;
  sizeKb: number;
  cipher: CipherSuite;
  keyExchange: KeyExchangeMethod;
  sha256: string;
  elgamalSigStatus: 'Verified' | 'Invalid';
  activeTickets: number;
  tampered: boolean;
  rsaPrngUsed: boolean;
  sealedAt: string;
  sealedBy: string;
}

export interface EnvelopeDetail {
  fileId: string;
  fileName: string;
  roomCode: string;
  tampered: boolean;
  tamperBitOffset: number | null;
  header: {
    magic: string;
    version: string;
    cipherSuite: string;
    keyExchange: KeyExchangeMethod;
    prngSource: string;
    timestamp: string;
  };
  ivHex: string;
  wrappedDekHex: string;
  wrappedDekAlgo: string;
  storedHmacHex: string;
  computedHmacHex: string;
  hmacValid: boolean;
  elgamalSig: {
    rHex: string;
    sHex: string;
    signerCn: string;
    valid: boolean;
  };
  x509Valid: boolean;
  plaintextPreview: string;
}

export interface UnsealResult {
  success: boolean;
  fileId: string;
  fileName: string;
  timestamp: string;
  steps: {
    label: string;
    code: 'ENC' | 'HMAC' | 'SIG' | 'X.509';
    passed: boolean;
    detail: string;
  }[];
  errorMessage?: string;
  plaintextPreview?: string;
}

export interface DhHandshakeRequest {
  mitmEnabled: boolean;
  authEnabled: boolean;
}

export interface DhHandshakeResult {
  mitmEnabled: boolean;
  authEnabled: boolean;
  status: 'verified' | 'unauthenticated' | 'compromised' | 'mitm_blocked';
  headline: string;
  summary: string;
  primeBits: number;
  generator: number;
  alicePublicHex: string;
  bobPublicHex: string;
  malloryPublicHex: string | null;
  aliceSharedSecretHex: string;
  bobSharedSecretHex: string;
  secretsMatch: boolean;
  aliceSignatureValid: boolean | null;
  bobSignatureValid: boolean | null;
  mallorySignatureRejected: boolean;
  latencyMs: number;
  steps: {
    id: string;
    from: 'Alice' | 'Mallory' | 'Bob';
    to: 'Alice' | 'Mallory' | 'Bob';
    label: string;
    payload: string;
    state: 'ok' | 'intercepted' | 'blocked';
  }[];
}

export type TicketStatus = 'Active' | 'Revoked' | 'Expired';

export interface KerberosTicket {
  id: string;
  guestName: string;
  guestEmail: string;
  roomId: string;
  roomCode: string;
  ttlRemaining: string;
  ttlMinutes: number;
  downloadsUsed: number;
  maxDownloads: number;
  status: TicketStatus;
  issuedAt: string;
  sessionKeyFingerprint: string;
}

export interface IssueTicketInput {
  guestName: string;
  guestEmail: string;
  roomId: string;
  ttlHours: number;
  maxDownloads: number;
}

export interface SealFileInput {
  fileName: string;
  sizeKb: number;
  roomId: string;
  keyExchange: KeyExchangeMethod;
  useRsaPrng: boolean;
}

export interface X509Certificate {
  id: string;
  commonName: string;
  organization: string;
  role: 'Root CA' | 'Custodian' | 'Guest Counsel' | 'Vault Service';
  serialNumber: string;
  issuer: string;
  algorithm: string;
  validFrom: string;
  validTo: string;
  fingerprintSha256: string;
  status: 'Valid' | 'Verified' | 'Revoked';
  lastVerifiedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  eventType: 'SEAL' | 'UNSEAL' | 'TAMPER_BLOCKED' | 'MITM_BLOCKED' | 'TICKET_ISSUED' | 'TICKET_REVOKED' | 'PKI_VERIFY' | 'DES_UPGRADE';
  actor: string;
  roomCode: string;
  target: string;
  proofHash: string;
  outcome: 'Verified' | 'Blocked' | 'Completed';
  severity: 'info' | 'warning' | 'critical';
  detail: string;
}

export interface LegacyDesFile {
  id: string;
  fileName: string;
  roomId: string;
  roomCode: string;
  sizeKb: number;
  currentCipher: 'DES-CBC (56-bit)' | 'AES-256-CBC (256-bit)';
  entropyBitsPerByte: number;
  avalancheScorePct: number;
  migrated: boolean;
  migratedAt?: string;
}

export interface VaultSearchResult {
  id: string;
  kind: 'file' | 'room' | 'ticket' | 'audit';
  title: string;
  subtitle: string;
  roomId?: string;
  targetNav: NavSection;
}
