# Stage 3AB | External hosting and private access for Bilim

## Scope and recommendation

2027-01-01. Compare the [3AA requirements](D2-sandbox-external-readiness.md)
against published prices and the measured Bilim workload. Design review
only. No project, endpoint, secrets, IAM changes, deployments, spending,
user invitations or production access. Normal mode and Values stay isolated.

**Recommend A for the owner and one invited adult if an internet-reachable
Google login gate is acceptable.** The browser can reach the gate from
home. Only named accounts get past it. If the service must also be
unreachable from an ordinary internet connection, choose C subject to
confirmation of an existing managed network. Keep the trial closed until
that distinction, costs and the later operational gates are approved.

| Option | Browser path and boundary | Monthly planning subtotal | Relative effort and decision |
| --- | --- | ---: | --- |
| A. Direct Identity-Aware Proxy (IAP) | Browser → HTTPS run.app → Google IAP → private invocation of Cloud Run → application invitation check | $0.40–$3.85 | Lowest added effort. Google accounts, no client install or owned domain required. Recommended for invite-only testing. |
| B. Dedicated external HTTPS load balancer | Browser → owned domain → load balancer with IAP → serverless network endpoint group → Cloud Run → application check | $18.67–$22.12 plus domain and extras | High. Useful for custom routing, central policy or a shared edge. A dedicated rule exceeds the proposed $5 stop threshold by itself. |
| C. Organization-managed private network | Managed browser → organization VPN → private proxy → private Google access → internal Cloud Run → application check | Common service costs plus organization quote | High coordination. Strongest network boundary. Requires external guest eligibility, private DNS, authenticated proxy and network owner. No existing route assumed. |
| D. Firebase Hosting rewrite | Browser → public Hosting endpoint → rewritten backend | Hosting alone includes 360 MB/day then $0.15/GB | Reject for this design. It needs a different access and session architecture. |

A and B both expose a login surface to the internet. Neither authorizes
anonymous invocation. C still requires access to Google identity endpoints.
All options need a separate hosted application implementation. The current
[trial entry point](../../scripts/stage3/candidate.js) is deliberately
locked to local synthetic identities and the emulator. Keep it locked.

## Proposed access paths

### A. Direct IAP

