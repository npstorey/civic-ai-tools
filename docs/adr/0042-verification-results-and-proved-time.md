# ADR-0042: Which results reject a record, and what counts as a proved time

- **Status:** **Accepted**
- **Date:** 2026-12-28
- **Decision-maker:** Solo maintainer
- **Supersedes:** — (it replaces one sentence of [ADR-0035](0035-record-package-input-is-i-json.md) Decision B; see "Encodings, labels and the JSON text", below)
- **Superseded by:** —

> **RELEASE-DATE status note (specification v0.1.22).** Decision 5, below, matches a lifecycle attestation against the signer that the target's package names, and states one condition for a view with no package at hand. A package can name no signer, since `signer` is recommended and not required. Its signer is then the identity that a key document fetched from its declared URL records for the package's signing key, as §6.2, §8.3.1 and check #14 already derive it for a pre-v0.1 package; a key-derived identifier is used only when that key derives it. When none is derived, the condition for a view with no package at hand applies. The legacy lifecycle columns, which a commitment view carries as its `lifecycle` member, are read when no `withdraws`, `reinstates` or `supersedes` envelope that names the node is present, and no signature covers a status read from them (specification §8.10.1, §8.10.4). The text of this record is unchanged.

## Context

Specification §9.2 lists the checks a verifier performs. For some checks the list states a consequence for the node, and for others it gives a status alone. Two teams that build a verifier from the text can therefore give different answers for one record while each follows the text.

A verifier's answer has to be decided by the text, for three reasons. A reader who gets two answers for one record cannot tell which one to trust. A publisher needs to know which defects refuse a record and which are only reported. And a conformance suite ([Q16](../architecture/open-questions.md#q16--formal-conformance-criteria)) can test only what the text decides.

The rule applied to each choice: prefer the reading that keeps every published record valid; where that reading would let a record pass that its evidence contradicts, refuse it.

## Decision

Specification v0.1.21 states these rules. The section named with each holds the text; this record gives the choice and the reason.

### 1. A table names the results that reject (§9.1.1)

Every check ends in a status that either rejects the node or is reported. One table holds every check, its statuses and which of them reject, and a verifier rejects for no other reason. A package that breaks a requirement no check reads is reported and not rejected: it is still its signer's own statement, with its hash and its signature intact. A later revision can turn such a requirement into a check.

A view can be verified with no package at hand. The checks that read the package then give no status, and the view's own copies of the package's fields are not checked in its place, because the view is not signed.

*Not rejected* means that no check found the record altered, forged, or refused by its publisher's key document. It says nothing about whether the content is true.

### 2. Supplied proofs that fail (§9.2 checks #7 and #8)

A timestamp or a log proof that contradicts the record, or itself, rejects the node. A proof from an authority or a log that the verifier does not pin, and a proof that is incomplete, is reported as `unconfirmed`. An absent proof is reported as `absent`. Both proofs are best-effort at publication (§8.3.2), so their absence cannot refuse a record; a proof that belongs to another record is a different thing, and is refused.

### 3. Keys (§8.3.3, check #5)

A verifier that holds a key document rejects a record whose key the document does not vouch for: an unlisted key (`unknown_key`), or a listed one whose status is not `active`, `deprecated` or `revoked` (`unknown_status`). When several entries list one key, the most restrictive applies. An envelope with no `kid` is looked up by its key. `legacy_embedded` is for an envelope with no `kid` whose package is a pre-v0.1 package or is not at hand. With no key document the answer is "not rejected, and the key was not checked".

For a signer whose identifier is derived from its key ([ADR-0030](0030-self-certifying-signer-did-key.md)), the same lookup applies, with or without a `kid`, and ADR-0030's rule on where the document came from decides whether its verdict counts. `unknown_status` is among the verdicts that a document carried in the bundle can lower to. When no verdict counts, a match at `pseudonymous` is `self_certified`, and every other tier is `registry_unavailable` or, for a pre-v0.1 package with no `kid`, `legacy_embedded`.

Check #14 reads the entry that check #5 found, so that one lookup decides both the key's status and the identity it is recorded for.

### 4. Proved time (§8.3.3, §8.8.1, §10.3)

A package signed with a deprecated key stays trusted only when a *proved time* is earlier than the key's `deprecatedAt`. A proved time is the `genTime` of a timestamp that check #7 reads `verified`, or the log's time under the log's own signature. A time the signer writes never counts, because whoever holds the key can write any time.

