"""
Module 1 (CO1): Block Cipher Structure, Legacy DES-CBC, and Shannon's Theory
of Confusion and Diffusion (Entropy & Avalanche Analysis).
"""
import math
import os
from typing import Callable
from cryptography.hazmat.primitives import padding as sym_padding
from cryptography.hazmat.primitives.ciphers import Cipher, modes
from cryptography.hazmat.decrepit.ciphers import algorithms as decrepit_algorithms


def des_cbc_encrypt(plaintext: bytes, key: bytes | None = None, iv: bytes | None = None) -> tuple[bytes, bytes, bytes]:
    """Legacy DES-CBC encryption (8-byte key, 8-byte IV, PKCS#7 padding).
    Uses TripleDES with K1=K2=K3=key, which is mathematically identical to single DES.
    """
    key = key or os.urandom(8)
    iv = iv or os.urandom(8)
    padder = sym_padding.PKCS7(64).padder()
    padded = padder.update(plaintext) + padder.finalize()
    cipher = Cipher(decrepit_algorithms.TripleDES(key * 3), modes.CBC(iv))
    enc = cipher.encryptor()
    ciphertext = enc.update(padded) + enc.finalize()
    return ciphertext, key, iv


def des_cbc_decrypt(ciphertext: bytes, key: bytes, iv: bytes) -> bytes:
    """Legacy DES-CBC decryption with PKCS#7 unpadding."""
    cipher = Cipher(decrepit_algorithms.TripleDES(key * 3), modes.CBC(iv))
    dec = cipher.decryptor()
    padded = dec.update(ciphertext) + dec.finalize()
    unpadder = sym_padding.PKCS7(64).unpadder()
    return unpadder.update(padded) + unpadder.finalize()


def compute_shannon_entropy(data: bytes) -> float:
    """
    Compute Shannon entropy H = -sum(p_i * log2(p_i)) in bits per byte [0.0, 8.0].
    Measures statistical uniformity (confusion) of ciphertext.
    """
    if not data:
        return 0.0
    freq = [0] * 256
    for b in data:
        freq[b] += 1
    n = len(data)
    entropy = 0.0
    for count in freq:
        if count > 0:
            p = count / n
            entropy -= p * math.log2(p)
    return round(entropy, 6)


def _hamming_distance_pct(a: bytes, b: bytes) -> float:
    """Percentage of differing bits between two equal-length byte strings."""
    length = min(len(a), len(b))
    if length == 0:
        return 0.0
    diff_bits = sum((a[i] ^ b[i]).bit_count() for i in range(length))
    return round((diff_bits / (length * 8)) * 100.0, 4)


def compute_avalanche_score(
    encrypt_fn: Callable[[bytes, bytes, bytes], bytes],
    plaintext: bytes,
    key: bytes,
    iv: bytes,
) -> float:
    """
    Flip 1 bit (LSB of byte 0) in plaintext, re-encrypt with identical key and IV,
    and compute the percentage of flipped ciphertext bits (ideal diffusion ~ 50%).
    """
    if not plaintext:
        return 0.0
    c1 = encrypt_fn(plaintext, key, iv)
    flipped = bytearray(plaintext)
    flipped[0] ^= 0x01
    c2 = encrypt_fn(bytes(flipped), key, iv)
    return _hamming_distance_pct(c1, c2)


def compute_hash_avalanche(hash_fn: Callable[[bytes], bytes], data: bytes) -> float:
    """Flip 1 bit in input and measure percentage of flipped digest bits."""
    if not data:
        return 0.0
    h1 = hash_fn(data)
    flipped = bytearray(data)
    flipped[0] ^= 0x01
    h2 = hash_fn(bytes(flipped))
    return _hamming_distance_pct(h1, h2)
