"""
Module 5 (CO4): S/MIME Digital Envelope + IPSec ESP (.evlt) Container
Pack/Unpack with 7-Gate Verification Order and 1-Bit Disk Tamper Simulator.
"""
import base64
import datetime
import json
import os
import shutil
from .m2_aes_asymmetric import aes256_cbc_encrypt, aes256_cbc_decrypt, rsa_wrap_dek, rsa_unwrap_dek, rsa_prng_generate_key
from .m3_hash_mac_sig import (
    compute_sha256_hex,
    derive_mac_key,
    compute_hmac_sha256,
    verify_hmac_sha256,
    elgamal_sign,
    elgamal_verify,
)


def _canonical_header(header: dict) -> bytes:
    return json.dumps(header, sort_keys=True, separators=(",", ":")).encode()


def pack_evlt_container(
    file_id: str,
    room_id: str,
    filename: str,
    mime_type: str,
    plaintext: bytes,
    recipient_rsa_pub_pem: bytes,
    sender_elgamal_priv: dict,
    sender_cert_serial: str,
    storage_dir: str,
    key_exchange: str = "RSA-2048-OAEP",
    use_rsa_prng: bool = False,
) -> dict:
    """Seal plaintext into an inspectable .evlt S/MIME + IPSec ESP container on disk."""
    os.makedirs(storage_dir, exist_ok=True)
    prng_trace = None
    custom_dek = None
    if use_rsa_prng:
        custom_dek, prng_trace = rsa_prng_generate_key(256)

    ciphertext, dek, iv = aes256_cbc_encrypt(plaintext, key=custom_dek)
    wrapped_dek = rsa_wrap_dek(dek, recipient_rsa_pub_pem)

    header = {
        "version": "EVLT-1.0",
        "file_id": file_id,
        "room_id": room_id,
        "filename": filename,
        "mime_type": mime_type,
        "size_bytes": len(plaintext),
        "cipher": "AES-256-CBC",
        "key_exchange": key_exchange,
        "prng_mode": "RSA-PRNG" if use_rsa_prng else "CSPRNG",
        "sender_cert_serial": sender_cert_serial,
        "timestamp_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }
    if prng_trace:
        header["rsa_prng_trace"] = prng_trace

    mac_key = derive_mac_key(dek)
    auth_input = _canonical_header(header) + iv + ciphertext
    hmac_hex = compute_hmac_sha256(mac_key, auth_input)
    plaintext_sha256 = compute_sha256_hex(plaintext)
    elgamal_sig = elgamal_sign(auth_input, sender_elgamal_priv)

    envelope = {
        "header": header,
        "esp_payload": {
            "iv_hex": iv.hex(),
            "wrapped_dek_hex": wrapped_dek.hex(),
            "ciphertext_b64": base64.b64encode(ciphertext).decode(),
        },
        "auth_trailer": {
            "plaintext_sha256": plaintext_sha256,
            "hmac_sha256": hmac_hex,
            "elgamal_signature": elgamal_sig,
        },
    }

    evlt_path = os.path.join(storage_dir, f"{file_id}.evlt")
    backup_path = os.path.join(storage_dir, f"{file_id}.evlt.bak")
    with open(evlt_path, "w", encoding="utf-8") as f:
        json.dump(envelope, f, indent=2)
    shutil.copy2(evlt_path, backup_path)
    return envelope


def unpack_evlt_container(
    evlt_path: str,
    recipient_rsa_priv_pem: bytes,
    sender_elgamal_pub: dict,
    cert_valid: bool = True,
    ticket_valid: bool = True,
) -> tuple[bytes, dict]:
    """
    Strict 7-Gate Unseal Verification:
    1. Ticket/Auth -> 2. X.509 Cert -> 3. Unwrap DEK -> 4. HMAC-SHA256
    -> 5. ElGamal Signature -> 6. AES-256 Decrypt -> 7. SHA-256 Plaintext Match.
    """
    if not ticket_valid:
        raise PermissionError("GATE_1_FAILED: Kerberos ticket invalid, expired, or revoked.")
    if not cert_valid:
        raise PermissionError("GATE_2_FAILED: Sender X.509 certificate invalid or revoked.")

    with open(evlt_path, "r", encoding="utf-8") as f:
        env = json.load(f)

    header = env["header"]
    esp = env["esp_payload"]
    trailer = env["auth_trailer"]

    iv = bytes.fromhex(esp["iv_hex"])
    wrapped_dek = bytes.fromhex(esp["wrapped_dek_hex"])
    ciphertext = base64.b64decode(esp["ciphertext_b64"])

    dek = rsa_unwrap_dek(wrapped_dek, recipient_rsa_priv_pem)
    mac_key = derive_mac_key(dek)
    auth_input = _canonical_header(header) + iv + ciphertext

    if not verify_hmac_sha256(mac_key, auth_input, trailer["hmac_sha256"]):
        raise ValueError("GATE_4_FAILED: TAMPER_BLOCKED — HMAC-SHA256 mismatch on IPSec ESP payload.")

    sig_trace = elgamal_verify(auth_input, trailer["elgamal_signature"], sender_elgamal_pub)
    if not sig_trace.get("valid"):
        raise ValueError("GATE_5_FAILED: ElGamal digital signature verification failed.")

    plaintext = aes256_cbc_decrypt(ciphertext, dek, iv)
    if compute_sha256_hex(plaintext) != trailer["plaintext_sha256"]:
        raise ValueError("GATE_7_FAILED: Decrypted plaintext SHA-256 digest mismatch.")

    return plaintext, {"header": header, "sig_trace": sig_trace, "verified": True}


def simulate_disk_tamper(evlt_path: str) -> dict:
    """Flip 1 bit in ciphertext_b64 of the real .evlt file on disk."""
    with open(evlt_path, "r", encoding="utf-8") as f:
        env = json.load(f)
    ct = bytearray(base64.b64decode(env["esp_payload"]["ciphertext_b64"]))
    if not ct:
        raise ValueError("Cannot tamper empty ciphertext.")
    ct[len(ct) // 2] ^= 0x01
    env["esp_payload"]["ciphertext_b64"] = base64.b64encode(bytes(ct)).decode()
    with open(evlt_path, "w", encoding="utf-8") as f:
        json.dump(env, f, indent=2)
    return {"tampered": True, "flipped_byte_index": len(ct) // 2}


def restore_clean_copy(evlt_path: str) -> dict:
    """Restore clean .evlt backup for repeatable tamper demos."""
    backup_path = evlt_path + ".bak"
    if not os.path.exists(backup_path):
        raise FileNotFoundError("Clean backup not found.")
    shutil.copy2(backup_path, evlt_path)
    return {"restored": True}
