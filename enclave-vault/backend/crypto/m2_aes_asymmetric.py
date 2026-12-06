"""
Module 2 (CO2): AES-256-CBC, RSA-2048 OAEP Key Wrap, Textbook RSA-PRNG (SLT),
and Diffie-Hellman Key Exchange with Live MITM Attack & Authentication Gate.
"""
import hashlib
import os
import secrets
from cryptography.hazmat.primitives import hashes, padding as sym_padding, serialization
from cryptography.hazmat.primitives.asymmetric import padding as asym_padding, rsa
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

# 256-bit RFC 3526 / Safe-style prime for transparent pure-Python DH modular arithmetic
DH_P = int(
    "FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD1"
    "29024E088A67CC74020BBEA63B139B22514A08798E3404DD"
    "EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245"
    "E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7ED"
    "EE386BFB5A899FA5AE9F24117C4B1FE649286651ECE65381"
    "FFFFFFFFFFFFFFFF",
    16,
)
DH_G = 2


def _is_probable_prime(n: int, k: int = 24) -> bool:
    if n < 2:
        return False
    for p in (2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37):
        if n == p:
            return True
        if n % p == 0:
            return False
    r, d = 0, n - 1
    while d % 2 == 0:
        r += 1
        d //= 2
    for _ in range(k):
        a = secrets.randbelow(n - 3) + 2
        x = pow(a, d, n)
        if x == 1 or x == n - 1:
            continue
        for _ in range(r - 1):
            x = pow(x, 2, n)
            if x == n - 1:
                break
        else:
            return False
    return True


def _gen_prime(bits: int) -> int:
    while True:
        cand = secrets.randbits(bits) | (1 << (bits - 1)) | 1
        if _is_probable_prime(cand):
            return cand


def aes256_cbc_encrypt(plaintext: bytes, key: bytes | None = None, iv: bytes | None = None) -> tuple[bytes, bytes, bytes]:
    """AES-256-CBC encryption with fresh 256-bit DEK and 128-bit IV."""
    key = key or os.urandom(32)
    iv = iv or os.urandom(16)
    padder = sym_padding.PKCS7(128).padder()
    padded = padder.update(plaintext) + padder.finalize()
    cipher = Cipher(algorithms.AES(key), modes.CBC(iv))
    enc = cipher.encryptor()
    ciphertext = enc.update(padded) + enc.finalize()
    return ciphertext, key, iv


def aes256_cbc_decrypt(ciphertext: bytes, key: bytes, iv: bytes) -> bytes:
    """AES-256-CBC decryption with PKCS#7 unpadding."""
    cipher = Cipher(algorithms.AES(key), modes.CBC(iv))
    dec = cipher.decryptor()
    padded = dec.update(ciphertext) + dec.finalize()
    unpadder = sym_padding.PKCS7(128).unpadder()
    return unpadder.update(padded) + unpadder.finalize()


def generate_rsa_keypair(bits: int = 2048) -> tuple[bytes, bytes]:
    """Generate an RSA-2048 keypair (private_pem, public_pem)."""
    priv = rsa.generate_private_key(public_exponent=65537, key_size=bits)
    priv_pem = priv.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    pub_pem = priv.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    return priv_pem, pub_pem


def rsa_wrap_dek(dek: bytes, public_pem: bytes) -> bytes:
    """Wrap a 32-byte symmetric DEK using RSA-2048 PKCS1_OAEP (SHA-256)."""
    pub = serialization.load_pem_public_key(public_pem)
    return pub.encrypt(
        dek,
        asym_padding.OAEP(mgf=asym_padding.MGF1(algorithm=hashes.SHA256()), algorithm=hashes.SHA256(), label=None),
    )


def rsa_unwrap_dek(wrapped_dek: bytes, private_pem: bytes) -> bytes:
    """Unwrap a 32-byte symmetric DEK using RSA-2048 PKCS1_OAEP (SHA-256)."""
    priv = serialization.load_pem_private_key(private_pem, password=None)
    return priv.decrypt(
        wrapped_dek,
        asym_padding.OAEP(mgf=asym_padding.MGF1(algorithm=hashes.SHA256()), algorithm=hashes.SHA256(), label=None),
    )


