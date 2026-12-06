"""FastAPI backend for ENCLAVE — Zero-Trust Deal Room."""
import base64
import datetime
import json
import os
import secrets
import time
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel

from crypto.m1_block_cipher import (
    compute_avalanche_score,
    compute_hash_avalanche,
    compute_shannon_entropy,
    des_cbc_decrypt,
    des_cbc_encrypt,
)
from crypto.m2_aes_asymmetric import (
    aes256_cbc_encrypt,
    generate_rsa_keypair,
    simulate_dh_handshake,
)
from crypto.m3_hash_mac_sig import (
    ELGAMAL_G,
    ELGAMAL_P,
    compute_sha256_bytes,
    elgamal_sign,
    elgamal_verify,
    generate_elgamal_keypair,
)
from crypto.m4_pki_kerberos import KerberosKDC, LocalPKI
from crypto.m5_envelope import (
    _canonical_header,
    pack_evlt_container,
    restore_clean_copy,
    simulate_disk_tamper,
    unpack_evlt_container,
)
from database import DB_PATH, get_conn, init_db, log_audit

BASE_DIR = os.path.dirname(__file__)
VAULT_DIR = os.path.join(BASE_DIR, "vault_storage")
CERTS_DIR = os.path.join(BASE_DIR, "certs")

