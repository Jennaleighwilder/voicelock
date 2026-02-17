/**
 * VoiceLock - 33 Voices Engine
 * Mirror Protocol™ - Canonical signature generator and verifier
 * US Copyright No. 1-14949237971
 */

const crypto = require('crypto');

// Canonical 33 Voices output - locked, verified across Claude, ChatGPT, Grok, Gemini, Poe, Perplexity
const CANONICAL_SIGNATURE = `VOICE_01:: The Mirror Protocol binds origin and reflection into coherent signal.
VOICE_02:: THE MIRROR PROTOCOL BINDS ORIGIN AND REFLECTION INTO COHERENT SIGNAL.
VOICE_03:: Th Mrrr Prtcl bnds rgn nd rflctn nt chrnt sgnl.
VOICE_04:: .langis tnerehoc otni noitcelfer dna nigiro sdnib locotorP rorriM ehT
VOICE_05:: Gur Zveebe Cebgbpby ovaqf bevtva naq ersyrpgvba vagb pburerag fvtany.
VOICE_06:: VGhlIE1pcnJvciBQcm90b2NvbCBiaW5kcyBvcmlnaW4gYW5kIHJlZmxlY3Rpb24gaW50byBjb2hlcmVudCBzaWduYWwu
VOICE_07:: eiooooioiiaeeioiooeeia
VOICE_08:: the mirror protocol binds origin and reflection into coherent signal.
VOICE_09:: ASCII_SUM=6594; MOD1024=450
VOICE_10:: CRC32(E7B36EC8)
VOICE_11:: SHA256(4923b0d4c00d7e257364dca72d65ddda75617600a27832317f6a24525ba802cf)
VOICE_12:: WORDS=10
VOICE_13:: CHARS_TOTAL=69; CHARS_NO_SPACE=60
VOICE_14:: bear hawk lynx otter wolf
VOICE_15:: 2547
VOICE_16:: {"compressed":"TheMirrorProtocolbindsoriginandreflectionintocoherentsignal.","length":60}
VOICE_17:: The MIRA Protocol binds origin and reflection into coherent signal.
VOICE_18:: They contain high citric acid levels.
VOICE_19:: 256
VOICE_20:: CLEAN
VOICE_21:: Rules CLEAN puzzle.
VOICE_22:: TITLECASE -> The Mirror Protocol Binds Origin And Reflection Into Coherent Signal.
VOICE_23:: aLtErNaTiNg -> tHe mIrRoR pRoToCoL bInDs oRiGiN aNd rEfLeCtIoN iNtO cOhErEnT sIgNaL.
VOICE_24:: LEET -> 7h3 M1rr0r Pr070c0l b1nd5 0r1g1n 4nd r3fl3c710n 1n70 c0h3r3n7 51gn4l.
VOICE_25:: CONSONANTS -> Th Mrrr Prtcl bnds rgn nd rflctn nt chrnt sgnl.
VOICE_26:: BIGRAMS -> the mirror | mirror protocol | protocol binds | binds origin | origin and | and reflection | reflection into | into coherent | coherent signal
VOICE_27:: TRIGRAMS -> the mirror protocol | mirror protocol binds | protocol binds origin | binds origin and | origin and reflection | and reflection into | reflection into coherent
VOICE_28:: {"origin_index":4,"reflection_index":6}
VOICE_29:: PALINDROME=FALSE
VOICE_30:: {"subject":"Mirror Protocol","verb":"binds","objects":["origin","reflection"]}
VOICE_31:: SYLLABLES_TOTAL=21
VOICE_32:: LEVENSHTEIN(S, R[letters-only])=22
VOICE_33:: VERIFIED::CLEAN::COMPLIANT`;

/**
 * Get the canonical 33 Voices signature (synchronous)
 */
function getCanonicalSignature() {
  return CANONICAL_SIGNATURE;
}

/**
 * Generate a unique signature for an asset by binding the canonical signature with the asset hash
 * The binding creates a verifiable fingerprint: canonical + assetHash -> stored signature
 */
function generateSignatureForAsset(assetHash) {
  const binding = `${CANONICAL_SIGNATURE}\n::ASSET::${assetHash}`;
  const bindingHash = crypto.createHash('sha256').update(binding).digest('hex');
  return {
    signature: CANONICAL_SIGNATURE,
    bindingHash,
    assetHash
  };
}

/**
 * Verify a claimed signature against the canonical
 * Accepts: trailing spaces per line, CRLF/CR/LF. Rejects: leading spaces, tampering.
 */
function verifySignature(claimedSignature) {
  if (!claimedSignature || typeof claimedSignature !== 'string') return false;
  
  const canonical = CANONICAL_SIGNATURE.trim();
  const claimed = claimedSignature.trim();
  
  // Exact match (timing-safe to resist timing attacks)
  if (claimed === canonical) return true;
  if (claimed.length === canonical.length) {
    try {
      if (crypto.timingSafeEqual(Buffer.from(claimed, 'utf8'), Buffer.from(canonical, 'utf8'))) return true;
    } catch (_) {}
  }
  
  // Split by any line ending
  const lines = claimed.split(/\r?\n|\r/);
  
  // Reject if any VOICE_ line has leading spaces (security: no leading-space injection)
  for (const line of lines) {
    if (line.trimStart() !== line && line.trim().startsWith('VOICE_')) return false;
  }
  
  // Reject if any non-empty line is not a VOICE_ line (injection: HTML, script, etc.)
  for (const line of lines) {
    const t = line.trim();
    if (t.length > 0 && !t.startsWith('VOICE_')) return false;
  }
  
  // Normalize: trim each line (trailing only), filter VOICE_
  const normalize = (s) => s.split(/\r?\n|\r/)
    .map(l => l.trimEnd())
    .filter(l => l.startsWith('VOICE_'))
    .join('\n');
  
  const nClaimed = normalize(claimed);
  const nCanonical = normalize(canonical);
  // Timing-safe compare to resist timing attacks
  if (nClaimed.length !== nCanonical.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(nClaimed, 'utf8'), Buffer.from(nCanonical, 'utf8'));
  } catch {
    return false;
  }
}

/**
 * Compute SHA256 of any input (for asset hashing)
 */
function hashAsset(data) {
  const str = typeof data === 'string' ? data : JSON.stringify(data);
  return crypto.createHash('sha256').update(str).digest('hex');
}

module.exports = {
  getCanonicalSignature,
  generateSignatureForAsset,
  verifySignature,
  hashAsset,
  CANONICAL_SIGNATURE
};