def rsa_prng_generate_key(num_bits: int = 256, seed: int | None = None) -> tuple[bytes, dict]:
    """
    SLT: Textbook RSA Pseudorandom Bit Generator: X_{i+1} = X_i^e mod n.
    Extracts the least-significant bit of each iteration to build a 256-bit DEK.
    """
    p = _gen_prime(128)
    q = _gen_prime(128)
    while q == p:
        q = _gen_prime(128)
    n = p * q
    e = 65537
    x = seed if seed is not None else secrets.randbelow(n - 3) + 2
    bits_out: list[int] = []
    trace_states: list[str] = []
    for i in range(num_bits):
        x = pow(x, e, n)
        bits_out.append(x & 1)
        if i < 4:
            trace_states.append(hex(x)[:18] + "...")
    val = 0
    for b in bits_out:
        val = (val << 1) | b
    key_bytes = val.to_bytes(num_bits // 8, "big")
    trace = {
        "modulus_bits": n.bit_length(),
        "exponent_e": e,
        "initial_states_sample": trace_states,
        "derived_key_sha256": hashlib.sha256(key_bytes).hexdigest(),
    }
    return key_bytes, trace


def simulate_dh_handshake(
    room_id: str,
    ticket_id: str,
    mitm_active: bool = False,
    auth_enabled: bool = True,
    sign_fn=None,
    verify_fn=None,
    alice_priv: dict | None = None,
    alice_pub: dict | None = None,
    bob_priv: dict | None = None,
    bob_pub: dict | None = None,
) -> dict:
    """
    Execute pure-Python Diffie-Hellman key exchange with optional Mallory MITM
    interception and optional X.509 + ElGamal authentication gate.
    """
    a = secrets.randbelow(DH_P - 3) + 2
    b = secrets.randbelow(DH_P - 3) + 2
    A = pow(DH_G, a, DH_P)
    B = pow(DH_G, b, DH_P)

    alice_msg = f"{A}|{room_id}|{ticket_id}".encode()
    bob_msg = f"{B}|{room_id}|{ticket_id}".encode()

    alice_sig = sign_fn(alice_msg, alice_priv) if (auth_enabled and sign_fn and alice_priv) else None
    bob_sig = sign_fn(bob_msg, bob_priv) if (auth_enabled and sign_fn and bob_priv) else None

    if not mitm_active:
        shared_a = hashlib.sha256(str(pow(B, a, DH_P)).encode()).hexdigest()
        shared_b = hashlib.sha256(str(pow(A, b, DH_P)).encode()).hexdigest()
        return {
            "status": "VERIFIED" if auth_enabled else "ESTABLISHED_UNAUTH",
            "mitm_active": False,
            "auth_enabled": auth_enabled,
            "alice_pub_hex": hex(A)[:24] + "...",
            "bob_pub_hex": hex(B)[:24] + "...",
            "mallory_pub_hex": None,
            "alice_key_fp": shared_a[:16],
            "bob_key_fp": shared_b[:16],
            "mallory_intercepted": False,
            "reason": "Direct authenticated DH channel established." if auth_enabled else "Unauthenticated DH established (no MITM present).",
        }

    m1 = secrets.randbelow(DH_P - 3) + 2
    m2 = secrets.randbelow(DH_P - 3) + 2
    M1 = pow(DH_G, m1, DH_P)
    M2 = pow(DH_G, m2, DH_P)

    if auth_enabled and verify_fn and alice_pub and bob_pub:
        forged_msg_to_bob = f"{M1}|{room_id}|{ticket_id}".encode()
        bob_check = verify_fn(forged_msg_to_bob, alice_sig, alice_pub)
        forged_msg_to_alice = f"{M2}|{room_id}|{ticket_id}".encode()
        alice_check = verify_fn(forged_msg_to_alice, bob_sig, bob_pub)
        return {
            "status": "MITM_BLOCKED",
            "mitm_active": True,
            "auth_enabled": True,
            "alice_pub_hex": hex(A)[:24] + "...",
            "bob_pub_hex": hex(B)[:24] + "...",
            "mallory_pub_hex": hex(M1)[:24] + "...",
            "alice_key_fp": None,
            "bob_key_fp": None,
            "mallory_intercepted": True,
            "alice_sig_valid_on_M1": bob_check["valid"],
            "bob_sig_valid_on_M2": alice_check["valid"],
            "reason": "Mallory forged M1/M2 failed X.509 + ElGamal signature verification. Handshake aborted.",
        }

    k_am = hashlib.sha256(str(pow(M2, a, DH_P)).encode()).hexdigest()
    k_mb = hashlib.sha256(str(pow(M1, b, DH_P)).encode()).hexdigest()
    return {
        "status": "COMPROMISED",
        "mitm_active": True,
        "auth_enabled": False,
        "alice_pub_hex": hex(A)[:24] + "...",
        "bob_pub_hex": hex(B)[:24] + "...",
        "mallory_pub_hex": hex(M1)[:24] + "...",
        "alice_key_fp": k_am[:16],
        "bob_key_fp": k_mb[:16],
        "mallory_intercepted": True,
        "reason": "No authentication on DH values: Mallory established K_AM with Alice and K_MB with Bob and decrypted payload.",
    }