Google documents [IAP on Cloud Run](https://cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run)
for same-organization, external and organization-less projects. Use a
dedicated sandbox project, a single HTTPS origin assigned to the service,
all network ingress for remote browsers, IAM invocation checks enabled,
and only the IAP service agent as routine invoker. No public invoker
grants. Grant IAP access only to the named pilot accounts on this service.
Check organization sharing restrictions and inherited privileges first.
An anonymous visitor must never receive a private asset or reach the app.

For outside accounts plan a [custom external OAuth client](https://cloud.google.com/iap/docs/custom-oauth-configuration).
Review branding, scopes, consent status, test-user enrollment and any
verification requirements. Register the exact IAP callback
`https://iap.googleapis.com/v1/oauth/clientIds/CLIENT_ID:handleRedirect`.
Record the assigned service origin separately. The callback is Google's,
not a route to the dashboard. Confirm external enrollment on the chosen
project before committing to this route.

[Basic IAP](https://cloud.google.com/iap/pricing) adds no separate proxy
fee here. Exclude premium device policies, custom access levels and
non-Google backends. A dedicated load balancer is unnecessary. Network
reachability is a change from the proposed internal-only default. It
requires explicit approval even though the app remains access-controlled.

### B. HTTPS load balancer with IAP

Use a global HTTPS frontend, certificate, DNS and a serverless backend.
Enable [IAP at the backend](https://cloud.google.com/iap/docs/enabling-cloud-run)
only. Restrict [Cloud Run ingress](https://cloud.google.com/run/docs/securing/ingress)
to internal and load-balancer traffic, disable the default URL where
supported, retain IAM and test direct and internal bypass denial.
Validate the backend-service assertion audience. Operate DNS, TLS,
timeouts, log redaction and rollback. Check the entire 90-second watch
path. Consider only if an existing team can supply these controls at a
known incremental price or a dedicated custom edge becomes necessary.

### C. Existing private access

Require written confirmation of guest access, device requirements,
monthly seat charges, audit retention, duty coverage and revocation.
One feasible design is an internal HTTPS reverse proxy on an approved
network. Reach the service using [private connectivity](https://cloud.google.com/run/docs/securing/private-networking)
from a recognized internal source. An ordinary VPN connection alone
does not establish the Cloud Run origin or identity. The proxy must
strip client-supplied forwarding and identity headers, use an exact host,
authenticate the [service call](https://cloud.google.com/run/docs/authenticating/service-to-service)
with a dedicated invoker and supply separately verified user identity.
Keep the app origin stable through redirects and test the actual browser.
If building site-to-site connectivity from scratch, two Iowa
[Cloud VPN tunnels](https://cloud.google.com/network-connectivity/docs/vpn/pricing)
at $0.05/hour each cost $73 for 730 hours before transfer, peer equipment,
user VPN and proxy. Cloud VPN alone does not give testers a browser login.

### D. Why the existing hosting setup cannot be reused

[Hosting prices](https://firebase.google.com/pricing) cover delivery only.
[Hosting rewrites](https://firebase.google.com/docs/hosting/manage-cache)
forward a specially named session cookie, incompatible with the tested
per-login host-only cookies. The [Hosting timeout](https://firebase.google.com/docs/hosting/functions)
of 60 seconds also conflicts with 90-second watches. A public sign-in
shell with application-only checks would move the access boundary. Never
attach sandbox functionality to the normal site.

## Application contract for the recommended path

1. Obtain pilot consent through the approved private contact before
   account enrollment. Give the owner and one guest separate accounts.
   The trusted server verifies the [signed IAP assertion](https://cloud.google.com/iap/docs/signed-headers-howto)
   on each request, including signature, expected issuer, expiry and
   exact audience `/projects/PROJECT_NUMBER/locations/REGION/services/SERVICE_NAME`.
   Never trust display names or unsigned headers as identity.
2. Keep the separate Google-only application login for continuity with
   [3S](D2-sandbox-activation-review.md). Allow only the consent and sign-in
   shell after IAP until application verification succeeds. Use a top-window
   [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin)
   flow with a dedicated Auth domain and its exact registered
   `https://AUTH_DOMAIN/__/auth/handler` callback. Validate the assigned
   app host, popup behavior, CSP and browser privacy restrictions. Expect
   a possible second account prompt. Never put this callback behind a
   redirect loop through the application.
3. Require a one-time challenge, [server token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens),
   explicit revocation and disabled-account checks, provider, audience,
   [recent authentication](https://firebase.google.com/docs/auth/admin/manage-cookies),
   and an operator-approved pairing of IAP subject and application UID.
   Do not infer that the two identifiers match or link them by email.
   Deny a mismatched pair, unknown grant or stale invitation generation.
   IAP access alone confers no app role. No automatic reviewer promotion.
4. Use the proposed [3Z session boundary](D2-sandbox-late-responses.md)
   subject to review. Test the per-login cookie names alongside IAP
   cookies, 15-minute login, independent 30-minute lease, CSRF, protected
   frame and assets, logout, access revocation and re-invitation. Test
   IAP expiry mid-watch and redirects on JSON requests. Never replay a
   mutation automatically. Application logout must invalidate app access
   even when Google still remembers the browser.
5. Replace the simulated connection identity and in-memory authority
   with trusted, shared state. Limit authentication work before database
   access and protect logout slots. Preserve the immutable history,
   current lease checks and private attribution. Use a separate runtime
   identity, deny direct client database access and test least privilege.
   Retain the 3AA recovery, retention, review and closure requirements.

## Monthly model in USD

Public list prices checked 2027-01-01. Iowa, request billing, 1 vCPU,
2 GiB, min 0, target max 1 instance, concurrency 16 and 180-second app
timeout. Use four supervised Bilim windows on separate Pacific days,
up to six adults, 30 active instance-hours including watches, 100,000
requests, 730 hours of fixed resources. These are planning assumptions.
The [3R hour](D2-sandbox-reliability.md) measured application work on a
local emulator. It did not measure hosted billable seconds.

| Component and source | Available allowances | Shared allowances consumed |
| --- | ---: | ---: |
| [Cloud Run](https://cloud.google.com/run/pricing), 108,000 vCPU-s × $0.000024 + 216,000 GiB-s × $0.0000025 + 0.1 million requests × $0.40 | $0 | $3.172 |
| [Artifact Registry](https://cloud.google.com/artifact-registry/pricing), 1 GiB-month, first 0.5 eligible, about $0.10/GiB-month | $0.05 | $0.10 |
| [Internet delivery](https://cloud.google.com/vpc/network-pricing), 2 GiB to Europe × $0.12, conservatively charge both GiB | $0.24 | $0.24 |
| [Firestore backups](https://cloud.google.com/firestore/pricing), seven retained 0.5 GiB copies × 730 × $0.000041096/GiB-hour | $0.105 | $0.105 |
| [Cloud Build](https://cloud.google.com/build/pricing), 30 eligible e2-standard-2 minutes × $0.006 | $0 | $0.18 |
| [Logging](https://cloud.google.com/stackdriver/pricing), 0.1 GiB ordinary logs × $0.50 beyond 50 GiB/project | $0 | $0.05 |
| Eligible Firestore default database and [six Google MAUs](https://cloud.google.com/identity-platform/pricing) | $0 | $0 |
| **A. Rounded subtotal** | **$0.40** | **$3.85** |
| **B. Add one [global forwarding tier and Iowa processing](https://cloud.google.com/load-balancing/pricing), 730 × $0.025 + 3 GiB × $0.008** | **$18.67** | **$22.12** |

B assumes 1 GiB inbound and 2 GiB outbound, the same internet delivery
charged once, and no other forwarding rules. C requires a network quote.
Recalculate its egress for the actual path. Neither column is a guaranteed
bill or an upper bound. The higher column prices build and log overage
as a stress case. Both assume an eligible database, same-region service
traffic and social login within its allowance. Spending discounts for
Cloud Run aggregate across the billing account. Its request-based monthly
allowances correspond to 180,000 vCPU-seconds, 360,000 GiB-seconds and
two million requests at these rates. If the first GiB of transfer is
eligible, subtract $0.12. No promotional credits assumed.

The active instance costs $0.1044/hour before requests and discounts.
At 60 active hours with the same request count, the A subtotal rises to
about $1.44 or $6.98. At 730 hours compute alone is $76.21 before
discounts. Avoid unattended watches. The earlier [$1 review, $3 suspend,
$5 close proposal](D2-sandbox-activation-review.md#illustrative-cost-only)
is not approved. Even the 30-hour higher estimate crosses $3. Decide
whether to shorten sessions or revise tolerance before activation.

Check [Firestore rates](https://cloud.google.com/firestore/pricing)
per day, not by monthly average. The 3R hour used 20,829 reads, 2,062
writes and 12 deletes. Two hours exceed the project planning allowance
of 39,800 ordinary reads by 1,858. The initial base of 25,121 creates
requires at least two closed days. Keep the [3AA load and cleanup
schedule](D2-sandbox-external-readiness.md#capacity-and-cost-limits).
If all 108,437 reads, 33,369 writes and 48 deletes in that scenario were
charged at $0.03/$0.09/$0.01 per 100,000 respectively, operations alone
would add about $0.063. Add indexes, storage and ancillary work separately.
A 0.5 GiB restore costs about $0.10 plus temporary storage and verification.

Before any cost approval verify billing eligibility, all region choices,
the private route, organization restrictions, quotas and tax. Separately
quote domain, DNS, address, certificates, monitoring, scanning, network
logs, extra retention, backup recovery, external OAuth review and labor.
Reconcile measured traffic, cold starts, deployment overlap, other clients
and denial traffic. Use operator shutdown and server-side limits. Billing
alerts alone cannot enforce a cap.

## Decision requested and sequence

1. Choose A for an invitation-only internet login or require C for a
   network-private service. For C, establish that the network owner can
   admit the guest and provide a costed route. Reconsider B only with a
   funded edge requirement.
2. Next prepare an offline hosted-service specification, IAM and index
   diffs, callback inventory, recovery test and cost controls. Require an
   explicit review before creating resources. Do not change the emulator
   guards to implement the hosted service.
3. Keep separate approval gates for provisioning and billing, private
   deployment, data load, a two-account test, later sessions and cleanup.
   Deny direct access and prove withdrawal, rollback, quota enforcement
   and deletion before broader attendance. No invitations are authorized.

## Status log

2027-01-01. PR209 merged at 9a9cbb3. Reviewed public provider documentation
and prior offline evidence. Windows suites passed 564 Node and 443 Python
tests with seven and four skips. No billing account or live system was
queried. Infrastructure remains on hold and Values automation disabled.
