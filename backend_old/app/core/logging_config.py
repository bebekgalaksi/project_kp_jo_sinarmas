# ─── Core Logging ────────────────────────────────────────────
import logging
import sys

def setup_logging():
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        stream=sys.stdout,
    )

logger = logging.getLogger("sinarmas_integrated")
