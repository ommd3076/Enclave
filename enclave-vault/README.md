# ENCLAVE — Zero-Trust Deal Room (Secure File Vault)

End-to-end cryptographic deal room mapped 1-to-1 to the 5-module Cryptography & Network Security (BISCR504) syllabus.

## Launch Locally
**Backend (FastAPI):**
```powershell
cd enclave-vault\backend
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**Frontend (Vite + React):**
```powershell
cd enclave-vault\frontend
npm run dev
```
