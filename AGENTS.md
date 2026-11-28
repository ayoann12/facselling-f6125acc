# Architecture decisions

- Keep legacy CVT orders and stock intact; store AMAD custom colors and inventory in additive text-keyed tables so historic enum-backed records remain readable.
- Keep AMAD ordering, staff reporting, and inventory screens event-specific under `src/components/amad` so they remain separate from legacy CVT data flows.