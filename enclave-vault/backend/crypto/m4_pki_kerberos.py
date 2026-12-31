"""
Module 4 (CO4): Local Root CA issuing X.509 v3 Certificates (SLT)
and Kerberos-style Time-Stamped KDC Access Ticket Engine.
"""
import base64
import datetime
import hashlib
import json
import os
import re
import secrets
from cryptography import x509
from cryptography.hazmat.primitives import hashes, padding as sym_padding, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.x509.oid import NameOID


class LocalPKI:
    """Local Root CA managing X.509 v3 certificates for ENCLAVE participants."""

    def __init__(self, certs_dir: str):
        self.certs_dir = certs_dir
        os.makedirs(certs_dir, exist_ok=True)
        self.ca_key_path = os.path.join(certs_dir, "root_ca.key.pem")
        self.ca_cert_path = os.path.join(certs_dir, "root_ca.cert.pem")
        self._ensure_root_ca()

    def _ensure_root_ca(self) -> None:
        if os.path.exists(self.ca_key_path) and os.path.exists(self.ca_cert_path):
            with open(self.ca_key_path, "rb") as f:
                self.ca_key = serialization.load_pem_private_key(f.read(), password=None)
            with open(self.ca_cert_path, "rb") as f:
                self.ca_cert = x509.load_pem_x509_certificate(f.read())
            return

        self.ca_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        subject = issuer = x509.Name([
            x509.NameAttribute(NameOID.COUNTRY_NAME, "IN"),
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "ENCLAVE Zero-Trust Deal Room"),
            x509.NameAttribute(NameOID.COMMON_NAME, "ENCLAVE ROOT CA"),
        ])
        now = datetime.datetime.now(datetime.timezone.utc)
        self.ca_cert = (
            x509.CertificateBuilder()
            .subject_name(subject)
            .issuer_name(issuer)
            .public_key(self.ca_key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(now - datetime.timedelta(minutes=5))
            .not_valid_after(now + datetime.timedelta(days=3650))
            .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
            .sign(self.ca_key, hashes.SHA256())
        )
        with open(self.ca_key_path, "wb") as f:
            f.write(self.ca_key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
        with open(self.ca_cert_path, "wb") as f:
            f.write(self.ca_cert.public_bytes(serialization.Encoding.PEM))

    def issue_user_certificate(self, common_name: str, email: str, org: str = "ENCLAVE Member") -> dict:
        """Issue an X.509 v3 certificate signed by ENCLAVE ROOT CA."""
        local_part = email.split("@")[0] if isinstance(email, str) else ""
        safe_name = re.sub(r"[^a-zA-Z0-9_-]", "_", local_part).strip("_")
        if not safe_name:
            raise ValueError("Invalid email address for certificate filename.")
        certs_root = os.path.realpath(self.certs_dir)
        cert_path = os.path.realpath(os.path.join(certs_root, f"{safe_name}.cert.pem"))
        key_path = os.path.realpath(os.path.join(certs_root, f"{safe_name}.key.pem"))
        if os.path.commonpath([certs_root, cert_path]) != certs_root or os.path.commonpath([certs_root, key_path]) != certs_root:
            raise ValueError("Certificate output path escapes certificate directory.")

        user_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        subject = x509.Name([
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, org),
            x509.NameAttribute(NameOID.COMMON_NAME, common_name),
            x509.NameAttribute(NameOID.EMAIL_ADDRESS, email),
        ])
        now = datetime.datetime.now(datetime.timezone.utc)
        cert = (
            x509.CertificateBuilder()
            .subject_name(subject)
            .issuer_name(self.ca_cert.subject)
            .public_key(user_key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(now - datetime.timedelta(minutes=1))
            .not_valid_after(now + datetime.timedelta(days=365))
            .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
            .sign(self.ca_key, hashes.SHA256())
        )
        cert_pem = cert.public_bytes(serialization.Encoding.PEM).decode()
        key_pem = user_key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()).decode()
        with open(cert_path, "w", encoding="utf-8") as f:
            f.write(cert_pem)
        with open(key_path, "w", encoding="utf-8") as f:
            f.write(key_pem)

        fp = cert.fingerprint(hashes.SHA256()).hex()
        return {
            "serial": format(cert.serial_number, "x").upper(),
            "common_name": common_name,
            "email": email,
            "issuer": "ENCLAVE ROOT CA",
            "not_before": cert.not_valid_before_utc.isoformat(),
            "not_after": cert.not_valid_after_utc.isoformat(),
            "fingerprint_sha256": fp,
            "cert_pem": cert_pem,
            "key_pem": key_pem,
        }

    def verify_certificate_pem(self, cert_pem: str) -> dict:
        """Verify X.509 certificate signature against Root CA and check validity window."""
        if not isinstance(cert_pem, str) or not cert_pem.strip():
            return {"serial": None, "signature_valid": False, "within_validity": False, "valid": False, "reason": "INVALID_PEM"}
        try:
            cert = x509.load_pem_x509_certificate(cert_pem.encode())
        except (ValueError, TypeError):
            return {"serial": None, "signature_valid": False, "within_validity": False, "valid": False, "reason": "INVALID_PEM"}
        now = datetime.datetime.now(datetime.timezone.utc)
        in_window = cert.not_valid_before_utc <= now <= cert.not_valid_after_utc
        issuer_match = cert.issuer == self.ca_cert.subject
        try:
            from cryptography.hazmat.primitives.asymmetric import padding
            if cert.signature_hash_algorithm is None or not issuer_match:
                sig_valid = False
            else:
                self.ca_cert.public_key().verify(
                    cert.signature,
                    cert.tbs_certificate_bytes,
                    padding.PKCS1v15(),
                    cert.signature_hash_algorithm,
                )
                sig_valid = True
        except Exception:
            sig_valid = False
        return {
            "serial": format(cert.serial_number, "x").upper(),
            "signature_valid": sig_valid,
            "within_validity": in_window,
            "issuer_match": issuer_match,
            "valid": sig_valid and in_window and issuer_match,
        }


class KerberosKDC:
    """Kerberos-style Key Distribution Center issuing encrypted, time-stamped tickets."""

    def __init__(self, master_key: bytes | None = None):
        self.master_key = master_key or hashlib.sha256(b"ENCLAVE-KDC-MASTER-KEY-V1").digest()

    def issue_ticket(
        self,
        guest_email: str,
        room_id: str,
        file_id: str,
        ttl_seconds: int = 3600,
        max_downloads: int = 5,
    ) -> dict:
        now = datetime.datetime.now(datetime.timezone.utc)
        expires = now + datetime.timedelta(seconds=ttl_seconds)
        ticket_id = f"TKT-{secrets.token_hex(3).upper()}"
        session_key_b64 = base64.b64encode(os.urandom(32)).decode()
        payload = {
            "ticket_id": ticket_id,
            "guest_email": guest_email,
            "room_id": room_id,
            "file_id": file_id,
            "session_key_b64": session_key_b64,
            "issued_at": now.isoformat(),
            "expires_at": expires.isoformat(),
            "max_downloads": max_downloads,
        }
        iv = os.urandom(16)
        padder = sym_padding.PKCS7(128).padder()
        padded = padder.update(json.dumps(payload).encode()) + padder.finalize()
        enc = Cipher(algorithms.AES(self.master_key), modes.CBC(iv)).encryptor()
        ct = enc.update(padded) + enc.finalize()
        token = base64.b64encode(iv + ct).decode()
        payload["token"] = token
        return payload

    def validate_ticket(self, token: str, expected_file_id: str, downloads_used: int, revoked: bool) -> dict:
        if revoked:
            return {"valid": False, "reason": "TICKET_REVOKED"}
        try:
            raw = base64.b64decode(token)
            iv, ct = raw[:16], raw[16:]
            dec = Cipher(algorithms.AES(self.master_key), modes.CBC(iv)).decryptor()
            padded = dec.update(ct) + dec.finalize()
            unpadder = sym_padding.PKCS7(128).unpadder()
            pt = unpadder.update(padded) + unpadder.finalize()
            data = json.loads(pt.decode())
        except Exception:
            return {"valid": False, "reason": "TICKET_TAMPERED_OR_INVALID"}

        if data.get("file_id") != expected_file_id and data.get("file_id") != "*":
            return {"valid": False, "reason": "TICKET_FILE_MISMATCH"}
        try:
            expires = datetime.datetime.fromisoformat(data["expires_at"])
            if expires.tzinfo is None:
                expires = expires.replace(tzinfo=datetime.timezone.utc)
            max_downloads = int(data.get("max_downloads", 1))
        except (KeyError, TypeError, ValueError):
            return {"valid": False, "reason": "TICKET_TAMPERED_OR_INVALID"}
        if datetime.datetime.now(datetime.timezone.utc) > expires:
            return {"valid": False, "reason": "TICKET_EXPIRED"}
        if downloads_used >= max_downloads:
            return {"valid": False, "reason": "TICKET_QUOTA_EXCEEDED"}
        return {"valid": True, "payload": data}
