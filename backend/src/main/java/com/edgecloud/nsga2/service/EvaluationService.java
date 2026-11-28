package com.edgecloud.nsga2.service;

import com.edgecloud.nsga2.baseline.RandomScheduler;
import com.edgecloud.nsga2.baseline.RoundRobinScheduler;
import com.edgecloud.nsga2.baseline.WeightedSumScheduler;
import com.edgecloud.nsga2.dto.*;
import com.edgecloud.nsga2.metrics.HypervolumeCalculator;
import com.edgecloud.nsga2.metrics.IgdCalculator;
import com.edgecloud.nsga2.metrics.SpacingCalculator;
import com.edgecloud.nsga2.model.Task;
import com.edgecloud.nsga2.nsga2.Chromosome;
import com.edgecloud.nsga2.nsga2.FitnessEvaluator;
import com.edgecloud.nsga2.nsga2.NSGA2Optimizer;
import com.edgecloud.nsga2.nsga2.ServerWrapper;
import com.edgecloud.nsga2.nsga2.NonDominatedSorter;
import com.edgecloud.nsga2.nsga2.enhanced.EnhancedNSGA2Optimizer;
import com.edgecloud.nsga2.nsga2.enhanced.EnhancedNSGA2Result;
import com.edgecloud.nsga2.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@Service
@RequiredArgsConstructor
public class EvaluationService {

    private final TaskRepository taskRepository;
    private final SchedulerService schedulerService;

    private final TaskService taskService;
    private final EdgeServerService edgeServerService;
    private final CloudServerService cloudServerService;
    private final FitnessEvaluator fitnessEvaluator;
    private final NSGA2Optimizer nsga2Optimizer;
    private final RandomScheduler randomScheduler;
    private final RoundRobinScheduler roundRobinScheduler;
    private final WeightedSumScheduler weightedSumScheduler;
    private final EnhancedNSGA2Optimizer enhancedNSGA2Optimizer;
    private final NonDominatedSorter nonDominatedSorter;
    private final DynamicScenarioService scenarioService;
    private final HypervolumeCalculator hypervolumeCalculator;
    private final SpacingCalculator spacingCalculator;
    private final IgdCalculator igdCalculator;

