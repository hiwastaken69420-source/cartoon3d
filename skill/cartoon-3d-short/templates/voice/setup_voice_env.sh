#!/bin/bash
# Recreate the LOCKED narrator environment (exact versions). Run from the project folder; creates .cb (Chatterbox) and
# .venv (whisper checks, mixing). Needs uv (https://docs.astral.sh/uv) or swap in python -m venv + pip.
set -e
uv venv -q -p 3.11 .cb
VIRTUAL_ENV=.cb uv pip install -q --index-strategy unsafe-best-match --extra-index-url https://download.pytorch.org/whl/cpu \
  "chatterbox-tts==0.1.7" "torch==2.6.0" "torchaudio==2.6.0" "transformers==5.2.0" "resemble-perth==1.0.1" "setuptools<81" "numpy==1.26.4"
uv venv -q -p 3.13 .venv
VIRTUAL_ENV=.venv uv pip install -q faster-whisper scipy soundfile pillow numpy
.cb/bin/python -c "from huggingface_hub import snapshot_download; print(snapshot_download('ResembleAI/chatterbox', revision='5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18'))"
echo "voice env ready"