app = FastAPI(title="ENCLAVE — Zero-Trust Deal Room API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pki = LocalPKI(CERTS_DIR)
kdc = KerberosKDC()


def _utc_now() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def _ensure_crypto_identities() -> dict:
    """Ensure persisted RSA-2048 vault keys, ElGamal signing keys, and X.509 certs exist."""
    os.makedirs(CERTS_DIR, exist_ok=True)
    os.makedirs(VAULT_DIR, exist_ok=True)
    init_db()

    rsa_priv_path = os.path.join(CERTS_DIR, "vault_rsa_priv.pem")
    rsa_pub_path = os.path.join(CERTS_DIR, "vault_rsa_pub.pem")
    if not (os.path.exists(rsa_priv_path) and os.path.exists(rsa_pub_path)):
        priv_pem, pub_pem = generate_rsa_keypair(2048)
        with open(rsa_priv_path, "wb") as f:
            f.write(priv_pem)
        with open(rsa_pub_path, "wb") as f:
            f.write(pub_pem)
    else:
        with open(rsa_priv_path, "rb") as f:
            priv_pem = f.read()
        with open(rsa_pub_path, "rb") as f:
            pub_pem = f.read()

    elg_path = os.path.join(CERTS_DIR, "elgamal_keys.json")
    if not os.path.exists(elg_path):
        alice_priv, alice_pub = generate_elgamal_keypair()
        bob_priv, bob_pub = generate_elgamal_keypair()
        elg_data = {"alice_priv": alice_priv, "alice_pub": alice_pub, "bob_priv": bob_priv, "bob_pub": bob_pub}
        with open(elg_path, "w", encoding="utf-8") as f:
            json.dump(elg_data, f)
    else:
        with open(elg_path, "r", encoding="utf-8") as f:
            elg_data = json.load(f)

    with get_conn() as conn:
        existing_certs = conn.execute("SELECT COUNT(*) FROM certificates").fetchone()[0]
        if existing_certs == 0:
            members = [
                ("Alice Vance", "alice@enclave.io", "ENCLAVE Owner"),
                ("Bob PartnerVC", "bob@partnervc.com", "External Guest"),
                ("Legal Counsel", "legal@vancecounsel.com", "External Legal"),
                ("External Auditor", "audit@big4verify.com", "Compliance Auditor"),
            ]
            for cn, email, org in members:
                c = pki.issue_user_certificate(cn, email, org)
                conn.execute(
                    """
                    INSERT OR IGNORE INTO certificates
                    (serial, common_name, email, issuer, not_before, not_after, fingerprint_sha256, cert_pem, revoked)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
                    """,
                    (c["serial"], c["common_name"], c["email"], c["issuer"], c["not_before"], c["not_after"], c["fingerprint_sha256"], c["cert_pem"]),
                )

        existing_rooms = conn.execute("SELECT COUNT(*) FROM rooms").fetchone()[0]
        if existing_rooms == 0:
            default_rooms = [
                ("ROOM-04", "SERIES-A LEGAL DILIGENCE", "alice@enclave.io", _utc_now()),
                ("ROOM-07", "IP & PATENT ESCROW VAULT", "alice@enclave.io", _utc_now()),
                ("ROOM-09", "BOARD AUDIT & COMPLIANCE", "alice@enclave.io", _utc_now()),
            ]
            conn.executemany("INSERT INTO rooms (room_id, name, owner_email, created_at) VALUES (?, ?, ?, ?)", default_rooms)

    return {"rsa_priv": priv_pem, "rsa_pub": pub_pem, **elg_data}


STATE = _ensure_crypto_identities()


class RoomCreate(BaseModel):
    room_id: Optional[str] = None
    name: str
    owner_email: str = "alice@enclave.io"


class TicketIssueRequest(BaseModel):
    guest_email: str
    room_id: str
    file_id: str = "*"
    ttl_seconds: int = 3600
    max_downloads: int = 5


class DHHandshakeRequest(BaseModel):
    room_id: str = "ROOM-04"
    ticket_id: str = "TKT-DEMO"
    mitm_active: bool = False
    auth_enabled: bool = True


class UnsealRequest(BaseModel):
    ticket_id: Optional[str] = None


class DesCreateRequest(BaseModel):
    filename: str = "Legacy_Archive.des"
    content: str = "CONFIDENTIAL LEGACY Q1-2023 MERGER LEDGER\nACCOUNT: 8821-4490\nSTATUS: UNMIGRATED DES-CBC\n"


@app.get("/api/health")
def health():
    return {"status": "ok", "elgamal_p_bits": ELGAMAL_P.bit_length(), "elgamal_g": ELGAMAL_G}


@app.get("/api/dashboard/metrics")
def dashboard_metrics():
    with get_conn() as conn:
        rooms_count = conn.execute("SELECT COUNT(*) FROM rooms").fetchone()[0]
        files = [dict(r) for r in conn.execute("SELECT * FROM files ORDER BY created_at DESC").fetchall()]
        tickets = [dict(r) for r in conn.execute("SELECT * FROM tickets").fetchall()]
        threats_count = conn.execute(
            "SELECT COUNT(*) FROM audit_logs WHERE status IN ('BLOCKED', 'MITM_BLOCKED', 'TAMPER_BLOCKED', 'COMPROMISED', 'REJECTED')"
        ).fetchone()[0]
        recent_audit = [dict(r) for r in conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 6").fetchall()]
        benchmarks = [dict(r) for r in conn.execute("SELECT * FROM benchmarks ORDER BY size_bytes ASC").fetchall()]
        migrated_des = conn.execute("SELECT COUNT(*) FROM legacy_des_files WHERE migrated = 1").fetchone()[0]

    now = datetime.datetime.now(datetime.timezone.utc)
    active_tickets = 0
    for t in tickets:
        exp = datetime.datetime.fromisoformat(t["expires_at"])
        if not t["revoked"] and exp > now and t["downloads_used"] < t["max_downloads"]:
            active_tickets += 1

    rsa_wrap_count = sum(1 for f in files if "RSA" in f["key_exchange"])
    auth_dh_count = sum(1 for f in files if "DH" in f["key_exchange"])
    avg_aes_avalanche = round(sum(f["avalanche_pct"] for f in files) / len(files), 2) if files else 0.0
    avg_aes_entropy = round(sum(f["shannon_entropy"] for f in files) / len(files), 4) if files else 0.0

    avg_des_avalanche = round(sum(b["des_avalanche"] for b in benchmarks) / len(benchmarks), 2) if benchmarks else 0.0
    avg_sha_avalanche = round(sum(b["sha256_avalanche"] for b in benchmarks) / len(benchmarks), 2) if benchmarks else 0.0

    verification_matrix = []
    for f in files[:6]:
        verification_matrix.append({
            "file_id": f["file_id"],
            "filename": f["filename"],
            "enc": True,
            "hmac": not bool(f["tampered"]),
            "sig": not bool(f["tampered"]),
            "x509": True,
        })

    return {
        "kpis": {
            "active_deal_rooms": rooms_count,
            "sealed_documents": len(files),
            "active_tickets": active_tickets,
            "blocked_threats": threats_count,
        },
        "envelope_protection": {
            "total": len(files) + migrated_des,
            "rsa_wrap_count": rsa_wrap_count,
            "auth_dh_count": auth_dh_count,
            "legacy_des_migrated": migrated_des,
        },
        "latency_series": benchmarks,
        "avalanche_scores": [
            {"algorithm": "AES-256", "score": avg_aes_avalanche},
            {"algorithm": "SHA-256", "score": avg_sha_avalanche},
            {"algorithm": "DES-CBC", "score": avg_des_avalanche},
        ],
        "avg_shannon_entropy": avg_aes_entropy,
        "recent_audit": recent_audit,
        "verification_matrix": verification_matrix,
    }


@app.get("/api/rooms")
def list_rooms():
    with get_conn() as conn:
        rooms = [dict(r) for r in conn.execute("SELECT * FROM rooms ORDER BY room_id ASC").fetchall()]
        for r in rooms:
            r["file_count"] = conn.execute("SELECT COUNT(*) FROM files WHERE room_id = ?", (r["room_id"],)).fetchone()[0]
    return rooms


@app.post("/api/rooms")
def create_room(req: RoomCreate):
    room_id = req.room_id or f"ROOM-{secrets.token_hex(2).upper()}"
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO rooms (room_id, name, owner_email, created_at) VALUES (?, ?, ?, ?)",
            (room_id, req.name, req.owner_email, _utc_now()),
        )
    return {"room_id": room_id, "name": req.name, "owner_email": req.owner_email}


@app.get("/api/rooms/{room_id}/files")
def list_room_files(room_id: str):
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM files WHERE room_id = ? ORDER BY created_at DESC", (room_id,)).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/files/seal")
async def seal_file(
    file: UploadFile = File(...),
    room_id: str = Form("ROOM-04"),
    key_exchange: str = Form("RSA-2048-OAEP"),
    use_rsa_prng: bool = Form(False),
):
    plaintext = await file.read()
    if not plaintext:
        raise HTTPException(status_code=400, detail="Empty file cannot be sealed.")

    file_id = f"FILE-{secrets.token_hex(3).upper()}"
    with get_conn() as conn:
        cert_row = conn.execute("SELECT serial FROM certificates WHERE email = 'alice@enclave.io'").fetchone()
        sender_serial = cert_row["serial"] if cert_row else "ROOT"

    t0 = time.perf_counter()
    env = pack_evlt_container(
        file_id=file_id,
        room_id=room_id,
        filename=file.filename or "document.bin",
        mime_type=file.content_type or "application/octet-stream",
        plaintext=plaintext,
        recipient_rsa_pub_pem=STATE["rsa_pub"],
        sender_elgamal_priv=STATE["alice_priv"],
        sender_cert_serial=sender_serial,
        storage_dir=VAULT_DIR,
        key_exchange=key_exchange,
        use_rsa_prng=use_rsa_prng,
    )
    encrypt_ms = round((time.perf_counter() - t0) * 1000.0, 3)

    ct_bytes = base64.b64decode(env["esp_payload"]["ciphertext_b64"])
    entropy = compute_shannon_entropy(ct_bytes)
    avalanche = compute_avalanche_score(
        lambda pt, k, iv: aes256_cbc_encrypt(pt, k, iv)[0],
        plaintext[:4096],
        os.urandom(32),
        os.urandom(16),
    )

    evlt_path = os.path.join(VAULT_DIR, f"{file_id}.evlt")
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO files (
                file_id, room_id, filename, mime_type, size_bytes, cipher, key_exchange,
                prng_mode, evlt_path, plaintext_sha256, hmac_sha256, sender_cert_serial,
                encrypt_ms, shannon_entropy, avalanche_pct, tampered, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (
                file_id,
                room_id,
                env["header"]["filename"],
                env["header"]["mime_type"],
                len(plaintext),
                "AES-256-CBC",
                key_exchange,
                env["header"]["prng_mode"],
                evlt_path,
                env["auth_trailer"]["plaintext_sha256"],
                env["auth_trailer"]["hmac_sha256"],
                sender_serial,
                encrypt_ms,
                entropy,
                avalanche,
                env["header"]["timestamp_utc"],
            ),
        )
    log_audit(_utc_now(), "SEAL_FILE", "alice@enclave.io", file_id, "VERIFIED", {"room_id": room_id, "filename": env["header"]["filename"], "encrypt_ms": encrypt_ms})
    return {"file_id": file_id, "envelope": env, "encrypt_ms": encrypt_ms, "shannon_entropy": entropy, "avalanche_pct": avalanche}