    public ComparisonResponse runComparison(ScheduleRequest request) {
        List<Task> tasks = taskService.getAllTasks();
        List<ServerWrapper> servers = schedulerService.getCombinedServers();

        if (tasks.isEmpty() || servers.isEmpty()) {
            throw new IllegalStateException("Tasks or Servers database is empty. Please generate tasks/servers first.");
        }

        long startBench = System.currentTimeMillis();
        List<AlgorithmMetricDTO> metricsList = new ArrayList<>();

        // 1. Run NSGA-II
        long t0 = System.currentTimeMillis();
        List<Chromosome> nsgaParetoFront = nsga2Optimizer.runOptimization(
                tasks, servers, request.getPopSize(), request.getGenerations(),
                request.getCrossoverRate(), request.getMutationRate(), request.getSeed()
        );
        long nsgaTime = System.currentTimeMillis() - t0;
        Chromosome nsgaKnee = nsga2Optimizer.getKneePointSelector().selectKneePoint(nsgaParetoFront);

        // 2. Run Random Baseline
        t0 = System.currentTimeMillis();
        Chromosome randomSolution = randomScheduler.schedule(tasks, servers, fitnessEvaluator, request);
        long randomTime = System.currentTimeMillis() - t0;
        List<Chromosome> randomFront = List.of(randomSolution);

        // 3. Run Round Robin Baseline
        t0 = System.currentTimeMillis();
        Chromosome rrSolution = roundRobinScheduler.schedule(tasks, servers, fitnessEvaluator, request);
        long rrTime = System.currentTimeMillis() - t0;
        List<Chromosome> rrFront = List.of(rrSolution);

        // 4. Run Weighted Sum Baseline
        t0 = System.currentTimeMillis();
        Chromosome wsSolution = weightedSumScheduler.schedule(tasks, servers, fitnessEvaluator, request);
        long wsTime = System.currentTimeMillis() - t0;
        List<Chromosome> wsFront = List.of(wsSolution);

        // Global Reference Point across ALL evaluated algorithms (1.2x max bound)
        List<Chromosome> allSolutions = new ArrayList<>(nsgaParetoFront);
        allSolutions.add(randomSolution);
        allSolutions.add(rrSolution);
        allSolutions.add(wsSolution);

        double maxLat = allSolutions.stream().mapToDouble(Chromosome::getTotalLatency).max().orElse(10000.0) * 1.2;
        double maxEng = allSolutions.stream().mapToDouble(Chromosome::getTotalEnergy).max().orElse(10000.0) * 1.2;
        double maxCost = allSolutions.stream().mapToDouble(Chromosome::getTotalCost).max().orElse(1000.0) * 1.2;

        // Calculate HV & Spacing metrics using uniform reference point
        double nsgaHv = hypervolumeCalculator.calculateHypervolume(nsgaParetoFront, maxLat, maxEng, maxCost);
        double nsgaSp = spacingCalculator.calculateSpacing(nsgaParetoFront);

        metricsList.add(new AlgorithmMetricDTO(
                "NSGA_II", "NSGA-II (Pareto Optimal)", nsgaHv, nsgaSp, nsgaTime,
                nsgaKnee != null ? nsgaKnee.getTotalLatency() / tasks.size() : 0.0,
                nsgaKnee != null ? nsgaKnee.getTotalEnergy() / tasks.size() : 0.0,
                nsgaKnee != null ? nsgaKnee.getTotalCost() / tasks.size() : 0.0,
                nsgaKnee != null ? nsgaKnee.getAverageUtilization() : 0.0,
                nsgaParetoFront.size()
        ));

        metricsList.add(new AlgorithmMetricDTO(
                "RANDOM", "Random Allocation",
                hypervolumeCalculator.calculateHypervolume(randomFront, maxLat, maxEng, maxCost),
                0.0, randomTime,
                randomSolution.getTotalLatency() / tasks.size(),
                randomSolution.getTotalEnergy() / tasks.size(),
                randomSolution.getTotalCost() / tasks.size(),
                randomSolution.getAverageUtilization(),
                1
        ));

        metricsList.add(new AlgorithmMetricDTO(
                "ROUND_ROBIN", "Round Robin",
                hypervolumeCalculator.calculateHypervolume(rrFront, maxLat, maxEng, maxCost),
                0.0, rrTime,
                rrSolution.getTotalLatency() / tasks.size(),
                rrSolution.getTotalEnergy() / tasks.size(),
                rrSolution.getTotalCost() / tasks.size(),
                rrSolution.getAverageUtilization(),
                1
        ));

        metricsList.add(new AlgorithmMetricDTO(
                "WEIGHTED_SUM", "Weighted Sum (Single Obj)",
                hypervolumeCalculator.calculateHypervolume(wsFront, maxLat, maxEng, maxCost),
                0.0, wsTime,
                wsSolution.getTotalLatency() / tasks.size(),
                wsSolution.getTotalEnergy() / tasks.size(),
                wsSolution.getTotalCost() / tasks.size(),
                wsSolution.getAverageUtilization(),
                1
        ));

        long totalBenchTime = System.currentTimeMillis() - startBench;
        ComparisonResponse compResp = new ComparisonResponse(metricsList, totalBenchTime, tasks.size(), servers.size());
        compResp.setWorkloadVersion(taskService.getWorkloadVersion());
        compResp.setServerVersion(edgeServerService.getServerVersion() + cloudServerService.getServerVersion());
        return compResp;
    }

    public WorkloadBenchmarkResponse runWorkloadBenchmark() {
        List<Task> originalTasks = new ArrayList<>(taskService.getAllTasks());
        long startAll = System.currentTimeMillis();
        List<WorkloadMetricDTO> workloads = new ArrayList<>();

        List<String> presets = Arrays.asList("LOW", "MEDIUM", "HIGH");

        try {
            for (String preset : presets) {
                TaskGenerationRequest genReq = new TaskGenerationRequest(50, preset);
                List<Task> workloadTasks = taskService.generateTasks(genReq);

                ScheduleRequest req = new ScheduleRequest();
                req.setAlgorithm("NSGA_II");
                req.setPopSize(50);
                req.setGenerations(50);
                req.setCrossoverRate(0.85);
                req.setMutationRate(0.05);
                req.setWeightLatency(0.4);
                req.setWeightEnergy(0.3);
                req.setWeightCost(0.3);
                req.setSeed(42L);
                ComparisonResponse comp = runComparison(req);

                workloads.add(new WorkloadMetricDTO(
                        preset + " (" + workloadTasks.size() + " tasks)",
                        workloadTasks.size(),
                        comp.getMetrics()
                ));
            }
        } finally {
            if (!originalTasks.isEmpty()) {
                taskService.clearAllTasks();
                taskService.getAllTasks(); // Ensure state
                taskRepository.saveAll(originalTasks);
            }
        }

        long duration = System.currentTimeMillis() - startAll;
        return new WorkloadBenchmarkResponse(workloads, duration);
    }

