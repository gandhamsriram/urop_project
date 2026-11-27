package com.edgecloud.nsga2.nsga2.enhanced;

import com.edgecloud.nsga2.model.Task;
import com.edgecloud.nsga2.nsga2.Chromosome;
import com.edgecloud.nsga2.nsga2.ServerWrapper;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * Resource-aware feasibility repair.
 *
 * <p>A gene is infeasible when it references a server index that no longer
 * exists (node removed) or a server flagged as failed. Overloaded servers
 * (RAM or storage utilisation &gt; 100%) are additionally relieved by moving
 * tasks to feasible servers with sufficient residual capacity.
 *
 * <p>Repair prefers the feasible server with the lowest projected CPU load
 * that fits the task's RAM/storage demand. Assignments that cannot be
 * repaired are counted and reported, never silently dropped.
 */
@Component
public class FeasibilityRepairOperator {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RepairReport {
        private int repairedCount;
        private int unrepairedCount;
        private int migrations; // genes changed by repair
    }

    public RepairReport repair(Chromosome chromosome, List<Task> tasks,
                               List<ServerWrapper> servers, Set<Integer> failedIndices,
                               Random random) {
        int repaired = 0;
        int unrepaired = 0;
        int migrations = 0;
        int serverCount = servers.size();
        int[] genes = chromosome.getGenes();

        double[] ramLoad = new double[serverCount];
        double[] storageLoad = new double[serverCount];
        double[] cpuLoad = new double[serverCount];
        for (int i = 0; i < genes.length && i < tasks.size(); i++) {
            int s = genes[i];
            if (s >= 0 && s < serverCount) {
                Task t = tasks.get(i);
                ramLoad[s] += t.getRamRequirement();
                storageLoad[s] += t.getStorageRequirement();
                cpuLoad[s] += t.getCpuRequirement();
            }
        }

        for (int i = 0; i < genes.length && i < tasks.size(); i++) {
            int s = genes[i];
            boolean invalid = s < 0 || s >= serverCount
                    || (failedIndices != null && failedIndices.contains(s));
            boolean overloaded = !invalid && isOverloaded(s, servers, ramLoad, storageLoad);
            if (!invalid && !overloaded) continue;

            Task task = tasks.get(i);
            // release load of the current (bad) placement if it exists
            if (!invalid) {
                ramLoad[s] -= task.getRamRequirement();
                storageLoad[s] -= task.getStorageRequirement();
                cpuLoad[s] -= task.getCpuRequirement();
            }

            int target = findFeasibleServer(task, servers, failedIndices, ramLoad, storageLoad, cpuLoad);
            if (target >= 0) {
                genes[i] = target;
                ramLoad[target] += task.getRamRequirement();
                storageLoad[target] += task.getStorageRequirement();
                cpuLoad[target] += task.getCpuRequirement();
                repaired++;
                migrations++;
            } else {
                // No feasible server: keep a bounded random placement and report it.
                int fallback = random.nextInt(Math.max(serverCount, 1));
                if (fallback != s) migrations++;
                if (s < 0 || s >= serverCount) genes[i] = fallback;
                unrepaired++;
            }
        }

        return new RepairReport(repaired, unrepaired, migrations);
    }

    /**
     * Counts genes that are invalid (out of range / failed server) or placed
     * on an overloaded server. Used for reporting infeasible allocations.
     */
    public int countInfeasible(Chromosome chromosome, List<Task> tasks,
                              List<ServerWrapper> servers, Set<Integer> failedIndices) {
        int serverCount = servers.size();
        int[] genes = chromosome.getGenes();
        double[] ramLoad = new double[serverCount];
        double[] storageLoad = new double[serverCount];
        for (int i = 0; i < genes.length && i < tasks.size(); i++) {
            int s = genes[i];
            if (s >= 0 && s < serverCount) {
                ramLoad[s] += tasks.get(i).getRamRequirement();
                storageLoad[s] += tasks.get(i).getStorageRequirement();
            }
        }
        int infeasible = 0;
        for (int i = 0; i < genes.length && i < tasks.size(); i++) {
            int s = genes[i];
            if (s < 0 || s >= serverCount
                    || (failedIndices != null && failedIndices.contains(s))
                    || isOverloaded(s, servers, ramLoad, storageLoad)) {
                infeasible++;
            }
        }
        return infeasible;
    }

    private boolean isOverloaded(int serverIdx, List<ServerWrapper> servers,
                                double[] ramLoad, double[] storageLoad) {
        ServerWrapper server = servers.get(serverIdx);
        return ramLoad[serverIdx] / Math.max(server.getRam(), 1.0) > 1.0
                || storageLoad[serverIdx] / Math.max(server.getStorage(), 1.0) > 1.0;
    }

    private int findFeasibleServer(Task task, List<ServerWrapper> servers,
                                   Set<Integer> failedIndices,
                                   double[] ramLoad, double[] storageLoad, double[] cpuLoad) {
        int best = -1;
        double bestLoad = Double.MAX_VALUE;
        // First pass: servers with sufficient residual RAM and storage.
        for (int s = 0; s < servers.size(); s++) {
            if (failedIndices != null && failedIndices.contains(s)) continue;
            ServerWrapper server = servers.get(s);
            double ramUtil = (ramLoad[s] + task.getRamRequirement()) / Math.max(server.getRam(), 1.0);
            double storageUtil = (storageLoad[s] + task.getStorageRequirement()) / Math.max(server.getStorage(), 1.0);
            if (ramUtil <= 1.0 && storageUtil <= 1.0) {
                double load = cpuLoad[s] / Math.max(server.getCpu(), 0.1);
                if (load < bestLoad) {
                    bestLoad = load;
                    best = s;
                }
            }
        }
        if (best >= 0) return best;
        // Second pass: least-loaded available server (will still be reported via overload penalty).
        List<Integer> available = new ArrayList<>();
        for (int s = 0; s < servers.size(); s++) {
            if (failedIndices == null || !failedIndices.contains(s)) available.add(s);
        }
        if (available.isEmpty()) return -1;
        int least = available.get(0);
        for (int s : available) {
            if (cpuLoad[s] < cpuLoad[least]) least = s;
        }
        return least;
    }
}
