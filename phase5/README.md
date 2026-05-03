# Phase 5: Adaptive Delta Routing

## Requirements and Constraints
- Handle dynamic growth across mixed file magnitudes in one architecture.
- Select cost-appropriate compute paths without sacrificing correctness.
- Converge both fast and heavy processing lanes into one globally consistent state model.

## Evolution Story
Phase 5 introduces adaptive routing as the final architecture: small appends stay on low-latency Lambda processing, while large deltas trigger distributed map/reduce. Both lanes feed a unified, idempotent global aggregator.

## Projects
### 1. [01-Adaptive-Delta-Routing](./01-Adaptive-Delta-Routing/README.md)
![01-Adaptive-Delta-Routing](./01-Adaptive-Delta-Routing/architecture.png)

This project is the final adaptive architecture: each append is classified by delta size and routed to the right compute lane. Small deltas stay in low-latency Lambda processing, while large deltas trigger distributed map/reduce orchestration.

The critical design principle is convergence. Regardless of lane, all computations emit normalized delta messages into one global aggregation sink with transactional idempotency controls.

That gives the system both elasticity and correctness: compute strategy adapts per event, but global mathematical state remains unified and resilient under retries.
