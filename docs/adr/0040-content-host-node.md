# ADR-0040: The `content/host/v1` node — a host's signed declaration of its own identity, the rules an index applies to list one, and how an index differs from the recognition directory

- **Status:** **Accepted** (gate G0 of anchor [npstorey/typedstandards#188](https://github.com/npstorey/typedstandards/issues/188), ruled by the owner on 2026-11-30: a host is its origin, G0-4 = A; a valid record needs its origin only, G0-8 = A; a listing also needs the index named and a display name the host writes, G0-11 = B; a timestamp and a log entry are not required to be listed and are checked when present, G0-13 = A; recorded in the anchor's "G0 rulings")
- **Date:** 2026-12-01
- **Decision-maker:** Solo maintainer
- **Supersedes:** —
- **Superseded by:** —
- **Evolves:** [ADR-0009](0009-unified-typed-attestation-primitive.md) (a reserved `content/*` sub-type is built, §A), [ADR-0015](0015-adversarial-eval-publication-gate.md) (the host field that states its evaluation requirement is ratified, §A)

## Context

The specification names `content/host/v1` as the sub-type of a host's statement about itself, and reserves it by name only (§7.4; [Q22](../architecture/open-questions.md#q22--host-as-typeable-subject--host-self-attestation-shape)). Two documents in the reference application's repository already describe its fields. Its publishing document prints an example payload and calls it "the agreed v1 field contract" ([npstorey/civic-ai-tools-website `docs/api/records-publish.md`](https://github.com/npstorey/civic-ai-tools-website/blob/main/docs/api/records-publish.md)). Proposed issue 008 lists five of those fields as required, and asks for a well-known location, registration on the transparency log, and a display on record pages ([npstorey/civic-ai-tools-website `docs/proposed-issues/008-host-self-attestation-pattern.md`](https://github.com/npstorey/civic-ai-tools-website/blob/main/docs/proposed-issues/008-host-self-attestation-pattern.md)). The specification fixes none of it.

§8.13 reserves a publisher index at typedstandards.org that names declared publishers. Nothing implements it ([npstorey/typedstandards#142](https://github.com/npstorey/typedstandards/issues/142)). §7.3 and §8.13 also say that a verifier never queries typedstandards.org to verify a package, while the reference verifier fetches its recognition directory from that site; the two surfaces read as one, and they differ in kind (npstorey/typedstandards#142, question 4). A host identified by its origin raises one more question: several sites can share one origin, told apart by path ([npstorey/typedstandards#130](https://github.com/npstorey/typedstandards/issues/130)).

§7.4 states the gate for a new sub-type: it arrives by an ADR that names the motivating adopter. This record is that ADR for `content/host/v1`, and specification v0.1.18 states it (§8.15, §8.13, §7.3, §12.1).

## Decision

### A. The sub-type and its payload

`content/host/v1` is a `content/*` sub-type: a host's signed statement of its own identity, which it calls its declaration. A host node is the structural primitive (`metadata`, `type`, `signer`, `contentCanonicalization`, `contentHash`) plus the payload fields below, at the canonical-JSON top level. It carries no `targetNodeId` and no `output`, and it uses `https://typedstandards.org/canonicalization/legacy-json/v1`.

| Field | Type | Required | Meaning |
|---|---|---|---|
| `hostIdentifier` | string: an `https` origin | yes | The host's identity: `https://`, then the host's name in lower case (an internationalized name in its ASCII form), then `:` and the port only when the port is not 443. No path, query, fragment or trailing `/`. |
| `claimTypesServed` | array of strings | no | The `type` values of the nodes the host serves, such as `"content/analysis/v1"`. |
| `filterPolicy` | string | no | The address of the host's filter policy: what it declines to serve. |
| `governance` | string | no | The address of the host's governance and accountability documentation. |
| `retention` | string | no | How long the host keeps what it serves: `"indefinite"`, or a duration. |
| `requiresAdversarialEvalOnPublication` | boolean, or object: `required` (boolean), `minOverallScore` (number or `null`), `minEvaluatorBindingTier` (string or `null`) | no | Whether the host refuses to serve a publication attestation that has no conforming `attestation/evaluates/v1` for the same target ([ADR-0015](0015-adversarial-eval-publication-gate.md)). The object adds a score floor and an evaluator binding-tier floor; `null` sets no floor on that axis. |
| `listIn` | non-empty array of strings, each an `https` origin | no; required to be listed (§B) | The indexes the host asks to be listed in, each named by its origin in the form `hostIdentifier` takes. |
| `displayName` | non-empty string | no; required to be listed (§B) | The name the host writes for an index to show. |
| `recordsList` | string | no | The address of the host's list of its records, for an index to link to. |

A valid record needs `hostIdentifier` only. Each other field, when present, has the type the table gives. A record with `hostIdentifier` and nothing else is a valid declaration that no index lists.

### B. The fields a listing needs

`listIn` and `displayName` are optional for a valid record and required for a listing (§D rule 4). `listIn` carries the host's consent inside the signed record, so a declaration published for another purpose, or a request someone else makes, never lists a host. `displayName` is the name the host writes for its listing. It is not the envelope's `signer.displayName`, which names the identity binding of whoever signed. `recordsList` stays optional for a listing.

### C. Where a host serves its declaration

A host serves its declaration at `/.well-known/typed-host.json` on its own origin, the origin `hostIdentifier` names. The file is the declaration's commitment view (§8.8.1) with the package carried inline in `package`: the form a host serves any record in, which the reference CLI's `view` command builds and its `verify` command reads. The view names the host's trust registry in `trustRegistryUrl`, and carries a withdrawal, when there is one, in `lifecycleAttestations` (§F).

The name sits beside the trust registry's `typed-publisher.json` (§8.3.3), and is distinct from `typed-host-directory.json`, the recognition directory's file on typedstandards.org. It is not proposed issue 008's example name, which carries the prior-era OES name.

### D. The rules an index applies to list a host

An index that lists hosts from their declarations lists a host only when every rule below holds at the check that lists it, and otherwise refuses the host with the rule that failed:

1. **Its own origin.** The host's origin is not one that tenants share by path. The index keeps a published list of domains whose sites share one origin among tenants told apart by path, starting with `github.io`, and refuses a host whose name is a listed domain or ends in `.` and a listed domain. The refusal tells the host to serve from a domain of its own. A host on a name that is not a public DNS name, such as an IP address or `localhost`, is refused too.
2. **The fixed address.** The declaration is fetched from `/.well-known/typed-host.json` on the host's origin (§C), and from no other address, and its `hostIdentifier` is that origin.
3. **The signature and the key.** The declaration verifies: no §9.2 check rejects it, and check #5 reports its signing key `active` (§8.3.3) on the day of the check, in the trust registry the declaration names, fetched from that `https` address. That registry is served from the host's own origin. A registry carried inside the declaration's file is not read for this rule.
4. **Consent and a name.** `listIn` contains the index's own origin, and `displayName` is present.
5. **No timestamp or log entry is required.** A timestamp and a transparency-log entry are not required to be listed. When the declaration carries either, it is checked (§9.2 checks #7 and #8), and one that fails refuses the declaration.
6. **Not withdrawn.** The declaration's lifecycle status (§9.2 check #10) is `active`.

The index takes the day it lists a host from its own check, never from the declaration or from a request that names the host. It links an address the declaration gives (`recordsList`, `filterPolicy`, `governance`) only when it is an `https` URL, and fetches none of them. It checks each listed host again. A host whose declaration or registry cannot be fetched stays listed and is marked, with the day of its last good check. A host whose declaration is withdrawn (rule 6) is no longer listed. What an index does with a listed host whose declaration is fetched and no longer meets rules 1 to 5, such as one whose signing key its registry no longer lists as active, is a rule the index publishes; this record does not fix it. An index may remove a host for abuse, such as impersonation or malware, under a rule it publishes.

One origin carries the declaration, the trust registry and the records. A publisher whose registry sits on another origin cannot be listed under these rules.

### E. The index and the recognition directory differ in kind

- **The index is informational and self-declared.** A host is in it by its own signed declaration, under §D. Inclusion vouches for nothing, and no verifier reads the index.
- **The recognition directory is curated and read by the verifier.** An editor lists a publisher's trust-registry origin with a display name, and a verifier may read the directory to say whether it recognizes a record's publisher ([Q47](../architecture/open-questions.md#q47--host-directory--publisher-recognition-for-the-standalone-verifier)). The reference verifier fetches the directory from typedstandards.org for this. Recognition is a separate result from the §9.2 checks, and changes none of them.
- **Being in the index confers no recognition.** Listing in the directory stays a separate, editorial step ([civic-ai-tools#95](https://github.com/npstorey/civic-ai-tools/issues/95)).
- **The §7.3 and §8.13 sentence is reconciled.** Verifying a package, the §9.2 checks, needs nothing from typedstandards.org and never reads the index. A verifier's request to that site for the recognition directory is a request for recognition, not for verification.

### F. Withdrawal

A host withdraws its declaration with an `attestation/withdraws/v1` whose `targetNodeId` is the declaration's `nodeId`. It is signed under the declaration's own key, as §8.10.1 requires of any withdrawal: a key that was active in the host's registry when the host was listed (§D rule 3). The host carries the withdrawal in its declaration file's `lifecycleAttestations`, and at the index's next check the host is no longer listed. A host that wants to be listed again signs a new declaration, and the index lists it as a new listing.

### G. What a verifier does

A verifier resolves the type at §9.2 check #12 and verifies the node's envelope as it does any node's. This revision adds no payload check to §9.2: the payload's types are conformance requirements on the node, and the §D rules are an index's, not a verifier's. A verifier whose local sub-type registry lacks `content/host/v1` reports `unknown_type` at check #12 and still verifies the envelope.

### H. What this does to proposed issue 008's field list

Proposed issue 008 lists `hostIdentifier`, `claimTypesServed`, `filterPolicy`, `governance` and `retention` as required. This record keeps `hostIdentifier` required, and makes the other four optional, with their names and types unchanged. 008's optional `requiresAdversarialEvalOnPublication` stays optional with the type the publishing document gives it. 008's two other optional fields, `subjectCategoryFilter` and `mirrors`, are not ratified. Three optional fields are added: `listIn`, `displayName` and `recordsList`. Of 008's other requests, the well-known location is fixed by §C under a name of its own; registration on the transparency log is not required (§D rule 5); and a display of a host's declaration on record pages and third-party evaluations of a host stay proposed.

### I. The motivating adopter

The motivating adopter is a self-declared publisher index on the specification's own site, which lists hosts by their signed declarations. Its first declarations are the project's own example host and the reference application's host. The adopter is the project's own and is described here, which meets the §7.4 rule.

## Considered and rejected

- **All five of proposed issue 008's fields required for a valid record** (G0-8, option B). A host can state its identity before it has written its policies, and an index needs only the fields of §B.
- **The envelope's `signer.displayName` as the listed name** (G0-11, option A). It names the signer's identity binding, not the host, and a record may carry none.
- **008's four policy fields required for a listing** (G0-11, option C). The listing links a policy when the host gives one; it does not judge it.
- **A host identified by its origin plus a path prefix** (G0-4, option B). The lookup count on the reference verifier's site keys on a hostname, so sites that share an origin share one count, and whoever controls the origin's root would see the others' lookups.
- **A timestamp and a transparency-log entry required to be listed** (G0-13, option B). The reference CLI makes no network request, so a declaration it signs carries neither; the listing reads the signature and the key's status, which do not depend on them.
- **Consent outside the signed record**, such as a pull request's author or a checklist alone. Anyone can open a request that names a host; only the host's own key can sign `listIn`.
- **Proposed issue 008's example name for the well-known file.** It carries the prior-era OES name.
- **Placing the section before §8.13 or §8.14.** It would renumber sections other documents cite. The new section is §8.15.

## Consequences

- **The packages are to implement it,** in later phases of npstorey/typedstandards#188: `@typedstandards/verify-core` is to register `content/host/v1`, so check #12 reads `ok` for it instead of `unknown_type`; `@typedstandards/produce-core` is to build a host node; and the reference CLI is to sign a declaration and a withdrawal of one. Their versions are set by that release.
- **Already-signed packages are byte-identical.** No field is removed or retyped, and the schema version is unchanged (`0.1.0`).
- **The reference application's documented field contract stays valid as written**: its example payload is a valid `content/host/v1` payload under §A.
- **Q22's `content/host/v1` half is settled.** `content/hostPolicy/v1` and `content/hostTermsOfUse/v1` stay reserved. npstorey/typedstandards#188 is the issue proposed issue 008 is promoted to, for the host record only.
- **Not decided here:** the recognition directory's own rule for shared origins (npstorey/typedstandards#130's other half), the curated listing's process ([civic-ai-tools#95](https://github.com/npstorey/civic-ai-tools/issues/95)), a host identified by origin plus path, and a publisher whose registry sits on another origin.
- **The well-known path is not yet registered.** §12.1's provisional request names `/.well-known/typed-publisher.json` only.

## References

- [npstorey/typedstandards#188](https://github.com/npstorey/typedstandards/issues/188): the anchor, and its G0 rulings. [npstorey/typedstandards#142](https://github.com/npstorey/typedstandards/issues/142): the publisher index. [npstorey/typedstandards#130](https://github.com/npstorey/typedstandards/issues/130): one origin shared by path.
- [ADR-0009](0009-unified-typed-attestation-primitive.md): the two-family taxonomy. [ADR-0010](0010-visibility-lifecycle-location-attestations.md): lifecycle as attestations. [ADR-0015](0015-adversarial-eval-publication-gate.md): the evaluation requirement as host policy.
- Specification §7.3 and §8.13 (the index), §7.4 (the taxonomy and the rule for a new sub-type), §8.3.3 (the trust registry), §8.8.1 (the commitment view), §8.10.1 (withdrawal), §8.15 (this sub-type), §9.2 checks #7, #8, #10 and #12, §12.1.
- [Q22](../architecture/open-questions.md#q22--host-as-typeable-subject--host-self-attestation-shape) and [Q47](../architecture/open-questions.md#q47--host-directory--publisher-recognition-for-the-standalone-verifier) in the open-questions registry.
- [`xanadu-doctrine.md`](../architecture/xanadu-doctrine.md): the growth discipline.
