package com.edgecloud.nsga2.service;

import com.edgecloud.nsga2.dto.ScheduleRequest;
import com.edgecloud.nsga2.model.Task;
import com.edgecloud.nsga2.nsga2.ServerWrapper;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * Applies dynamic simulation scenarios in-memory (never mutates the database).
 *
 * <p>Supported scenarios (from {@link ScheduleRequest#getScenario()}):
 * <ul>
 *   <li>STATIC — no change.</li>
 *   <li>WORKLOAD_SURGE — appends {@code workloadSurgeCount} synthetic tasks
 *       (seeded for reproducibility).</li>
 *   <li>EDGE_FAILURE — the selected edge node(s) lose all usable capacity
 *       (cpu/ram/storage/bandwidth degraded to near zero) and are flagged as
 *       failed so the repair operator reassigns their tasks. Indices are kept
 *       stable so warm-started genes stay valid.</li>
 *   <li>CAPACITY_CHANGE — edge-node cpu/ram/storage/bandwidth are scaled by
 *       {@code capacityScaleFactor}.</li>
 * </ul>
 */
@Service
public class DynamicScenarioService {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ScenarioResult {
        private List<Task> tasks;
        private List<ServerWrapper> servers;
        private Set<Integer> failedServerIndices;
        private String description;
    }

    public ScenarioResult apply(List<Task> baseTasks, List<ServerWrapper> baseServers, ScheduleRequest request) {
        String scenario = request.getScenario() != null ? request.getScenario().toUpperCase() : "STATIC";
        List<Task> tasks = new ArrayList<>(baseTasks);
        List<ServerWrapper> servers = copyServers(baseServers);
        Set<Integer> failed = new HashSet<>();
        String description = "Static environment (no change).";

        switch (scenario) {
            case "WORKLOAD_SURGE" -> {
                int surge = Math.max(1, request.getWorkloadSurgeCount());
                long seed = request.getSeed() != null ? request.getSeed() + 999L : 999L;
                tasks.addAll(generateSurgeTasks(tasks.size(), surge, seed));
                description = "Workload surge: +" + surge + " tasks (" + baseTasks.size() + " -> " + tasks.size() + ").";
            }
            case "EDGE_FAILURE" -> {
                Set<Integer> targets = resolveFailedIndices(servers, request.getFailedServerIds());
                for (int idx : targets) {
                    ServerWrapper s = servers.get(idx);
                    s.setCpu(0.1);
                    s.setRam(0.1);
                    s.setStorage(0.1);
                    s.setBandwidth(1.0);
                    failed.add(idx);
                }
                description = "Edge-node failure: " + failed.size() + " server(s) unavailable "
                        + failed.stream().sorted().map(i -> servers.get(i).getName()).toList() + ".";
            }
            case "CAPACITY_CHANGE" -> {
                double factor = request.getCapacityScaleFactor();
                if (factor <= 0) factor = 0.5;
                if (factor > 2.0) factor = 2.0;
                for (ServerWrapper s : servers) {
                    if ("EDGE".equalsIgnoreCase(s.getServerType())) {
                        s.setCpu(Math.max(0.1, s.getCpu() * factor));
                        s.setRam(Math.max(0.1, s.getRam() * factor));
                        s.setStorage(Math.max(0.1, s.getStorage() * factor));
                        s.setBandwidth(Math.max(1.0, s.getBandwidth() * factor));
                    }
                }
                description = "Resource-capacity change: edge capacity x" + factor + ".";
            }
            default -> {
            }
        }

        return new ScenarioResult(tasks, servers, failed, description);
    }

    public Set<Integer> resolveFailedIndices(List<ServerWrapper> servers, List<String> failedServerIds) {
        Set<Integer> failed = new HashSet<>();
        if (failedServerIds != null && !failedServerIds.isEmpty()) {
            for (int i = 0; i < servers.size(); i++) {
                ServerWrapper s = servers.get(i);
                if (failedServerIds.contains(s.getId()) || failedServerIds.contains(s.getName())) {
                    failed.add(i);
                }
            }
        }
        if (failed.isEmpty()) {
            // Default: fail the first EDGE server so the scenario always has an effect.
            for (int i = 0; i < servers.size(); i++) {
                if ("EDGE".equalsIgnoreCase(servers.get(i).getServerType())) {
                    failed.add(i);
                    break;
                }
            }
            if (failed.isEmpty() && !servers.isEmpty()) failed.add(0);
        }
        return failed;
    }

    private List<ServerWrapper> copyServers(List<ServerWrapper> servers) {
        List<ServerWrapper> copy = new ArrayList<>();
        for (ServerWrapper s : servers) {
            ServerWrapper c = new ServerWrapper();
            c.setId(s.getId());
            c.setName(s.getName());
            c.setServerType(s.getServerType());
            c.setCpu(s.getCpu());
            c.setRam(s.getRam());
            c.setStorage(s.getStorage());
            c.setBandwidth(s.getBandwidth());
            c.setUnitCost(s.getUnitCost());
            c.setProcessingPower(s.getProcessingPower());
            c.setIdlePower(s.getIdlePower());
            copy.add(c);
        }
        return copy;
    }

    private List<Task> generateSurgeTasks(int existingCount, int surgeCount, long seed) {
        Random random = new Random(seed);
        List<Task> surge = new ArrayList<>();
        for (int k = 1; k <= surgeCount; k++) {
            int n = existingCount + k;
            surge.add(new Task(
                    null,
                    "TASK-SURGE-" + String.format("%04d", n),
                    Math.round((0.5 + random.nextDouble() * 4.5) * 100.0) / 100.0,
                    Math.round((0.1 + random.nextDouble() * 3.9) * 100.0) / 100.0,
                    Math.round((0.5 + random.nextDouble() * 9.5) * 100.0) / 100.0,
                    Math.round((1.0 + random.nextDouble() * 49.0) * 100.0) / 100.0,
                    Math.round(50.0 + random.nextDouble() * 950.0),
                    1 + random.nextInt(5),
                    Math.round(10.0 + random.nextDouble() * 290.0),
                    "synthetic",
                    null));
        }
        return surge;
    }
}
