# EdgeCloud-NSGA2 — Application Description

## What Is This Application?

**EdgeCloud-NSGA2** is a **full-stack research platform** for **multi-objective resource allocation** in Edge-Cloud computing environments. It uses the **NSGA-II (Non-dominated Sorting Genetic Algorithm II)** to optimally assign IoT tasks to a heterogeneous pool of Edge and Cloud servers, simultaneously balancing **four competing objectives**: latency, energy consumption, monetary cost, and server resource utilization.

> [!IMPORTANT]
> This is a **research-grade application** — not a production scheduler. It is designed for experimentation, benchmarking, and academic study of multi-objective optimization in Edge-Cloud architectures.

---

## Architecture Overview

```mermaid
graph TB
    subgraph Frontend["Frontend (React + Vite + TailwindCSS)"]
        UI["7 Pages + Navbar"]
        API["Axios API Client"]
    end

    subgraph Backend["Backend (Spring Boot 3.2 + Java 17)"]
        Controllers["REST Controllers (5)"]
        Services["Service Layer (5)"]
        NSGA2["NSGA-II Optimization Engine"]
        Baselines["Baseline Schedulers (3)"]
        Metrics["Quality Metrics (HV, Spacing)"]
    end

    subgraph Database["MongoDB"]
        DB["edgecloud_db"]
    end

    UI --> API
    API -->|"/api/*"| Controllers
    Controllers --> Services
    Services --> NSGA2
    Services --> Baselines
    Services --> Metrics
    Services --> DB
```

| Layer | Technology | Port |
|-------|-----------|------|
| **Frontend** | React 18 + Vite 8 + TailwindCSS 4 + Recharts + Lucide Icons | `3000` |
| **Backend** | Spring Boot 3.2.5 + Java 17 + Lombok | `8080` |
| **Database** | MongoDB (local or Atlas) | `27017` |

The Vite dev server proxies all `/api` requests to the Spring Boot backend at `localhost:8080`.

---

## Domain Model

### Core Entities (MongoDB Collections)

| Entity | Collection | Key Fields | Purpose |
|--------|-----------|------------|---------|
| [Task](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/model/Task.java) | `tasks` | `cpuRequirement`, `ramRequirement`, `storageRequirement`, `taskSize`, `deadline`, `priority` | Represents an IoT workload/task to be scheduled |
| [EdgeServer](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/model/EdgeServer.java) | `edge_servers` | `cpu`, `ram`, `storage`, `bandwidth`, `processingPower`, `idlePower` | Low-latency edge compute node (25W processing, 5W idle) |
| [CloudServer](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/model/CloudServer.java) | `cloud_servers` | `cpu`, `ram`, `storage`, `bandwidth`, `unitCost`, `processingPower`, `idlePower` | High-capacity cloud node (120W processing, 35W idle, pay-per-use cost) |
| [AllocationResult](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/model/AllocationResult.java) | `allocation_results` | `taskId`, `allocatedServerId`, `serverType`, `latency`, `energy`, `cost` | Result of scheduling: which task was assigned where, with computed metrics |

---

## The NSGA-II Optimization Engine

The heart of the application is a **pure-Java implementation of NSGA-II** in the [nsga2](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2) package. Here's how it works:

### Chromosome Encoding
Each [Chromosome](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2/Chromosome.java) is an integer array where `genes[taskIndex] = serverIndex`. A complete chromosome represents one allocation solution — mapping every task to a specific server.

### Four Optimization Objectives

The [FitnessEvaluator](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2/FitnessEvaluator.java) calculates:

| # | Objective | Direction | Formula Summary |
|---|-----------|-----------|-----------------|
| 1 | **Total Latency** (ms) | Minimize | Transmission latency `(taskSize × 8 / bandwidth × 1000)` + Execution latency `(cpuReq / serverCpu × 100)` + 25ms WAN penalty for Cloud + deadline violation penalty `×2` |
| 2 | **Total Energy** (Joules) | Minimize | Transmission energy `(power × time)` + Execution energy `(processingPower × time)` — Edge uses 1.5W transmission, Cloud uses 5.0W |
| 3 | **Total Cost** ($) | Minimize | Compute cost `(unitCost × executionLatency / 3,600,000)` + Storage cost `(0.001 × storageReq)` — Edge servers have zero unit cost |
| 4 | **Resource Utilization** (%) | Maximize | Average (CPU + RAM + Storage) utilization across active servers, capped at 100% per server |

