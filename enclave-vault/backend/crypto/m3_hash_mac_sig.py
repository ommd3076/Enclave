"""
Module 3 (CO3): SHA-256 Digest, HMAC-SHA256 (Encrypt-then-MAC), and Pure-Python
ElGamal Digital Signature Technique with full mathematical verification trace.
"""
import hashlib
import hmac
import math
import secrets


def _is_prime(n: int, k: int = 24) -> bool:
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


def _get_verified_safe_prime() -> tuple[int, int]:
    """Return a deterministic 256-bit safe prime p = 2q + 1 and generator g."""
    q = (1 << 254) + 123456789
    if q % 2 == 0:
        q += 1
    while True:
        if _is_prime(q):
            p = 2 * q + 1
            if _is_prime(p):
                for g in (2, 3, 5, 7, 11):
                    if pow(g, 2, p) != 1 and pow(g, q, p) != 1:
                        return p, g
        q += 2


ELGAMAL_P, ELGAMAL_G = _get_verified_safe_prime()


def compute_sha256_bytes(data: bytes) -> bytes:
    """Return raw 32-byte SHA-256 digest."""
    return hashlib.sha256(data).digest()


def compute_sha256_hex(data: bytes) -> str:
    """Return hex SHA-256 digest."""
    return hashlib.sha256(data).hexdigest()


def derive_mac_key(dek: bytes) -> bytes:
    """Derive a domain-separated 32-byte HMAC key from the DEK."""
    return hashlib.sha256(b"ENCLAVE-MAC-KEY-V1:" + dek).digest()


def compute_hmac_sha256(mac_key: bytes, data: bytes) -> str:
    """Compute hex HMAC-SHA256 over canonical header || iv || ciphertext."""
    return hmac.new(mac_key, data, hashlib.sha256).hexdigest()


def verify_hmac_sha256(mac_key: bytes, data: bytes, expected_hex: str) -> bool:
    """Constant-time HMAC-SHA256 verification."""
    computed = compute_hmac_sha256(mac_key, data)
    return hmac.compare_digest(computed, expected_hex)


def generate_elgamal_keypair() -> tuple[dict, dict]:
    """Generate ElGamal signing keypair: private x in [2, p-2], public y = g^x mod p."""
    p, g = ELGAMAL_P, ELGAMAL_G
    x = secrets.randbelow(p - 3) + 2
    y = pow(g, x, p)
    return {"p": p, "g": g, "x": x}, {"p": p, "g": g, "y": y}


def elgamal_sign(message: bytes, priv_key: dict) -> dict:
    """
    ElGamal Digital Signature:
    r = g^k mod p, s = k^{-1} * (H(m) - x*r) mod (p - 1)
    """
    p, g, x = priv_key["p"], priv_key["g"], priv_key["x"]
    h = int.from_bytes(hashlib.sha256(message).digest(), "big") % (p - 1)
    while True:
        k = secrets.randbelow(p - 3) + 2
        if math.gcd(k, p - 1) == 1:
            break
    r = pow(g, k, p)
    k_inv = pow(k, -1, p - 1)
    s = (k_inv * (h - x * r)) % (p - 1)
    return {"r": hex(r), "s": hex(s), "p": hex(p), "g": hex(g), "h": hex(h)}


def elgamal_verify(message: bytes, sig: dict, pub_key: dict) -> dict:
    """
    Verify ElGamal signature and return full mathematical proof trace:
    g^H(m) mod p == (y^r * r^s) mod p
    """
    p, g, y = pub_key["p"], pub_key["g"], pub_key["y"]
    if not isinstance(sig, dict):
        return {"valid": False, "reason": "Missing signature"}
    try:
        r = int(sig["r"], 16)
        s = int(sig["s"], 16)
    except (KeyError, TypeError, ValueError):
        return {"valid": False, "reason": "Malformed signature fields"}
    if not (0 < r < p and 0 <= s < p - 1):
        return {"valid": False, "reason": "Signature bounds check failed"}
    h = int.from_bytes(hashlib.sha256(message).digest(), "big") % (p - 1)
    lhs = pow(g, h, p)
    rhs = (pow(y, r, p) * pow(r, s, p)) % p
    return {
        "valid": lhs == rhs,
        "p_hex": hex(p)[:24] + "...",
        "g": g,
        "y_hex": hex(y)[:24] + "...",
        "h_hex": hex(h)[:24] + "...",
        "r_hex": hex(r)[:24] + "...",
        "s_hex": hex(s)[:24] + "...",
        "lhs_hex": hex(lhs)[:24] + "...",
        "rhs_hex": hex(rhs)[:24] + "...",
    }
