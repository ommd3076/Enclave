"""Comprehensive Pytest Verification Suite for ENCLAVE 5-Module Crypto Engine."""
import os
import sys
import tempfile
import pytest

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from crypto.m1_block_cipher import (
    compute_avalanche_score,
    compute_hash_avalanche,
    compute_shannon_entropy,
    des_cbc_decrypt,
    des_cbc_encrypt,
)
from crypto.m2_aes_asymmetric import (
    aes256_cbc_decrypt,
    aes256_cbc_encrypt,
    generate_rsa_keypair,
    rsa_prng_generate_key,
    rsa_unwrap_dek,
    rsa_wrap_dek,
    simulate_dh_handshake,
)
from crypto.m3_hash_mac_sig import (
    compute_sha256_bytes,
    elgamal_sign,
    elgamal_verify,
    generate_elgamal_keypair,
)
from crypto.m4_pki_kerberos import KerberosKDC, LocalPKI
from crypto.m5_envelope import (
    pack_evlt_container,
    restore_clean_copy,
    simulate_disk_tamper,
    unpack_evlt_container,
)


def test_m1_des_and_m2_aes_roundtrip():
    plaintext = b"ENCLAVE-CONFIDENTIAL-TERM-SHEET-" * 128  # 4 KB
    ct_aes, k_aes, iv_aes = aes256_cbc_encrypt(plaintext)
    assert aes256_cbc_decrypt(ct_aes, k_aes, iv_aes) == plaintext

    ct_des, k_des, iv_des = des_cbc_encrypt(plaintext)
    assert des_cbc_decrypt(ct_des, k_des, iv_des) == plaintext


def test_m1_shannon_entropy_and_avalanche():
    plaintext = (b"Series A Legal Diligence Clause 4.2: Confidential Escrow.\n") * 200  # ~11 KB
    ct_aes, k_aes, iv_aes = aes256_cbc_encrypt(plaintext)
    entropy = compute_shannon_entropy(ct_aes)
    assert entropy > 7.5, f"Expected high ciphertext entropy, got {entropy}"

    # 16-byte single block avalanche (flipping 1 bit in block 0 affects block 0 + CBC-chained blocks)
    av_aes = compute_avalanche_score(lambda p, k, i: aes256_cbc_encrypt(p, k, i)[0], plaintext[:64], k_aes, iv_aes)
    assert 35.0 <= av_aes <= 65.0, f"Unexpected AES avalanche: {av_aes}"

    av_sha = compute_hash_avalanche(compute_sha256_bytes, plaintext[:64])
    assert 30.0 <= av_sha <= 70.0, f"Unexpected SHA-256 avalanche: {av_sha}"


def test_m2_rsa_wrap_and_rsa_prng():
    priv_pem, pub_pem = generate_rsa_keypair(2048)
    dek1, trace1 = rsa_prng_generate_key(256, seed=987654321)
    dek2, _ = rsa_prng_generate_key(256, seed=987654321)
    assert len(dek1) == 32
    assert trace1["modulus_bits"] >= 254

    wrapped = rsa_wrap_dek(dek1, pub_pem)
    unwrapped = rsa_unwrap_dek(wrapped, priv_pem)
    assert unwrapped == dek1


def test_m3_elgamal_sign_verify_and_forgery_rejection():
    priv, pub = generate_elgamal_keypair()
    msg = b"ENCLAVE|ROOM-04|FILE-01|SHA256"
    sig = elgamal_sign(msg, priv)
    res = elgamal_verify(msg, sig, pub)
    assert res["valid"] is True
    assert res["lhs_hex"] == res["rhs_hex"]

    forged_msg = b"ENCLAVE|ROOM-04|FILE-01|FORGED"
    forged_res = elgamal_verify(forged_msg, sig, pub)
    assert forged_res["valid"] is False


def test_m2_dh_mitm_unauthenticated_vs_authenticated():
    a_priv, a_pub = generate_elgamal_keypair()
    b_priv, b_pub = generate_elgamal_keypair()

    # Unauthenticated DH with Mallory active -> COMPROMISED
    unauth = simulate_dh_handshake("ROOM-04", "TKT-1", mitm_active=True, auth_enabled=False)
    assert unauth["status"] == "COMPROMISED"
    assert unauth["mallory_intercepted"] is True

    # Authenticated DH with X.509 + ElGamal -> MITM_BLOCKED
    auth = simulate_dh_handshake(
        "ROOM-04", "TKT-1", mitm_active=True, auth_enabled=True,
        sign_fn=elgamal_sign, verify_fn=elgamal_verify,
        alice_priv=a_priv, alice_pub=a_pub, bob_priv=b_priv, bob_pub=b_pub,
    )
    assert auth["status"] == "MITM_BLOCKED"
    assert auth["alice_sig_valid_on_M1"] is False
    assert auth["bob_sig_valid_on_M2"] is False


