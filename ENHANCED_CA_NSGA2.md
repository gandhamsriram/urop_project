# Enhanced NSGA-II (CA-NSGA-II) — Upgrade Notes

This document describes the **Change-Aware Enhanced NSGA-II** upgrade applied on top of the
existing EdgeCloud-NSGA2 application. Nothing existing was removed or redesigned:
Standard NSGA-II, Random, Round Robin and Weighted Sum all work exactly as before.

## 1. What was added

### Backend (`backend/src/main/java/com/edgecloud/nsga2/`)

| File | Purpose |
|------|---------|
| `nsga2/enhanced/ChangeSeverity.java` | `NONE / MILD / MODERATE / SEVERE` enum |
| `nsga2/enhanced/EnvironmentChange.java` | Change descriptor (type, magnitude, severity, text) |
| `nsga2/enhanced/EnvironmentChangeDetector.java` | Detects workload / node-availability / capacity / bandwidth drift between the archived snapshot and the current environment; classifies severity with configurable thresholds (`mildThreshold=0.1`, `severeThreshold=0.35`); adapts the reuse fraction (1.0x / 0.6x / 0.3x) |
| `nsga2/enhanced/FeasibilityRepairOperator.java` | Reassigns tasks from failed/removed/overloaded servers to the least-loaded feasible server (RAM/storage-aware); reports repaired / unrepaired counts |
| `nsga2/enhanced/DiversityMonitor.java` | Mean pairwise Hamming diversity + bounded adaptive mutation `base + (0.5-diversity)*0.1 + severityBoost`, clamped to `[minRate, maxRate]` |
| `nsga2/enhanced/OptimizationArchive.java` | In-memory snapshot of the last run (Pareto front, recommended genes, task count, server capacities) used for warm-starting |
| `nsga2/enhanced/EnhancedNSGA2Optimizer.java` | CA-NSGA-II: warm-start init (reuse → repair/discard → random top-up) + standard NSGA-II loop with per-generation adaptive mutation + final repair of the recommended solution |
| `nsga2/enhanced/EnhancedNSGA2Result.java` | Result + diagnostics container |
| `service/DynamicScenarioService.java` | In-memory (DB-safe) scenarios: `STATIC`, `WORKLOAD_SURGE`, `EDGE_FAILURE` (capacity degraded, indices stable), `CAPACITY_CHANGE` |
| `metrics/IgdCalculator.java` | Inverted Generational Distance vs the merged best-known front (lower is better, `-1` = undefined) |
| `dto/StandardVsEnhancedResponse.java`, `dto/EnhancedDiagnosticsDTO.java` | Comparison payloads |
| `dto/ScheduleRequest.java` | **Extended** (backward compatible): `reuseFraction`, `adaptiveMutationEnabled`, `min/maxMutationRate`, `mild/severeThreshold`, `scenario`, `failedServerIds`, `workloadSurgeCount`, `capacityScaleFactor` |
| `dto/ScheduleResponse.java` | **Extended** (old 8-arg constructor kept): `changeSeverity`, `changeDescription`, `reused/repaired/unrepaired/migrations/infeasibleCount`, `deadlineViolations`, `loadImbalance`, `diversityScore`, `mutationRateUsed` |
| `service/SchedulerService.java` | New `ENHANCED_NSGA2` (`CA_NSGA2`, `CA-NSGA2` aliases) branch; scenario applied in-memory; archive updated after every run |
| `service/EvaluationService.java` | New `runStandardVsEnhanced()`: base optimisation → apply scenario → cold Standard re-optimisation vs warm-started Enhanced on the **same** changed env and budget; shared HV reference point, spacing, IGD vs merged front |
| `controller/EvaluationController.java` | New `POST /api/evaluation/compare-enhanced` |

### Frontend (`frontend/src/`)

| File | Change |
|------|--------|
| `api/client.js` | Added `compareStandardVsEnhanced()` |
| `pages/SchedulerView.jsx` | 5th algorithm option **Enhanced NSGA-II (CA-NSGA-II)** + tuning panel (reuse fraction, adaptive mutation, min/max rate) + scenario panel (surge count / failed ids / capacity scale) + diagnostics display |
| `pages/LiveSimulation.jsx` | Added Enhanced option to the mini-select |
| `pages/EnhancedLab.jsx` | **New** Standard-vs-Enhanced dashboard: experiment config, head-to-head metrics table (HV, IGD, spacing, objectives, runtime), repair/reuse diagnostics, Pareto overlay scatter |
| `components/Navbar.jsx`, `App.jsx` | New **Enhanced Lab** tab |

### Tests (`backend/src/test/.../nsga2/enhanced/`)

`EnvironmentChangeDetectorTest` (6), `FeasibilityRepairOperatorTest` (5),
`EnhancedNSGA2OptimizerTest` (6 incl. diversity bounds, workload growth, empty input).

## 2. How to run

Backend (requires Maven + MongoDB as before):
```
cd backend
mvn spring-boot:run        # API on http://localhost:8080
```

Frontend:
```
cd frontend
npm install
npm run dev                # UI on http://localhost:3000 (proxies /api)
```

No Maven on the machine? The code was verified with `javac` against the cached
`~/.m2/repository` jars plus a standalone JUnit-Platform run (26/26 green).

## 3. How to test

1. Generate tasks (IoT Tasks page, e.g. LOW=50) — servers are seeded by default.
2. **Scheduler page** → run `NSGA-II`, then run `Enhanced NSGA-II` with e.g.
   `EDGE_FAILURE` scenario. The second run warm-starts from the first
   (severity badge, reused/repaired/migration counters appear).
3. **Enhanced Lab page** → pick a scenario (default `EDGE_FAILURE`) → Run.
   Both algorithms use identical pop/generations/seed; the table reports HV
   (higher better), IGD vs the merged front (lower better), spacing, per-task
   objectives and wall-clock time, plus the Pareto overlay chart.
4. Backend tests: `mvn test` (or the `javac` + JUnit launcher procedure above).

## 4. Key behaviour notes (read before claiming results)

- IGD uses the **merged non-dominated front of both algorithms** as the reference
  set (true Pareto front is unknown) — it measures relative convergence, not
  absolute optimality.
- Hypervolume is the project's existing 3D box-sum approximation (latency,
  energy, cost) with a shared `1.2×max` reference point — comparable **within**
  one experiment only.
- `infeasibleCount` counts recommended allocations on failed or RAM/storage-
  overloaded servers. Overloads can be legitimately non-zero when the workload
  exceeds total capacity (the fitness function penalises but permits them).
- The warm-start archive is **in-memory per backend instance** (reset on
  restart). `compare-enhanced` does not rely on it — it warm-starts from the
  base-environment front computed inside the same request, so results are
  reproducible for a fixed seed.
- No benchmark numbers are pre-claimed: run §3 and report the measured table.

## 5. Limitations

- No persistent history of dynamic runs (archive is in-memory by design).
- `WORKLOAD_SURGE` tasks in `/scheduler/run` are in-memory only (DB untouched);
  persisted `AllocationResult`s reference synthetic `TASK-SURGE-*` ids.
- `CAPACITY_CHANGE` scales edge nodes only; cloud is assumed elastic.
- The frontend `dist/` bundle is gitignored; rebuild with `npm run build`.
