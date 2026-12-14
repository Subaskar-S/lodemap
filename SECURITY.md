# Security policy

## Reporting a vulnerability

Email <subaskar.sr@gmail.com> with the subject "Lodemap security". Please include steps to reproduce and the affected version. Do not open a public issue for a vulnerability. This address is a placeholder until a dedicated security contact exists.

Expect an acknowledgement within 7 days. Fixes are published with a changelog entry.

## Scope

- Code in this repository.
- The hosted web service when it exists.

## Design rules that limit risk

- Read-only. Lodemap never signs or sends a transaction.
- Lodemap never asks for, reads or stores private keys, seed phrases or keypair files.
- Secrets (RPC provider keys) are environment variables, never committed.

## Third-party findings

Lodemap reads public on-chain data. Results about a specific project are not published by name without consent or a disclosure period.