**Overload penalties** are added when a server's RAM or Storage utilization exceeds 100%.

### NSGA-II Algorithm Flow

The [NSGA2Optimizer](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2/NSGA2Optimizer.java) implements the classic NSGA-II loop:

```mermaid
flowchart TD
    A["Initialize random population P₀"] --> B["Evaluate fitness for all chromosomes"]
    B --> C["Non-dominated sorting (Pareto ranking)"]
    C --> D["Crowding distance calculation"]
    D --> E{"Generation < max?"}
    E -->|Yes| F["Binary tournament selection"]
    F --> G["Single-point crossover"]
    G --> H["Gene mutation"]
    H --> I["Evaluate offspring fitness"]
    I --> J["Combine P_t ∪ Q_t"]
    J --> K["Non-dominated sorting on combined"]
    K --> L["Select next generation by rank + crowding distance"]
    L --> E
    E -->|No| M["Return Pareto Front (Rank 1)"]
    M --> N["Knee Point Selection → Best balanced solution"]
```

### Key Components

| Component | File | Role |
|-----------|------|------|
| [NonDominatedSorter](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2/NonDominatedSorter.java) | Deb's fast non-dominated sorting | Assigns Pareto ranks (1, 2, 3…) to chromosomes |
| [CrowdingDistanceCalculator](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2/CrowdingDistanceCalculator.java) | Diversity metric | Promotes spread across the Pareto front |
| [TournamentSelector](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2/TournamentSelector.java) | Binary tournament | Selects parents using rank + crowding distance |
| [CrossoverOperator](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2/CrossoverOperator.java) | Single-point crossover | Recombines parent genes |
| [MutationOperator](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2/MutationOperator.java) | Random gene mutation | Introduces diversity |
| [KneePointSelector](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/nsga2/KneePointSelector.java) | Knee point extraction | Finds the best balanced compromise via min normalized Euclidean distance to ideal point (0,0,0) |

---

## Baseline Schedulers (for Comparison)

Three baseline algorithms in [baseline](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/baseline) are provided to benchmark NSGA-II against:

| Algorithm | File | Strategy |
|-----------|------|----------|
| **Random** | [RandomScheduler](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/baseline/RandomScheduler.java) | Assigns each task to a uniformly random server |
| **Round Robin** | [RoundRobinScheduler](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/baseline/RoundRobinScheduler.java) | Assigns tasks in cyclical order across servers |
| **Weighted Sum** | [WeightedSumScheduler](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/baseline/WeightedSumScheduler.java) | Reduces multi-objective to single scalar `W_L×Latency + W_E×Energy + W_C×Cost` and uses a simple GA |

---

## Quality Metrics

| Metric | File | Purpose |
|--------|------|---------|
| **Hypervolume (HV)** | [HypervolumeCalculator](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/metrics/HypervolumeCalculator.java) | Measures the volume of 3D objective space dominated by the Pareto front — higher is better |
| **Spacing (SP)** | [SpacingCalculator](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/metrics/SpacingCalculator.java) | Measures how evenly solutions are distributed along the Pareto front — lower is better |

---

## Backend REST API

