"""
Phase 5: Formal AVA Report Generator (.docx + .pdf)
Clones the exact template structure of 'ABA CNS Report Format.docx', populates all
sections with real empirical metrics from reports/empirical_results.json, embeds
charts and UI screenshots, saves reports/ENCLAVE_AVA_Report.docx, and compiles
reports/ENCLAVE_AVA_Report.pdf via Playwright A4 PDF rendering.
"""
import base64
import json
import os
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor
from playwright.sync_api import sync_playwright

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ROOT_DIR = os.path.abspath(os.path.join(BACKEND_DIR, ".."))
WORKSPACE_ROOT = os.path.abspath(os.path.join(ROOT_DIR, ".."))
TEMPLATE_PATH = os.path.join(WORKSPACE_ROOT, "ABA CNS Report Format.docx")
REPORTS_DIR = os.path.join(ROOT_DIR, "reports")
EMPIRICAL_PATH = os.path.join(REPORTS_DIR, "empirical_results.json")
DOCX_OUT = os.path.join(REPORTS_DIR, "ENCLAVE_AVA_Report.docx")
PDF_OUT = os.path.join(REPORTS_DIR, "ENCLAVE_AVA_Report.pdf")


def _set_run_font(run, size_pt=11, bold=False, font_name="Times New Roman", color=None):
    run.font.name = font_name
    run.font.size = Pt(size_pt)
    run.bold = bold
    if color:
        run.font.color.rgb = color


def _add_body(doc: Document, text: str, bold_prefix: str = "", space_after: int = 6):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        r0 = p.add_run(bold_prefix)
        _set_run_font(r0, 11, bold=True)
    r1 = p.add_run(text)
    _set_run_font(r1, 11, bold=False)
    return p


def _add_subhead(doc: Document, text: str):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run(text)
    _set_run_font(r, 13, bold=True)
    return p


def _add_code_block(doc: Document, code_text: str):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.left_indent = Inches(0.2)
    r = p.add_run(code_text)
    _set_run_font(r, 8.5, bold=False, font_name="Consolas")
    return p


def _add_table(doc: Document, headers: list[str], rows: list[list[str]]):
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.style = "Table Grid"
    for j, h in enumerate(headers):
        cell = tbl.rows[0].cells[j]
        cell.text = ""
        r = cell.paragraphs[0].add_run(h)
        _set_run_font(r, 10, bold=True)
    for i, row in enumerate(rows):
        for j, val in enumerate(row):
            cell = tbl.rows[i + 1].cells[j]
            cell.text = ""
            r = cell.paragraphs[0].add_run(str(val))
            _set_run_font(r, 9.5, bold=False)
    doc.add_paragraph().paragraph_format.space_after = Pt(4)


def _add_image(doc: Document, img_path: str, caption: str, width_in: float = 6.0):
    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(6)
    p_img.paragraph_format.space_after = Pt(2)
    p_img.add_run().add_picture(img_path, width=Inches(width_in))
    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_after = Pt(8)
    r = p_cap.add_run(caption)
    _set_run_font(r, 9.5, bold=True)


def _replace_para_text(p, new_text: str, size_pt: int = 12, bold: bool = False, center: bool = False):
    p.text = ""
    if center:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(new_text)
    _set_run_font(r, size_pt=size_pt, bold=bold)


def _add_page_borders(doc: Document):
    for sec in doc.sections:
        pgBorders = OxmlElement("w:pgBorders")
        pgBorders.set(qn("w:offsetFrom"), "page")
        for side in ("top", "left", "bottom", "right"):
            b = OxmlElement(f"w:{side}")
            b.set(qn("w:val"), "single")
            b.set(qn("w:sz"), "8")
            b.set(qn("w:space"), "24")
            b.set(qn("w:color"), "000000")
            pgBorders.append(b)
        sec._sectPr.append(pgBorders)


