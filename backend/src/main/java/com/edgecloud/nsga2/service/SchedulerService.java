package com.edgecloud.nsga2.service;

import com.edgecloud.nsga2.baseline.RandomScheduler;
import com.edgecloud.nsga2.baseline.RoundRobinScheduler;
import com.edgecloud.nsga2.baseline.WeightedSumScheduler;
import com.edgecloud.nsga2.dto.ChromosomeDTO;
import com.edgecloud.nsga2.dto.ScheduleRequest;
import com.edgecloud.nsga2.dto.ScheduleResponse;
import com.edgecloud.nsga2.model.AllocationResult;
import com.edgecloud.nsga2.model.Task;
import com.edgecloud.nsga2.nsga2.Chromosome;
import com.edgecloud.nsga2.nsga2.FitnessEvaluator;
import com.edgecloud.nsga2.nsga2.NSGA2Optimizer;
import com.edgecloud.nsga2.nsga2.ServerWrapper;
import com.edgecloud.nsga2.nsga2.enhanced.EnhancedNSGA2Optimizer;
import com.edgecloud.nsga2.nsga2.enhanced.EnhancedNSGA2Result;
import com.edgecloud.nsga2.nsga2.enhanced.OptimizationArchive;
import com.edgecloud.nsga2.repository.AllocationResultRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SchedulerService {

    private final EdgeServerService edgeServerService;
    private final CloudServerService cloudServerService;
    private final TaskService taskService;
    private final FitnessEvaluator fitnessEvaluator;
    private final NSGA2Optimizer nsga2Optimizer;
    private final EnhancedNSGA2Optimizer enhancedNSGA2Optimizer;
    private final OptimizationArchive optimizationArchive;
    private final DynamicScenarioService scenarioService;
    private final RandomScheduler randomScheduler;
    private final RoundRobinScheduler roundRobinScheduler;
    private final WeightedSumScheduler weightedSumScheduler;
    private final AllocationResultRepository allocationResultRepository;

    public ScheduleResponse runSchedule(ScheduleRequest request) {
        List<Task> baseTasks = taskService.getAllTasks();
        List<ServerWrapper> baseServers = getCombinedServers();

        if (baseTasks.isEmpty() || baseServers.isEmpty()) {
            throw new IllegalStateException("Tasks or Servers database is empty. Please generate tasks/servers first.");
        }

        // Apply the requested dynamic scenario in-memory (STATIC = no change).
        DynamicScenarioService.ScenarioResult scenario = scenarioService.apply(baseTasks, baseServers, request);
        List<Task> tasks = scenario.getTasks();
        List<ServerWrapper> servers = scenario.getServers();

        long startTime = System.currentTimeMillis();
        List<Chromosome> paretoFront = new ArrayList<>();
        Chromosome recommendedSolution = null;
        EnhancedNSGA2Result enhancedResult = null;

        String algo = request.getAlgorithm() != null ? request.getAlgorithm().toUpperCase() : "NSGA_II";

        switch (algo) {
            case "RANDOM":
                recommendedSolution = randomScheduler.schedule(tasks, servers, fitnessEvaluator, request);
                paretoFront.add(recommendedSolution);
                break;
            case "ROUND_ROBIN":
                recommendedSolution = roundRobinScheduler.schedule(tasks, servers, fitnessEvaluator, request);
                paretoFront.add(recommendedSolution);
                break;
            case "WEIGHTED_SUM":
                recommendedSolution = weightedSumScheduler.schedule(tasks, servers, fitnessEvaluator, request);
                paretoFront.add(recommendedSolution);
                break;
            case "ENHANCED_NSGA2":
            case "CA_NSGA2":
            case "CA-NSGA2":
                List<Chromosome> archivedFront = optimizationArchive.isAvailable()
                        ? optimizationArchive.getFrontCopy() : null;
                int archivedTaskCount = optimizationArchive.isAvailable()
                        ? optimizationArchive.getTaskCount() : -1;
                List<ServerWrapper> archivedServers = optimizationArchive.isAvailable()
                        ? optimizationArchive.getServerSnapshot() : null;
                int[] prevRecommended = optimizationArchive.isAvailable()
                        ? optimizationArchive.getRecommendedGenes() : null;

                enhancedResult = enhancedNSGA2Optimizer.runEnhanced(
                        tasks, servers,
                        request.getPopSize(), request.getGenerations(),
                        request.getCrossoverRate(), request.getMutationRate(),
                        request.getMinMutationRate(), request.getMaxMutationRate(),
                        request.getReuseFraction(), request.isAdaptiveMutationEnabled(),
                        scenario.getFailedServerIndices(),
                        archivedFront, archivedTaskCount, archivedServers,
                        request.getMildThreshold(), request.getSevereThreshold(),
                        request.getSeed());
                paretoFront = enhancedResult.getParetoFront();
                recommendedSolution = enhancedResult.getRecommended();
                enhancedResult.setMigrations(countMigrations(recommendedSolution, prevRecommended));
                algo = "ENHANCED_NSGA2";
                break;
            case "NSGA_II":
            default:
                paretoFront = nsga2Optimizer.runOptimization(
                        tasks,
                        servers,
                        request.getPopSize(),
                        request.getGenerations(),
                        request.getCrossoverRate(),
                        request.getMutationRate(),
                        request.getSeed()
                );
                recommendedSolution = nsga2Optimizer.getKneePointSelector().selectKneePoint(paretoFront);
                algo = "NSGA_II";
                break;
        }

        long executionTimeMs = System.currentTimeMillis() - startTime;

        if (recommendedSolution == null) {
            throw new RuntimeException("Optimization failed to produce a valid solution.");
        }

        // Update the warm-start archive so a later ENHANCED run can reuse this result.
        optimizationArchive.store(paretoFront, recommendedSolution, tasks.size(), servers);

        // Map recommended solution to AllocationResult records and persist
        allocationResultRepository.deleteAll();
        List<AllocationResult> results = new ArrayList<>();
        int taskCount = tasks.size();

        for (int i = 0; i < taskCount; i++) {
            Task task = tasks.get(i);
            int serverIdx = recommendedSolution.getGenes()[i];
            ServerWrapper server = servers.get(serverIdx);
            FitnessEvaluator.TaskMetrics tm = fitnessEvaluator.calculateTaskMetrics(task, server);

            AllocationResult result = new AllocationResult(
                    null,
                    task.getTaskId(),
                    server.getId(),
                    server.getName(),
                    server.getServerType(),
                    tm.latency(),
                    tm.energy(),
                    tm.cost(),
                    executionTimeMs,
                    System.currentTimeMillis()
            );
            results.add(result);
        }


        allocationResultRepository.saveAll(results);

        // Convert Pareto Front to DTOs
        List<ChromosomeDTO> paretoDTOs = new ArrayList<>();
        for (Chromosome c : paretoFront) {
            Map<String, String> allocations = new HashMap<>();
            for (int i = 0; i < taskCount; i++) {
                allocations.put(tasks.get(i).getTaskId(), servers.get(c.getGenes()[i]).getName());
            }
            paretoDTOs.add(new ChromosomeDTO(
                    allocations,
                    c.getTotalLatency(),
                    c.getTotalEnergy(),
                    c.getTotalCost(),
                    c.getAverageUtilization(),
                    c.getRank(),
                    c.getCrowdingDistance()
            ));
        }

        ScheduleResponse response = new ScheduleResponse(
                algo,
                results,
                executionTimeMs,
                recommendedSolution.getTotalLatency(),
                recommendedSolution.getTotalEnergy(),
                recommendedSolution.getTotalCost(),
                recommendedSolution.getAverageUtilization(),
                paretoDTOs
        );
        response.setWorkloadVersion(taskService.getWorkloadVersion());
        response.setServerVersion(edgeServerService.getServerVersion() + cloudServerService.getServerVersion());
        response.setTaskCount(baseTasks.size());
        response.setServerCount(baseServers.size());

        if (enhancedResult != null) {
            response.setChangeSeverity(enhancedResult.getChangeSeverity().name());
            response.setChangeDescription(scenario.getDescription()
                    + (enhancedResult.getDetectedChanges().isEmpty() ? ""
                    : " Detected: " + enhancedResult.getDetectedChanges().stream()
                            .map(d -> d.getChangeType() + "(" + d.getSeverity() + ")")
                            .collect(Collectors.joining(", ")) + "."));
            response.setReusedCount(enhancedResult.getReusedCount());
            response.setRepairedCount(enhancedResult.getRepairedCount());
            response.setUnrepairedCount(enhancedResult.getUnrepairedCount());
            response.setMigrations(enhancedResult.getMigrations());
            response.setInfeasibleCount(enhancedResult.getInfeasibleCount());
            response.setDeadlineViolations(enhancedResult.getDeadlineViolations());
            response.setLoadImbalance(enhancedResult.getLoadImbalance());
            response.setDiversityScore(enhancedResult.getDiversityScore());
            response.setMutationRateUsed(enhancedResult.getMutationRateUsed());
        }

        return response;
    }

    public List<AllocationResult> getLatestResults() {
        return allocationResultRepository.findAll();
    }

    public List<ServerWrapper> getCombinedServers() {
        List<ServerWrapper> combined = new ArrayList<>();
        edgeServerService.getAllEdgeServers().forEach(es -> combined.add(new ServerWrapper(es)));
        cloudServerService.getAllCloudServers().forEach(cs -> combined.add(new ServerWrapper(cs)));
        return combined;
    }

    private int countMigrations(Chromosome current, int[] previousGenes) {
        if (current == null || previousGenes == null) return 0;
        int[] genes = current.getGenes();
        int migrations = Math.abs(genes.length - previousGenes.length);
        for (int i = 0; i < Math.min(genes.length, previousGenes.length); i++) {
            if (genes[i] != previousGenes[i]) migrations++;
        }
        return migrations;
    }
}