| Endpoint | Method | Controller | Purpose |
|----------|--------|------------|---------|
| `/api/servers/edge` | GET/POST/PUT/DELETE | [EdgeServerController](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/controller/EdgeServerController.java) | CRUD operations for edge servers |
| `/api/servers/cloud` | GET/POST/PUT/DELETE | [CloudServerController](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/controller/CloudServerController.java) | CRUD operations for cloud servers |
| `/api/tasks` | GET/DELETE | [TaskController](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/controller/TaskController.java) | Get/clear tasks |
| `/api/tasks/generate` | POST | TaskController | Generate synthetic tasks (LOW=50, MEDIUM=500, HIGH=5000) |
| `/api/tasks/upload` | POST | TaskController | Upload tasks from CSV file |
| `/api/scheduler/run` | POST | [SchedulerController](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/controller/SchedulerController.java) | Execute selected scheduling algorithm |
| `/api/scheduler/results` | GET | SchedulerController | Get latest allocation results |
| `/api/evaluation/compare` | POST | [EvaluationController](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/backend/src/main/java/com/edgecloud/nsga2/controller/EvaluationController.java) | Run all 4 algorithms and compare metrics |
| `/api/evaluation/workload` | POST | EvaluationController | Benchmark across LOW/MEDIUM/HIGH workloads |

---

## Frontend Pages

The React frontend ([App.jsx](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/frontend/src/App.jsx)) is a single-page app with tab-based navigation:

| Tab | Page Component | Purpose |
|-----|---------------|---------|
| **Dashboard** | [Dashboard.jsx](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/frontend/src/pages/Dashboard.jsx) | Overview: task/server counts, average latency/energy/cost, Edge vs Cloud allocation distribution |
| **Edge Servers** | [EdgeManagement.jsx](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/frontend/src/pages/EdgeManagement.jsx) | Add/edit/delete edge servers |
| **Cloud Servers** | [CloudManagement.jsx](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/frontend/src/pages/CloudManagement.jsx) | Add/edit/delete cloud servers |
| **IoT Tasks** | [TaskGenerator.jsx](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/frontend/src/pages/TaskGenerator.jsx) | Generate synthetic tasks (LOW/MEDIUM/HIGH presets) or upload from CSV |
| **Scheduler** | [SchedulerView.jsx](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/frontend/src/pages/SchedulerView.jsx) | Configure and execute any of the 4 algorithms, view task-to-server allocation results table |
| **Comparison** | [ComparisonView.jsx](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/frontend/src/pages/ComparisonView.jsx) | Head-to-head comparison of all 4 algorithms: HV, Spacing, latency, energy, cost metrics |
| **Analytics** | [AnalyticsView.jsx](file:///c:/Users/rajuc/Downloads/rop-main/rop-main/frontend/src/pages/AnalyticsView.jsx) | Charts and visualizations (likely Recharts-based Pareto front scatter plots and bar charts) |

---

## Typical User Workflow

```mermaid
flowchart LR
    A["1. Configure Edge & Cloud Servers"] --> B["2. Generate or Upload IoT Tasks"]
    B --> C["3. Run NSGA-II Scheduler"]
    C --> D["4. View Allocation Results"]
    D --> E["5. Compare with Baselines"]
    E --> F["6. Analyze Pareto Front & Metrics"]
```

1. **Set up infrastructure**: Add edge servers (low-latency, low-power) and cloud servers (high-capacity, pay-per-use) via the management pages.
2. **Create workload**: Generate synthetic IoT tasks with configurable complexity (50–5000 tasks) or upload real task data via CSV.
3. **Run optimization**: Execute the NSGA-II optimizer with tunable hyperparameters (population size, generations, crossover/mutation rates, random seed for reproducibility).
4. **Inspect results**: View the recommended task-to-server allocations with per-task latency, energy, and cost breakdowns.
5. **Benchmark**: Run all four algorithms side-by-side and compare using Hypervolume and Spacing quality metrics.
6. **Analyze**: Explore Pareto front visualizations and analytics charts.

---

## Key Design Decisions

- **Pure Java NSGA-II**: No external optimization library — the entire algorithm (non-dominated sorting, crowding distance, genetic operators) is hand-implemented in Java for full transparency and educational value.
- **Deterministic Seeds**: Fixed random seed (`42L`) by default enables reproducible research experiments.
- **Knee Point Selection**: The recommended single solution is chosen via minimum normalized Euclidean distance to the ideal point — a balanced compromise across all objectives.
- **MongoDB**: Used for persistent storage of tasks, servers, and allocation results across sessions.
- **Glassmorphism UI**: The frontend uses a dark-mode, glass-panel design aesthetic with TailwindCSS v4.