An inclusion proof and a checkpoint carry no time. The log signs its time separately, in the signed entry timestamp. A view carries it in three optional fields: `rekorIntegratedTime`, `rekorSignedEntryTimestamp` and `rekorLogIndex`. The third is needed because the log's signature covers it. It is the entry's position in the whole log; the member `logIndex` inside `rekorInclusionProof` is the leaf's place in one tree, and the two numbers differ. The fields are outside the signed package, so a host can add them to the view of a record it has already published. A log time that does not meet the conditions proves nothing and rejects nothing by itself.

### 5. Lifecycle (§8.10.1, §8.12.3, §8.8.1, check #10)

An attestation moves the status only when it is *signer-matched*: it verifies, it names the signer that the target's package names, its signing key is bound to that signer, and it has the fields its sub-type requires (a field that is absent, `null` or the empty string is lacking). An identifier is the attestation's own statement, so the key has to be bound to it. A key-derived identifier is bound by derivation. Any other is bound by the target's own signing key, or by a key document fetched from its declared URL that lists the key as `active`; a document carried in the bundle never binds. With no package at hand, the signer that the package names is not known, so one condition replaces the signer and the binding: the attestation's key is the key whose signature over the target's envelope hash verifies, whatever signer the attestation names. When the target's own signature does not verify, no attestation is signer-matched. The view's copy of `signer` is not signed and is not used. An attestation that verifies and is not signer-matched is reported and moves nothing.

The chain is ordered by each attestation's `metadata.createdAt`, compared as a time, with ties broken by `nodeId`. A reinstatement lifts only the withdrawal it names, and that must be the latest signer-matched withdrawal before it. One that names anything else is reported as `reinstatement_unmatched` and moves nothing. A reinstatement that moves the status returns the node to `superseded` when a signer-matched `supersedes` precedes it in the chain, and to `active` otherwise. The order rests on the signer's own clock; naming the withdrawal keeps a clock error from lifting one that the publisher did not mean to lift.

A signer-matched withdrawal whose `createdAt` cannot be read as an RFC 3339 date-time stands, whatever else is in the chain: no reinstatement lifts it and no supersession replaces it. A reinstatement with such a `createdAt` lifts nothing. When the order cannot be known, the record keeps the more restrictive status.

An entry of `lifecycleAttestations` is an object `{node, nodeId, signature}`. One that names the record and whose hash or signature fails rejects the node: the bundle then carries a statement about the record that its signer did not sign. One that names another record is set aside.

### 6. Encodings, labels and the JSON text (§8.3.1, §8.2)

`signature` and `publicKey` are padded base64 in the standard alphabet, and `algorithm` is exactly `Ed25519ph` or `Ed25519`, or is absent and read as `Ed25519ph`. Any other form or value fails check #2.

A verifier skips one leading byte order mark and hashes a noncharacter as it stands: neither changes the bytes that are hashed. Bytes that are not UTF-8, text that is not JSON, and an unpaired surrogate in the package reject the node; a string with an unpaired surrogate has no UTF-8 form, so its canonical bytes are not defined. These rules replace ADR-0035's sentence "This revision gives the verifier no other I-JSON obligation." The rest of ADR-0035 stands.

### 7. Rules written down as records carry them (§8.2, §8.6, §5.3, §8.8.1)

- The bytes hashed under `dathere-ag-jupyter/v1` are the RFC 8785 form of the whole value of the notebook extension.
- `sha256` decides check #4, whatever other digests are listed.
- A package whose `contentHash` is a JSON object, an empty one included, is on the v0.1 hash chain.
- `metadata.captureMethod` is required of `content/analysis/v1` nodes and of packages with no `type`.
- `rfc3161Timestamp` holds the whole response of the timestamp authority; a verifier also reads the token alone. A package carries a timestamp and a log proof where its publisher obtained them.

### 8. One revision, kept to verifier answers