    /**
     * Standard NSGA-II vs Change-Aware Enhanced NSGA-II on the same workload,
     * resources, constraints and evaluation budget.
     *
     * <p>Protocol: run Standard NSGA-II on the base environment (this also
     * provides the warm-start archive), apply the requested dynamic scenario,
     * then re-optimise on the changed environment with Standard NSGA-II
     * (cold start) and with CA-NSGA-II (warm-started from the base solution).
     */
    public StandardVsEnhancedResponse runStandardVsEnhanced(ScheduleRequest request) {
        List<Task> baseTasks = taskService.getAllTasks();
        List<ServerWrapper> baseServers = schedulerService.getCombinedServers();

        if (baseTasks.isEmpty() || baseServers.isEmpty()) {
            throw new IllegalStateException("Tasks or Servers database is empty. Please generate tasks/servers first.");
        }

        long startBench = System.currentTimeMillis();

        // 1. Baseline optimisation on the base environment (warm-start source).
        long t0 = System.currentTimeMillis();
        List<Chromosome> baseFront = nsga2Optimizer.runOptimization(
                baseTasks, baseServers, request.getPopSize(), request.getGenerations(),
                request.getCrossoverRate(), request.getMutationRate(), request.getSeed());
        long baseTime = System.currentTimeMillis() - t0;

        // 2. Apply the dynamic scenario.
        DynamicScenarioService.ScenarioResult scenario =
                scenarioService.apply(baseTasks, baseServers, request);
        List<Task> tasks = scenario.getTasks();
        List<ServerWrapper> servers = scenario.getServers();

        // 3. Standard NSGA-II, cold-started on the changed environment.
        t0 = System.currentTimeMillis();
        List<Chromosome> stdFront = nsga2Optimizer.runOptimization(
                tasks, servers, request.getPopSize(), request.getGenerations(),
                request.getCrossoverRate(), request.getMutationRate(), request.getSeed());
        long stdTime = System.currentTimeMillis() - t0;
        Chromosome stdKnee = nsga2Optimizer.getKneePointSelector().selectKneePoint(stdFront);

        // 4. CA-NSGA-II, warm-started from the base-environment solution.
        t0 = System.currentTimeMillis();
        EnhancedNSGA2Result enhanced = enhancedNSGA2Optimizer.runEnhanced(
                tasks, servers,
                request.getPopSize(), request.getGenerations(),
                request.getCrossoverRate(), request.getMutationRate(),
                request.getMinMutationRate(), request.getMaxMutationRate(),
                request.getReuseFraction(), request.isAdaptiveMutationEnabled(),
                scenario.getFailedServerIndices(),
                baseFront, baseTasks.size(), baseServers,
                request.getMildThreshold(), request.getSevereThreshold(),
                request.getSeed());
        long enhTime = System.currentTimeMillis() - t0;
        Chromosome enhKnee = enhanced.getRecommended();

        // Shared reference point across both fronts (1.2x max bound).
        List<Chromosome> all = new ArrayList<>();
        all.addAll(stdFront);
        all.addAll(enhanced.getParetoFront());
        double maxLat = all.stream().mapToDouble(Chromosome::getTotalLatency).max().orElse(10000.0) * 1.2;
        double maxEng = all.stream().mapToDouble(Chromosome::getTotalEnergy).max().orElse(10000.0) * 1.2;
        double maxCost = all.stream().mapToDouble(Chromosome::getTotalCost).max().orElse(1000.0) * 1.2;

        double stdHv = hypervolumeCalculator.calculateHypervolume(stdFront, maxLat, maxEng, maxCost);
        double enhHv = hypervolumeCalculator.calculateHypervolume(enhanced.getParetoFront(), maxLat, maxEng, maxCost);
        double stdSp = spacingCalculator.calculateSpacing(stdFront);
        double enhSp = spacingCalculator.calculateSpacing(enhanced.getParetoFront());

        // IGD reference: non-dominated merge of both fronts (best-known Pareto set).
        List<Chromosome> merged = new ArrayList<>(all);
        List<List<Chromosome>> mergedFronts = nonDominatedSorter.sort(merged);
        List<Chromosome> reference = mergedFronts.isEmpty() ? new ArrayList<>() : mergedFronts.get(0);
        double stdIGD = igdCalculator.calculateIGD(stdFront, reference);
        double enhIGD = igdCalculator.calculateIGD(enhanced.getParetoFront(), reference);

        int n = Math.max(tasks.size(), 1);
        AlgorithmMetricDTO stdMetrics = new AlgorithmMetricDTO(
                "NSGA_II", "Standard NSGA-II (cold re-optimisation)",
                stdHv, stdSp, stdTime,
                stdKnee != null ? stdKnee.getTotalLatency() / n : 0.0,
                stdKnee != null ? stdKnee.getTotalEnergy() / n : 0.0,
                stdKnee != null ? stdKnee.getTotalCost() / n : 0.0,
                stdKnee != null ? stdKnee.getAverageUtilization() : 0.0,
                stdFront.size());

        AlgorithmMetricDTO enhMetrics = new AlgorithmMetricDTO(
                "ENHANCED_NSGA2", "Enhanced CA-NSGA-II (warm-started)",
                enhHv, enhSp, enhTime,
                enhKnee != null ? enhKnee.getTotalLatency() / n : 0.0,
                enhKnee != null ? enhKnee.getTotalEnergy() / n : 0.0,
                enhKnee != null ? enhKnee.getTotalCost() / n : 0.0,
                enhKnee != null ? enhKnee.getAverageUtilization() : 0.0,
                enhanced.getParetoFront().size());

        EnhancedDiagnosticsDTO diagnostics = new EnhancedDiagnosticsDTO(
                enhanced.getChangeSeverity().name(),
                enhanced.getDetectedChanges().stream()
                        .map(d -> d.getChangeType() + ": " + d.getDescription()
                                + " [" + d.getSeverity() + "]").toList(),
                enhanced.getReusedCount(),
                enhanced.getRepairedCount(),
                enhanced.getUnrepairedCount(),
                countMigrations(enhKnee, stdKnee),
                enhanced.getInfeasibleCount(),
                enhanced.getDeadlineViolations(),
                enhanced.getLoadImbalance(),
                enhanced.getDiversityScore(),
                enhanced.getMutationRateUsed(),
                enhTime,
                stdTime);

        long totalBenchTime = System.currentTimeMillis() - startBench;
        String scenarioName = request.getScenario() != null ? request.getScenario().toUpperCase() : "STATIC";
        StandardVsEnhancedResponse resp = new StandardVsEnhancedResponse(
                stdMetrics, enhMetrics, diagnostics,
                toDTOs(stdFront, tasks, servers),
                toDTOs(enhanced.getParetoFront(), tasks, servers),
                stdHv, enhHv, stdIGD, enhIGD,
                totalBenchTime, tasks.size(), servers.size(),
                scenarioName + " — " + scenario.getDescription()
                        + " (base optimisation " + baseTime + " ms)");
        resp.setWorkloadVersion(taskService.getWorkloadVersion());
        resp.setServerVersion(edgeServerService.getServerVersion() + cloudServerService.getServerVersion());
        return resp;
    }

    private List<ChromosomeDTO> toDTOs(List<Chromosome> front, List<Task> tasks, List<ServerWrapper> servers) {
        List<ChromosomeDTO> dtos = new ArrayList<>();
        int limit = Math.min(front.size(), 100);
        for (int k = 0; k < limit; k++) {
            Chromosome c = front.get(k);
            dtos.add(new ChromosomeDTO(
                    new java.util.HashMap<>(),
                    c.getTotalLatency(), c.getTotalEnergy(), c.getTotalCost(),
                    c.getAverageUtilization(), c.getRank(), c.getCrowdingDistance()));
        }
        return dtos;
    }

    private int countMigrations(Chromosome a, Chromosome b) {
        if (a == null || b == null) return 0;
        int[] ga = a.getGenes();
        int[] gb = b.getGenes();
        int migrations = Math.abs(ga.length - gb.length);
        for (int i = 0; i < Math.min(ga.length, gb.length); i++) {
            if (ga[i] != gb[i]) migrations++;
        }
        return migrations;
    }

}
