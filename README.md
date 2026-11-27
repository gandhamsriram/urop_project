# EdgeCloud-NSGA2 — Multi-Objective Edge–Cloud Resource Allocation Platform

A full-stack research platform for multi-objective IoT task scheduling across heterogeneous Edge and Cloud servers using **Standard NSGA-II** and **Enhanced Change-Aware NSGA-II (CA-NSGA-II)**, with live smartphone sensor ingestion over HTTPS and real-time dashboard updates.

---

## Key Features

- **Multi-Objective Optimization (Pure Java):** Simultaneously optimizes **Latency**, **Energy Consumption**, **Monetary Cost**, and **Resource Utilization** using:
  - Standard **NSGA-II** (with Knee-Point selection)
  - Enhanced **CA-NSGA-II** (environment change detection, diversity monitoring, feasibility repair, and optimization archive)
  - Baseline schedulers: **Random**, **Round Robin**, and **Weighted Sum**
- **Evaluation & Benchmarking:** Compares algorithms using **Hypervolume (HV)**, **IGD**, and **Spacing** metrics across workload presets (**LOW: 50**, **MEDIUM: 500**, **HIGH: 5000** tasks).
- **Workload Management:** Synthetic task generation, CSV dataset upload (`frontend/public/datasets/LOW.csv`, `MEDIUM.csv`, `HIGH.csv`), and real-time 3-second polling in the **IoT Tasks** view.
- **Live Mobile Sensor Integration (HTTPS):** Smartphones on the same Wi-Fi LAN can register, send heartbeats, and stream accelerometer, gyroscope, and GPS-triggered IoT tasks to Spring Boot over HTTPS (`port 8443`).

---

## Tech Stack

| Layer | Technology | Port |
|---|---|---|
| **Frontend** | React, Vite 8, TailwindCSS 4, Recharts, Lucide Icons, Axios | `3000` |
| **Backend** | Java 17, Spring Boot 3.2.5, Embedded Tomcat 10.1, Lombok | `8080` (HTTP), `8443` (HTTPS) |
| **Database** | MongoDB (`edgecloud_db`, with embedded MongoDB fallback via Flapdoodle) | `27017` |

---

## Project Structure

```text
├── backend/
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/edgecloud/nsga2/
│       │   ├── baseline/        # Random, RoundRobin, WeightedSum schedulers
│       │   ├── controller/      # REST APIs (tasks, servers, scheduler, evaluation, devices, mobile)
│       │   ├── dto/             # Request/Response DTOs
│       │   ├── metrics/         # Hypervolume, IGD, Spacing calculators
│       │   ├── model/           # MongoDB documents (Task, EdgeServer, CloudServer, ConnectedDevice, AllocationResult)
│       │   ├── nsga2/           # Standard NSGA-II & enhanced CA-NSGA-II engine
│       │   ├── repository/      # Spring Data MongoDB repositories
│       │   ├── service/         # Business logic & device liveness tracking
│       │   ├── HttpsConnectorConfig.java
│       │   └── WebConfig.java
│       └── resources/
│           ├── application.properties
│           ├── edgecloud-ssl.p12
│           └── static/mobile.html
└── frontend/
    ├── package.json
    ├── vite.config.js
    ├── public/
    │   ├── datasets/            # LOW.csv (50), MEDIUM.csv (500), HIGH.csv (5000)
    │   └── mobile.html
    └── src/
        ├── api/client.js
        ├── components/Navbar.jsx
        └── pages/               # Dashboard, Edge/Cloud Management, TaskGenerator, SchedulerView, LiveSimulation, ComparisonView, EnhancedLab, AnalyticsView
```

---

## Getting Started (Windows)

### Prerequisites

- **Java 17** (e.g., Eclipse Adoptium JDK 17)
- **Maven 3.9+**
- **Node.js 18+ & npm**
- **MongoDB** (optional if using the configured embedded MongoDB)

### 1. Start the Backend (Java 17)

```powershell
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-17.0.21.10002-hotspot"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
cd backend
mvn spring-boot:run
```

Tomcat starts on both:
- `http://localhost:8080` (HTTP — Vite proxy & desktop API)
- `https://localhost:8443` (HTTPS — LAN mobile sensor page & API)

### 2. Start the Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the dashboard at `http://localhost:3000`.

---

## Mobile Sensor Setup (Android on Same Wi-Fi)

1. Allow inbound TCP port `8443` in Windows Firewall (run once in Administrator PowerShell):
   ```powershell
   New-NetFirewallRule -DisplayName "EdgeCloud HTTPS 8443" -Direction Inbound -Protocol TCP -LocalPort 8443 -Action Allow
   ```
2. Find your laptop's LAN IPv4 address via `ipconfig` (if different from `10.6.230.18`, you can regenerate `backend/src/main/resources/edgecloud-ssl.p12` with `keytool` using your LAN IP in the SAN).
3. On your Android phone (same Wi-Fi), open:
   ```text
   https://<YOUR-LAN-IP>:8443/mobile
   ```
4. Accept the self-signed certificate prompt once (**Advanced** → **Proceed**).
5. Tap **Connect**, **Request GPS Permission**, and **Start Collecting**.
6. Live device status updates on the **Dashboard**, and `PHONE-xxxx` tasks appear automatically in **IoT Tasks** within ~3 seconds.

---

## Core REST Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/tasks`, `POST /api/tasks/generate`, `POST /api/tasks/upload`, `POST /api/tasks/live-capture`, `DELETE /api/tasks` | Task CRUD, CSV upload, and mobile live capture |
| `GET /api/devices`, `GET /api/devices/connected`, `POST /api/devices/register`, `POST /api/devices/{id}/heartbeat`, `POST /api/devices/{id}/disconnect` | Mobile device registration and liveness |
| `GET/POST/PUT/DELETE /api/servers/edge`, `/api/servers/cloud` | Edge and Cloud node management |
| `POST /api/scheduler/run`, `GET /api/scheduler/results` | Execute scheduling and fetch results |
| `POST /api/evaluation/compare`, `/api/evaluation/workload`, `/api/evaluation/compare-enhanced` | Benchmark baselines, NSGA-II, and CA-NSGA-II |
| `GET /mobile` | Mobile sensor collection web page |