These rules land together as v0.1.21. Items 2, 3, 4 and 7 of [civic-ai-tools#239](https://github.com/npstorey/civic-ai-tools/issues/239) are among them, because the lifecycle status that check #10 reports rests on them. Its other items are for a later revision.

## Considered and rejected

- **Every broken MUST rejects.** It would refuse published records for a defect of form that changes nothing in what was signed.
- **Leaving the rejecting results to Q16.** A conformance suite tests the text; it cannot settle what the text leaves open.
- **A failed log proof is only reported.** A record could then be shown with the log proof of another record.
- **Every proof failure rejects, an authority or log the verifier does not pin included.** It would refuse the records of an adopter that uses another timestamp authority, which §10.3 allows.
- **A key that the document does not vouch for is only reported.** A record signed with any key could then name the publisher and pass a verifier that holds the publisher's key document.
- **An envelope with no `kid` on a v0.1 package is refused outright.** It would refuse a record signed with a listed key.
- **Only a verified timestamp is a proved time.** The timestamp is best-effort. A record with a log entry and no timestamp would be refused once its key is deprecated.
- **The log's time counts without the log's signature over it.** A changed reply, or a file that states a time, could move a record across `deprecatedAt`.
- **`priorWithdrawalNodeId` is information and is not compared.** A reinstatement that names another withdrawal could then lift this one.
- **A supersession replaces a withdrawal whose `createdAt` cannot be read.** The order of the two is not known, so the answer would rest on the `nodeId`.
- **A carried attestation that fails is set aside and reported.** The same principle as for proofs applies: supplied evidence that contradicts itself is refused. The cost is that a bundle with such an attestation is refused while the record itself is unchanged; the remedy is to fetch the record again from its host.
- **An unknown `algorithm` is verified as `Ed25519ph`, and a loose base64 decoder is allowed.** A record would pass whose label names an algorithm that was not used.
- **A byte order mark or a noncharacter rejects.** A signed record would become unverifiable over bytes that are not hashed, or over a character that has a defined UTF-8 form.
- **Any one matching digest is enough for check #4.** Verifiers that implement different algorithms would answer differently for one record.
- **Every item of civic-ai-tools#239 in the same revision, or two revisions of these rules.** The first makes one review hold two subjects; the second leaves the table of §9.1.1 incomplete between the two.

## Consequences

- **Specification v0.1.21 states the rules.** §9.1.1 is new. §5.3, §6.2, §7.4, §8.1.1, §8.1.2, §8.1.5, §8.2, §8.3.1, §8.3.3, §8.5.1, §8.6, §8.7, §8.8.1, §8.8.2, §8.9, §8.10.1, §8.10.3, §8.10.6, §8.12.1, §8.12.3, §8.15.4, §9.1, §9.2, §9.4, §10.1, §10.3 and §11.1 follow it; Appendix E gains a status line and Appendix G a revision line.
- **No envelope field is added, removed or retyped.** Already-signed packages are byte-identical, and the schema version is unchanged (`0.1.0`). The commitment view gains three optional fields.
- **A publisher keeps every key it has signed with in its key document.** A key that is removed, in place of being marked `deprecated` or `revoked`, reads `unknown_key`, and its records are rejected by a verifier that holds the document.
- **A publisher that rotates a key needs a proved time for the records signed under the old one.** A verified timestamp is enough; a host can also add the log's three values to the views of its published records.
- **A bundle that carries an attestation about its record that does not verify is rejected.** The record itself is unchanged, and it can be fetched again from its host. A verifier that rejects a bundle says which check rejected it.
- **[Q16](../architecture/open-questions.md#q16--formal-conformance-criteria) and [Q71](../architecture/open-questions.md#q71--92-conformance-vs-implementation-checks-6-and-13-in-the-measured-verifier-environments) are answered in part and stay open.** §9.1.1 states which results reject; the reference corpus, its versions and the registration of conformance claims are not settled here.

## References

- Specification §8.2, §8.3.1, §8.3.3, §8.8.1, §8.10.1, §9.1.1, §9.2, §10.3, Appendix E and Appendix G.
- [ADR-0003](0003-evidence-capture-method.md): the capture-method label. [ADR-0008](0008-multihash-content-hash.md): the envelope hash and `contentHash`. [ADR-0030](0030-self-certifying-signer-did-key.md): the key-derived signer. [ADR-0035](0035-record-package-input-is-i-json.md): the I-JSON input and the repeated member name.
- [RFC 3161](https://www.rfc-editor.org/rfc/rfc3161), [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339), [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648) §4, [RFC 6962](https://www.rfc-editor.org/rfc/rfc6962), [RFC 8032](https://www.rfc-editor.org/rfc/rfc8032) §5.1, [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259) §8.1.
- `pkg/verify/verify.go:175-211` and `pkg/api/entries.go:60-74` at `sigstore/rekor` v1.3.6: the bytes that the log's signed entry timestamp covers.
- [civic-ai-tools#235](https://github.com/npstorey/civic-ai-tools/issues/235), [civic-ai-tools#167](https://github.com/npstorey/civic-ai-tools/issues/167) and [civic-ai-tools#254](https://github.com/npstorey/civic-ai-tools/issues/254): corrections of wording in the same revision.
