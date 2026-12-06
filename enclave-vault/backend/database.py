"""SQLite persistence layer for ENCLAVE Zero-Trust Deal Room."""
import json
import os
import sqlite3
from contextlib import contextmanager

DB_PATH = os.path.join(os.path.dirname(__file__), "enclave.db")


@contextmanager
def get_conn(db_path: str = DB_PATH):
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db(db_path: str = DB_PATH) -> None:
    with get_conn(db_path) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS rooms (
                room_id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                owner_email TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS files (
                file_id TEXT PRIMARY KEY,
                room_id TEXT NOT NULL,
                filename TEXT NOT NULL,
                mime_type TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                cipher TEXT NOT NULL,
                key_exchange TEXT NOT NULL,
                prng_mode TEXT NOT NULL,
                evlt_path TEXT NOT NULL,
                plaintext_sha256 TEXT NOT NULL,
                hmac_sha256 TEXT NOT NULL,
                sender_cert_serial TEXT NOT NULL,
                encrypt_ms REAL NOT NULL,
                shannon_entropy REAL NOT NULL,
                avalanche_pct REAL NOT NULL,
                tampered INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tickets (
                ticket_id TEXT PRIMARY KEY,
                guest_email TEXT NOT NULL,
                room_id TEXT NOT NULL,
                file_id TEXT NOT NULL,
                token TEXT NOT NULL,
                issued_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                max_downloads INTEGER NOT NULL,
                downloads_used INTEGER NOT NULL DEFAULT 0,
                revoked INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS certificates (
                serial TEXT PRIMARY KEY,
                common_name TEXT NOT NULL,
                email TEXT NOT NULL,
                issuer TEXT NOT NULL,
                not_before TEXT NOT NULL,
                not_after TEXT NOT NULL,
                fingerprint_sha256 TEXT NOT NULL,
                cert_pem TEXT NOT NULL,
                revoked INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp_utc TEXT NOT NULL,
                event_type TEXT NOT NULL,
                actor TEXT NOT NULL,
                target_id TEXT NOT NULL,
                status TEXT NOT NULL,
                details_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS legacy_des_files (
                file_id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                des_ciphertext_b64 TEXT NOT NULL,
                des_key_hex TEXT NOT NULL,
                des_iv_hex TEXT NOT NULL,
                des_encrypt_ms REAL NOT NULL,
                des_entropy REAL NOT NULL,
                des_avalanche REAL NOT NULL,
                migrated INTEGER NOT NULL DEFAULT 0,
                migrated_file_id TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS benchmarks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp_utc TEXT NOT NULL,
                size_label TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                aes_ms REAL NOT NULL,
                des_ms REAL NOT NULL,
                dh_ms REAL NOT NULL,
                rsa_wrap_ms REAL NOT NULL,
                elgamal_sign_ms REAL NOT NULL,
                elgamal_verify_ms REAL NOT NULL,
                aes_entropy REAL NOT NULL,
                des_entropy REAL NOT NULL,
                aes_avalanche REAL NOT NULL,
                des_avalanche REAL NOT NULL,
                sha256_avalanche REAL NOT NULL
            );
            """
        )


def log_audit(
    timestamp_utc: str,
    event_type: str,
    actor: str,
    target_id: str,
    status: str,
    details: dict,
    db_path: str = DB_PATH,
) -> None:
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO audit_logs (timestamp_utc, event_type, actor, target_id, status, details_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (timestamp_utc, event_type, actor, target_id, status, json.dumps(details)),
        )
