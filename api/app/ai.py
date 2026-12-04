"""Claude calls shared by the patient summary and the clinic briefing.

One attempt with a time limit, then a shape check: a reply that was cut off or isn't in the
asked-for shape is never shown or cached. Callers fall back to a template and pass on the reason:
"no_key" (no ANTHROPIC_API_KEY), "unavailable" (error or timeout) or "incomplete" (reply rejected).
"""

import logging
import os
import re
from collections import OrderedDict

from anthropic import Anthropic, AnthropicError

MODEL = os.environ.get("SUMMARY_MODEL", "claude-haiku-5-5")
TIMEOUT_SECONDS = 10.0
log = logging.getLogger("bethesda.ai")
_cache: OrderedDict[tuple[str, str], str] = OrderedDict()  # (system, prompt) → reply


def tidy(text: str) -> str:
    """Undo harmless formatting the model sometimes adds: emphasis, bullets, blank lines."""
    text = re.sub(r"[*_]{1,2}([^*_\n]+)[*_]{1,2}", r"\1", text)
    lines = (re.sub(r"^\s*(?:[-•]|\d+\.)\s+", "", line).strip() for line in text.splitlines())
    return "\n".join(line for line in lines if line)


Reply = tuple[str | None, str | None]  # (text, None) or (None, reason)


def ask(system: str, prompt: str, shape: re.Pattern, max_tokens: int) -> Reply:
    """Claude's reply and None, or None and why not. Replies are reused until the prompt changes."""
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        return None, "no_key"
    if (system, prompt) in _cache:
        _cache.move_to_end((system, prompt))
        return _cache[(system, prompt)], None
    try:
        client = Anthropic(api_key=key, timeout=TIMEOUT_SECONDS, max_retries=0)
        response = client.messages.create(
            model=MODEL,
            max_tokens=max_tokens,
            system=system,
            messages=[{"role": "user", "content": prompt}],
        )
    except AnthropicError as error:
        log.warning("Claude unavailable: %s", type(error).__name__)  # never patient data
        return None, "unavailable"
    text = tidy("".join(block.text for block in response.content if block.type == "text"))
    if response.stop_reason != "end_turn" or not shape.fullmatch(text):
        log.warning("Claude reply rejected: stop_reason=%s", response.stop_reason)
        return None, "incomplete"
    _cache[(system, prompt)] = text
    while len(_cache) > 256:
        _cache.popitem(last=False)
    return text, None