def test_m4_pki_and_kerberos_tickets():
    with tempfile.TemporaryDirectory() as tmpdir:
        pki = LocalPKI(tmpdir)
        cert_info = pki.issue_user_certificate("Alice Vance", "alice@enclave.io")
        ver = pki.verify_certificate_pem(cert_info["cert_pem"])
        assert ver["valid"] is True

        kdc = KerberosKDC()
        t_active = kdc.issue_ticket("bob@partnervc.com", "ROOM-04", "FILE-01", ttl_seconds=300, max_downloads=2)
        assert kdc.validate_ticket(t_active["token"], "FILE-01", downloads_used=0, revoked=False)["valid"] is True
        assert kdc.validate_ticket(t_active["token"], "FILE-01", downloads_used=0, revoked=True)["reason"] == "TICKET_REVOKED"
        assert kdc.validate_ticket(t_active["token"], "FILE-01", downloads_used=2, revoked=False)["reason"] == "TICKET_QUOTA_EXCEEDED"

        t_expired = kdc.issue_ticket("bob@partnervc.com", "ROOM-04", "FILE-01", ttl_seconds=-10, max_downloads=2)
        assert kdc.validate_ticket(t_expired["token"], "FILE-01", downloads_used=0, revoked=False)["reason"] == "TICKET_EXPIRED"


def test_m5_evlt_pack_unpack_and_1bit_disk_tamper():
    with tempfile.TemporaryDirectory() as tmpdir:
        priv_pem, pub_pem = generate_rsa_keypair(2048)
        e_priv, e_pub = generate_elgamal_keypair()
        plaintext = b"CONFIDENTIAL MERGER CAP TABLE - TOP SECRET\n" * 50

        pack_evlt_container(
            file_id="FILE-TEST1",
            room_id="ROOM-04",
            filename="CapTable.csv",
            mime_type="text/csv",
            plaintext=plaintext,
            recipient_rsa_pub_pem=pub_pem,
            sender_elgamal_priv=e_priv,
            sender_cert_serial="ABC123",
            storage_dir=tmpdir,
        )
        evlt_path = os.path.join(tmpdir, "FILE-TEST1.evlt")

        # Valid unseal
        recovered, meta = unpack_evlt_container(evlt_path, priv_pem, e_pub, cert_valid=True, ticket_valid=True)
        assert recovered == plaintext
        assert meta["verified"] is True

        # 1-bit disk tamper -> must abort at HMAC gate
        simulate_disk_tamper(evlt_path)
        with pytest.raises(ValueError, match="TAMPER_BLOCKED"):
            unpack_evlt_container(evlt_path, priv_pem, e_pub, cert_valid=True, ticket_valid=True)

        # Restore clean copy -> valid unseal again
        restore_clean_copy(evlt_path)
        recovered2, _ = unpack_evlt_container(evlt_path, priv_pem, e_pub, cert_valid=True, ticket_valid=True)
        assert recovered2 == plaintext


def test_security_edge_cases_and_malformed_inputs():
    # Malformed ElGamal signatures must fail closed without raising ValueError/KeyError
    _, pub = generate_elgamal_keypair()
    assert elgamal_verify(b"msg", {"r": "not-hex", "s": "1"}, pub)["valid"] is False
    assert elgamal_verify(b"msg", {}, pub)["valid"] is False
    assert elgamal_verify(b"msg", None, pub)["valid"] is False  # type: ignore[arg-type]

    with tempfile.TemporaryDirectory() as tmpdir:
        pki = LocalPKI(tmpdir)
        # Path traversal characters in email local part are sanitized inside certs_dir
        info = pki.issue_user_certificate("Traversal Test", "../../escape@example.com")
        assert info["issuer"] == "ENCLAVE ROOT CA"
        assert os.path.exists(os.path.join(tmpdir, "escape.cert.pem"))
        assert pki.verify_certificate_pem("not-a-valid-pem")["valid"] is False

        with pytest.raises(ValueError, match="Invalid email"):
            pki.issue_user_certificate("Empty", "...@example.com")

        # Empty ciphertext tamper simulation must raise ValueError instead of IndexError
        import json as _json
        empty_evlt = os.path.join(tmpdir, "empty.evlt")
        with open(empty_evlt, "w", encoding="utf-8") as f:
            _json.dump({"esp_payload": {"ciphertext_b64": ""}}, f)
        with pytest.raises(ValueError, match="empty ciphertext"):
            simulate_disk_tamper(empty_evlt)