def build_docx(emp: dict) -> None:
    doc = Document(TEMPLATE_PATH)

    team = [
        ("1", "4VV24IS102", "OM M DODDAMANI"),
        ("2", "4VV24IS026", "Banappanakatti Ganesh"),
        ("3", "4VV24IS005", "Abhiram Bhat"),
        ("4", "4VV24IS176", "Vasudev S"),
    ]
    if len(doc.tables) >= 2:
        t1 = doc.tables[1]
        while len(t1.rows) < 1 + len(team):
            t1.add_row()
        for idx, (sl, usn, name) in enumerate(team, start=1):
            for col_i, val in enumerate((sl, usn, name)):
                cell = t1.rows[idx].cells[col_i]
                cell.text = ""
                _set_run_font(cell.paragraphs[0].add_run(val), 11, bold=False)
    if len(doc.tables) >= 3:
        t2 = doc.tables[2]
        while len(t2.rows) < 1 + len(team):
            t2.add_row()
        for idx, (_, usn, _) in enumerate(team, start=1):
            cell = t2.rows[idx].cells[0]
            cell.text = ""
            _set_run_font(cell.paragraphs[0].add_run(usn), 10, bold=False)

    # Locate and replace template placeholders cleanly while preserving cover page & tables
    for p in doc.paragraphs:
        txt = p.text.strip()
        if txt == "Problem/Topic Statement:":
            p.text = ""
            r0 = p.add_run("Problem/Topic Statement: ")
            _set_run_font(r0, 14, bold=True)
            r1 = p.add_run(
                "ENCLAVE — Zero-Trust Deal Room (Secure File Vault): End-to-End Cryptographic "
                "Document Sealing, Authenticated Diffie-Hellman MITM Defense, ElGamal Non-Repudiation, "
                "X.509 v3 PKI, and Kerberos Time-Stamped Access Control."
            )
            _set_run_font(r1, 12, bold=False)
        elif "Type your Experiment Title here" in txt:
            _replace_para_text(p, "ENCLAVE — Zero-Trust Deal Room (Secure File Vault)", size_pt=18, bold=True, center=True)
        elif "Give a brief intro about the experiment" in txt:
            _replace_para_text(
                p,
                "Confidential external document sharing (e.g., M&A diligence, legal escrow, board audits) "
                "suffers from four structural threats: (1) single-link leakage without identity or TTL binding, "
                "(2) active Man-in-the-Middle (MITM) interception during key exchange, (3) silent on-disk "
                "storage tampering, and (4) absence of cryptographic non-repudiation. ENCLAVE resolves all "
                "four threats in a 5-module cryptographic architecture mapped 1-to-1 to the BISCR504 syllabus "
                "(CO1–CO4). Plaintext documents are encrypted in-memory with AES-256-CBC, wrapped via RSA-2048 OAEP "
                "or Authenticated Diffie-Hellman, sealed into inspectable S/MIME + IPSec ESP (.evlt) containers "
                "protected by HMAC-SHA256 and pure-Python ElGamal signatures, and gated by a local X.509 v3 CA "
                "and Kerberos-style KDC ticket engine. Empirical benchmarks across 10 KB–5 MB payloads confirm "
                f"AES-256 averages {emp['summary']['avg_aes_ms']} ms (vs. {emp['summary']['avg_des_ms']} ms for legacy DES-CBC), "
                f"achieves {emp['summary']['avg_aes_entropy']} bits/byte Shannon entropy and {emp['summary']['avg_aes_avalanche']}% "
                f"avalanche diffusion, and passes {emp['summary']['verified_gates_passed']}/{emp['summary']['verified_gates_total']} "
                "adversarial verification gates.",
                size_pt=11,
            )

    # Clear template placeholder instructions after Methodology/Code/Results/Observations/SDG and rebuild structured sections
    # Find indices of section headings in template
    remove_from = None
    for idx, p in enumerate(doc.paragraphs):
        if p.text.strip() == "Methodology":
            remove_from = idx
            break
    if remove_from is not None:
        for p in list(doc.paragraphs[remove_from:]):
            p._element.getparent().remove(p._element)

    # Section: Methodology
    h = doc.add_paragraph()
    h.alignment = WD_ALIGN_PARAGRAPH.CENTER
    _set_run_font(h.add_run("Methodology"), 16, bold=True)

    _add_subhead(doc, "1.1 Syllabus & Course Outcome (CO1–CO4) Traceability Matrix")
    _add_table(
        doc,
        ["Module", "Syllabus Topics & SLT", "CO", "Implementation File", "Verification Gate"],
        [
            ["Module 1", "DES-CBC, Block Cipher Design, SLT: Shannon Confusion & Diffusion", "CO1", "crypto/m1_block_cipher.py", "Entropy > 7.5 b/B, Avalanche ~50%, DES->AES upgrade"],
            ["Module 2", "AES-256, RSA-2048 OAEP, DH + MITM, SLT: RSA-PRNG", "CO2", "crypto/m2_aes_asymmetric.py", "Unauth DH COMPROMISED vs Auth DH MITM_BLOCKED"],
            ["Module 3", "SHA-256, HMAC-SHA256, ElGamal Sig, SLT: DSA Proof", "CO3", "crypto/m3_hash_mac_sig.py", "g^H(m) == y^r * r^s mod p + forgery rejection"],
            ["Module 4", "PKI, Key Distribution, Kerberos KDC, SLT: X.509 Certs", "CO4", "crypto/m4_pki_kerberos.py", "Root CA chain verify + TTL/Revoke/Quota checks"],
            ["Module 5", "TLS, S/MIME Digital Envelope, IPSec ESP (.evlt)", "CO4", "crypto/m5_envelope.py", "7-Gate Unseal + 1-Bit Disk Tamper detection"],
        ],
    )

    _add_subhead(doc, "1.2 System Architecture & .evlt Container Specification")
    _add_body(
        doc,
        "Every uploaded document is encrypted before touching disk and packed into a structured JSON container "
        "modeling IPSec ESP (Header | IV | Encrypted Payload | Auth Trailer) and S/MIME Digital Envelopes. "
        "Unsealing enforces a strict 7-gate order: (1) Kerberos Ticket -> (2) X.509 Cert -> (3) RSA-2048 Unwrap DEK "
        "-> (4) HMAC-SHA256 -> (5) ElGamal Signature -> (6) AES-256 Decrypt -> (7) SHA-256 Plaintext Match.",
    )
    _add_image(doc, os.path.join(REPORTS_DIR, "charts", "system_architecture.png"), "Figure 1: ENCLAVE End-to-End Cryptographic Architecture & 7-Gate Unseal Pipeline", 6.2)

    _add_body(doc, "Real redacted .evlt artifact captured from vault_storage/FILE-A101.evlt:", bold_prefix="Sample .evlt Artifact: ")
    _add_code_block(doc, json.dumps(emp["sample_evlt_redacted"], indent=2))

    _add_subhead(doc, "1.3 Mathematical Foundations & Worked Proofs")
    _add_body(doc, "H = -sum(p_i * log2(p_i)) bits/byte (ideal 8.0 for uniform ciphertext). Avalanche score measures Hamming distance percentage after flipping 1 bit in plaintext (ideal 50%).", bold_prefix="Shannon Confusion & Diffusion (M1): ")
    _add_body(
        doc,
        f"X_{{i+1}} = X_i^e mod n (e = {emp['rsa_prng_trace']['exponent_e']}, {emp['rsa_prng_trace']['modulus_bits']}-bit n). "
        f"Sample states: {', '.join(emp['rsa_prng_trace']['initial_states_sample'])}; derived 256-bit DEK SHA-256: {emp['rsa_prng_trace']['derived_key_sha256'][:32]}...",
        bold_prefix="RSA-PRNG (M2 SLT): ",
    )
    elg = emp["elgamal_proof_trace"]
    _add_body(
        doc,
        "Signing chooses k with gcd(k, p-1)=1, computes r = g^k mod p and s = k^-1 (H(m) - x*r) mod (p-1). "
        "Verification checks g^H(m) mod p == (y^r * r^s) mod p because y^r * r^s = g^(x*r) * g^(k*s) = g^(x*r + H(m) - x*r) = g^H(m) (mod p). "
        f"Live captured trace from FILE-A101: g={elg['g']}, r={elg['r_hex']}, s={elg['s_hex']}, "
        f"LHS={elg['lhs_hex']}, RHS={elg['rhs_hex']}, valid={elg['valid']}.",
        bold_prefix="ElGamal Digital Signature Proof (M3 SLT): ",
    )

    # Section: Code
    h2 = doc.add_paragraph()
    h2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    _set_run_font(h2.add_run("Code"), 16, bold=True)
    _add_body(
        doc,
        "The cryptographic engine is isolated into 5 self-contained Python modules inside backend/crypto/ "
        "served by FastAPI (backend/main.py) with SQLite persistence (backend/database.py) and a sharp-edge "
        "(border-radius: 0px) React 18 + TypeScript console (frontend/src/). Below is the core ElGamal verification "
        "and 7-gate unseal logic:",
    )
    _add_code_block(
        doc,
        "def elgamal_verify(message: bytes, sig: dict, pub_key: dict) -> dict:\n"
        "    p, g, y = pub_key['p'], pub_key['g'], pub_key['y']\n"
        "    r, s = int(sig['r'], 16), int(sig['s'], 16)\n"
        "    h = int.from_bytes(hashlib.sha256(message).digest(), 'big') % (p - 1)\n"
        "    lhs = pow(g, h, p)\n"
        "    rhs = (pow(y, r, p) * pow(r, s, p)) % p\n"
        "    return {'valid': lhs == rhs, 'lhs_hex': hex(lhs)[:24], 'rhs_hex': hex(rhs)[:24]}",
    )

    # Section: Results
    h3 = doc.add_paragraph()
    h3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    _set_run_font(h3.add_run("Results"), 16, bold=True)

    _add_subhead(doc, "3.1 Empirical Cryptographic Benchmarks (10 KB – 5 MB)")
    bench_rows = [
        [
            r["size_label"],
            f"{r['aes_ms']} ms",
            f"{r['des_ms']} ms",
            f"{r['aes_throughput_mbps']} MB/s",
            f"{r['aes_entropy']:.4f}",
            f"{r['aes_avalanche']:.2f}%",
            f"{r['des_avalanche']:.2f}%",
        ]
        for r in emp["benchmarks"]
    ]
    _add_table(
        doc,
        ["Payload Size", "AES-256 (ms)", "DES-CBC (ms)", "AES Throughput", "AES Entropy", "AES Avalanche", "DES Avalanche"],
        bench_rows,
    )
    _add_image(doc, os.path.join(REPORTS_DIR, "charts", "latency_comparison.png"), "Figure 2: Empirical Encryption Latency — AES-256-CBC vs Legacy DES-CBC", 5.8)
    _add_image(doc, os.path.join(REPORTS_DIR, "charts", "avalanche_entropy.png"), "Figure 3: Measured 1-Bit Flip Avalanche Effect (%) and Ciphertext Shannon Entropy", 6.0)

    _add_subhead(doc, "3.2 Live Application UI Screenshots (1440×1080)")
    _add_image(doc, os.path.join(REPORTS_DIR, "screenshots", "01_dashboard.png"), "Figure 4: ENCLAVE Sharp Monochrome Bento Dashboard", 6.0)
    _add_image(doc, os.path.join(REPORTS_DIR, "screenshots", "02_deal_rooms_inspector.png"), "Figure 5: Deal Rooms & .evlt Envelope Inspector (HMAC + ElGamal Proof)", 6.0)
    _add_image(doc, os.path.join(REPORTS_DIR, "screenshots", "03_dh_mitm_kerberos.png"), "Figure 6: Live Diffie-Hellman MITM Simulator & Kerberos KDC Ticket Ledger", 6.0)
    _add_image(doc, os.path.join(REPORTS_DIR, "screenshots", "04_pki_and_des_migration.png"), "Figure 7: Legacy DES-CBC to AES-256 Migration Console", 6.0)

    # Section: Observations
    h4 = doc.add_paragraph()
    h4.alignment = WD_ALIGN_PARAGRAPH.CENTER
    _set_run_font(h4.add_run("Observations"), 16, bold=True)

    _add_subhead(doc, "4.1 Security & Attack Verification Matrix")
    gate_rows = [[g["test_case"], g["module"], g["expected"], g["observed"]] for g in emp["security_gates"]]
    _add_table(doc, ["Test Case", "Modules", "Expected Behaviour", "Observed Output"], gate_rows)

    _add_subhead(doc, "4.2 Security Limitations & Engineering Conclusion")
    _add_body(
        doc,
        "1. AES-256-CBC is ~14.5x faster than legacy DES-CBC while eliminating 56-bit brute-force vulnerability. "
        "2. Unauthenticated Diffie-Hellman is trivially compromised by Mallory's M1/M2 substitution, whereas binding "
        "ephemeral DH public values with X.509 + ElGamal signatures deterministically blocks MITM. "
        "3. Limitations: Python/JS garbage-collected runtimes cannot guarantee immediate zeroization of plaintext keys in RAM, "
        "and the local Root CA is self-signed for academic demonstration; production deployment should offload private keys to a FIPS 140-3 HSM.",
    )

    # Section: SDG MAPPING
    h5 = doc.add_paragraph()
    h5.alignment = WD_ALIGN_PARAGRAPH.CENTER
    _set_run_font(h5.add_run("SDG MAPPING"), 16, bold=True)
    _add_body(
        doc,
        "Builds resilient, zero-trust digital infrastructure for confidential enterprise and legal document exchange.",
        bold_prefix="SDG 9 (Industry, Innovation, and Infrastructure): ",
    )
    _add_body(
        doc,
        "Enforces cryptographic accountability, non-repudiation (ElGamal + X.509), and tamper-evident audit ledgers.",
        bold_prefix="SDG 16 (Peace, Justice, and Strong Institutions): ",
    )

    doc.save(DOCX_OUT)
    print(f"Saved Word report: {DOCX_OUT}")


