# Security policy

Showroom is a static site: there is no backend, no payment and no accounts. The cart lives in the visitor's browser, and an order leaves only when the visitor sends the prepared e-mail or message themselves. Still, if you find a problem — for example a way to run script through the page or a vulnerable dependency that ships to visitors — please report it privately.

## Reporting

Use [GitHub private vulnerability reporting](https://github.com/kulakovskyi/tectra-showroom/security/advisories/new). Please do not open a public issue for a security problem.

You can expect a first reply within a week. Fixes go out from `main`.

## Supported versions

Only the latest `main`.

Problems in the tectra UI kit itself belong to the [tectra-ng security policy](https://github.com/kulakovskyi/tectra-ng/security/policy).

## For stores built on the template

Everything in `content/store.json` is public. Put no secrets there; payment links and contact addresses are fine.
