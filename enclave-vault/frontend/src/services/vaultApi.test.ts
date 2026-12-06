import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAuditLogs,
  getCertificates,
  getDashboardMetrics,
  getEnvelope,
  getLegacyDesFiles,
  getRoomFiles,
  getRooms,
  getTickets,
  issueTicket,
  resetVaultState,
  restoreFile,
  revokeTicket,
  runDhHandshake,
  sealFile,
  searchVault,
  tamperFile,
  unsealFile,
  upgradeDesFile,
  verifyCertificate,
} from './vaultApi';

test('Dashboard metrics reflect live rooms, sealed files, active tickets, and blocked threats', async () => {
  resetVaultState();
  const metrics = await getDashboardMetrics('30d');
  const rooms = await getRooms();

  assert.equal(metrics.kpis.length, 4);
  assert.equal(metrics.kpis[0].value, rooms.length);
  assert.equal(metrics.protectionMix.length, 3);
  assert.equal(metrics.avalancheMetrics.length, 3);
  assert.equal(metrics.verificationMatrix.length, 3);
  assert.ok(metrics.avgLatencyMs > 0);
});

test('sealFile creates .evlt envelope, adds to Deal Room, increments metrics, and logs audit event', async () => {
  resetVaultState();
  const beforeFiles = await getRoomFiles('room-04');
  const beforeLogs = await getAuditLogs();

  const sealed = await sealFile({
    fileName: 'BoardResolution_2026.pdf',
    sizeKb: 720,
    roomId: 'room-04',
    keyExchange: 'RSA-2048 Wrap',
    useRsaPrng: true,
  });

  assert.equal(sealed.fileName, 'BoardResolution_2026.evlt');
  assert.equal(sealed.cipher, 'AES-256 + RSA');
  assert.equal(sealed.rsaPrngUsed, true);
  assert.equal(sealed.sha256.length, 64);

  const afterFiles = await getRoomFiles('room-04');
  assert.equal(afterFiles.length, beforeFiles.length + 1);

  const envelope = await getEnvelope(sealed.id);
  assert.equal(envelope.hmacValid, true);
  assert.equal(envelope.header.prngSource.includes('RSA-PRNG'), true);

  const afterLogs = await getAuditLogs();
  assert.equal(afterLogs.length, beforeLogs.length + 1);
  assert.equal(afterLogs[0].eventType, 'SEAL');
});

test('tamperFile invalidates HMAC and blocks unsealFile until restoreFile is executed', async () => {
  resetVaultState();
  const roomFiles = await getRoomFiles('room-04');
  const targetId = roomFiles[0].id;

  const tamperedEnv = await tamperFile(targetId);
  assert.equal(tamperedEnv.tampered, true);
  assert.equal(tamperedEnv.hmacValid, false);
  assert.notEqual(tamperedEnv.computedHmacHex, tamperedEnv.storedHmacHex);

  const blockedUnseal = await unsealFile(targetId);
  assert.equal(blockedUnseal.success, false);
  assert.ok(blockedUnseal.errorMessage?.includes('HMAC-SHA256'));

  const restoredEnv = await restoreFile(targetId);
  assert.equal(restoredEnv.tampered, false);
  assert.equal(restoredEnv.hmacValid, true);

  const cleanUnseal = await unsealFile(targetId);
  assert.equal(cleanUnseal.success, true);
  assert.ok(cleanUnseal.plaintextPreview?.includes('DECRYPTED ENVELOPE'));
});

test('runDhHandshake handles all 4 MITM and X.509 + ElGamal Auth toggle states accurately', async () => {
  resetVaultState();

  const cleanUnauth = await runDhHandshake({ mitmEnabled: false, authEnabled: false });
  assert.equal(cleanUnauth.status, 'unauthenticated');
  assert.equal(cleanUnauth.secretsMatch, true);

  const mitmSuccess = await runDhHandshake({ mitmEnabled: true, authEnabled: false });
  assert.equal(mitmSuccess.status, 'compromised');
  assert.equal(mitmSuccess.secretsMatch, false);
  assert.ok(mitmSuccess.malloryPublicHex);

  const mitmBlocked = await runDhHandshake({ mitmEnabled: true, authEnabled: true });
  assert.equal(mitmBlocked.status, 'mitm_blocked');
  assert.equal(mitmBlocked.mallorySignatureRejected, true);

  const verifiedAuth = await runDhHandshake({ mitmEnabled: false, authEnabled: true });
  assert.equal(verifiedAuth.status, 'verified');
  assert.equal(verifiedAuth.secretsMatch, true);
  assert.equal(verifiedAuth.aliceSignatureValid, true);
  assert.equal(verifiedAuth.bobSignatureValid, true);
});

test('issueTicket and revokeTicket update Kerberos tickets and active counts', async () => {
  resetVaultState();
  const before = await getTickets();

  const created = await issueTicket({
    guestName: 'Alex Rivera',
    guestEmail: 'arivera@sequoia.example',
    roomId: 'room-04',
    ttlHours: 6,
    maxDownloads: 4,
  });

  assert.equal(created.status, 'Active');
  assert.equal(created.roomCode, 'ROOM-04');
  assert.equal(created.ttlRemaining, '06h 00m');

  const afterIssue = await getTickets();
  assert.equal(afterIssue.length, before.length + 1);

  const revoked = await revokeTicket(created.id);
  assert.equal(revoked.status, 'Revoked');
  assert.equal(revoked.ttlRemaining, '00h 00m');
});

test('verifyCertificate and upgradeDesFile update security sub-view records', async () => {
  resetVaultState();

  const certs = await getCertificates();
  const verified = await verifyCertificate(certs[1].id);
  assert.equal(verified.status, 'Verified');
  assert.ok(verified.lastVerifiedAt);

  const desFiles = await getLegacyDesFiles();
  const pendingDes = desFiles.find((f) => !f.migrated);
  assert.ok(pendingDes);

  const upgraded = await upgradeDesFile(pendingDes.id);
  assert.equal(upgraded.migrated, true);
  assert.equal(upgraded.currentCipher, 'AES-256-CBC (256-bit)');
  assert.ok(upgraded.avalancheScorePct >= 50);
  assert.ok(upgraded.entropyBitsPerByte >= 7.9);
});

test('searchVault returns matching rooms, envelopes, tickets, and empty array for blank query', async () => {
  resetVaultState();

  assert.deepEqual(await searchVault('   '), []);

  const fileMatches = await searchVault('TermSheet');
  assert.ok(fileMatches.some((r) => r.kind === 'file' && r.targetNav === 'deal-rooms'));

  const roomMatches = await searchVault('ROOM-04');
  assert.ok(roomMatches.some((r) => r.kind === 'room' && r.roomId === 'room-04'));

  const ticketMatches = await searchVault('KBT-');
  assert.ok(ticketMatches.some((r) => r.kind === 'ticket' && r.targetNav === 'access-tickets'));
});