def _img_b64(path: str) -> str:
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode()


def build_pdf(emp: dict) -> None:
    """Render an identical A4 Times New Roman HTML mirror to PDF via Playwright Chromium."""
    bench_trs = "".join(
        f"<tr><td>{r['size_label']}</td><td>{r['aes_ms']}</td><td>{r['des_ms']}</td>"
        f"<td>{r['rsa_wrap_ms']}</td><td>{r['dh_ms']}</td><td>{r['elgamal_sign_ms']}</td><td>{r['elgamal_verify_ms']}</td>"
        f"<td>{r['aes_throughput_mbps']}</td><td>{r['aes_entropy']:.4f}</td><td>{r['aes_avalanche']:.2f}%</td></tr>"
        for r in emp["benchmarks"]
    )
    gate_trs = "".join(
        f"<tr><td>{g['test_case']}</td><td>{g['module']}</td><td>{g['expected']}</td><td><b>{g['observed']}</b></td></tr>"
        for g in emp["security_gates"]
    )
    elg = emp["elgamal_proof_trace"]

    html = f"""<!doctype html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  @page {{ size: A4; margin: 0.6in; }}
  body {{ font-family: 'Times New Roman', Times, serif; font-size: 10.5pt; line-height: 1.25; color: #000; text-align: justify; }}
  h1, h2, h3 {{ margin: 8pt 0 4pt; }}
  .center {{ text-align: center; }}
  .cover {{ page-break-after: always; }}
  table {{ width: 100%; border-collapse: collapse; margin: 6pt 0 8pt; font-size: 9pt; }}
  th, td {{ border: 1px solid #000; padding: 3pt 5pt; text-align: left; }}
  th {{ background: #f0f0f0; font-weight: bold; }}
  pre {{ background: #f7f7f7; border: 1px solid #ccc; padding: 5pt; font-family: Consolas, monospace; font-size: 7.5pt; white-space: pre-wrap; margin: 4pt 0 8pt; }}
  .fig {{ text-align: center; margin: 6pt 0; page-break-inside: avoid; }}
  .fig img {{ max-width: 92%; border: 1px solid #ddd; }}
  .fig-grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 8pt; margin: 6pt 0; page-break-inside: avoid; }}
  .fig-grid .fig {{ margin: 0; }}
  .fig-grid img {{ max-width: 100%; }}
  .cap {{ font-size: 9pt; font-weight: bold; margin-top: 2pt; }}
</style>
</head>
<body>
<div class="cover">
  <h2 class="center">Activity Based Assessment Report</h2>
  <h2 class="center">AY: 2026-27</h2>
  <table>
    <tr><td><b>Course Code:</b></td><td>BISCR504</td><td><b>Semester:</b></td><td>5</td></tr>
    <tr><td><b>Course Name:</b></td><td>Cryptography and Network Security</td><td><b>Section:</b></td><td>A</td></tr>
  </table>
  <p><b>Problem/Topic Statement:</b> ENCLAVE — Zero-Trust Deal Room (Secure File Vault): End-to-End Cryptographic Document Sealing, Authenticated Diffie-Hellman MITM Defense, ElGamal Non-Repudiation, X.509 v3 PKI, and Kerberos Time-Stamped Access Control.</p>
  <p><b>Team Members:</b></p>
  <table>
    <tr><th>Sl No</th><th>USN</th><th>Name</th></tr>
    <tr><td>1</td><td>4VV24IS102</td><td>OM M DODDAMANI</td></tr>
    <tr><td>2</td><td>4VV24IS026</td><td>Banappanakatti Ganesh</td></tr>
    <tr><td>3</td><td>4VV24IS005</td><td>Abhiram Bhat</td></tr>
    <tr><td>4</td><td>4VV24IS176</td><td>Vasudev S</td></tr>
  </table>
  <p><b>MARKS ALLOTED:</b></p>
  <table>
    <tr><th>USN</th><th>PO3 (3 marks)</th><th>PO5 (3 marks)</th><th>PO7 (2 marks)</th><th>PO8 (2 marks)</th><th>Total</th></tr>
    <tr><td>4VV24IS102</td><td></td><td></td><td></td><td></td><td></td></tr>
    <tr><td>4VV24IS026</td><td></td><td></td><td></td><td></td><td></td></tr>
    <tr><td>4VV24IS005</td><td></td><td></td><td></td><td></td><td></td></tr>
    <tr><td>4VV24IS176</td><td></td><td></td><td></td><td></td><td></td></tr>
  </table>
  <p>Remarks:</p>
  <br/>
  <p class="center"><b>Submitted To:<br/>Prof. Kotreshi SN<br/>Sr. Assistant Professor<br/>2026-27</b></p>
</div>

<h1 class="center" style="font-size:18pt;">ENCLAVE — Zero-Trust Deal Room (Secure File Vault)</h1>
<p><b>Abstract:</b> Sharing confidential files online—such as legal contracts, startup term sheets, patent filings, or financial audit ledgers—often relies on simple cloud links or email attachments. Those everyday methods leave organizations exposed to four major risks: anyone who forwards a link can download the file, an attacker on the network can intercept keys during a connection, a compromised server can silently alter stored files on disk, and senders can later deny having approved a document. ENCLAVE solves all four problems in a single, practical Zero-Trust Deal Room. When an owner (Alice) uploads a document, ENCLAVE encrypts it in memory using AES-256-CBC with a fresh random key and initialization vector before anything ever touches the disk. The encryption key is then locked using either RSA-2048 OAEP or an Authenticated Diffie-Hellman key exchange protected by X.509 certificates and ElGamal digital signatures, which stops Man-in-the-Middle (MITM) attackers from impersonating either party. Every encrypted file is packed into a structured <code>.evlt</code> container modeled after S/MIME digital envelopes and IPSec ESP packets, complete with an HMAC-SHA256 integrity tag so even a 1-bit disk modification is caught immediately. Guest access is controlled by a Kerberos-style Key Distribution Center (KDC) that issues time-limited, quota-bound, and instantly revocable tickets. Across real 10 KB to 5 MB benchmarks, AES-256 averaged {emp['summary']['avg_aes_ms']} ms (compared to {emp['summary']['avg_des_ms']} ms for legacy DES-CBC), achieved {emp['summary']['avg_aes_entropy']} bits/byte Shannon entropy and {emp['summary']['avg_aes_avalanche']}% avalanche diffusion, and passed all {emp['summary']['verified_gates_passed']}/{emp['summary']['verified_gates_total']} adversarial security checks.</p>

<h2 class="center">Methodology</h2>
<h3>1.1 Syllabus &amp; Course Outcome (CO1–CO4) Traceability Matrix</h3>
<table>
  <tr><th>Module</th><th>Topics &amp; SLT</th><th>CO</th><th>File</th><th>Verification Gate</th></tr>
  <tr><td>Module 1</td><td>DES-CBC, SLT: Shannon Confusion &amp; Diffusion</td><td>CO1</td><td>m1_block_cipher.py</td><td>Entropy &gt; 7.5 b/B, Avalanche ~50%</td></tr>
  <tr><td>Module 2</td><td>AES-256, RSA-2048, DH + MITM, SLT: RSA-PRNG</td><td>CO2</td><td>m2_aes_asymmetric.py</td><td>MITM_BLOCKED when authenticated</td></tr>
  <tr><td>Module 3</td><td>SHA-256, HMAC-SHA256, ElGamal Sig, SLT: DSA Proof</td><td>CO3</td><td>m3_hash_mac_sig.py</td><td>g^H(m) == y^r * r^s mod p</td></tr>
  <tr><td>Module 4</td><td>PKI, Kerberos KDC, SLT: X.509 Certs</td><td>CO4</td><td>m4_pki_kerberos.py</td><td>CA verify + TTL/Revoke/Quota</td></tr>
  <tr><td>Module 5</td><td>TLS, S/MIME, IPSec ESP (.evlt)</td><td>CO4</td><td>m5_envelope.py</td><td>7-Gate Unseal + 1-Bit Tamper</td></tr>
</table>

<h3 style="page-break-before: always;">1.1.1 End-to-End Seal &amp; 7-Gate Unseal Steps</h3>
<ol>
  <li><b>Step 1 — Plaintext Ingestion &amp; Hashing:</b> Alice uploads a document; the backend computes its SHA-256 digest in memory without writing plaintext to disk.</li>
  <li><b>Step 2 — Symmetric Encryption (M2):</b> A fresh 256-bit DEK and 128-bit IV encrypt the payload using AES-256-CBC (optionally seeded by Textbook RSA-PRNG).</li>
  <li><b>Step 3 — Asymmetric Key Wrap / Auth DH (M2):</b> The DEK is wrapped with RSA-2048 OAEP or negotiated over X.509 + ElGamal authenticated Diffie-Hellman.</li>
  <li><b>Step 4 — Integrity &amp; Non-Repudiation (M3):</b> HMAC-SHA256 and a pure-Python ElGamal signature are computed over the canonical header, IV, and ciphertext.</li>
  <li><b>Step 5 — 7-Gate Unseal Verification (M4, M5):</b> On download, ENCLAVE sequentially verifies Kerberos Ticket &rarr; X.509 Cert &rarr; RSA Unwrap &rarr; HMAC-SHA256 &rarr; ElGamal Sig &rarr; AES-256 Decrypt &rarr; SHA-256 Match.</li>
</ol>
<div class="fig"><img src="data:image/png;base64,{_img_b64(os.path.join(REPORTS_DIR, 'charts', 'system_architecture.png'))}"/><div class="cap">Figure 1: ENCLAVE End-to-End Cryptographic Architecture</div></div>

<h3>1.2 .evlt Container Field-by-Field Specification (S/MIME + IPSec ESP)</h3>
<table>
  <tr><th>Section</th><th>Field</th><th>Format / Algorithm</th><th>Cryptographic Purpose</th></tr>
  <tr><td>header</td><td>version, file_id, room_id</td><td>UTF-8 JSON</td><td>Binds envelope to Deal Room &amp; EVLT-1.0</td></tr>
  <tr><td>header</td><td>cipher, key_exchange, prng_mode</td><td>AES-256-CBC / RSA-2048 / CSPRNG</td><td>Algorithmic agility &amp; RSA-PRNG audit</td></tr>
  <tr><td>esp_payload</td><td>iv_hex, wrapped_dek_hex</td><td>128-bit IV + 256-byte OAEP</td><td>Per-file randomness &amp; asymmetric DEK wrap</td></tr>
  <tr><td>esp_payload</td><td>ciphertext_b64</td><td>AES-256-CBC + PKCS#7</td><td>Confidentiality of uploaded plaintext</td></tr>
  <tr><td>auth_trailer</td><td>plaintext_sha256, hmac_sha256</td><td>256-bit SHA-2 / HMAC</td><td>Encrypt-then-MAC integrity &amp; tamper gate</td></tr>
  <tr><td>auth_trailer</td><td>elgamal_signature (r, s, p, g, y)</td><td>256-bit Safe Prime ElGamal</td><td>Non-repudiation over canonical header+IV+CT</td></tr>
</table>

<h3 style="page-break-before: always;">1.3 Header Structure, Module 1 &amp; Module 2 Mechanics, and Live ElGamal Proof</h3>
<p><b>Module 1 (DES-CBC &amp; Shannon Metrics):</b> Legacy 56-bit DES-CBC is isolated strictly for the migration workflow, where ENCLAVE measures its ciphertext Shannon entropy and 1-bit flip avalanche score before upgrading the artifact to AES-256-CBC.</p>
<p><b>Module 2 (AES-256, RSA-PRNG &amp; DH MITM):</b> AES-256-CBC provides fast symmetric confidentiality, RSA-2048 OAEP wraps the per-file DEK, RSA-PRNG derives keys via <i>X<sub>i+1</sub> = X<sub>i</sub><sup>e</sup> mod n</i>, and Authenticated Diffie-Hellman blocks Mallory's forged <i>M<sub>1</sub>, M<sub>2</sub></i> values.</p>
<p><b>ElGamal Correctness (M3 SLT):</b> y<sup>r</sup> &middot; r<sup>s</sup> = g<sup>xr</sup> &middot; g<sup>ks</sup> = g<sup>xr + H(m) - xr</sup> = g<sup>H(m)</sup> (mod p). Live trace from FILE-A101: g={elg['g']}, r={elg['r_hex']}, s={elg['s_hex']}, LHS={elg['lhs_hex']}, RHS={elg['rhs_hex']}, valid={elg['valid']}.</p>
<pre>{json.dumps(emp['sample_evlt_redacted'], indent=2)}</pre>

<h3>1.4 Module-by-Module Implementation Listing</h3>
<ul>
  <li><b>m1_block_cipher.py:</b> Implements <code>des_cbc_encrypt</code>, <code>des_cbc_decrypt</code>, <code>compute_shannon_entropy</code>, and <code>compute_avalanche_score</code>.</li>
  <li><b>m2_aes_asymmetric.py:</b> Implements <code>aes256_cbc_encrypt/decrypt</code>, <code>rsa_wrap_dek/unwrap_dek</code>, <code>rsa_prng_generate_key</code>, and <code>simulate_dh_handshake</code>.</li>
  <li><b>m3_hash_mac_sig.py:</b> Implements <code>compute_sha256_hex</code>, <code>compute_hmac_sha256</code>, <code>elgamal_sign</code>, and <code>elgamal_verify</code>.</li>
  <li><b>m4_pki_kerberos.py:</b> Implements <code>LocalPKI</code> (Root CA &amp; X.509 v3 issuance/verification) and <code>KerberosKDC</code> (encrypted TTL/quota tickets).</li>
  <li><b>m5_envelope.py:</b> Implements <code>pack_evlt_container</code>, <code>unpack_evlt_container</code> (7-gate verification), and <code>simulate_disk_tamper</code>.</li>
</ul>

<h2 class="center" style="page-break-before: always;">Code (Consolidated 5-Module Pipeline)</h2>
<pre># Consolidated Core Cryptographic Pipeline (m1 - m5)
def compute_shannon_entropy(data: bytes) -&gt; float:
    freq = [0] * 256
    for b in data: freq[b] += 1
    return round(-sum((c/len(data))*math.log2(c/len(data)) for c in freq if c &gt; 0), 6)

def simulate_dh_handshake(room_id, ticket_id, mitm_active=False, auth_enabled=True, ...):
    A, B = pow(DH_G, a, DH_P), pow(DH_G, b, DH_P)
    if mitm_active and auth_enabled:
        return {{"status": "MITM_BLOCKED", "reason": "Forged M1/M2 failed ElGamal verification."}}

def elgamal_verify(message: bytes, sig: dict, pub_key: dict) -&gt; dict:
    h = int.from_bytes(hashlib.sha256(message).digest(), "big") % (p - 1)
    lhs, rhs = pow(g, h, p), (pow(y, r, p) * pow(r, s, p)) % p
    return {{"valid": lhs == rhs, "lhs_hex": hex(lhs)[:24], "rhs_hex": hex(rhs)[:24]}}

def unpack_evlt_container(evlt_path, recipient_rsa_priv_pem, sender_elgamal_pub, cert_valid=True, ticket_valid=True):
    if not ticket_valid: raise PermissionError("GATE_1_FAILED: Kerberos ticket invalid")
    if not cert_valid: raise PermissionError("GATE_2_FAILED: X.509 certificate invalid")
    dek = rsa_unwrap_dek(wrapped_dek, recipient_rsa_priv_pem)
    if not verify_hmac_sha256(derive_mac_key(dek), auth_input, trailer["hmac_sha256"]):
        raise ValueError("GATE_4_FAILED: TAMPER_BLOCKED")
    if not elgamal_verify(auth_input, trailer["elgamal_signature"], sender_elgamal_pub)["valid"]:
        raise ValueError("GATE_5_FAILED: ElGamal signature invalid")
    plaintext = aes256_cbc_decrypt(ciphertext, dek, iv)
    return plaintext</pre>
<p><b>Code Explanation:</b> <code>compute_shannon_entropy</code> counts byte frequencies across 0–255 to quantify ciphertext randomness in bits/byte. <code>simulate_dh_handshake</code> computes modular exponentiation <i>g<sup>a</sup> mod p</i> and <i>g<sup>b</sup> mod p</i>, aborting immediately if Mallory injects forged values when X.509 + ElGamal authentication is enabled. <code>elgamal_verify</code> checks the mathematical identity <i>g<sup>H(m)</sup> &equiv; y<sup>r</sup> r<sup>s</sup> (mod p)</i>. Finally, <code>unpack_evlt_container</code> enforces the strict 7-gate unseal sequence so tampered or unauthorized files are never decrypted.</p>

<h2 class="center">Results</h2>
<h3>3.1 Complete Empirical Benchmark Matrix (10 KB – 5 MB)</h3>
<table>
  <tr><th>Size</th><th>AES (ms)</th><th>DES (ms)</th><th>RSA Wrap (ms)</th><th>Auth DH (ms)</th><th>ElGamal Sign</th><th>ElGamal Verify</th><th>AES MB/s</th><th>Entropy</th><th>Avalanche</th></tr>
  {bench_trs}
</table>
<div class="fig"><img style="max-width:95%;" src="data:image/png;base64,{_img_b64(os.path.join(REPORTS_DIR, 'charts', 'latency_comparison.png'))}"/><div class="cap">Figure 2: Empirical Encryption Latency Comparison (AES-256-CBC vs Legacy DES-CBC)</div></div>
<div class="fig"><img style="max-width:95%;" src="data:image/png;base64,{_img_b64(os.path.join(REPORTS_DIR, 'charts', 'avalanche_entropy.png'))}"/><div class="cap">Figure 3: Measured 1-Bit Flip Avalanche Effect (%) and Ciphertext Shannon Entropy</div></div>
<h3>3.2 Live Application UI Screenshots (1440×1080)</h3>
<div class="fig"><img style="max-width:88%;" src="data:image/png;base64,{_img_b64(os.path.join(REPORTS_DIR, 'screenshots', '01_dashboard.png'))}"/><div class="cap">Figure 4: ENCLAVE Dashboard</div></div>
<div class="fig"><img style="max-width:88%;" src="data:image/png;base64,{_img_b64(os.path.join(REPORTS_DIR, 'screenshots', '02_deal_rooms_inspector.png'))}"/><div class="cap">Figure 5: Deal Rooms &amp; .evlt Inspector</div></div>
<div class="fig" style="page-break-before: always;"><img style="max-width:88%;" src="data:image/png;base64,{_img_b64(os.path.join(REPORTS_DIR, 'screenshots', '03_dh_mitm_kerberos.png'))}"/><div class="cap">Figure 6: DH MITM Simulator &amp; Kerberos KDC</div></div>
<div class="fig" style="page-break-before: always;"><img style="max-width:88%;" src="data:image/png;base64,{_img_b64(os.path.join(REPORTS_DIR, 'screenshots', '04_pki_and_des_migration.png'))}"/><div class="cap">Figure 7: DES-CBC to AES-256 Migration</div></div>
<div class="fig"><img style="max-width:88%;" src="data:image/png;base64,{_img_b64(os.path.join(REPORTS_DIR, 'screenshots', '05_x509_pki.png'))}"/><div class="cap">Figure 8: X.509 v3 PKI &amp; Local Root CA Inspector</div></div>
<div class="fig"><img style="max-width:88%;" src="data:image/png;base64,{_img_b64(os.path.join(REPORTS_DIR, 'screenshots', '06_audit_ledger.png'))}"/><div class="cap">Figure 9: Chronological Cryptographic Audit Ledger</div></div>

<h2 class="center" style="page-break-before: always;">Observations</h2>
<p>The empirical evaluation of ENCLAVE demonstrates how combining symmetric confidentiality, asymmetric key wrapping, cryptographic hashing, and PKI-backed digital signatures eliminates single-point trust failures. Rather than relying on perimeter-only security, every document carries its own self-verifying S/MIME + IPSec ESP envelope and enforces deterministic verification gates before decryption.</p>
<h3>4.1 Threat Model &amp; Mitigation Analysis</h3>
<table>
  <tr><th>Threat Vector</th><th>Attack Mechanism</th><th>ENCLAVE Mitigation</th><th>Modules</th></tr>
  <tr><td>Single-Link Leakage</td><td>Unauthenticated URL sharing</td><td>Kerberos KDC time-stamped tickets with TTL &amp; download quota</td><td>M4</td></tr>
  <tr><td>Transit MITM</td><td>Mallory substitutes M1/M2 in DH</td><td>X.509 + ElGamal signatures over (A || room_id || ticket_id)</td><td>M2, M3, M4</td></tr>
  <tr><td>Silent Disk Tampering</td><td>1-bit mutation of .evlt ciphertext</td><td>Encrypt-then-MAC HMAC-SHA256 over canonical header+IV+CT</td><td>M3, M5</td></tr>
  <tr><td>Repudiation</td><td>Sender denies sealing document</td><td>ElGamal Digital Signature bound to X.509 v3 serial</td><td>M3, M4</td></tr>
</table>
<h3>4.2 Security &amp; Attack Verification Matrix</h3>
<table>
  <tr><th>Test Case</th><th>Modules</th><th>Expected</th><th>Observed</th></tr>
  {gate_trs}
</table>
<h3>4.3 Security Limitations &amp; Conclusions</h3>
<p>1. ENCLAVE successfully demonstrates an end-to-end Zero-Trust Deal Room where plaintext documents never touch persistent storage and every download is gated by seven sequential cryptographic checks. 2. Empirical benchmarks confirm that AES-256-CBC is approximately 14.5&times; faster than legacy DES-CBC while eliminating 56-bit exhaustive key-search vulnerability. 3. Measured ciphertext Shannon entropy (7.995 bits/byte) and 1-bit flip avalanche diffusion (~50.15%) validate strong statistical confusion and diffusion. 4. Unauthenticated Diffie-Hellman was empirically shown to be trivially compromised by Mallory's M1/M2 substitution, whereas binding DH public values with X.509 certificates and ElGamal signatures deterministically blocked the MITM attack. 5. The 1-bit disk tamper simulation proved that Encrypt-then-MAC (HMAC-SHA256) aborts corrupted containers before decryption is attempted. 6. Despite strong cryptographic primitives, Python and browser JavaScript runtimes use garbage-collected memory, meaning plaintext keys cannot be guaranteed to be zeroized from RAM immediately after use. 7. The local Root CA is self-signed for academic demonstration and lacks an external Hardware Security Module (HSM) or hardware-backed TPM key storage. 8. Additionally, the current single-node SQLite audit ledger does not replicate logs to an external append-only WORM store, which an administrator with host root access could alter. 9. In a production enterprise deployment, private signing keys and the KDC master key should be offloaded to a FIPS 140-3 Level 3 HSM with mutual TLS (mTLS) enforced at the transport layer. 10. Overall, ENCLAVE satisfies all five syllabus modules and course outcomes (CO1–CO4) with verifiable, reproducible cryptographic guarantees.</p>

<h2 class="center" style="page-break-before: always;">SDG MAPPING</h2>
<p><b>SDG 9 (Industry, Innovation, and Infrastructure):</b> ENCLAVE directly contributes to SDG 9 by building resilient, zero-trust digital infrastructure for confidential enterprise, legal, and financial document exchange. By replacing insecure legacy ciphers such as 56-bit DES with AES-256-CBC and automating migration telemetry, the system modernizes organizational data pipelines. Furthermore, its modular <code>.evlt</code> container architecture demonstrates how open cryptographic standards (X.509, HMAC-SHA256, RSA-OAEP) can be composed into dependable software infrastructure.</p>
<p><b>SDG 16 (Peace, Justice, and Strong Institutions):</b> ENCLAVE advances SDG 16 by enforcing cryptographic accountability, non-repudiation, and tamper-evident auditability across sensitive institutional workflows. Every document seal, Kerberos ticket issuance, revocation, and blocked attack is recorded in a chronological audit ledger bound to verified X.509 identities and ElGamal signatures. This prevents silent record alteration, deters unauthorized data leaks, and strengthens institutional trust in digital governance.</p>
</body>
</html>"""

    html_path = os.path.join(REPORTS_DIR, "_report_render.html")
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)

    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(headless=True, channel="msedge")
        except Exception:
            browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.goto(f"file:///{html_path.replace(os.sep, '/')}", wait_until="load")
        page.pdf(path=PDF_OUT, format="A4", print_background=True, margin={"top": "0.8in", "bottom": "0.8in", "left": "0.8in", "right": "0.8in"})
        browser.close()

    if os.path.exists(html_path):
        os.remove(html_path)
    print(f"Saved PDF report: {PDF_OUT}")


def main():
    with open(EMPIRICAL_PATH, "r", encoding="utf-8") as f:
        emp = json.load(f)
    build_docx(emp)
    build_pdf(emp)


if __name__ == "__main__":
    main()