@app.get("/api/files/{file_id}/envelope")
def inspect_envelope(file_id: str):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM files WHERE file_id = ?", (file_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="File not found")
        file_rec = dict(row)

    with open(file_rec["evlt_path"], "r", encoding="utf-8") as f:
        env = json.load(f)

    iv = bytes.fromhex(env["esp_payload"]["iv_hex"])
    ct = base64.b64decode(env["esp_payload"]["ciphertext_b64"])
    auth_input = _canonical_header(env["header"]) + iv + ct
    sig_trace = elgamal_verify(auth_input, env["auth_trailer"]["elgamal_signature"], STATE["alice_pub"])

    return {
        "file": file_rec,
        "envelope": env,
        "elgamal_trace": sig_trace,
    }


@app.post("/api/files/{file_id}/tamper")
def tamper_file(file_id: str):
    with get_conn() as conn:
        row = conn.execute("SELECT evlt_path, filename FROM files WHERE file_id = ?", (file_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="File not found")
        res = simulate_disk_tamper(row["evlt_path"])
        conn.execute("UPDATE files SET tampered = 1 WHERE file_id = ?", (file_id,))
    log_audit(_utc_now(), "DISK_TAMPER_SIM", "adversary@disk", file_id, "TAMPER_DETECTED", {"filename": row["filename"], **res})
    return {"file_id": file_id, **res}


@app.post("/api/files/{file_id}/restore")
def restore_file(file_id: str):
    with get_conn() as conn:
        row = conn.execute("SELECT evlt_path FROM files WHERE file_id = ?", (file_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="File not found")
        res = restore_clean_copy(row["evlt_path"])
        conn.execute("UPDATE files SET tampered = 0 WHERE file_id = ?", (file_id,))
    log_audit(_utc_now(), "VAULT_RESTORE", "alice@enclave.io", file_id, "VERIFIED", res)
    return {"file_id": file_id, **res}


@app.post("/api/files/{file_id}/unseal")
def unseal_file(file_id: str, req: UnsealRequest | None = None):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM files WHERE file_id = ?", (file_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="File not found")
        file_rec = dict(row)

        ticket_valid = True
        actor = "alice@enclave.io"
        if req and req.ticket_id:
            t_row = conn.execute("SELECT * FROM tickets WHERE ticket_id = ?", (req.ticket_id,)).fetchone()
            if not t_row:
                log_audit(_utc_now(), "UNSEAL_FILE", "guest", file_id, "REJECTED", {"reason": "TICKET_NOT_FOUND"})
                raise HTTPException(status_code=403, detail="Kerberos ticket not found.")
            t = dict(t_row)
            actor = t["guest_email"]
            check = kdc.validate_ticket(t["token"], file_id, t["downloads_used"], bool(t["revoked"]))
            if not check["valid"]:
                log_audit(_utc_now(), "UNSEAL_FILE", actor, file_id, "REJECTED", {"reason": check["reason"], "ticket_id": req.ticket_id})
                raise HTTPException(status_code=403, detail=f"Kerberos Gate Failed: {check['reason']}")
            conn.execute("UPDATE tickets SET downloads_used = downloads_used + 1 WHERE ticket_id = ?", (req.ticket_id,))

        cert_row = conn.execute("SELECT cert_pem, revoked FROM certificates WHERE serial = ?", (file_rec["sender_cert_serial"],)).fetchone()
        cert_valid = bool(cert_row) and not bool(cert_row["revoked"]) and pki.verify_certificate_pem(cert_row["cert_pem"])["valid"]

    try:
        plaintext, meta = unpack_evlt_container(
            file_rec["evlt_path"],
            STATE["rsa_priv"],
            STATE["alice_pub"],
            cert_valid=cert_valid,
            ticket_valid=ticket_valid,
        )
    except (ValueError, PermissionError) as exc:
        log_audit(_utc_now(), "UNSEAL_FILE", actor, file_id, "TAMPER_BLOCKED", {"error": str(exc)})
        raise HTTPException(status_code=409, detail=str(exc))

    log_audit(_utc_now(), "UNSEAL_FILE", actor, file_id, "VERIFIED", {"filename": file_rec["filename"]})
    return Response(
        content=plaintext,
        media_type=file_rec["mime_type"],
        headers={"Content-Disposition": f'attachment; filename="{file_rec["filename"]}"'},
    )


@app.get("/api/tickets")
def list_tickets():
    with get_conn() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM tickets ORDER BY issued_at DESC").fetchall()]
    now = datetime.datetime.now(datetime.timezone.utc)
    for r in rows:
        exp = datetime.datetime.fromisoformat(r["expires_at"])
        remaining = max(0, int((exp - now).total_seconds()))
        r["ttl_remaining_sec"] = remaining
        if r["revoked"]:
            r["status"] = "REVOKED"
        elif remaining == 0:
            r["status"] = "EXPIRED"
        elif r["downloads_used"] >= r["max_downloads"]:
            r["status"] = "EXHAUSTED"
        else:
            r["status"] = "ACTIVE"
    return rows


@app.post("/api/tickets/issue")
def issue_ticket(req: TicketIssueRequest):
    t = kdc.issue_ticket(req.guest_email, req.room_id, req.file_id, req.ttl_seconds, req.max_downloads)
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO tickets (ticket_id, guest_email, room_id, file_id, token, issued_at, expires_at, max_downloads, downloads_used, revoked)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
            """,
            (t["ticket_id"], t["guest_email"], t["room_id"], t["file_id"], t["token"], t["issued_at"], t["expires_at"], t["max_downloads"]),
        )
    log_audit(_utc_now(), "KDC_ISSUE_TICKET", "alice@enclave.io", t["ticket_id"], "ACTIVE", {"guest": req.guest_email, "room_id": req.room_id})
    return t


@app.post("/api/tickets/{ticket_id}/revoke")
def revoke_ticket(ticket_id: str):
    with get_conn() as conn:
        cur = conn.execute("UPDATE tickets SET revoked = 1 WHERE ticket_id = ?", (ticket_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Ticket not found")
    log_audit(_utc_now(), "KDC_REVOKE_TICKET", "alice@enclave.io", ticket_id, "REVOKED", {})
    return {"ticket_id": ticket_id, "revoked": True}


@app.post("/api/dh/handshake")
def run_dh_handshake(req: DHHandshakeRequest):
    res = simulate_dh_handshake(
        room_id=req.room_id,
        ticket_id=req.ticket_id,
        mitm_active=req.mitm_active,
        auth_enabled=req.auth_enabled,
        sign_fn=elgamal_sign,
        verify_fn=elgamal_verify,
        alice_priv=STATE["alice_priv"],
        alice_pub=STATE["alice_pub"],
        bob_priv=STATE["bob_priv"],
        bob_pub=STATE["bob_pub"],
    )
    log_audit(_utc_now(), "DH_HANDSHAKE", "bob@partnervc.com", req.room_id, res["status"], res)
    return res


@app.get("/api/pki/certificates")
def list_certificates():
    with get_conn() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM certificates ORDER BY common_name ASC").fetchall()]
    return rows


@app.post("/api/pki/verify/{serial}")
def verify_certificate(serial: str):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM certificates WHERE serial = ?", (serial,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Certificate not found")
    res = pki.verify_certificate_pem(row["cert_pem"])
    res["revoked"] = bool(row["revoked"])
    res["valid"] = res["valid"] and not res["revoked"]
    return res


@app.get("/api/audit")
def get_audit_logs(limit: int = 50):
    with get_conn() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?", (limit,)).fetchall()]
    return rows


@app.get("/api/migration/des")
def list_des_files():
    with get_conn() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM legacy_des_files ORDER BY created_at DESC").fetchall()]


@app.post("/api/migration/des-create")
def create_des_artifact(req: DesCreateRequest):
    pt = req.content.encode("utf-8")
    t0 = time.perf_counter()
    ct, key, iv = des_cbc_encrypt(pt)
    des_ms = round((time.perf_counter() - t0) * 1000.0, 4)
    entropy = compute_shannon_entropy(ct)
    avalanche = compute_avalanche_score(lambda p, k, i: des_cbc_encrypt(p, k, i)[0], pt, key, iv)
    file_id = f"DES-{secrets.token_hex(3).upper()}"
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO legacy_des_files (
                file_id, filename, size_bytes, des_ciphertext_b64, des_key_hex, des_iv_hex,
                des_encrypt_ms, des_entropy, des_avalanche, migrated, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (file_id, req.filename, len(pt), base64.b64encode(ct).decode(), key.hex(), iv.hex(), des_ms, entropy, avalanche, _utc_now()),
        )
    log_audit(_utc_now(), "DES_ARTIFACT_CREATED", "alice@enclave.io", file_id, "LEGACY_DES", {"filename": req.filename})
    return {"file_id": file_id, "des_encrypt_ms": des_ms, "des_entropy": entropy, "des_avalanche": avalanche}


@app.post("/api/migration/des-upgrade/{file_id}")
def upgrade_des_to_aes(file_id: str, room_id: str = "ROOM-04"):
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM legacy_des_files WHERE file_id = ?", (file_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Legacy DES file not found")
        rec = dict(row)
        if rec["migrated"]:
            raise HTTPException(status_code=400, detail="Already migrated to AES-256")

        pt = des_cbc_decrypt(base64.b64decode(rec["des_ciphertext_b64"]), bytes.fromhex(rec["des_key_hex"]), bytes.fromhex(rec["des_iv_hex"]))
        cert_row = conn.execute("SELECT serial FROM certificates WHERE email = 'alice@enclave.io'").fetchone()
        sender_serial = cert_row["serial"] if cert_row else "ROOT"

    new_file_id = f"FILE-{secrets.token_hex(3).upper()}"
    upgraded_name = rec["filename"].replace(".des", ".aes256.txt")
    t0 = time.perf_counter()
    env = pack_evlt_container(
        file_id=new_file_id,
        room_id=room_id,
        filename=upgraded_name,
        mime_type="text/plain",
        plaintext=pt,
        recipient_rsa_pub_pem=STATE["rsa_pub"],
        sender_elgamal_priv=STATE["alice_priv"],
        sender_cert_serial=sender_serial,
        storage_dir=VAULT_DIR,
        key_exchange="RSA-2048-OAEP",
        use_rsa_prng=False,
    )
    aes_ms = round((time.perf_counter() - t0) * 1000.0, 4)
    ct_bytes = base64.b64decode(env["esp_payload"]["ciphertext_b64"])
    aes_entropy = compute_shannon_entropy(ct_bytes)
    aes_avalanche = compute_avalanche_score(lambda p, k, i: aes256_cbc_encrypt(p, k, i)[0], pt, os.urandom(32), os.urandom(16))

    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO files (
                file_id, room_id, filename, mime_type, size_bytes, cipher, key_exchange,
                prng_mode, evlt_path, plaintext_sha256, hmac_sha256, sender_cert_serial,
                encrypt_ms, shannon_entropy, avalanche_pct, tampered, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (
                new_file_id, room_id, upgraded_name, "text/plain", len(pt), "AES-256-CBC", "RSA-2048-OAEP",
                "CSPRNG", os.path.join(VAULT_DIR, f"{new_file_id}.evlt"), env["auth_trailer"]["plaintext_sha256"],
                env["auth_trailer"]["hmac_sha256"], sender_serial, aes_ms, aes_entropy, aes_avalanche, _utc_now(),
            ),
        )
        conn.execute("UPDATE legacy_des_files SET migrated = 1, migrated_file_id = ? WHERE file_id = ?", (new_file_id, file_id))

    log_audit(_utc_now(), "DES_MIGRATED_TO_AES256", "alice@enclave.io", new_file_id, "VERIFIED", {"source_des_id": file_id})
    return {"legacy_id": file_id, "migrated_file_id": new_file_id, "aes_entropy": aes_entropy, "aes_avalanche": aes_avalanche}
